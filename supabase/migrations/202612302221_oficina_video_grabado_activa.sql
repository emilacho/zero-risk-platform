-- 202612302221 · ACTIVA video_grabado · CC5 · 30-dic · DECISIÓN de Emilio (Lenovo 30-dic 18:28Z: «Emilio dice SÍ a activar la plantilla video_grabado»)
-- Va DESPUÉS de 202612302220 (la alineación): se niega si la fila no es la del código. CC7 21:19Z: `activo` también por migración certificada.
-- Qué cambia: `activo = true` en la plantilla y 'video_grabado' en oficina_config.familias_activas (las dos puertas: sobre.ts:78 y la plantilla).
-- Gasto: solo cuando entra un video del cliente, con el tope del encargo (12, del código). Esta migración no llama a nada.
-- GUARDA: 0 encargos vivos de video_grabado, dentro del UPDATE, con la tabla de encargos bloqueada hasta el COMMIT. version + 1.
-- NO APLICADA. Reversa: supabase/reversas/202612302221_oficina_video_grabado_activa_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;
SELECT 1 FROM public.oficina_config WHERE id = 1 FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' AND activo = false) IS DISTINCT FROM 1
     OR EXISTS (SELECT 1 FROM public.oficina_config WHERE 'video_grabado' = ANY(familias_activas))
     OR (SELECT count(*) FROM public.oficina_config WHERE id = 1) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302221: video_grabado no está apagada en una sola fila, ya está en familias_activas o no hay config';
  END IF;
  IF (SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM $pasos$[{"clave":"abrir","tipo":"codigo","quien":"sala","funcion":"abrir_video","condicion":{"tipo":"siempre"},"entrada":[],"salida_artefacto":"encargo","tope_usd":0},{"clave":"leer_material","tipo":"codigo","quien":"sala","funcion":"leer_material_grabado","condicion":{"tipo":"siempre"},"entrada":["encargo"],"salida_artefacto":"material_grabado","tope_usd":0},{"clave":"limpieza_de_voz","tipo":"codigo","quien":"sala","funcion":"limpieza_de_voz","condicion":{"tipo":"siempre"},"entrada":["material_grabado"],"salida_artefacto":"limpieza_de_voz","tope_usd":0},{"clave":"transcripciones","tipo":"codigo","quien":"sala","funcion":"leer_transcripciones","condicion":{"tipo":"siempre"},"entrada":["material_grabado"],"salida_artefacto":"transcripciones","tope_usd":0},{"clave":"descripciones","tipo":"codigo","quien":"sala","funcion":"describir_clips","condicion":{"tipo":"siempre"},"entrada":["material_grabado"],"salida_artefacto":"descripciones","tope_usd":0},{"clave":"mesa","tipo":"codigo","quien":"sala","funcion":"mesa","condicion":{"tipo":"siempre"},"entrada":["encargo","material_grabado","transcripciones","descripciones"],"salida_artefacto":"mesa","tope_usd":0},{"clave":"montar","tipo":"agente","quien":"video-editor","condicion":{"tipo":"siempre"},"entrada":["encargo","guion","material_grabado","transcripciones","descripciones"],"salida_artefacto":"lista_de_cortes","tope_usd":0.8,"salida":{"esquema":"lista_de_cortes.v1","reintento_formato":1}},{"clave":"verificar_cortes","tipo":"codigo","quien":"sala","funcion":"verificar_cortes","condicion":{"tipo":"siempre"},"entrada":["lista_de_cortes","material_grabado","transcripciones"],"salida_artefacto":"lista_de_cortes","tope_usd":0,"vuelve_a":{"paso":"montar","max":1,"si":{"tipo":"si_artefacto","artefacto":"lista_de_cortes","campo":"verificada","igual":false}}},{"clave":"cortar_y_componer","tipo":"codigo","quien":"sala","funcion":"cortar_y_componer","condicion":{"tipo":"si_artefacto","artefacto":"lista_de_cortes","campo":"verificada","igual":true},"entrada":["lista_de_cortes","material_grabado","transcripciones","descripciones"],"salida_artefacto":"video","tope_usd":0},{"clave":"subtitular","tipo":"agente","quien":"video-editor","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_subtitular","igual":true},"entrada":["video","guion"],"salida_artefacto":"subtitulado","tope_usd":0.25,"tope_usd_por_segundo":0.02,"salida":{"esquema":"subtitulado.v1","reintento_formato":1}},{"clave":"componer_subtitulos","tipo":"codigo","quien":"sala","funcion":"video","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_subtitular","igual":true},"entrada":["video","subtitulado"],"salida_artefacto":"video","tope_usd":0},{"clave":"cuadros_video","tipo":"codigo","quien":"sala","funcion":"cuadros_video","condicion":{"tipo":"si_artefacto","artefacto":"lista_de_cortes","campo":"verificada","igual":true},"entrada":["video","guion"],"salida_artefacto":"cuadros_video","tope_usd":0},{"clave":"mirar_video","tipo":"agente","quien":"marketing_video_optimization_specialist","condicion":{"tipo":"si_artefacto","artefacto":"cuadros_video","campo":"hay_cuadros","igual":true},"entrada":["cuadros_video","guion"],"salida_artefacto":"mirada_video","tope_usd":0.5,"salida":{"esquema":"mirada_video.v1","reintento_formato":1},"vuelve_a":{"paso":"montar","max":1,"si":{"tipo":"si_artefacto","artefacto":"mirada_video","campo":"vuelve_a_la_mesa","igual":true}}},{"clave":"chequeos","tipo":"codigo","quien":"sala","funcion":"chequeos_video","condicion":{"tipo":"siempre"},"entrada":["video","copy_video"],"salida_artefacto":"chequeos","tope_usd":0},{"clave":"entrega","tipo":"codigo","quien":"sala","funcion":"empaquetar_entrega_video","condicion":{"tipo":"siempre"},"entrada":["copy_video","video","chequeos","guion"],"salida_artefacto":"entrega","tope_usd":0},{"clave":"cierre","tipo":"codigo","quien":"sala","funcion":"cierre","condicion":{"tipo":"siempre"},"entrada":["entrega"],"salida_artefacto":"cierre","tope_usd":0}]$pasos$::jsonb
     OR (SELECT tope_encargo_usd FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 12.00 THEN
    RAISE EXCEPTION '202612302221: video_grabado no está alineada con el código; primero 202612302220';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET activo = true, version = g.version + 1
  WHERE g.familia = 'video_grabado' AND g.activo = false
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302221: hay encargos vivos de video_grabado; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
  UPDATE public.oficina_config c
  SET familias_activas = array_append(c.familias_activas, 'video_grabado'), actualizado_en = now()
  WHERE c.id = 1 AND NOT ('video_grabado' = ANY(c.familias_activas));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302221: no se pudo sumar video_grabado a familias_activas (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' AND activo = true) IS DISTINCT FROM 1
     OR NOT EXISTS (SELECT 1 FROM public.oficina_config WHERE id = 1 AND 'video_grabado' = ANY(familias_activas)) THEN
    RAISE EXCEPTION '202612302221: video_grabado no quedó encendida';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
