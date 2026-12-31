-- 202612310620 · ENCIENDE LAS PISTAS DEL PLANO EN video_mesa · CC1 (fila 7, ofrecida por CC5 a las 05:57Z, orden de Lenovo 03:16Z) · 31-dic · sin gasto nuevo
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 7 (`video.pistas_del_plano`, S4-01) · Lenovo 21:08Z: grupo (b), herramientas del director.
--   Con la llave, cada plano de la hoja del director pide «Sujeto: qué hace · anticipa <s> · arranca <s> · frena <s>» (el movimiento del sujeto, aparte de
--   la cámara) y «Punto de luz: fuente · desde dónde · qué ilumina» (UNA fuente), y la caja del director suma la guía de curvas por intención (S4-06 b).
--   Lo que la mesa escribe se guarda en cada plano del guion; el clip se pide armado por columnas (sujeto, cámara, luz, cómo termina y lo libre como
--   «Detail») y la imagen clave lleva su punto de luz. Lo que falta: en una sola pieza vuelve UNA vez a la mesa con la pregunta; en las propuestas (sin
--   preguntas) se avisa y ese plano va sin esa pista. Lector: `pistasDelPlanoEncendidas` (src/lib/oficina/video/pistas.ts) y los parámetros
--   (`video/propuestas.ts`), con `=== true`, más la hoja (`mesa/pedidos.ts`), el traductor (`video/guion.ts`), el clip (`video/planos.ts`) y la imagen clave
--   (`video/imagen-clave.ts`).
-- Solo DATO: `limites.video.pistas_del_plano = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Los mismos turnos, imágenes y clips que con la llave apagada: las pistas cambian el TEXTO de cada pedido, no cuántos se piden ni su
--   duración. En la mesa de UNA pieza, lo que falta vuelve a la mesa dentro de las preguntas que la plantilla ya permite (`maxPreguntas`).
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310620_oficina_video_mesa_enciende_pistas_del_plano_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310620: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310620: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'pistas_del_plano' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310620: la llave pistas_del_plano ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,pistas_del_plano}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310620: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'pistas_del_plano' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310620: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
