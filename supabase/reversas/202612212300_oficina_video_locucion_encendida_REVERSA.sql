-- REVERSA de 202612212300 · apaga la locución que fija el largo: quita `limites.video.locucion` y los pasos `locucion_propuestas` y `locucion`. version + 1.
-- Se niega con CUALQUIER encargo vivo (abierto o en_paso, también los parados esperando al dueño: sacar 2 pasos corre las posiciones), si no hay exactamente una plantilla video_mesa o si la locución no está encendida.
BEGIN;

-- la tabla de encargos queda bloqueada hasta el COMMIT: nadie abre un encargo entre la guarda y el cambio
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;

DO $$
BEGIN
  -- 31-dic · ESTRICTA, sin excepción (CC6 21:38Z · CC7 21:41Z): mete/saca pasos y el motor guarda la posición por NÚMERO (`motor.ts` parte de
  --   `e.ultimo + 1`); un encargo parado esperando al dueño quedaría corrido 2 lugares. Cualquier encargo abierto o en_paso, de cualquier familia, frena.
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso')) THEN
    RAISE EXCEPTION '202612212300 reversa: hay encargos de la oficina vivos (también los que esperan al dueño); esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612212300 reversa: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'locucion' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612212300 reversa: la locución no está encendida; nada que apagar';
  END IF;
END $$;

CREATE TEMP TABLE antes_r202612212300 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (SELECT coalesce(jsonb_agg(e.p ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE coalesce(e.p->>'funcion', '') NOT IN ('locucion', 'locucion_propuestas')),
       limites = jsonb_set(t.limites, '{video}', (t.limites->'video') - 'locucion'),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   -- la misma guarda DENTRO del UPDATE: con un vivo no cambia ninguna fila y el chequeo de la versión de abajo lo niega
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'locucion' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612212300 reversa: la locución no quedó apagada';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' IN ('locucion', 'locucion_propuestas')) > 0 THEN
    RAISE EXCEPTION '202612212300 reversa: quedó un paso de locución';
  END IF;
  IF (SELECT limites FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'locucion') FROM antes_r202612212300)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_r202612212300) THEN
    RAISE EXCEPTION '202612212300 reversa: cambió algo más que la locución';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_r202612212300) THEN
    RAISE EXCEPTION '202612212300 reversa: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
