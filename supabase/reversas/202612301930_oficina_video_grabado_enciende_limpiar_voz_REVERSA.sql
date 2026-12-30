-- REVERSA de 202612301930 · apaga la llave de la limpieza de voz en video_grabado (quita `limites.video.limpiar_voz`) · version + 1 · CC5 · 30-dic
-- Misma guarda: 0 encargos vivos de video_grabado, dentro del UPDATE. No toca pasos ni otra llave.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video}', (g.limites->'video') - 'limpiar_voz'), version = g.version + 1
  WHERE g.familia = 'video_grabado'
    AND g.limites->'video' ? 'limpiar_voz'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612301930 REVERSA: no hay llave que quitar o hay encargos vivos de video_grabado (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
