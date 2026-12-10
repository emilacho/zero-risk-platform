-- REVERSA de 202612101900 · APAGAR EL ENSAYO 3D en `video_mesa` · CC3
-- Quita el paso `ensayo_3d` y la llave `limites.video.ensayo_3d`, y resta del margen lo mismo que sumó la ida (calculado igual: los `vuelve_a.max`
-- de los pasos desde el pedido de clips en adelante que vuelven a uno anterior al pedido). version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si el ensayo no está encendido,
--   o si el paso `ensayo_3d` no es exactamente uno y justo antes de `pedido_de_video`.
BEGIN;

DO $$
DECLARE
  orden text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612101900 REVERSA: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612101900 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612101900 REVERSA: el ensayo no está encendido; nada que apagar';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND (p->>'funcion' = 'ensayo_3d' OR p->>'clave' = 'ensayo_3d')) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612101900 REVERSA: no hay exactamente un paso ensayo_3d; no se quita a ciegas';
  END IF;
  SELECT ',' || string_agg(coalesce(p->>'funcion', p->>'clave'), ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',ensayo_3d,pedido_de_video,') = 0 THEN
    RAISE EXCEPTION '202612101900 REVERSA: el ensayo ya no está justo antes del pedido de clips (alguien lo movió); no se resta a ciegas: %', orden;
  END IF;
END $$;

-- foto de limites.video ANTES: el post-chequeo exige que quede idéntico menos `ensayo_3d`
CREATE TEMP TABLE antes_202612101900_rev ON COMMIT DROP AS
  SELECT limites->'video' AS video FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE z.p->>'funcion' IS DISTINCT FROM 'ensayo_3d'
), ped AS (
  SELECT o FROM ord WHERE p->>'funcion' = 'pedido_de_video'
), nuevos AS (
  SELECT jsonb_agg(ord.p ORDER BY ord.o) AS pasos FROM ord
), repeticiones AS (
  SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
    FROM ord a, ped
   WHERE a.o >= ped.o AND a.p ? 'vuelve_a'
     AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o < ped.o)
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') - 'ensayo_3d',
         'margen', (t.limites->>'margen')::numeric - repeticiones.n),
       version = t.version + 1
  FROM nuevos, repeticiones
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612101900 REVERSA: la llave del ensayo no se quitó';
  END IF;
  IF (SELECT limites->'video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video - 'ensayo_3d' FROM antes_202612101900_rev) THEN
    RAISE EXCEPTION '202612101900 REVERSA: limites.video cambió en algo más que ensayo_3d; no se aplica';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'ensayo_3d') THEN
    RAISE EXCEPTION '202612101900 REVERSA: el paso del ensayo no se quitó';
  END IF;
END $$;

COMMIT;
