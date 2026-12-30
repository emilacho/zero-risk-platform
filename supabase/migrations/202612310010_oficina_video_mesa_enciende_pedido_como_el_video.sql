-- 202612310010 · ENCIENDE EL PEDIDO «COMO EL VIDEO» EN video_mesa · CC1 · 31-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 1 (`video.pedido_como_el_video`, M1 #1394) · Lenovo 21:08Z: grupo (b), herramientas
--   del director que no gastan. Con la llave, el director escribe cada foto que nombra con su papel («foto:<id> (úsala para: … · no copies: …)»)
--   y el bloque «## Lo que no cambia» es obligatorio; la imagen clave le dice al generador para qué se usa cada foto y qué NO se copia, y cada clip
--   lleva su ficha técnica (proporción y 30 fps), como el pedido del video de referencia. Lectores (todos con `=== true`):
--   `pedidoComoElVideoEncendido` (src/lib/oficina/video/planos.ts), la hoja (`mesa/pedidos.ts`), el traductor (`video/propuestas.ts`, `video/guion.ts`)
--   y la imagen clave (`video/imagen-clave.ts`).
-- Solo DATO: `limites.video.pedido_como_el_video = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Cambia el texto de los pedidos que ya se hacen; no suma imágenes, clips ni turnos.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310010_oficina_video_mesa_enciende_pedido_como_el_video_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310010: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310010: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'pedido_como_el_video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310010: la llave pedido_como_el_video ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,pedido_como_el_video}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310010: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'pedido_como_el_video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310010: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
