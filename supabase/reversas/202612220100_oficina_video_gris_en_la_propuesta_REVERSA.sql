-- REVERSA de 202612220100 · APAGAR EL GRIS EN LA PROPUESTA en `video_mesa` · CC4
-- Quita el paso `ensayo_3d_propuestas` y la llave `limites.video.ensayo_en_la_propuesta`, y resta del margen lo mismo que sumó la ida (calculado igual:
-- los `vuelve_a.max` de los pasos desde la parada del dueño en adelante que vuelven a uno anterior a ella). version + 1.
-- GUARDA (como 202611201500 · CC7 22-dic 17:51Z): el motor ubica al encargo por POSICIÓN (`ultimo`) y lee la plantilla viva; meter o quitar un paso
--   corre un lugar todo lo que sigue. Por eso se niega con CUALQUIER encargo vivo de video_mesa, también el que solo espera al dueño,
--   con la tabla de encargos bloqueada (SHARE) y la fila de la plantilla FOR UPDATE hasta el COMMIT.
-- Se niega con encargos vivos de video_mesa, si no hay exactamente una plantilla video_mesa, si el gris no está encendido,
--   o si el paso no es exactamente uno y justo antes de `aprobar_propuestas`.
BEGIN;

SET LOCAL lock_timeout = '5s';
-- nadie crea ni mueve un encargo mientras dura esta transacción (si alguien está escribiendo, espera 5 s y se niega)
LOCK TABLE public.oficina_encargos IN SHARE MODE;
-- la fila de video_mesa queda bloqueada: nadie más la cambia entre la revisión y el cambio
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
DECLARE
  orden text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612220100 REVERSA: hay encargos vivos de video_mesa (también los que esperan al dueño); esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612220100 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'ensayo_en_la_propuesta' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612220100 REVERSA: el gris en la propuesta no está encendido; nada que apagar';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND (p->>'funcion' = 'ensayo_3d_propuestas' OR p->>'clave' = 'ensayo_3d_propuestas')) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612220100 REVERSA: no hay exactamente un paso ensayo_3d_propuestas; no se quita a ciegas';
  END IF;
  SELECT ',' || string_agg(coalesce(p->>'funcion', p->>'clave'), ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',ensayo_3d_propuestas,aprobar_propuestas,') = 0 THEN
    RAISE EXCEPTION '202612220100 REVERSA: el gris ya no está justo antes de la parada del dueño (alguien lo movió); no se resta a ciegas: %', orden;
  END IF;
END $$;

-- foto de limites.video ANTES: el post-chequeo exige que quede idéntico menos `ensayo_en_la_propuesta`
CREATE TEMP TABLE antes_202612220100_rev ON COMMIT DROP AS
  SELECT limites->'video' AS video FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE z.p->>'funcion' IS DISTINCT FROM 'ensayo_3d_propuestas'
), apr AS (
  SELECT o FROM ord WHERE p->>'funcion' = 'aprobar_propuestas'
), nuevos AS (
  SELECT jsonb_agg(ord.p ORDER BY ord.o) AS pasos FROM ord
), repeticiones AS (
  -- cada paso desde la parada del dueño en adelante que vuelve a uno ANTERIOR a la parada repite el gris de las propuestas
  SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
    FROM ord a, apr
   WHERE a.o >= apr.o AND a.p ? 'vuelve_a'
     AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o < apr.o)
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') - 'ensayo_en_la_propuesta',
         'margen', (t.limites->>'margen')::numeric - repeticiones.n),
       version = t.version + 1
  FROM nuevos, repeticiones
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'ensayo_en_la_propuesta' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612220100 REVERSA: la llave del gris no se quitó';
  END IF;
  IF (SELECT limites->'video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video - 'ensayo_en_la_propuesta' FROM antes_202612220100_rev) THEN
    RAISE EXCEPTION '202612220100 REVERSA: limites.video cambió en algo más que ensayo_en_la_propuesta; no se aplica';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'ensayo_3d_propuestas') THEN
    RAISE EXCEPTION '202612220100 REVERSA: el paso del gris no se quitó';
  END IF;
END $$;

COMMIT;
