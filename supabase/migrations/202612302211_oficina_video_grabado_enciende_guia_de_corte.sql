-- 202612302211 · ENCIENDE LA GUÍA DE CORTE (fila 24 de la LISTA · S4-14 (3) #1426) EN VIDEO_GRABADO · CC5 · 30-dic · US$ 0
-- LISTA de interruptores aprobada por Lenovo (30-dic 21:08Z), grupo (a): arreglos que no gastan. Reparto de CC7 (21:05Z): CC5 escribe la migración
--   y su prueba en seco con la fila viva; certifica otro CC; CC7 aplica de a una con la guarda de 0 vivos y la salud 5 min antes y después.
-- Qué cambia al encender: el editor (`montar`) recibe la guía de corte con los silencios medidos de su material (guía, no regla: él decide).
-- Solo DATO: `limites.video.guia_de_corte = true` en la fila de video_grabado. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno (no llama a ningún modelo nuevo ni a ningún servicio).
-- GUARDA: 0 encargos vivos de video_grabado, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación y la aplicación de CC7. Reversa: supabase/reversas/202612302211_oficina_video_grabado_enciende_guia_de_corte_REVERSA.sql
-- Prueba en seco con la fila viva: cc5-encender-reglas-y-guia-con-la-viva.test.ts · la forma de este SQL: cc5-encender-arreglos-migraciones.test.ts
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302211: no hay exactamente una plantilla video_grabado';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302211: video_grabado no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video'->'guia_de_corte' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') = 'true'::jsonb THEN
    RAISE EXCEPTION '202612302211: la llave ya está encendida; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,guia_de_corte}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_grabado'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302211: hay encargos vivos de video_grabado; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'guia_de_corte' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302211: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
