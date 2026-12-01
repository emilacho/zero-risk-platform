-- REVERSA de 202612010800 · APAGA el director y devuelve los topes · CC1 · 01-dic
-- Deshace exactamente lo que sumó la migración, con las mismas cuentas: quita `limites.video.director`; `dirigir_planos` y `unir_dirigido` vuelven a tope 0 (sin
--   parte por segundo); el tope del encargo baja 1,5 + el `tope_usd` de video (lo fijo) y el `tope_usd_por_segundo` de video (por resolución); el margen baja 3 por
--   pasada (la misma cuenta) y `reserva_por_pieza_usd` baja 4,2 si la plantilla la trae. Los 3 pasos del director QUEDAN (apagados): quitarlos es la reversa de 202611302200.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si el director no está encendido o si `unir_dirigido` ya no tiene el mismo tope que `video`.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612010800 REVERSA: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612010800 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612010800 REVERSA: el director no está encendido; nada que apagar';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p, jsonb_array_elements(g.pasos) v
       WHERE g.familia = 'video_mesa' AND p->>'clave' = 'unir_dirigido' AND v->>'clave' = 'video'
         AND p->'tope_usd' = v->'tope_usd' AND p->'tope_usd_por_segundo' = v->'tope_usd_por_segundo') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612010800 REVERSA: unir_dirigido ya no tiene el mismo tope que video (alguien lo cambió); no se resta a ciegas';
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
           CASE WHEN ord.p->>'clave' IN ('dirigir_planos', 'unir_dirigido') THEN jsonb_set(ord.p - 'tope_usd_por_segundo', '{tope_usd}', '0'::jsonb)
                ELSE ord.p
           END ORDER BY ord.o) AS pasos
    FROM ord
), por_segundo AS (
  SELECT jsonb_object_agg(e.key, round((e.value::text)::numeric - (vid.p->'tope_usd_por_segundo'->>e.key)::numeric, 4)) AS cifra
    FROM g, vid, jsonb_each(g.limites->'tope_encargo_usd_por_segundo') e
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = (
         t.limites
         || jsonb_build_object(
              'video', (t.limites->'video') - 'director',
              'margen', (t.limites->>'margen')::numeric - 3 * pasadas.n,
              'tope_encargo_usd', round((t.limites->>'tope_encargo_usd')::numeric - 1.5 - (vid.p->>'tope_usd')::numeric, 4),
              'tope_encargo_usd_por_segundo', por_segundo.cifra)
         || CASE WHEN jsonb_typeof(t.limites->'reserva_por_pieza_usd') = 'number'
                 THEN jsonb_build_object('reserva_por_pieza_usd', round((t.limites->>'reserva_por_pieza_usd')::numeric - 4.2, 4))
                 ELSE '{}'::jsonb END
       ),
       version = t.version + 1
  FROM nuevos, pasadas, vid, por_segundo
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612010800 REVERSA: el director quedó encendido';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p
       WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('dirigir_planos', 'unir_dirigido') AND (p->'tope_usd' IS DISTINCT FROM '0'::jsonb OR p ? 'tope_usd_por_segundo')) THEN
    RAISE EXCEPTION '202612010800 REVERSA: los topes del director no volvieron a 0';
  END IF;
END $$;

COMMIT;
