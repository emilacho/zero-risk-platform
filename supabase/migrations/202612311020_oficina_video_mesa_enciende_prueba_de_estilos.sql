-- 202612311020 · ENCIENDE LA PRUEBA DE ESTILOS EN video_mesa · CC1 (fila 11, orden de Lenovo 10:10Z) · 31-dic · gasta centavos, con tope
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 11 (`imagen_clave.prueba_de_estilos`, M3, #1398 de CC2).
--   Con la llave, el paso de las imágenes clave del BORRADOR (las propuestas) dibuja, DESPUÉS del storyboard, el plano 1 de la primera propuesta en los
--   estilos de las 3 propuestas: la misma escena y solo la capa de estilo distinta. La tarjeta del dueño los trae (`pruebaDeEstilosDeLaTarjeta`) y el
--   dueño puede aprobar una propuesta con OTRO estilo (`propuestas-aprobar`, `estilo`): las imágenes clave finales llevan esa capa.
--   Lectores: `configDeLaPruebaDeEstilos` (src/lib/oficina/video/prueba-de-estilos.ts, `encendido === true`, `cuantos` 2 o 3) desde
--   `orquestador-video.ts` (el borrador de las imágenes clave) y el estilo elegido en la aprobación.
-- Solo DATO: `limites.imagen_clave.prueba_de_estilos = {"encendido": true, "cuantos": 3}` en la fila de video_mesa. No toca pasos, indicaciones, tope,
--   `activo` ni otra llave. version + 1.
-- Gasto: 3 imágenes de BORRADOR por encargo (calidad low, ~US$ 0,02 cada una según `COSTO_ESTIMADO_POR_IMAGEN_DEL_BORRADOR_USD`), dentro del tope del
--   paso `imagenes_clave` (que no cambia): si no cabe, esa versión no se dibuja y queda una ficha. Elegir otro estilo no suma imágenes.
-- FALTA LA PANTALLA: el tablero todavía no muestra la prueba (espera el boceto que Emilio apruebe). NO se aplica hasta que la pantalla esté publicada.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC, la pantalla publicada, el «dale» de Emilio y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612311020_oficina_video_mesa_enciende_prueba_de_estilos_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612311020: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'imagen_clave') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612311020: video_mesa no tiene limites.imagen_clave como objeto';
  END IF;
  IF (SELECT limites->'imagen_clave' ? 'prueba_de_estilos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612311020: la llave prueba_de_estilos ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'imagenes_clave' AND p->>'funcion' = 'imagenes_clave') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612311020: video_mesa no tiene exactamente un paso imagenes_clave (sin él la llave no la lee nadie)';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{imagen_clave,prueba_de_estilos}', '{"encendido": true, "cuantos": 3}'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612311020: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'imagen_clave'->'prueba_de_estilos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM '{"encendido": true, "cuantos": 3}'::jsonb THEN
    RAISE EXCEPTION '202612311020: la llave no quedó como {"encendido": true, "cuantos": 3}';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
