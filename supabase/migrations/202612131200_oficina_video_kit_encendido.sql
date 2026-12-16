-- 202612131200 · M2 · ENCENDER EL KIT DE PERSONAJE, PRODUCTO Y LUGAR · CC1 · DALE de Emilio 13-dic 09:25Z (vía Lenovo: «SÍ» a `limites.imagen_clave.kit.encendido = true`)
-- Lo mismo que hace el código (`conKitEncendido`, src/lib/oficina/video/kit.ts), sobre `video_mesa`:
--   · `limites.imagen_clave.kit = {"encendido": true}`: antes de las imágenes clave, una lámina por cada elemento CREADO (sin foto real) que sale en 2 o más planos;
--     viaja de referencia en cada imagen clave y en cada clip donde sale. Los demás valores del kit (`min_planos` 2, `size` 1536x1024) quedan por omisión.
--   · Gasta DENTRO del tope del paso de imagen clave que ya existe (si no cabe, la lámina no se pide y queda una ficha). Medido en seco: US$ 0–0,30 por pieza.
-- No toca los pasos, ni el margen, ni los topes, ni las demás llaves de límites (ni las de `imagen_clave`). version + 1 (no fija cuál: va después del sonido).
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si `limites.imagen_clave` no es un
--   objeto o si ya trae la llave `kit` (no se pisa una configuración puesta a mano).
-- Reversa: reversas/202612131200_oficina_video_kit_encendido_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612131200: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612131200: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'imagen_clave') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612131200: limites.imagen_clave no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'imagen_clave' ? 'kit' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612131200: limites.imagen_clave.kit ya existe; no se pisa';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo `imagen_clave.kit`, los límites y los pasos queden idénticos
CREATE TEMP TABLE antes_202612131200 ON COMMIT DROP AS
  SELECT limites, pasos, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

UPDATE public.oficina_tipos_de_grupo t
   SET limites = t.limites || jsonb_build_object('imagen_clave', (t.limites->'imagen_clave') || '{"kit": {"encendido": true}}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'imagen_clave'->'kit' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM '{"encendido": true}'::jsonb THEN
    RAISE EXCEPTION '202612131200: el kit no quedó encendido';
  END IF;
  IF (SELECT limites #- '{imagen_clave,kit}' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202612131200) THEN
    RAISE EXCEPTION '202612131200: los límites cambiaron en algo más que imagen_clave.kit; no se aplica';
  END IF;
  IF (SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT pasos FROM antes_202612131200) THEN
    RAISE EXCEPTION '202612131200: los pasos cambiaron; no se aplica';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612131200) THEN
    RAISE EXCEPTION '202612131200: la versión no subió exactamente en 1';
  END IF;
END $$;

COMMIT;
