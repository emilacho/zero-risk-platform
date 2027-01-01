-- 202701012100 · LISTA de interruptores, fila 28 · ENCIENDE «LOS CAMBIOS POR DENTRO» (M11, #1403 de CC5) en video_mesa · CC5 · ORDEN de Emilio 1-ene ·
--   ESCRITA, NO APLICADA. **GASTA**: NO APLICAR sin el «dale» de Emilio.
-- Encargo: raw/tasks/2027-01-01-ORDEN-EMILIO-a-CC1-CC7-terminar-sprint-mejoras-video.md (fila 28) · LISTA: raw/evidencia/2026-12-30-interruptores/LISTA.md
-- Lo mismo que hace la gemela en código (`conCambiosPorDentro(pl)`, src/lib/oficina/video/cambio.ts) sobre la plantilla viva:
--   · `interpretar_cambio` (el editor, video-editor, lee el pedido del dueño y propone montaje, encargo o mesa) y `aplicar_cambio` (código, US$ 0,
--     vuelve UNA vez al editor si lo propuesto no se puede aplicar) justo ANTES de `video`. En un encargo de siempre no corren (no hay `cambio_pedido`);
--   · `limites.margen` + 4 (los 2 pasos y su vuelta) y `limites.tope_encargo_usd` + 2 × 0,45 (interpretar y su vuelta);
--   · `limites.video.cambios_por_dentro = true`. No toca las indicaciones.
-- Gasto: el editor, tope US$ 0,45 por llamada y como mucho 2 (US$ 0,90) en cada «Pedir cambios». Lo que se aplica por montaje no gasta más; lo que
--   pide rehacer lo pagado NO gasta: cierra `cotizado` y espera el «Dale» del dueño (`POST /api/oficina/cambios/cotizacion`, fila 28), que lo manda
--   por la mesa de siempre con su tope.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (el motor guarda la posición del encargo por número y
--   relee la plantilla viva en cada vuelta: 2 pasos nuevos ANTES de `video` correrían la posición de todos; molde de 202611201500, del animatic y de
--   las filas 19 y 21). La tabla de encargos queda bloqueada hasta el COMMIT y la condición va DENTRO del UPDATE. También se niega si no hay
--   exactamente una plantilla video_mesa, si `limites.video` no es un objeto, si la llave ya existe, si ya hay alguno de los 2 pasos, si hay un
--   `verificar_cortes` (el código los pondría antes de ese: esta migración es solo para la generada), si no hay exactamente un paso `video`, o si el
--   margen o el tope no son números.
-- Reversa: reversas/202701012100_oficina_video_mesa_enciende_cambios_por_dentro_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012100: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202701012100: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'cambios_por_dentro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202701012100: limites.video.cambios_por_dentro ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('interpretar_cambio', 'aplicar_cambio')) > 0 THEN
    RAISE EXCEPTION '202701012100: ya hay un paso de los cambios por dentro; no se repite';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'verificar_cortes') > 0 THEN
    RAISE EXCEPTION '202701012100: la plantilla tiene verificar_cortes (grabada); esta migración es solo para la generada';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'video') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012100: no hay exactamente un paso video';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' OR (SELECT jsonb_typeof(limites->'tope_encargo_usd') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202701012100: limites.margen o limites.tope_encargo_usd no son números';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 2 pasos, el margen, el tope y la llave, todo quede idéntico
CREATE TEMP TABLE antes_202701012100 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los 2 pasos, IGUALES a pasosDelCambio() del código (la prueba lo compara)
DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT '{"clave": "interpretar_cambio", "tipo": "agente", "quien": "video-editor", "condicion": {"tipo": "si_artefacto", "artefacto": "cambio_pedido", "campo": "hay", "igual": true}, "entrada": ["cambio_pedido"], "salida_artefacto": "cambio", "salida": {"esquema": "cambio_montaje.v1", "reintento_formato": 1}, "tope_usd": 0.45}'::jsonb,
                  e.o * 10 - 2 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'video'
           UNION ALL
           SELECT '{"clave": "aplicar_cambio", "tipo": "codigo", "quien": "sala", "funcion": "aplicar_cambio", "condicion": {"tipo": "si_artefacto", "artefacto": "cambio_pedido", "campo": "hay", "igual": true}, "entrada": ["cambio", "cambio_pedido"], "salida_artefacto": "cambio", "tope_usd": 0, "vuelve_a": {"paso": "interpretar_cambio", "max": 1, "si": {"tipo": "si_artefacto", "artefacto": "cambio", "campo": "aplicado", "igual": false}}}'::jsonb,
                  e.o * 10 - 1 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'video'
         ) x),
       limites = jsonb_set(jsonb_set(jsonb_set(t.limites,
                   '{margen}', to_jsonb((t.limites->>'margen')::numeric + 4)),
                   '{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric + 2 * 0.45, 4))),
                   '{video}', (t.limites->'video') || '{"cambios_por_dentro": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202701012100: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'cambios_por_dentro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012100: la llave no quedó en true (booleano)';
  END IF;
  IF (SELECT (limites - 'margen' - 'tope_encargo_usd') || jsonb_build_object('video', (limites->'video') - 'cambios_por_dentro') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')
     IS DISTINCT FROM (SELECT (limites - 'margen' - 'tope_encargo_usd') FROM antes_202701012100) THEN
    RAISE EXCEPTION '202701012100: limites cambió en algo más que el margen, el tope y video.cambios_por_dentro; no se aplica';
  END IF;
  IF (SELECT (limites->>'tope_encargo_usd')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT round((limites->>'tope_encargo_usd')::numeric + 0.9, 4) FROM antes_202701012100)
     OR (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT (limites->>'margen')::numeric + 4 FROM antes_202701012100) THEN
    RAISE EXCEPTION '202701012100: el tope no subió exactamente 0,90 o el margen no subió exactamente 4';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND coalesce(x.p->>'clave', '') NOT IN ('interpretar_cambio', 'aplicar_cambio')) IS DISTINCT FROM (SELECT pasos FROM antes_202701012100)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202701012100) THEN
    RAISE EXCEPTION '202701012100: cambiaron los demás pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 2 FROM antes_202701012100) THEN
    RAISE EXCEPTION '202701012100: no quedaron exactamente 2 pasos nuevos';
  END IF;
  IF (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'interpretar_cambio') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'video') - 2
     OR (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'aplicar_cambio') IS DISTINCT FROM (SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = 'video') - 1 THEN
    RAISE EXCEPTION '202701012100: los 2 pasos no quedaron en su sitio (interpretar_cambio y aplicar_cambio justo antes de video)';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202701012100) THEN
    RAISE EXCEPTION '202701012100: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
