-- 202612311030 · LISTA de interruptores, fila 21 · ENCIENDE «LA REVISIÓN DE CADA CLIP APENAS SALE» (M8, #1395 de CC5) en video_mesa · CC5 · Lenovo 31-dic 10:10Z ·
--   ESCRITA, NO APLICADA. **GASTA**: NO APLICAR sin el «dale» de Emilio.
-- Encargo: raw/tasks/2026-12-30-ORDEN-EMILIO-a-CC1-CC7-encender-construir-lo-que-falta.md (B) · LISTA: raw/evidencia/2026-12-30-interruptores/LISTA.md
-- Lo mismo que hace la gemela en código (`conRevisionDeCadaClip(pl)`, src/lib/oficina/video/cada-clip.ts) sobre la plantilla viva:
--   · `revisar_cada_clip` (la mirada del video, marketing_video_optimization_specialist, con visión: una llamada por ronda, un veredicto por clip
--     pasa / volver_a_generar / revision_humana) justo DESPUÉS de `cuadros_de_los_clips`;
--   · `cuadros_de_los_repetidos` (código, US$ 0) y `revisar_los_repetidos` (la segunda ronda, solo de los clips que se volvieron a generar) justo
--     DESPUÉS de `unir_dirigido`. Ninguna vuelta nueva: la repetición la hace el `unir_dirigido` que ya existe, 1 vez por clip;
--   · `limites.margen` + 3 × las pasadas que pueden repetirlos (1 + las vueltas de después de `video` que vuelven a antes de él; hoy 1 + 1 + 6 = 8 → + 24);
--   · `limites.tope_encargo_usd` + 2 × 0,45 (las 2 rondas) y `limites.video.revision_de_cada_clip = true`. No toca las indicaciones.
-- Gasto: cada ronda es una llamada con hasta 20 imágenes, con tope US$ 0,45 (estimado ~0,15; regla de Emilio: tope = 2–3× lo estimado): como mucho
--   US$ 0,90 por pasada. Un clip que se vuelve a generar se paga por el MISMO camino que hoy el «rehacer» del director (`unir_dirigido`, su tope por
--   segundo y lo que le queda al encargo; si no cabe, se une lo que hay): 1 repetición por clip como máximo, nunca corta a medias.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (el motor guarda la posición del encargo por número y
--   relee la plantilla viva en cada vuelta: 3 pasos nuevos lo correrían; molde de 202611201500, del animatic y de la fila 19). La tabla de encargos
--   queda bloqueada hasta el COMMIT y la condición va DENTRO del UPDATE. También se niega si no hay exactamente una plantilla video_mesa, si
--   `limites.video` no es un objeto, si la llave ya existe, si ya hay alguno de los 3 pasos, si el director no está encendido o no está cableado
--   (`cuadros_de_los_clips` → `dirigir_planos` → `unir_dirigido`, seguidos y uno de cada uno), si no hay exactamente un paso `video`, o si el margen o
--   el tope no son números.
-- Reversa: reversas/202612311030_oficina_video_mesa_enciende_revision_de_cada_clip_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612311030: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612311030: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'revision_de_cada_clip' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612311030: limites.video.revision_de_cada_clip ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('revisar_cada_clip', 'cuadros_de_los_repetidos', 'revisar_los_repetidos')) > 0 THEN
    RAISE EXCEPTION '202612311030: ya hay un paso de la revisión de cada clip; no se repite';
  END IF;
  IF (SELECT limites->'video'->'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612311030: el director no está encendido: la revisión repite con su unir_dirigido';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('video', 'cuadros_de_los_clips', 'dirigir_planos', 'unir_dirigido')) IS DISTINCT FROM 4
     OR (SELECT count(DISTINCT p->>'clave') FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('video', 'cuadros_de_los_clips', 'dirigir_planos', 'unir_dirigido')) IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION '202612311030: no hay exactamente un video, un cuadros_de_los_clips, un dirigir_planos y un unir_dirigido';
  END IF;
  IF (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'dirigir_planos') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'cuadros_de_los_clips') + 1
     OR (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'unir_dirigido') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'cuadros_de_los_clips') + 2
     OR (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'video') >= (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'cuadros_de_los_clips') THEN
    RAISE EXCEPTION '202612311030: el director no está cableado (video, … cuadros_de_los_clips → dirigir_planos → unir_dirigido seguidos)';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' OR (SELECT jsonb_typeof(limites->'tope_encargo_usd') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612311030: limites.margen o limites.tope_encargo_usd no son números';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 3 pasos, el margen, el tope y la llave, todo quede idéntico
