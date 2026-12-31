-- REVERSA de 202612310930 · apaga la crítica dura en video_mesa (quita `limites.video.critica_dura`) · version + 1 · CC1 · 31-dic
-- Misma guarda: 0 encargos vivos de video_mesa, dentro del UPDATE. No toca pasos ni otra llave.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video}', (g.limites->'video') - 'critica_dura'), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND g.limites->'video' ? 'critica_dura'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310930 REVERSA: no hay llave que quitar o hay encargos vivos de video_mesa (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
