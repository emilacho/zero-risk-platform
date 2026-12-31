-- REVERSA de 202612302310 · APAGA el cuadro exacto: quita `limites.video.cuadro_exacto` de video_mesa y video_grabado (vuelve el corte de antes).
-- Solo esa llave; pasos, indicaciones, `activo` y las demás llaves quedan como están. version + 1. Misma guarda de 0 vivos que la ida.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado') FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video}', (g.limites->'video') - 'cuadro_exacto'), version = g.version + 1
  WHERE g.familia IN ('video_mesa', 'video_grabado') AND g.limites->'video' ? 'cuadro_exacto'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ('video_mesa', 'video_grabado'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN
    RAISE EXCEPTION '202612302310 REVERSA: hay encargos vivos de video o la llave no estaba en las dos (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
