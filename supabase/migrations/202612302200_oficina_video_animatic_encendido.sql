-- 202612302200 · LISTA de interruptores, fila 26 · ENCENDER EL ANIMATIC · CC1 · ESCRITA, NO APLICADA.
--   NO APLICAR hasta que esté publicada la conexión que lleva el animatic a la tarjeta del dueño (CC5, «conexión (h)», `9a7e837`): sin ella la
--   tarjeta toma el video solo de `borrador_video` (apagado) y el dueño no ve el animatic. La aplica CC7, de a una, con 0 encargos vivos.
--   Encargo: raw/tasks/2026-12-30-ORDEN-EMILIO-a-CC1-CC7-encender-construir-lo-que-falta.md (B · grupo a) · LISTA: raw/evidencia/2026-12-30-interruptores/LISTA.md
-- Lo mismo que hace la gemela en código sobre `video_mesa` (`conElSonidoDelAnimatic(conElPasoDelAnimatic(pasos))`, src/lib/oficina/video/):
--   · `limites.video.animatic = true`;
--   · el paso `animatic_sonido` (CC3, #1413: tiempos, voz y golpes de cada propuesta) y el paso `animatic` (CC5, #1409: las imágenes fijas de
--     cada propuesta unidas con ese sonido), en ese orden, justo ANTES de `aprobar_propuestas`. Los dos con tope_usd 0: no llaman a proveedores
--     de pago; el video lo arma el unidor propio del corredor.
--   No toca los demás pasos, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (el motor guarda la posición del encargo por
--   número y relee la plantilla viva en cada vuelta: 2 pasos nuevos lo correrían 2 lugares · CC6 21:38Z). La tabla de encargos queda bloqueada
--   hasta el COMMIT y la condición va DENTRO del UPDATE (molde de las filas 20 y 25). También se niega si no hay exactamente una plantilla video_mesa, si `limites.video` no es un
--   objeto, si la llave `limites.video.animatic` ya existe, si ya hay un paso del animatic, si no hay exactamente un `aprobar_propuestas`, o si
--   no hay imágenes clave antes de él (el animatic se arma con ellas).
-- Reversa: reversas/202612302200_oficina_video_animatic_encendido_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302200: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302200: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'animatic' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612302200: limites.video.animatic ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' IN ('animatic', 'animatic_sonido')) > 0 THEN
    RAISE EXCEPTION '202612302200: ya hay un paso del animatic; no se repite';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'aprobar_propuestas') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302200: no hay exactamente un aprobar_propuestas; no se sabe dónde va el animatic';
  END IF;
  IF (SELECT min(x.o) FILTER (WHERE x.p->>'funcion' = 'imagenes_clave') < min(x.o) FILTER (WHERE x.p->>'clave' = 'aprobar_propuestas')
        FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa') IS NOT TRUE THEN
    RAISE EXCEPTION '202612302200: no hay imágenes clave antes de aprobar las propuestas; el animatic no tendría con qué armarse';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 2 pasos nuevos y `animatic`, todo quede idéntico
CREATE TEMP TABLE antes_202612302200 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los 2 pasos, IGUALES a PASO_SONIDO_DEL_ANIMATIC y pasoDelAnimatic() del código (la prueba lo compara)
DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT '{"clave": "animatic_sonido", "tipo": "codigo", "quien": "sala", "funcion": "animatic_sonido", "condicion": {"tipo": "siempre"}, "entrada": ["locucion_propuestas"], "salida_artefacto": "animatic_sonido", "tope_usd": 0}'::jsonb,
                  e.o * 10 - 6 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'aprobar_propuestas'
           UNION ALL
           SELECT '{"clave": "animatic", "tipo": "codigo", "quien": "sala", "funcion": "animatic", "condicion": {"tipo": "siempre"}, "entrada": ["imagenes_clave", "animatic_sonido"], "salida_artefacto": "animatic", "tope_usd": 0}'::jsonb,
                  e.o * 10 - 3 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'aprobar_propuestas'
         ) x),
       limites = jsonb_set(t.limites, '{video}', (t.limites->'video') || '{"animatic": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302200: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'animatic' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302200: el animatic no quedó encendido';
  END IF;
  IF (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'animatic') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202612302200) THEN
    RAISE EXCEPTION '202612302200: limites cambió en algo más que video.animatic; no se aplica';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND coalesce(x.p->>'funcion', '') NOT IN ('animatic', 'animatic_sonido')) IS DISTINCT FROM (SELECT pasos FROM antes_202612302200)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202612302200) THEN
    RAISE EXCEPTION '202612302200: cambiaron los demás pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 2 FROM antes_202612302200) THEN
    RAISE EXCEPTION '202612302200: no quedaron exactamente 2 pasos nuevos';
  END IF;
  IF (SELECT bool_and(CASE WHEN x.p->>'funcion' = 'animatic_sonido' THEN g.pasos->(x.o::int)->>'funcion' = 'animatic'
                           WHEN x.p->>'funcion' = 'animatic' THEN g.pasos->(x.o::int)->>'clave' = 'aprobar_propuestas' END)
        FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o)
       WHERE g.familia = 'video_mesa' AND x.p->>'funcion' IN ('animatic', 'animatic_sonido')) IS NOT TRUE THEN
    RAISE EXCEPTION '202612302200: los pasos del animatic no quedaron en orden justo antes de la aprobación';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612302200) THEN
    RAISE EXCEPTION '202612302200: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
