-- 202611302200 · M14 · EL DIRECTOR ESCENA POR ESCENA, APAGADO · CC1 · OK de Emilio (Lenovo 30-nov 21:20Z) al orden del plan de las 15:18Z · US$ 0
-- Agrega a `video_mesa` 3 pasos justo después de `video` (el orden aprobado: generar → cuadros por clip → director → rehacer lo marcado 1 vez → unir → la mirada):
--   · cuadros_de_los_clips (código) · dirigir_planos (agente creative-director-mesa, director_planos.v1) · unir_dirigido (un paso `video`: rehace lo marcado y une)
-- Los 3 se saltan mientras el artefacto `video` no traiga `por_unir`. `por_unir` solo lo pone el paso `video` con `limites.video.director = true`, y ESTA migración
--   NO escribe esa llave: queda APAGADO y el paso `video` une como hoy.
-- Los 3 van con tope 0: así, apagado, la cuenta del motor (lo requerido al abrir y lo que cuesta volver) no cambia. Encenderlo es otra decisión de Emilio, con su
--   costo: esa migración pone la llave, los topes del director y del rehacer, y sube el margen.
-- El margen baja en 3 (lo mismo que suben los pasos): el freno del motor por pasos (pasos de la plantilla + margen) queda IGUAL que hoy.
-- No toca topes, las demás llaves de límites, indicaciones ni los demás pasos. version + 1. Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay
--   exactamente una plantilla video_mesa, si `video` no va seguido de `cuadros_video`, si los pasos ya están o si la llave del director ya existe.
-- Reversa: reversas/202611302200_oficina_video_director_por_plano_REVERSA.sql
BEGIN;

DO $$
DECLARE
  orden text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202611302200: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202611302200: no hay exactamente una plantilla video_mesa';
  END IF;
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',video,cuadros_video,') = 0 THEN
    RAISE EXCEPTION '202611302200: en video_mesa el paso video no va seguido de cuadros_video; no se toca: %', orden;
  END IF;
  IF strpos(orden, ',cuadros_de_los_clips,') > 0 OR strpos(orden, ',dirigir_planos,') > 0 OR strpos(orden, ',unir_dirigido,') > 0 THEN
    RAISE EXCEPTION '202611302200: los pasos del director ya están en video_mesa; no se pisan';
  END IF;
  IF (SELECT limites->'video' ? 'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202611302200: limites.video.director ya existe; no se pisa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') < 3 THEN
    RAISE EXCEPTION '202611302200: el margen de video_mesa no es un número de al menos 3; no se toca';
  END IF;
END $$;

UPDATE public.oficina_tipos_de_grupo g
  SET pasos = (
        SELECT jsonb_agg(q ORDER BY i, j)
        FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, i),
        LATERAL (
          SELECT p AS q, 0::bigint AS j
          UNION ALL
          SELECT n.q, n.j
            FROM jsonb_array_elements('[{"clave":"cuadros_de_los_clips","tipo":"codigo","quien":"sala","funcion":"cuadros_de_los_clips","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_unir","igual":true},"entrada":["video","guion"],"salida_artefacto":"cuadros_de_los_clips","tope_usd":0},{"clave":"dirigir_planos","tipo":"agente","quien":"creative-director-mesa","condicion":{"tipo":"si_artefacto","artefacto":"cuadros_de_los_clips","campo":"hay_cuadros","igual":true},"entrada":["cuadros_de_los_clips","guion"],"salida_artefacto":"director_planos","tope_usd":0,"salida":{"esquema":"director_planos.v1","reintento_formato":1}},{"clave":"unir_dirigido","tipo":"codigo","quien":"sala","funcion":"video","condicion":{"tipo":"si_artefacto","artefacto":"video","campo":"por_unir","igual":true},"entrada":["pedido_video","director_planos"],"salida_artefacto":"video","tope_usd":0}]'::jsonb) WITH ORDINALITY AS n(q, j)
            WHERE p->>'clave' = 'video'
        ) AS z
      ),
      limites = jsonb_set(limites, '{margen}', to_jsonb((limites->>'margen')::numeric - 3)),
      version = version + 1
  WHERE familia = 'video_mesa';

DO $$
DECLARE
  orden text;
BEGIN
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',video,cuadros_de_los_clips,dirigir_planos,unir_dirigido,cuadros_video,') = 0 THEN
    RAISE EXCEPTION '202611302200: los pasos del director no quedaron justo después de video: %', orden;
  END IF;
  IF (SELECT limites->'video' ? 'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202611302200: el director quedó encendido; tenía que quedar apagado';
  END IF;
END $$;

COMMIT;
