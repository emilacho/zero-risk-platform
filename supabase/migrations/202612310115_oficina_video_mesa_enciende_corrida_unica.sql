-- 202612310115 · ENCIENDE LA CORRIDA ÚNICA EN video_mesa · CC1 · 31-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 2 (`video.corrida_unica`, M10 a #1414) · Lenovo 21:08Z: grupo (b), herramientas
--   del director que no gastan. Con la llave, la hoja del director ofrece «Continúa: sí | no» en cada plano; los planos SEGUIDOS que dicen «Continúa»
--   se piden al generador en UN solo clip, con un tramo por plano («[0–4 s] … [4–8 s] …»), así la escena no salta entre planos. La corrida se corta
--   cuando la suma pasaría lo que el modelo admite por clip; un plano con ensayo 3D abre la suya. Lector: `corridaUnicaEncendida`
--   (src/lib/oficina/video/corrida.ts), con `=== true`, más la hoja (`mesa/pedidos.ts`) y los parámetros (`video/propuestas.ts`).
-- Solo DATO: `limites.video.corrida_unica = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: el mismo. Un clip que junta N planos pide los mismos segundos, con el mismo modelo, resolución y proporción, que los N sueltos, y la tarifa
--   del proveedor es lineal en los segundos (`costoDelPedido`, src/lib/video/higgsfield.ts); solo cambia el redondeo de cada pedido a la diezmilésima.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310115_oficina_video_mesa_enciende_corrida_unica_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310115: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310115: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'corrida_unica' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310115: la llave corrida_unica ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,corrida_unica}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310115: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'corrida_unica' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310115: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
