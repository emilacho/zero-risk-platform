-- 202612310930 · ENCIENDE LA CRÍTICA DURA ANTES DE PAGAR EN video_mesa · CC1 (fila 8, orden de Lenovo 09:24Z) · 31-dic · gasta poco, con tope
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 8 (`video.critica_dura`, M9 «antes», #1419 de CC2).
--   Con la llave, el revisor de las imágenes clave (`revisar_imagenes_clave`, el mismo agente y el mismo paso de hoy) mira además la pieza ENTERA
--   como un director exigente, ANTES de pagar los clips, y devuelve sus puntos en `critica`. Todo punto, leve o grave, llega a la mesa (D9): la devuelve
--   UNA vez con la crítica en su aviso (`vuelve_a.max = 1`, la vuelta que el paso ya tiene). Si ya volvió o no cabe en el tope, sigue con una ficha de
--   SUGERENCIA: nunca frena. Lectores: `criticaDuraEncendida` (src/lib/oficina/video/imagen-clave.ts), con `=== true`, desde el pedido del revisor
--   (`orquestador-video.ts`, paso `revisar_imagenes_clave`) y desde lo que hace la sala con su respuesta (`procesarRevisionDeImagenesClave`).
-- Solo DATO: `limites.video.critica_dura = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: el revisor es el mismo turno de hoy (su tope sigue en US$ 0,50), con un pedido algo más largo. Lo que puede costar de más es la vuelta a la
--   mesa cuando la crítica trae puntos: a lo sumo UNA por encargo, al costo de `costoDeVolver` (los topes de los pasos de la mesa a la revisión más una
--   pasada de la mesa), y solo si cabe en el tope del encargo (`cabeLaVuelta`); si no cabe, no vuelve. El tope del encargo no cambia.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC, el «dale» de Emilio al gasto y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310930_oficina_video_mesa_enciende_critica_dura_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310930: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310930: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'critica_dura' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310930: la llave critica_dura ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'revisar_imagenes_clave') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310930: video_mesa no tiene exactamente un paso revisar_imagenes_clave (sin él la llave no la lee nadie)';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,critica_dura}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310930: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'critica_dura' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310930: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
