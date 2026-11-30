-- REVERSA de 202611302200 · M14 · quita de `video_mesa` los 3 pasos del director (cuadros_de_los_clips · dirigir_planos · unir_dirigido) · CC1 · US$ 0
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si el director está ENCENDIDO (primero se apaga con su propia reversa) o si los pasos no están.
-- Devuelve al margen los 3 que le quitó la migración. No toca nada más. version + 1. Vive fuera de `migrations` (una herramienta de migraciones la correría sola).
BEGIN;

DO $$
DECLARE
  orden text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202611302200 (reversa): hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202611302200 (reversa): no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video' ? 'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202611302200 (reversa): el director está encendido; primero se apaga';
  END IF;
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',video,cuadros_de_los_clips,dirigir_planos,unir_dirigido,cuadros_video,') = 0 THEN
    RAISE EXCEPTION '202611302200 (reversa): los pasos del director no están donde los dejó la migración: %', orden;
  END IF;
END $$;

UPDATE public.oficina_tipos_de_grupo g
  SET pasos = (
        SELECT jsonb_agg(p ORDER BY i)
        FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, i)
        WHERE p->>'clave' NOT IN ('cuadros_de_los_clips', 'dirigir_planos', 'unir_dirigido')
      ),
      limites = jsonb_set(limites, '{margen}', to_jsonb((limites->>'margen')::numeric + 3)),
      version = version + 1
  WHERE familia = 'video_mesa';

DO $$
DECLARE
  orden text;
BEGIN
  SELECT ',' || string_agg(p->>'clave', ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',video,cuadros_video,') = 0 THEN
    RAISE EXCEPTION '202611302200 (reversa): video no quedó seguido de cuadros_video: %', orden;
  END IF;
END $$;

COMMIT;
