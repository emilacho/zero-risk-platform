-- REVERSA de 202612131200 · APAGAR EL KIT DE PERSONAJE, PRODUCTO Y LUGAR en `video_mesa` · CC1
-- Quita la llave `limites.imagen_clave.kit` (sin ella, `configDelKit` da apagado: la pieza sale como antes) y nada más. version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, o si el kit no está EXACTAMENTE
--   como lo dejó la ida (`{"encendido": true}`): si alguien le cambió algo a mano, no se borra a ciegas.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612131200 REVERSA: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612131200 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'imagen_clave'->'kit' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM '{"encendido": true}'::jsonb THEN
    RAISE EXCEPTION '202612131200 REVERSA: el kit no está como lo dejó la ida; no se borra a ciegas';
  END IF;
END $$;

CREATE TEMP TABLE antes_202612131200_rev ON COMMIT DROP AS
  SELECT limites, pasos, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

UPDATE public.oficina_tipos_de_grupo t
   SET limites = t.limites #- '{imagen_clave,kit}',
       version = t.version + 1
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'imagen_clave' ? 'kit' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612131200 REVERSA: la llave kit sigue ahí';
  END IF;
  IF (SELECT limites FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites #- '{imagen_clave,kit}' FROM antes_202612131200_rev) THEN
    RAISE EXCEPTION '202612131200 REVERSA: los límites cambiaron en algo más que imagen_clave.kit; no se aplica';
  END IF;
  IF (SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT pasos FROM antes_202612131200_rev) THEN
    RAISE EXCEPTION '202612131200 REVERSA: los pasos cambiaron; no se aplica';
  END IF;
END $$;

COMMIT;
