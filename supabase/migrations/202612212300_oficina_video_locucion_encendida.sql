-- 202612212300 · M5 parte 2 · ENCENDER LA LOCUCIÓN QUE FIJA EL LARGO · CC3 · ESCRITA, NO APLICADA.
--   NO APLICAR: la base de producción está INACTIVA (regla del sprint) y encender la locución es decisión de Emilio (P3 y P4 quedaron para él).
--   Encargo: raw/tasks/2026-12-21-SPRINT-IMPLEMENTAR-LENOVO-a-CC1-CC7-documento-maestro-y-mejoras.md · diseño: raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
--   Emilio (21:25Z): «una sola locución por pieza antes del animatic que fija el largo de cada plano».
-- Lo mismo que hace la gemela en código (`conLocucionEncendida`, src/lib/oficina/video/locucion-de-las-propuestas.ts), sobre `video_mesa`:
--   · `limites.video.locucion = true`;
--   · el paso `locucion_propuestas` justo ANTES de `borrador_video` (después del storyboard): graba la voz de cada propuesta y re-mide sus planos;
--   · el paso `locucion` justo DESPUÉS de `aprobar_propuestas`: reusa la voz de la propuesta aprobada o la regraba si el dueño la cambió.
--   Los dos con tope_usd 0. No toca los demás pasos, ni las indicaciones, ni las demás llaves de límites (`musica_propia` sigue apagada). version + 1.
-- Se niega con CUALQUIER encargo vivo (abierto o en_paso, también los parados esperando al dueño: los pasos se cuentan por posición), si no hay exactamente una plantilla video_mesa, si `limites.video` no es un
--   objeto, si la llave `limites.video.locucion` ya existe, si ya hay un paso de locución, si no hay exactamente un `borrador_video` y un
--   `aprobar_propuestas`, o si el primer `imagenes_clave` no va antes del borrador y el borrador antes de aprobar.
-- Reversa: reversas/202612212300_oficina_video_locucion_encendida_REVERSA.sql
BEGIN;

-- la tabla de encargos queda bloqueada hasta el COMMIT: nadie abre un encargo entre la guarda y el cambio
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;

DO $$
BEGIN
  -- 31-dic · ESTRICTA, sin excepción (CC6 21:38Z · CC7 21:41Z): mete/saca pasos y el motor guarda la posición por NÚMERO (`motor.ts` parte de
  --   `e.ultimo + 1`); un encargo parado esperando al dueño quedaría corrido 2 lugares. Cualquier encargo abierto o en_paso, de cualquier familia, frena.
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso')) THEN
    RAISE EXCEPTION '202612212300: hay encargos de la oficina vivos (también los que esperan al dueño); esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612212300: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612212300: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'locucion' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612212300: limites.video.locucion ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' IN ('locucion', 'locucion_propuestas')) > 0 THEN
    RAISE EXCEPTION '202612212300: ya hay un paso de locución; no se repite';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'borrador_video') IS DISTINCT FROM 1
     OR (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'aprobar_propuestas') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612212300: no hay exactamente un borrador_video y un aprobar_propuestas';
  END IF;
  IF (SELECT min(x.o) FILTER (WHERE x.p->>'funcion' = 'imagenes_clave') < min(x.o) FILTER (WHERE x.p->>'funcion' = 'borrador_video')
             AND min(x.o) FILTER (WHERE x.p->>'funcion' = 'borrador_video') < min(x.o) FILTER (WHERE x.p->>'funcion' = 'aprobar_propuestas')
        FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa') IS NOT TRUE THEN
    RAISE EXCEPTION '202612212300: el orden no es storyboard, borrador, aprobar; no se sabe dónde va la voz';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 2 pasos nuevos y `locucion`, todo quede idéntico
CREATE TEMP TABLE antes_202612212300 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los 2 pasos, IGUALES a PASO_LOCUCION_PROPUESTAS y PASO_LOCUCION_FINAL del código (la prueba lo compara)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT '{"clave": "locucion_propuestas", "tipo": "codigo", "quien": "sala", "funcion": "locucion_propuestas", "condicion": {"tipo": "siempre"}, "entrada": ["imagenes_clave"], "salida_artefacto": "locucion_propuestas", "tope_usd": 0}'::jsonb,
                  e.o * 10 - 5 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'funcion' = 'borrador_video'
           UNION ALL
           SELECT '{"clave": "locucion", "tipo": "codigo", "quien": "sala", "funcion": "locucion", "condicion": {"tipo": "siempre"}, "entrada": ["guion"], "salida_artefacto": "locucion", "tope_usd": 0}'::jsonb,
                  e.o * 10 + 5 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'funcion' = 'aprobar_propuestas'
         ) x),
       limites = jsonb_set(t.limites, '{video}', (t.limites->'video') || '{"locucion": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   -- la misma guarda DENTRO del UPDATE: con un vivo no cambia ninguna fila y el chequeo de la versión de abajo lo niega
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));

DO $$
BEGIN
  IF (SELECT limites->'video'->'locucion' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612212300: la locución no quedó encendida';
  END IF;
  IF (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'locucion') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202612212300) THEN
    RAISE EXCEPTION '202612212300: limites cambió en algo más que video.locucion; no se aplica';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND coalesce(x.p->>'funcion', '') NOT IN ('locucion', 'locucion_propuestas')) IS DISTINCT FROM (SELECT pasos FROM antes_202612212300)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202612212300) THEN
    RAISE EXCEPTION '202612212300: cambiaron los demás pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 2 FROM antes_202612212300) THEN
    RAISE EXCEPTION '202612212300: no quedaron exactamente 2 pasos nuevos';
  END IF;
  IF (SELECT bool_and(CASE WHEN x.p->>'funcion' = 'locucion_propuestas' THEN g.pasos->(x.o::int)->>'funcion' = 'borrador_video'
                           WHEN x.p->>'funcion' = 'locucion' THEN g.pasos->(x.o::int - 2)->>'funcion' = 'aprobar_propuestas' END)
        FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o)
       WHERE g.familia = 'video_mesa' AND x.p->>'funcion' IN ('locucion', 'locucion_propuestas')) IS NOT TRUE THEN
    RAISE EXCEPTION '202612212300: los pasos de la voz no quedaron junto al borrador y a la aprobación';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612212300) THEN
    RAISE EXCEPTION '202612212300: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