CREATE TEMP TABLE antes_202612311030 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los 3 pasos, IGUALES a pasosDeLaRevisionDeCadaClip() del código (la prueba lo compara)
DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT '{"clave": "revisar_cada_clip", "tipo": "agente", "quien": "marketing_video_optimization_specialist", "condicion": {"tipo": "si_artefacto", "artefacto": "cuadros_de_los_clips", "campo": "hay_cuadros", "igual": true}, "entrada": ["cuadros_de_los_clips", "guion"], "salida_artefacto": "revision_clips", "salida": {"esquema": "revision_clips.v1", "reintento_formato": 1}, "tope_usd": 0.45}'::jsonb,
                  e.o * 10 + 5 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_de_los_clips'
           UNION ALL
           SELECT '{"clave": "cuadros_de_los_repetidos", "tipo": "codigo", "quien": "sala", "funcion": "cuadros_de_los_repetidos", "condicion": {"tipo": "si_artefacto", "artefacto": "revision_clips", "campo": "hay_repetidos", "igual": true}, "entrada": ["video", "revision_clips"], "salida_artefacto": "cuadros_de_los_repetidos", "tope_usd": 0}'::jsonb,
                  e.o * 10 + 3 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'unir_dirigido'
           UNION ALL
           SELECT '{"clave": "revisar_los_repetidos", "tipo": "agente", "quien": "marketing_video_optimization_specialist", "condicion": {"tipo": "si_artefacto", "artefacto": "cuadros_de_los_repetidos", "campo": "hay_cuadros", "igual": true}, "entrada": ["cuadros_de_los_repetidos", "guion"], "salida_artefacto": "revision_de_los_repetidos", "salida": {"esquema": "revision_clips.v1", "reintento_formato": 1}, "tope_usd": 0.45}'::jsonb,
                  e.o * 10 + 6 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'unir_dirigido'
         ) x),
       limites = jsonb_set(jsonb_set(jsonb_set(t.limites,
                   '{margen}', to_jsonb((t.limites->>'margen')::numeric + 3 * (1 + coalesce((SELECT sum(coalesce((x.p->'vuelve_a'->>'max')::numeric, 0))
                FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS x(p, o)
               WHERE x.o > (SELECT y.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'video')
                 AND (SELECT z.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS z(p, o) WHERE z.p->>'clave' = x.p->'vuelve_a'->>'paso')
                     <= (SELECT y.o FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'video')), 0)))),
                   '{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric + 2 * 0.45, 4))),
                   '{video}', (t.limites->'video') || '{"revision_de_cada_clip": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612311030: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'revision_de_cada_clip' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612311030: la llave no quedó en true (booleano)';
  END IF;
  IF (SELECT (limites - 'margen' - 'tope_encargo_usd') || jsonb_build_object('video', (limites->'video') - 'revision_de_cada_clip') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')
     IS DISTINCT FROM (SELECT (limites - 'margen' - 'tope_encargo_usd') FROM antes_202612311030) THEN
    RAISE EXCEPTION '202612311030: limites cambió en algo más que el margen, el tope y video.revision_de_cada_clip; no se aplica';
  END IF;
  IF (SELECT (limites->>'tope_encargo_usd')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT round((limites->>'tope_encargo_usd')::numeric + 0.9, 4) FROM antes_202612311030)
     OR (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') <= (SELECT (limites->>'margen')::numeric FROM antes_202612311030)
     OR mod((SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') - (SELECT (limites->>'margen')::numeric FROM antes_202612311030), 3) <> 0 THEN
    RAISE EXCEPTION '202612311030: el tope no subió exactamente 0,90 o el margen no subió en un múltiplo de 3';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND coalesce(x.p->>'clave', '') NOT IN ('revisar_cada_clip', 'cuadros_de_los_repetidos', 'revisar_los_repetidos')) IS DISTINCT FROM (SELECT pasos FROM antes_202612311030)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202612311030) THEN
    RAISE EXCEPTION '202612311030: cambiaron los demás pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 3 FROM antes_202612311030) THEN
    RAISE EXCEPTION '202612311030: no quedaron exactamente 3 pasos nuevos';
  END IF;
  IF (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'revisar_cada_clip') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'cuadros_de_los_clips') + 1
     OR (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'cuadros_de_los_repetidos') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'unir_dirigido') + 1
     OR (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'revisar_los_repetidos') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'unir_dirigido') + 2 THEN
    RAISE EXCEPTION '202612311030: los 3 pasos no quedaron en su sitio (revisar_cada_clip tras los cuadros; cuadros_de_los_repetidos y revisar_los_repetidos tras unir_dirigido)';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612311030) THEN
    RAISE EXCEPTION '202612311030: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
