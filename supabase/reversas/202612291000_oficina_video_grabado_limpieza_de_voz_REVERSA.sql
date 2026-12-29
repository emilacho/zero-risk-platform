-- REVERSA 202612291000 · saca la limpieza de voz de video_grabado · CC5 · 29-dic · US$ 0
-- Quita SOLO el paso `limpieza_de_voz` (el que metió la ida) y deja todo lo demás igual. version + 1.
-- Misma guarda que la ida: quitar un paso también corre los lugares, así que se niega con CUALQUIER encargo vivo de video_grabado
--   (también el que espera al dueño), con la tabla de encargos bloqueada hasta el COMMIT y la guarda dentro del mismo UPDATE.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'REVERSA 202612291000: no hay exactamente una plantilla video_grabado';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND p->>'funcion' = 'limpieza_de_voz') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'REVERSA 202612291000: video_grabado no tiene exactamente un paso de limpieza de voz; no es lo que dejó la ida';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET pasos = (
    SELECT jsonb_agg(p ORDER BY i)
    FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, i)
    WHERE p->>'funcion' IS DISTINCT FROM 'limpieza_de_voz'
  ), version = g.version + 1
  WHERE g.familia = 'video_grabado'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'REVERSA 202612291000: hay encargos vivos de video_grabado (también los que esperan al dueño); esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_grabado' AND (p->>'clave' = 'limpieza_de_voz' OR p->>'funcion' = 'limpieza_de_voz')) THEN
    RAISE EXCEPTION 'REVERSA 202612291000: video_grabado sigue con la limpieza de voz';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
