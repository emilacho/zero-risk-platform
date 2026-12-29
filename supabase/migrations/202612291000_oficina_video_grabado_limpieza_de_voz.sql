-- 202612291000 · LA LIMPIEZA DE VOZ EN EL VIDEO GRABADO (sigue APAGADA) · CC5 · 29-dic · US$ 0
-- Decisión de Lenovo (29-dic 07:17Z, sigue a Emilio S4-14: adoptada, el agente elige nada/suave/limpia): el paso entra en la plantilla del grabado.
--   Cierra el 🟡 2 de CC6/CC7 sobre (a)+(d) (23-dic): «el paso `limpieza_de_voz` no está en ninguna plantilla real».
-- Solo DATO: es exactamente `conLaLimpiezaDeVoz(fila viva)` de src/lib/oficina/video/limpieza-de-voz.ts:
--   · un paso nuevo `limpieza_de_voz` (código, tope 0), justo después del paso que lee el material (`leer_material_grabado`).
-- NO enciende nada: el paso se omite mientras `limites.video.limpiar_voz` no sea `true` (esta migración no lo toca), y no toca indicaciones,
--   límites, tope, activo ni los demás pasos. version + 1.
-- GUARDA (precedente 202611201500): el motor ubica a la pieza por POSICIÓN (`ultimo`) y lee la plantilla viva; meter un paso corre un lugar todo lo que sigue.
--   Por eso se niega con CUALQUIER encargo vivo de video_grabado, también el que solo espera al dueño, y la guarda va DENTRO del mismo UPDATE,
--   con la tabla de encargos bloqueada para escritura hasta el COMMIT: no entra un encargo entre mirar y cambiar.
-- NO APLICADA: solo con el 🟢 de CC6 y la publicación de CC7. Reversa: supabase/reversas/202612291000_oficina_video_grabado_limpieza_de_voz_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
-- nadie crea ni mueve un encargo mientras dura esta transacción (si alguien está escribiendo, espera 5 s y se niega)
LOCK TABLE public.oficina_encargos IN SHARE MODE;
-- la fila queda bloqueada: nadie más la cambia entre la revisión y el cambio
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612291000: no hay exactamente una plantilla video_grabado';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND (p->>'clave' = 'limpieza_de_voz' OR p->>'funcion' = 'limpieza_de_voz')) THEN
    RAISE EXCEPTION '202612291000: video_grabado ya tiene la limpieza de voz; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND p->>'funcion' = 'leer_material_grabado') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612291000: video_grabado no tiene exactamente un paso que lee el material; no se sabe dónde va';
  END IF;
END $$;

-- el paso nuevo, con la guarda de encargos vivos en la MISMA sentencia; si no cambió la fila, se niega todo
DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET pasos = (
    SELECT jsonb_agg(q ORDER BY i, j)
    FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, i),
    LATERAL (
      SELECT p AS q, 0 AS j
      UNION ALL
      SELECT $s${"clave":"limpieza_de_voz","tipo":"codigo","quien":"sala","funcion":"limpieza_de_voz","condicion":{"tipo":"siempre"},"entrada":["material_grabado"],"salida_artefacto":"limpieza_de_voz","tope_usd":0}$s$::jsonb, 1
      WHERE p->>'funcion' = 'leer_material_grabado'
    ) y
  ), version = g.version + 1
  WHERE g.familia = 'video_grabado'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612291000: hay encargos vivos de video_grabado (también los que esperan al dueño); esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
DECLARE orden text;
BEGIN
  SELECT string_agg(p->>'funcion', ',' ORDER BY i) INTO orden FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, i) WHERE g.familia = 'video_grabado';
  IF ',' || orden || ',' NOT LIKE '%,leer_material_grabado,limpieza_de_voz,%' THEN
    RAISE EXCEPTION '202612291000: video_grabado no quedó con leer el material → limpieza de voz (%)', orden;
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND p->>'funcion' = 'limpieza_de_voz') <> 1 THEN
    RAISE EXCEPTION '202612291000: video_grabado no quedó con exactamente un paso de limpieza de voz';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
