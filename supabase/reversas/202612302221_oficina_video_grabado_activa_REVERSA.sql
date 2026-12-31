-- REVERSA de 202612302221 · apaga video_grabado: `activo = false` y fuera de familias_activas · version + 1 · CC5 · 30-dic
-- No toca pasos ni límites (la alineación tiene su propia reversa). GUARDA: 0 encargos vivos de video_grabado, dentro del UPDATE.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;
SELECT 1 FROM public.oficina_config WHERE id = 1 FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET activo = false, version = g.version + 1
  WHERE g.familia = 'video_grabado' AND g.activo = true
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'REVERSA 202612302221: hay encargos vivos de video_grabado o no estaba encendida (filas cambiadas: %)', n;
  END IF;
  UPDATE public.oficina_config c
  SET familias_activas = array_remove(c.familias_activas, 'video_grabado'), actualizado_en = now()
  WHERE c.id = 1 AND 'video_grabado' = ANY(c.familias_activas);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'REVERSA 202612302221: video_grabado no estaba en familias_activas (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
