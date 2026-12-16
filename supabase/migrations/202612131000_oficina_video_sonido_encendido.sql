-- 202612131000 · M6d · ENCENDER LOS EFECTOS DE SONIDO · CC3 · DALE de Emilio con verificación (raw/tasks/2026-12-13-DALE-EMILIO-a-CC3-encender-sonido-con-verificacion.md):
--   «Asegúrate de la estructura de los agentes y que tienen instrucciones como las que mencionas. Si es correcto, dale; si no, encárgate del arreglo.»
--   El arreglo (#1356: los efectos bajan bajo la voz + la mesa los pone solo donde suman) tiene FIRME de CC6 y ya está publicado.
-- Lo mismo que hace el código (`conSonidoEncendido`, src/lib/oficina/video/mezcla.ts), sobre `video_mesa`:
--   · `limites.video.sonido = true`: la hoja pide la línea «Sonido» por plano y el paso que une mezcla los efectos del kit del cliente.
--   · `musica_propia` NO se toca: sigue apagada (no hay dale para eso).
-- No toca los pasos, ni los topes, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si `limites.video` no es un
--   objeto, si la llave `limites.video.sonido` ya existe, o si `musica_propia` estuviera encendida.
-- Reversa: reversas/202612131000_oficina_video_sonido_encendido_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612131000: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612131000: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612131000: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612131000: limites.video.sonido ya existe; no se pisa';
  END IF;
  IF (SELECT limites->'video'->'musica_propia' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') = 'true'::jsonb THEN
    RAISE EXCEPTION '202612131000: musica_propia está encendida sin dale; no se sigue';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo `sonido`, todo quede idéntico (pasos, indicaciones, el resto de limites)
CREATE TEMP TABLE antes_202612131000 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

UPDATE public.oficina_tipos_de_grupo t
   SET limites = jsonb_set(t.limites, '{video}', (t.limites->'video') || '{"sonido": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video'->'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612131000: el sonido no quedó encendido';
  END IF;
  IF (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'sonido') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202612131000) THEN
    RAISE EXCEPTION '202612131000: limites cambió en algo más que video.sonido; no se aplica';
  END IF;
  IF (SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT pasos FROM antes_202612131000)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202612131000) THEN
    RAISE EXCEPTION '202612131000: cambiaron los pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612131000) THEN
    RAISE EXCEPTION '202612131000: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
