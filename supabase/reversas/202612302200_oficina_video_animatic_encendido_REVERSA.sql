-- REVERSA de 202612302200 · apaga el animatic: quita `limites.video.animatic` y los pasos `animatic_sonido` y `animatic`. version + 1.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (sacar 2 pasos corre las posiciones al revés),
--   con la tabla de encargos bloqueada y la condición dentro del UPDATE. También se niega si no hay exactamente una plantilla video_mesa o si el animatic no está encendido.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302200 reversa: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'animatic' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302200 reversa: el animatic no está encendido; nada que apagar';
  END IF;
END $$;

CREATE TEMP TABLE antes_r202612302200 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT coalesce(jsonb_agg(e.p ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE coalesce(e.p->>'funcion', '') NOT IN ('animatic', 'animatic_sonido')),
       limites = jsonb_set(t.limites, '{video}', (t.limites->'video') - 'animatic'),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302200 reversa: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'animatic' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612302200 reversa: el animatic no quedó apagado';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' IN ('animatic', 'animatic_sonido')) > 0 THEN
    RAISE EXCEPTION '202612302200 reversa: quedó un paso del animatic';
  END IF;
  IF (SELECT limites FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'animatic') FROM antes_r202612302200)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_r202612302200) THEN
    RAISE EXCEPTION '202612302200 reversa: cambió algo más que el animatic';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_r202612302200) THEN
    RAISE EXCEPTION '202612302200 reversa: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
