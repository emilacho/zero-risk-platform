-- 202612310600 · ENCIENDE LAS REFERENCIAS DE ESTILO EN video_mesa · CC5 (toma la fila de CC1, Lenovo 31-dic 03:16Z) · 31-dic
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 6 (`imagen_clave.referencias_de_estilo`, S4-09 a) · Lenovo 21:08Z: grupo (b), herramientas del
--   director. Decisión de Emilio 22-dic 07:25Z: «2–5 imágenes de referencia de estilo por pieza SOLO para piezas ilustradas/animadas, base de todas las láminas e
--   imágenes clave (del cliente, nuestras o con licencia; nunca de otras cuentas)». Con la llave, «## Estilo» de la hoja del director ofrece «Referencias de
--   estilo: <id>, <id>» (fotos PROPIAS del cliente; lo que no es propio no se resuelve). Solo con un estilo ilustrado o animado del catálogo; con un estilo de
--   foto, menos de 2 o más de 5, se avisa. Van detrás de las fotos propias del pedido de cada imagen clave y nunca pasan el máximo de fotos del generador.
--   Lector: `referenciasDeEstiloEncendidas` (src/lib/oficina/video/referencias-de-estilo.ts), con `=== true`, más la hoja (`mesa/pedidos.ts`) y las imágenes
--   clave (`orquestador-video.ts`).
-- OJO: la llave NO va en `limites.video` sino en `limites.imagen_clave` (la misma que leen el carrusel y el post; aquí solo se toca la fila de video_mesa).
-- Solo DATO: `limites.imagen_clave.referencias_de_estilo = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno nuevo. Las mismas imágenes clave, con más fotos de entrada dentro del máximo que el generador ya admite; no pide clips ni turnos.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310600_oficina_video_mesa_enciende_referencias_de_estilo_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310600: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'imagen_clave') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310600: video_mesa no tiene limites.imagen_clave como objeto';
  END IF;
  IF (SELECT limites->'imagen_clave' ? 'referencias_de_estilo' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310600: la llave referencias_de_estilo ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{imagen_clave,referencias_de_estilo}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310600: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'imagen_clave'->'referencias_de_estilo' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310600: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
