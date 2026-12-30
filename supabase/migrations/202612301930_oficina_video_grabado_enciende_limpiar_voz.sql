-- 202612301930 · ENCIENDE LA LLAVE DE LA LIMPIEZA DE VOZ EN EL VIDEO GRABADO · CC5 · 30-dic · US$ 0
-- Emilio dijo SÍ a encender la limpieza (vía Lenovo 30-dic 17:50Z) con su condición: quien decide la ve en su caja de herramientas con su ficha
--   de 5 líneas y decide toma por toma; nada se usa por obligación. En el grabado vivo decide el editor (`video-editor`, paso `montar`):
--   la ficha va en su tarea (`FICHA_DE_LA_LIMPIEZA`, src/lib/oficina/video/eleccion-de-limpieza.ts · Lenovo 18:27Z «sí a (a)»). «nada» = la toma tal cual.
-- Solo DATO: `limites.video.limpiar_voz = true` en la fila de video_grabado. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- NO ACTIVA el grabado (Lenovo 18:27Z: activar la plantilla es decisión de Emilio). Con `activo = false` nada corre hasta que se active.
-- Gasto: el paso mide con CPU del unidor (tope_usd 0 en el paso). Con la llave encendida no se llama a ningún modelo nuevo.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_grabado, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con las FIRMES (CC7 + CC6) y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612301930_oficina_video_grabado_enciende_limpiar_voz_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612301930: no hay exactamente una plantilla video_grabado';
  END IF;
  -- sin el paso que mide, la llave no tiene qué encender (lo mete 202612291000)
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND p->>'funcion' = 'limpieza_de_voz') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612301930: video_grabado no tiene exactamente un paso de limpieza de voz; aplicar antes 202612291000';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612301930: video_grabado no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video'->'limpiar_voz' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') = 'true'::jsonb THEN
    RAISE EXCEPTION '202612301930: la llave ya está encendida; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,limpiar_voz}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_grabado'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612301930: hay encargos vivos de video_grabado; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'limpiar_voz' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612301930: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
