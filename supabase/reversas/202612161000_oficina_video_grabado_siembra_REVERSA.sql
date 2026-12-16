-- REVERSA de 202612161000 · quita la plantilla video_grabado (apagada).
-- Se niega si existe cualquier encargo de video_grabado (en curso o cerrado: el libro de la oficina no se borra) o si la plantilla está encendida.
BEGIN;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos WHERE familia = 'video_grabado') THEN
    RAISE EXCEPTION 'REVERSA 202612161000: hay encargos de video_grabado; no se quita la plantilla';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' AND activo = true)
     OR EXISTS (SELECT 1 FROM public.oficina_config WHERE 'video_grabado' = ANY(familias_activas)) THEN
    RAISE EXCEPTION 'REVERSA 202612161000: video_grabado está encendida; apagarla antes';
  END IF;
END $$;
DELETE FROM public.oficina_tipos_de_grupo WHERE tipo = 'video_grabado' AND familia = 'video_grabado' AND activo = false;
COMMIT;
NOTIFY pgrst, 'reload schema';
