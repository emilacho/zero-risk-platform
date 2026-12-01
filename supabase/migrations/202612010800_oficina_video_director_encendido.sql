-- 202612010800 · M14 · PRENDER EL DIRECTOR ESCENA POR ESCENA · CC1 · OK de Emilio (Lenovo 01-dic 07:19Z: «prender el director», con la migración 202611302200 ya aplicada)
-- Lo mismo que hace el código (`conDirectorEncendido`, src/lib/oficina/video/director.ts), sobre `video_mesa`:
--   · `limites.video.director = true`: el paso `video` deja los clips sueltos, los mira el director y los une `unir_dirigido`.
--   · `dirigir_planos` con tope 1,5: UNA llamada de Opus (razonamiento al máximo) con hasta 20 imágenes; el tope también corta la corrida.
--   · `unir_dirigido` con EL MISMO tope que `video` (su `tope_usd` y su `tope_usd_por_segundo`): el peor caso es rehacer todos los planos, una vez.
--   · el tope del encargo sube lo mismo: + 1,5 + el `tope_usd` de video en lo fijo, y + el `tope_usd_por_segundo` de video en `tope_encargo_usd_por_segundo`.
--   · el margen sube 3 por pasada: la primera + cada vuelta que vuelve a un paso ANTES de `video`, a su máximo.
--   · `reserva_por_pieza_usd` sube 4,2 (lo esperado, no el peor caso) si la plantilla la trae.
-- No toca los demás pasos, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si el director no está cableado justo después
--   de `video` (falta 202611302200), si ya está encendido, si sus 2 topes no están en 0, si `video` tiene tope por plano o si las 2 cifras por segundo no son
--   objetos con las mismas resoluciones.
-- Reversa: reversas/202612010800_oficina_video_director_encendido_REVERSA.sql
BEGIN;

DO $$
DECLARE
  orden text;
  v jsonb;
  pe jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612010800: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612010800: no hay exactamente una plantilla video_mesa';
  END IF;
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',video,cuadros_de_los_clips,dirigir_planos,unir_dirigido,') = 0 THEN
    RAISE EXCEPTION '202612010800: el director no está cableado justo después de video (falta 202611302200); no se toca: %', orden;
  END IF;
  IF (SELECT limites->'video' ? 'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612010800: limites.video.director ya existe; no se pisa';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p
       WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('dirigir_planos', 'unir_dirigido') AND (p->'tope_usd' IS DISTINCT FROM '0'::jsonb OR p ? 'tope_usd_por_segundo' OR p ? 'tope_usd_por_plano')) THEN
    RAISE EXCEPTION '202612010800: los topes del director no están en 0 (alguien los cambió); no se pisan';
  END IF;
  SELECT p INTO v FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'video';
  SELECT limites->'tope_encargo_usd_por_segundo' INTO pe FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';
  IF v ? 'tope_usd_por_plano' THEN
    RAISE EXCEPTION '202612010800: video tiene tope por plano; esta migración no lo suma';
  END IF;
  IF jsonb_typeof(v->'tope_usd') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612010800: video no tiene un tope_usd numérico';
  END IF;
  IF jsonb_typeof(v->'tope_usd_por_segundo') IS DISTINCT FROM 'object' OR jsonb_typeof(pe) IS DISTINCT FROM 'object'
     OR (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(v->'tope_usd_por_segundo') k) IS DISTINCT FROM (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(pe) k)
     OR EXISTS (SELECT 1 FROM jsonb_each(v->'tope_usd_por_segundo') x WHERE jsonb_typeof(x.value) <> 'number')
     OR EXISTS (SELECT 1 FROM jsonb_each(pe) x WHERE jsonb_typeof(x.value) <> 'number') THEN
    RAISE EXCEPTION '202612010800: el tope por segundo de video y el del encargo no son cifras por las mismas resoluciones; no se suman';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT jsonb_typeof(limites->'tope_encargo_usd') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612010800: el margen o el tope del encargo de video_mesa no son números; no se toca';
  END IF;
END $$;

WITH g AS (
  SELECT familia, pasos, limites FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), vid AS (
  SELECT p, o FROM ord WHERE p->>'clave' = 'video'
), pasadas AS (
  SELECT 1 + coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
    FROM ord a, vid
   WHERE a.o > vid.o AND a.p ? 'vuelve_a'
     AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o <= vid.o)
), nuevos AS (
  SELECT jsonb_agg(
           CASE ord.p->>'clave'
             WHEN 'dirigir_planos' THEN jsonb_set(ord.p, '{tope_usd}', '1.5'::jsonb)
             WHEN 'unir_dirigido' THEN jsonb_set(jsonb_set(ord.p, '{tope_usd}', vid.p->'tope_usd'), '{tope_usd_por_segundo}', vid.p->'tope_usd_por_segundo', true)
             ELSE ord.p
           END ORDER BY ord.o) AS pasos
    FROM ord, vid
), por_segundo AS (
  SELECT jsonb_object_agg(e.key, round((e.value::text)::numeric + (vid.p->'tope_usd_por_segundo'->>e.key)::numeric, 4)) AS cifra
    FROM g, vid, jsonb_each(g.limites->'tope_encargo_usd_por_segundo') e
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = (
         t.limites
         || jsonb_build_object(
              'video', (t.limites->'video') || '{"director": true}'::jsonb,
              'margen', (t.limites->>'margen')::numeric + 3 * pasadas.n,
              'tope_encargo_usd', round((t.limites->>'tope_encargo_usd')::numeric + 1.5 + (vid.p->>'tope_usd')::numeric, 4),
              'tope_encargo_usd_por_segundo', por_segundo.cifra)
         || CASE WHEN jsonb_typeof(t.limites->'reserva_por_pieza_usd') = 'number'
                 THEN jsonb_build_object('reserva_por_pieza_usd', round((t.limites->>'reserva_por_pieza_usd')::numeric + 4.2, 4))
                 ELSE '{}'::jsonb END
       ),
       version = t.version + 1
  FROM nuevos, pasadas, vid, por_segundo
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video'->'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612010800: el director no quedó encendido';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p, jsonb_array_elements(g.pasos) v
       WHERE g.familia = 'video_mesa' AND p->>'clave' = 'unir_dirigido' AND v->>'clave' = 'video'
         AND p->'tope_usd' = v->'tope_usd' AND p->'tope_usd_por_segundo' = v->'tope_usd_por_segundo') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612010800: unir_dirigido no quedó con el mismo tope que video';
  END IF;
  IF (SELECT p->'tope_usd' FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'dirigir_planos') IS DISTINCT FROM '1.5'::jsonb THEN
    RAISE EXCEPTION '202612010800: dirigir_planos no quedó con su tope';
  END IF;
END $$;

COMMIT;
