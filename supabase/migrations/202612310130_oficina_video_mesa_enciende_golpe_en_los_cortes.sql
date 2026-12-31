-- 202612310130 · ENCIENDE EL SONIDO DE LOS CORTES (whoosh) EN video_mesa · CC4 · 31-dic · US$ 0
-- ORDEN de Emilio 30-dic (C) · LISTA de interruptores fila 32 (`video.golpe_en_los_cortes`, #1436 publicada) · herramienta del director, grupo (b).
--   El director ve en su hoja «## Sonido de los cortes» con su ficha (qué es, para qué, cómo, resultado, quién lo ejecuta) y decide: whoosh.short,
--   whoosh.long o «no». Con la llave, el papel elegido suena en el segundo 0 del plano que entra en cada corte, en la unión del vigía
--   (`golpeDeLaPieza` en src/lib/oficina/orquestador-video.ts → `mezclaDeLaPieza`), también tras el director (`unir_dirigido` une por el mismo camino).
-- Solo DATO: `limites.video.golpe_en_los_cortes = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Las tomas salen del kit sonoro del cliente; no se llama a ningún modelo.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310130_oficina_video_mesa_enciende_golpe_en_los_cortes_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310130: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310130: video_mesa no tiene limites.video como objeto';
  END IF;
  -- sin los efectos de sonido, nadie lee la llave (el golpe es un efecto del kit)
  IF (SELECT limites->'video'->'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310130: video_mesa no tiene sonido encendido; el golpe de los cortes no sonaría';
  END IF;
  IF (SELECT limites->'video' ? 'golpe_en_los_cortes' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310130: la llave golpe_en_los_cortes ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,golpe_en_los_cortes}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310130: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'golpe_en_los_cortes' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310130: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
