-- 202612302212 · ENCIENDE LOS BLOQUES EN LA REVISIÓN (fila 22 de la LISTA · M8 #1395) EN VIDEO_MESA · CC5 · 30-dic · US$ 0
-- LISTA de interruptores aprobada por Lenovo (30-dic 21:08Z), grupo (a): arreglos que no gastan. Reparto de CC7 (21:05Z): CC5 escribe la migración
--   y su prueba en seco con la fila viva; certifica otro CC; CC7 aplica de a una con la guarda de 0 vivos y la salud 5 min antes y después.
-- Qué cambia al encender: la «## Estructura» que ya escribe la mesa viaja con los cuadros (`cuadros_video`) a la mirada del video terminado, que dice bloque por bloque
--   si se cumple en su tiempo; uno que no se cumple devuelve el video a la mesa (la vuelta que ya existe).
-- Solo DATO: `limites.video.bloques_en_la_revision = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno (no llama a ningún modelo nuevo ni a ningún servicio).
-- GUARDA: 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación y la aplicación de CC7. Reversa: supabase/reversas/202612302212_oficina_video_mesa_enciende_bloques_en_la_revision_REVERSA.sql
-- Prueba en seco con la fila viva: cc5-encender-bloques-con-la-viva.test.ts · la forma de este SQL: cc5-encender-arreglos-migraciones.test.ts
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302212: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302212: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video'->'bloques_en_la_revision' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') = 'true'::jsonb THEN
    RAISE EXCEPTION '202612302212: la llave ya está encendida; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,bloques_en_la_revision}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302212: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'bloques_en_la_revision' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302212: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
