-- REVERSA de 202612310900 · apaga «cada efecto en su cuadro, mirando el video armado» en video_mesa: quita `limites.video.efectos_mirando`, los 5 pasos
--   tiras_de_efectos, colocar_efectos_1, colocar_efectos_2, colocar_efectos_3, poner_efectos y las 2 reglas de la colocación de creative-director-mesa; el margen vuelve a subir 5. version + 1. CC5 · 31-dic
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (sacar 5 pasos corre las posiciones al revés), con la tabla
--   de encargos bloqueada y la condición dentro del UPDATE. También se niega si no hay exactamente una plantilla video_mesa o si la llave no está en true.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310900 reversa: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'efectos_mirando' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310900 reversa: efectos_mirando no está encendido; nada que apagar';
  END IF;
END $$;

CREATE TEMP TABLE antes_r202612310900 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT coalesce(jsonb_agg(e.p ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE coalesce(e.p->>'clave', '') NOT IN ('tiras_de_efectos', 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', 'poner_efectos')),
       indicaciones = jsonb_set(t.indicaciones, '{creative-director-mesa}', (SELECT coalesce(jsonb_agg(r.x ORDER BY r.o), '[]'::jsonb) FROM jsonb_array_elements(t.indicaciones->'creative-director-mesa') WITH ORDINALITY AS r(x, o) WHERE coalesce(r.x->>'regla', '') NOT IN ('Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.', 'Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.'))),
       limites = jsonb_set(jsonb_set(t.limites, '{margen}', to_jsonb((t.limites->>'margen')::numeric + 5)), '{video}', (t.limites->'video') - 'efectos_mirando'),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310900 reversa: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y sacar los pasos la correría), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'efectos_mirando' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310900 reversa: la llave no quedó quitada';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('tiras_de_efectos', 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', 'poner_efectos')) > 0 THEN
    RAISE EXCEPTION '202612310900 reversa: quedó un paso de los efectos mirando';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.indicaciones->'creative-director-mesa') r WHERE g.familia = 'video_mesa' AND r->>'regla' IN ('Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.', 'Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.')) > 0 THEN
    RAISE EXCEPTION '202612310900 reversa: quedó una regla de la colocación';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) - 5 FROM antes_r202612310900) THEN
    RAISE EXCEPTION '202612310900 reversa: no salieron exactamente 5 pasos';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_r202612310900) THEN
    RAISE EXCEPTION '202612310900 reversa: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
