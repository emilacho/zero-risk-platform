-- REVERSA de 202701012130 · APAGAR EL DOCUMENTO MAESTRO EN video_mesa · CC1 · ESCRITA, NO APLICADA.
--   Quita los 5 pasos del documento, la llave `limites.documento_maestro`, y baja margen (5 por pasada, contadas igual que la migración sobre los
--   pasos que quedan), tope del encargo (3.0) y reserva por pieza (0.6, si es número). version + 1. Lo demás no se toca.
-- Se niega con CUALQUIER encargo vivo de la oficina (también los parados esperando al dueño: quitar 5 pasos correría su posición), si la llave no
--   está en true, o si no están exactamente los 5 pasos de la migración. La tabla de encargos queda bloqueada hasta el COMMIT.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012130 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'documento_maestro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012130 REVERSA: el documento maestro no está encendido; no hay nada que apagar';
  END IF;
  IF (SELECT string_agg(p->>'clave', ',' ORDER BY o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o)
       WHERE g.familia = 'video_mesa' AND (p->>'clave' IN ('abrir_documento_maestro', 'director_vision', 'documento_vision', 'director_lista_de_planos', 'documento_planos')
                                           OR p->>'funcion' IN ('abrir_documento_maestro', 'integrar_turno_del_director')))
       IS DISTINCT FROM 'abrir_documento_maestro,director_vision,documento_vision,director_lista_de_planos,documento_planos' THEN
    RAISE EXCEPTION '202701012130 REVERSA: no están exactamente los 5 pasos del documento; no se adivina qué quitar';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT jsonb_typeof(limites->'tope_encargo_usd') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202701012130 REVERSA: limites.margen o limites.tope_encargo_usd no son números; no se tocan';
  END IF;
END $$;

CREATE TEMP TABLE antes_202701012130r ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los pasos sin los del documento, y las pasadas contadas sobre ellos (igual que la migración)
CREATE TEMP TABLE sin_doc_202701012130r ON COMMIT DROP AS
  SELECT coalesce(jsonb_agg(x.p ORDER BY x.o), '[]'::jsonb) AS pasos FROM antes_202701012130r a, jsonb_array_elements(a.pasos) WITH ORDINALITY AS x(p, o)
   WHERE x.p->>'clave' NOT IN ('abrir_documento_maestro', 'director_vision', 'documento_vision', 'director_lista_de_planos', 'documento_planos');
CREATE TEMP TABLE pasadas_202701012130r ON COMMIT DROP AS
  WITH x AS (SELECT p, o FROM sin_doc_202701012130r s, jsonb_array_elements(s.pasos) WITH ORDINALITY AS e(p, o)),
       i AS (SELECT min(o) FILTER (WHERE p->>'clave' = 'aprobar_propuestas') AS ia, min(o) FILTER (WHERE p->>'clave' = 'imagenes_clave_final') AS ifin FROM x)
  SELECT 1 + coalesce(sum(CASE WHEN jsonb_typeof(x.p->'vuelve_a'->'max') = 'number' THEN (x.p->'vuelve_a'->>'max')::numeric ELSE 0 END), 0) AS pasadas
    FROM x, i
   WHERE x.o > i.ia AND (SELECT min(d.o) FROM x d WHERE d.p->>'clave' = x.p->'vuelve_a'->>'paso') <= i.ifin;

DO $$
DECLARE filas int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT pasos FROM sin_doc_202701012130r),
       limites = (t.limites - 'documento_maestro')
         || jsonb_build_object(
              'margen', (t.limites->>'margen')::numeric - 5 * (SELECT pasadas FROM pasadas_202701012130r),
              'tope_encargo_usd', (t.limites->>'tope_encargo_usd')::numeric - 3.0)
         || CASE WHEN jsonb_typeof(t.limites->'reserva_por_pieza_usd') = 'number'
                 THEN jsonb_build_object('reserva_por_pieza_usd', (t.limites->>'reserva_por_pieza_usd')::numeric - 0.6) ELSE '{}'::jsonb END,
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS filas = ROW_COUNT;
  IF filas <> 1 THEN
    RAISE EXCEPTION '202701012130 REVERSA: hay encargos de la oficina vivos (también los parados esperando al dueño), esperar a que cierren (filas cambiadas: %)', filas;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites ? 'documento_maestro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202701012130 REVERSA: la llave del documento sigue ahí';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) - 5 FROM antes_202701012130r)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202701012130r) THEN
    RAISE EXCEPTION '202701012130 REVERSA: no salieron exactamente los 5 pasos, o cambiaron las indicaciones';
  END IF;
  IF (SELECT limites - 'margen' - 'tope_encargo_usd' - 'reserva_por_pieza_usd' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')
       IS DISTINCT FROM (SELECT limites - 'documento_maestro' - 'margen' - 'tope_encargo_usd' - 'reserva_por_pieza_usd' FROM antes_202701012130r) THEN
    RAISE EXCEPTION '202701012130 REVERSA: limites cambió en algo más que las 4 llaves del documento';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202701012130r) THEN
    RAISE EXCEPTION '202701012130 REVERSA: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
