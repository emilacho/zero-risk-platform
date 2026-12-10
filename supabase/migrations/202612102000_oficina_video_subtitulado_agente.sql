-- 202612102000 · E2 · LOS SUBTÍTULOS LOS CORRIGE EL AGENTE · CC4 · encargo de Lenovo 10-dic 17:32Z (firma de Emilio: «todo lo hace el sistema para cualquier cliente»)
-- Lo mismo que hace el código (`conSubtitulado`, src/lib/oficina/video/subtitulado.ts), sobre `video_mesa`:
--   · `limites.video.subtitulado = true`: cuando la pieza lleva subtítulos, el paso que une los clips oye la voz y NO rinde; deja el borrador del oído.
--   · dos pasos JUSTO DESPUÉS del último paso que une (`unir_dirigido` con el director; si no, `video`), solo si el video quedó esperando sus subtítulos
--     (`video.por_subtitular = true`):
--       `subtitular` (agente `video-editor`, tope US$ 0,5 por turno, contrato `subtitulado.v1`): corrige las palabras con la Locución y las palabras de la marca;
--       `componer_subtitulos` (paso `video`, tope 0): valida lo del agente contra el oído y rinde con esas palabras (los clips no se pagan otra vez).
--   · el margen sube lo que los 2 pasos pueden repetirse: 2 × la suma de los `vuelve_a.max` de los pasos POSTERIORES que vuelven a uno anterior o igual al que une.
--   · la indicación de la sala para `video-editor` (2 reglas: `guia` y `codigo:salida`), SUMADA a las que ya tenga (no se pisan): sin ella la plantilla no valida.
-- No toca los demás pasos, ni los topes del encargo, ni las indicaciones de otros agentes, ni las demás llaves de límites. version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si no hay exactamente un paso `video`,
--   si ya existen los pasos, la llave `limites.video.subtitulado` o las reglas de la indicación, o si el margen no es un número.
-- Reversa: reversas/202612102000_oficina_video_subtitulado_agente_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612102000: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612102000: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'video') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612102000: video_mesa no tiene exactamente un paso video; no se sabe dónde van los subtítulos';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('subtitular', 'componer_subtitulos')) THEN
    RAISE EXCEPTION '202612102000: los pasos del subtitulado ya existen; no se pisan';
  END IF;
  IF (SELECT coalesce(limites->'video' ? 'subtitulado', false) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612102000: limites.video.subtitulado ya existe; no se pisa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612102000: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612102000: el margen de video_mesa no es un número; no se toca';
  END IF;
  -- el tope del agente es por segundo (🟡 de CC6 21:01Z): sin el largo máximo no hay tope
  IF (SELECT jsonb_typeof(limites->'video'->'segundos_max') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT (limites->'video'->>'segundos_max')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') <= 0 THEN
    RAISE EXCEPTION '202612102000: video_mesa no tiene limites.video.segundos_max; el tope del subtitulado es por segundo';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(coalesce(g.indicaciones->'video-editor', '[]'::jsonb)) r
              WHERE g.familia = 'video_mesa' AND r IN (SELECT jsonb_array_elements($ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb))) THEN
    RAISE EXCEPTION '202612102000: la indicación del subtitulado ya está; no se pisa';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo `subtitulado`, limites.video quede idéntico, y que el margen suba exactamente lo contado
CREATE TEMP TABLE antes_202612102000 ON COMMIT DROP AS
  SELECT limites->'video' AS video, (limites->>'margen')::numeric AS margen, jsonb_array_length(pasos) AS n_pasos, coalesce(indicaciones, '{}'::jsonb) AS indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

CREATE TEMP TABLE cuenta_202612102000 ON COMMIT DROP AS
WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), ancla AS (
  -- el ÚLTIMO paso que une: `unir_dirigido` con el director, si no `video`
  SELECT max(o) AS o FROM ord WHERE p->>'clave' IN ('video', 'unir_dirigido')
)
-- cada paso posterior que vuelve a uno anterior o igual al que une repite los 2 pasos
SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n, (SELECT o FROM ancla) AS ancla
  FROM ord a, ancla
 WHERE a.o > ancla.o AND a.p ? 'vuelve_a'
   AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o <= ancla.o);

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), nuevos AS (
  SELECT jsonb_agg(x.p ORDER BY x.o) AS pasos
    FROM (
      SELECT ord.p, ord.o::numeric AS o FROM ord
      UNION ALL
      SELECT $paso${"clave":"subtitular","tipo":"agente","quien":"video-editor","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_subtitular","igual":true},"entrada":["video","guion"],"salida_artefacto":"subtitulado","tope_usd":0.25,"tope_usd_por_segundo":0.02,"salida":{"esquema":"subtitulado.v1","reintento_formato":1}}$paso$::jsonb, c.ancla + 0.3 FROM cuenta_202612102000 c
      UNION ALL
      SELECT $paso${"clave":"componer_subtitulos","tipo":"codigo","quien":"sala","funcion":"video","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_subtitular","igual":true},"entrada":["video","subtitulado"],"salida_artefacto":"video","tope_usd":0}$paso$::jsonb, c.ancla + 0.6 FROM cuenta_202612102000 c
    ) x
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       indicaciones = coalesce(t.indicaciones, '{}'::jsonb) || jsonb_build_object('video-editor', coalesce(t.indicaciones->'video-editor', '[]'::jsonb) || $ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb),
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') || '{"subtitulado": true}'::jsonb,
         'margen', (t.limites->>'margen')::numeric + 2 * c.n),
       version = t.version + 1
  FROM nuevos, cuenta_202612102000 c
 WHERE t.familia = 'video_mesa';

DO $$
DECLARE
  orden text;
BEGIN
  IF (SELECT limites->'video'->'subtitulado' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612102000: el subtitulado no quedó encendido';
  END IF;
  IF (SELECT (limites->'video') - 'subtitulado' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video FROM antes_202612102000) THEN
    RAISE EXCEPTION '202612102000: limites.video cambió en algo más que subtitulado; no se aplica';
  END IF;
  IF (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT a.margen + 2 * c.n FROM antes_202612102000 a, cuenta_202612102000 c) THEN
    RAISE EXCEPTION '202612102000: el margen no subió lo contado; no se aplica';
  END IF;
  IF (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM
     (SELECT a.indicaciones || jsonb_build_object('video-editor', coalesce(a.indicaciones->'video-editor', '[]'::jsonb) || $ind$[{"regla":"Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.","aplica":"guia"},{"regla":"Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.","aplica":"codigo:salida"}]$ind$::jsonb) FROM antes_202612102000 a) THEN
    RAISE EXCEPTION '202612102000: las indicaciones cambiaron en algo más que las 2 reglas de video-editor; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT n_pasos + 2 FROM antes_202612102000) THEN
    RAISE EXCEPTION '202612102000: no quedaron exactamente 2 pasos más';
  END IF;
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',unir_dirigido,subtitular,componer_subtitulos,') = 0 AND (strpos(orden, ',unir_dirigido,') > 0 OR strpos(orden, ',video,subtitular,componer_subtitulos,') = 0) THEN
    RAISE EXCEPTION '202612102000: los pasos del subtitulado no quedaron justo después del paso que une: %', orden;
  END IF;
END $$;

COMMIT;
