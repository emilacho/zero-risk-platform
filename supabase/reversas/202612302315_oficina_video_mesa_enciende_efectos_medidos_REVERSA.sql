-- REVERSA de 202612302315 · APAGA el nivel de los efectos por medida: quita `limites.video.efectos_medidos` de video_mesa (vuelve el nivel de antes).
-- Solo esa llave; pasos, indicaciones, `activo` y las demás llaves quedan como están. version + 1. Misma guarda de 0 vivos que la ida.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video}', (g.limites->'video') - 'efectos_medidos'), version = g.version + 1
  WHERE g.familia = 'video_mesa' AND g.limites->'video' ? 'efectos_medidos'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302315 REVERSA: hay encargos vivos de video_mesa o la llave no estaba (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
