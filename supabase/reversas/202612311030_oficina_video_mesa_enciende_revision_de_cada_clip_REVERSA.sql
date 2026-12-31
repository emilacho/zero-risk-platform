-- REVERSA de 202612311030 · apaga «la revisión de cada clip» en video_mesa: quita `limites.video.revision_de_cada_clip` y los 3 pasos (revisar_cada_clip,
--   cuadros_de_los_repetidos, revisar_los_repetidos); el margen baja 3 × las pasadas y el tope baja 0,90 (la cuenta de la ida, sobre la plantilla sin los 3).
--   version + 1. CC5 · 31-dic
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (sacar 3 pasos corre las posiciones al revés), con la tabla
--   de encargos bloqueada y la condición dentro del UPDATE. También se niega si no hay exactamente una plantilla video_mesa o si la llave no está en true.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612311030 reversa: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'revision_de_cada_clip' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612311030 reversa: la revisión de cada clip no está encendida; nada que apagar';
  END IF;
END $$;

CREATE TEMP TABLE antes_r202612311030 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT coalesce(jsonb_agg(e.p ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE coalesce(e.p->>'clave', '') NOT IN ('revisar_cada_clip', 'cuadros_de_los_repetidos', 'revisar_los_repetidos')),
       limites = jsonb_set(jsonb_set(jsonb_set(t.limites,
                   '{margen}', to_jsonb((t.limites->>'margen')::numeric - 3 * (1 + coalesce((SELECT sum(coalesce((x.p->'vuelve_a'->>'max')::numeric, 0))
                FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS x(p, o)
               WHERE x.o > (SELECT y.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'video')
                 AND (SELECT z.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS z(p, o) WHERE z.p->>'clave' = x.p->'vuelve_a'->>'paso')
                     <= (SELECT y.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'video')), 0)))),
                   '{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric - 2 * 0.45, 4))),
                   '{video}', (t.limites->'video') - 'revision_de_cada_clip'),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612311030 reversa: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y sacar los pasos la correría), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'revision_de_cada_clip' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612311030 reversa: la llave no quedó quitada';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('revisar_cada_clip', 'cuadros_de_los_repetidos', 'revisar_los_repetidos')) > 0 THEN
    RAISE EXCEPTION '202612311030 reversa: quedó un paso de la revisión de cada clip';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) - 3 FROM antes_r202612311030) THEN
    RAISE EXCEPTION '202612311030 reversa: no salieron exactamente 3 pasos';
  END IF;
  IF (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_r202612311030) THEN
    RAISE EXCEPTION '202612311030 reversa: cambiaron las indicaciones';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_r202612311030) THEN
    RAISE EXCEPTION '202612311030 reversa: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
