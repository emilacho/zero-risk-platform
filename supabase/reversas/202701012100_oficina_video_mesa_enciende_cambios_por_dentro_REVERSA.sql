-- REVERSA de 202701012100 · apaga «los cambios por dentro» en video_mesa: quita `limites.video.cambios_por_dentro` y los 2 pasos (interpretar_cambio,
--   aplicar_cambio); el margen baja 4 y el tope baja 0,90. version + 1. CC5 · 1-ene
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (sacar 2 pasos antes de `video` corre las posiciones al
--   revés), con la tabla de encargos bloqueada y la condición dentro del UPDATE. También se niega si no hay exactamente una plantilla video_mesa o si
--   la llave no está en true. Los encargos que ya cerraron `cotizado` no se tocan: su «Dale» va por la mesa y sigue sirviendo sin la llave.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012100 reversa: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'cambios_por_dentro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012100 reversa: los cambios por dentro no están encendidos; nada que apagar';
  END IF;
END $$;

CREATE TEMP TABLE antes_r202701012100 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT coalesce(jsonb_agg(e.p ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE coalesce(e.p->>'clave', '') NOT IN ('interpretar_cambio', 'aplicar_cambio')),
       limites = jsonb_set(jsonb_set(jsonb_set(t.limites,
                   '{margen}', to_jsonb((t.limites->>'margen')::numeric - 4)),
                   '{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric - 2 * 0.45, 4))),
                   '{video}', (t.limites->'video') - 'cambios_por_dentro'),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202701012100 reversa: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y sacar los pasos la correría), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'cambios_por_dentro' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202701012100 reversa: la llave no quedó quitada';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('interpretar_cambio', 'aplicar_cambio')) > 0 THEN
    RAISE EXCEPTION '202701012100 reversa: quedó un paso de los cambios por dentro';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) - 2 FROM antes_r202701012100) THEN
    RAISE EXCEPTION '202701012100 reversa: no salieron exactamente 2 pasos';
  END IF;
  IF (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_r202701012100) THEN
    RAISE EXCEPTION '202701012100 reversa: cambiaron las indicaciones';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_r202701012100) THEN
    RAISE EXCEPTION '202701012100 reversa: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
