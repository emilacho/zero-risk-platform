-- 202701012130 · LISTA de interruptores, fila 29 · ENCENDER EL DOCUMENTO MAESTRO EN video_mesa · CC1 · ESCRITA, NO APLICADA.
--   ORDEN de Emilio 1-ene 20:00Z (raw/tasks/2027-01-01-ORDEN-EMILIO-a-CC1-CC7-terminar-sprint-mejoras-video.md): «que el motor lea la llave y que
--   video_mesa use el documento (13 secciones) y el storyboard de la sección 5. Interno: el dueño solo ve las propuestas».
--   La aplica CC7, de a una, con 0 encargos vivos, y después del «dale» de Emilio: los dos turnos del director gastan (hasta US$ 1.5 cada uno).
-- Lo mismo que hace la gemela en código, `conDocumentoMaestroEncendido(pl)` (src/lib/oficina/documento-maestro/en-video-mesa.ts):
--   · `limites.documento_maestro = true`;
--   · 3 pasos justo ANTES de `imagenes_clave_final` (abrir el documento de la propuesta aprobada · turno «visión» del director · integrarlo) y
--     2 justo DESPUÉS (turno «lista de planos» · integrarlo). Los de código, tope 0; los del director, 1.5 y solo con el documento abierto;
--   · `limites.margen` + 5 por cada pasada que puede repetirlos (1 + el máximo de cada vuelta de un paso posterior a `aprobar_propuestas`
--     que vuelve a un paso anterior o igual a `imagenes_clave_final`);
--   · `limites.tope_encargo_usd` + 3.0 (los dos turnos) y `limites.reserva_por_pieza_usd` + 0.6 (si es número).
--   No toca los demás pasos, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (el motor guarda la posición del encargo por
--   número: 5 pasos nuevos lo correrían). La tabla de encargos queda bloqueada hasta el COMMIT y la condición va DENTRO del UPDATE (molde de
--   las filas 20, 25 y 26). También se niega si no hay exactamente una plantilla video_mesa, si la llave ya existe, si ya hay un paso del
--   documento, si no hay exactamente un `aprobar_propuestas` y un `imagenes_clave_final` (en ese orden), o si margen o tope no son números.
-- Reversa: reversas/202701012130_oficina_video_mesa_enciende_documento_maestro_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012130: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites ? 'documento_maestro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202701012130: limites.documento_maestro ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa'
        AND (p->>'clave' IN ('abrir_documento_maestro', 'director_vision', 'documento_vision', 'director_lista_de_planos', 'documento_planos')
             OR p->>'funcion' IN ('abrir_documento_maestro', 'integrar_turno_del_director'))) > 0 THEN
    RAISE EXCEPTION '202701012130: ya hay un paso del documento maestro; no se repite';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'aprobar_propuestas') IS DISTINCT FROM 1
     OR (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'imagenes_clave_final') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012130: no hay exactamente un aprobar_propuestas y un imagenes_clave_final; no se sabe dónde va el documento';
  END IF;
  IF (SELECT min(x.o) FILTER (WHERE x.p->>'clave' = 'aprobar_propuestas') < min(x.o) FILTER (WHERE x.p->>'clave' = 'imagenes_clave_final')
        FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa') IS NOT TRUE THEN
    RAISE EXCEPTION '202701012130: las imágenes clave finales no van después de aprobar las propuestas; el documento no tendría propuesta aprobada';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT jsonb_typeof(limites->'tope_encargo_usd') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202701012130: limites.margen o limites.tope_encargo_usd no son números; no se tocan';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 5 pasos nuevos y las 4 llaves de límites, todo quede idéntico
CREATE TEMP TABLE antes_202701012130 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- las pasadas que pueden repetir los pasos nuevos (igual que `conDocumentoMaestroEncendido`)
CREATE TEMP TABLE pasadas_202701012130 ON COMMIT DROP AS
  WITH x AS (SELECT p, o FROM antes_202701012130 a, jsonb_array_elements(a.pasos) WITH ORDINALITY AS e(p, o)),
       i AS (SELECT min(o) FILTER (WHERE p->>'clave' = 'aprobar_propuestas') AS ia, min(o) FILTER (WHERE p->>'clave' = 'imagenes_clave_final') AS ifin FROM x)
  SELECT 1 + coalesce(sum(CASE WHEN jsonb_typeof(x.p->'vuelve_a'->'max') = 'number' THEN (x.p->'vuelve_a'->>'max')::numeric ELSE 0 END), 0) AS pasadas
    FROM x, i
   WHERE x.o > i.ia AND (SELECT min(d.o) FROM x d WHERE d.p->>'clave' = x.p->'vuelve_a'->>'paso') <= i.ifin;

-- los 5 pasos, IGUALES a `pasosDelDocumento()` del código (la prueba lo compara)
DO $$
DECLARE filas int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT nv.p, e.o * 10 + nv.d FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o),
             (VALUES
               ('{"clave": "abrir_documento_maestro", "tipo": "codigo", "quien": "sala", "funcion": "abrir_documento_maestro", "condicion": {"tipo": "siempre"}, "entrada": ["encargo", "guion", "aprobacion_propuestas"], "salida_artefacto": "documento_maestro", "tope_usd": 0}'::jsonb, -6),
               ('{"clave": "director_vision", "tipo": "agente", "quien": "creative-director-mesa", "condicion": {"tipo": "si_artefacto", "artefacto": "documento_maestro", "campo": "abierto", "igual": true}, "entrada": ["documento_maestro"], "salida_artefacto": "director_vision", "tope_usd": 1.5, "salida": {"esquema": "documento_vision.v1", "reintento_formato": 1}}'::jsonb, -4),
               ('{"clave": "documento_vision", "tipo": "codigo", "quien": "sala", "funcion": "integrar_turno_del_director", "condicion": {"tipo": "siempre"}, "entrada": ["documento_maestro", "director_vision"], "salida_artefacto": "documento_maestro", "tope_usd": 0}'::jsonb, -2),
               ('{"clave": "director_lista_de_planos", "tipo": "agente", "quien": "creative-director-mesa", "condicion": {"tipo": "si_artefacto", "artefacto": "documento_maestro", "campo": "abierto", "igual": true}, "entrada": ["documento_maestro", "imagenes_clave_final"], "salida_artefacto": "director_lista_de_planos", "tope_usd": 1.5, "salida": {"esquema": "documento_planos.v1", "reintento_formato": 1}}'::jsonb, 2),
               ('{"clave": "documento_planos", "tipo": "codigo", "quien": "sala", "funcion": "integrar_turno_del_director", "condicion": {"tipo": "siempre"}, "entrada": ["documento_maestro", "director_lista_de_planos"], "salida_artefacto": "documento_maestro", "tope_usd": 0}'::jsonb, 4)
             ) AS nv(p, d)
            WHERE e.p->>'clave' = 'imagenes_clave_final'
         ) x),
       limites = t.limites
         || jsonb_build_object(
              'documento_maestro', true,
              'margen', (t.limites->>'margen')::numeric + 5 * (SELECT pasadas FROM pasadas_202701012130),
              'tope_encargo_usd', (t.limites->>'tope_encargo_usd')::numeric + 3.0)
         || CASE WHEN jsonb_typeof(t.limites->'reserva_por_pieza_usd') = 'number'
                 THEN jsonb_build_object('reserva_por_pieza_usd', (t.limites->>'reserva_por_pieza_usd')::numeric + 0.6) ELSE '{}'::jsonb END,
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS filas = ROW_COUNT;
  IF filas <> 1 THEN
    RAISE EXCEPTION '202701012130: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', filas;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'documento_maestro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012130: el documento maestro no quedó encendido';
  END IF;
  IF (SELECT limites - 'documento_maestro' - 'margen' - 'tope_encargo_usd' - 'reserva_por_pieza_usd' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')
       IS DISTINCT FROM (SELECT limites - 'margen' - 'tope_encargo_usd' - 'reserva_por_pieza_usd' FROM antes_202701012130) THEN
    RAISE EXCEPTION '202701012130: limites cambió en algo más que las 4 llaves del documento; no se aplica';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa'
        AND x.p->>'clave' NOT IN ('abrir_documento_maestro', 'director_vision', 'documento_vision', 'director_lista_de_planos', 'documento_planos')) IS DISTINCT FROM (SELECT pasos FROM antes_202701012130)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202701012130) THEN
    RAISE EXCEPTION '202701012130: cambiaron los demás pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 5 FROM antes_202701012130) THEN
    RAISE EXCEPTION '202701012130: no quedaron exactamente 5 pasos nuevos';
  END IF;
  IF (SELECT string_agg(x.p->>'clave', ',' ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o)
       WHERE g.familia = 'video_mesa' AND x.o BETWEEN (SELECT min(y.o) FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'abrir_documento_maestro')
                                                  AND (SELECT min(y.o) FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'documento_planos'))
       IS DISTINCT FROM 'abrir_documento_maestro,director_vision,documento_vision,imagenes_clave_final,director_lista_de_planos,documento_planos' THEN
    RAISE EXCEPTION '202701012130: los pasos del documento no quedaron en orden alrededor de las imágenes clave finales';
  END IF;
  IF (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT (limites->>'margen')::numeric + 5 * (SELECT pasadas FROM pasadas_202701012130) FROM antes_202701012130)
     OR (SELECT (limites->>'tope_encargo_usd')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT (limites->>'tope_encargo_usd')::numeric + 3.0 FROM antes_202701012130) THEN
    RAISE EXCEPTION '202701012130: el margen o el tope no subieron lo que piden los pasos nuevos';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202701012130) THEN
    RAISE EXCEPTION '202701012130: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
