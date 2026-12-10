-- REVERSA de 202612102000 · E2 · LOS SUBTÍTULOS LOS CORRIGE EL AGENTE · CC4
-- Quita los pasos `subtitular` y `componer_subtitulos`, la llave `limites.video.subtitulado`, las 2 reglas que la ida sumó a la indicación de `video-editor`
-- (si no le queda ninguna, quita la llave), y baja el margen lo mismo que la ida lo subió
-- (2 × los `vuelve_a.max` de los pasos posteriores al que une que vuelven a uno anterior o igual). version + 1. Lo demás no se toca.
-- Se niega con encargos vivos (salvo los parados esperando al dueño; un video esperando sus subtítulos quedaría sin su paso), si no hay exactamente una
--   plantilla video_mesa, si el subtitulado no está encendido, si no hay exactamente un paso de cada uno o si no están juntos justo después del paso que une.
BEGIN;

DO $$
DECLARE
  orden text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612102000 REVERSA: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612102000 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'subtitulado' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612102000 REVERSA: el subtitulado no está encendido';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'subtitular') IS DISTINCT FROM 1
     OR (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'componer_subtitulos') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612102000 REVERSA: no hay exactamente un paso subtitular y uno componer_subtitulos';
  END IF;
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',unir_dirigido,subtitular,componer_subtitulos,') = 0 AND (strpos(orden, ',unir_dirigido,') > 0 OR strpos(orden, ',video,subtitular,componer_subtitulos,') = 0) THEN
    RAISE EXCEPTION '202612102000 REVERSA: los pasos del subtitulado ya no están justo después del paso que une: %', orden;
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612102000 REVERSA: el margen de video_mesa no es un número; no se toca';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(coalesce(g.indicaciones->'video-editor', '[]'::jsonb)) r
       WHERE g.familia = 'video_mesa' AND r IN (SELECT jsonb_array_elements($ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb))) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION '202612102000 REVERSA: la indicación del subtitulado no está entera (2 reglas)';
  END IF;
END $$;

CREATE TEMP TABLE antes_202612102000_rev ON COMMIT DROP AS
  SELECT limites->'video' AS video, (limites->>'margen')::numeric AS margen, jsonb_array_length(pasos) AS n_pasos, coalesce(indicaciones, '{}'::jsonb) AS indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

CREATE TEMP TABLE cuenta_202612102000_rev ON COMMIT DROP AS
WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), ancla AS (
  SELECT max(o) AS o FROM ord WHERE p->>'clave' IN ('video', 'unir_dirigido')
)
-- la misma cuenta que la ida: los pasos posteriores (después de los 2 del subtitulado) que vuelven a uno anterior o igual al que une
SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
  FROM ord a, ancla
 WHERE a.o > ancla.o AND a.p->>'clave' NOT IN ('subtitular', 'componer_subtitulos') AND a.p ? 'vuelve_a'
   AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o <= ancla.o);

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), quedan AS (
  -- las reglas de video-editor que NO son las del subtitulado, en su orden
  SELECT coalesce(jsonb_agg(z.r ORDER BY z.o), '[]'::jsonb) AS reglas
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(coalesce(g.indicaciones->'video-editor', '[]'::jsonb)) WITH ORDINALITY z(r, o)
   WHERE g.familia = 'video_mesa' AND z.r NOT IN (SELECT jsonb_array_elements($ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb))
), sin AS (
  SELECT jsonb_agg(z.p ORDER BY z.o) AS pasos
    FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
   WHERE z.p->>'clave' NOT IN ('subtitular', 'componer_subtitulos')
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = sin.pasos,
       indicaciones = CASE WHEN jsonb_array_length(quedan.reglas) = 0 THEN coalesce(t.indicaciones, '{}'::jsonb) - 'video-editor'
                           ELSE coalesce(t.indicaciones, '{}'::jsonb) || jsonb_build_object('video-editor', quedan.reglas) END,
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') - 'subtitulado',
         'margen', (t.limites->>'margen')::numeric - 2 * c.n),
       version = t.version + 1
  FROM sin, quedan, cuenta_202612102000_rev c
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video - 'subtitulado' FROM antes_202612102000_rev) THEN
    RAISE EXCEPTION '202612102000 REVERSA: limites.video cambió en algo más que subtitulado; no se aplica';
  END IF;
  IF (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT a.margen - 2 * c.n FROM antes_202612102000_rev a, cuenta_202612102000_rev c) THEN
    RAISE EXCEPTION '202612102000 REVERSA: el margen no bajó lo contado; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT n_pasos - 2 FROM antes_202612102000_rev) THEN
    RAISE EXCEPTION '202612102000 REVERSA: no quedaron exactamente 2 pasos menos';
  END IF;
  IF (SELECT indicaciones - 'video-editor' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones - 'video-editor' FROM antes_202612102000_rev) THEN
    RAISE EXCEPTION '202612102000 REVERSA: cambiaron las indicaciones de otros agentes; no se aplica';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(coalesce(g.indicaciones->'video-editor', '[]'::jsonb)) r
              WHERE g.familia = 'video_mesa' AND r IN (SELECT jsonb_array_elements($ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb))) THEN
    RAISE EXCEPTION '202612102000 REVERSA: quedó una regla de la indicación del subtitulado';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('subtitular', 'componer_subtitulos')) THEN
    RAISE EXCEPTION '202612102000 REVERSA: quedó un paso del subtitulado';
  END IF;
END $$;

COMMIT;
