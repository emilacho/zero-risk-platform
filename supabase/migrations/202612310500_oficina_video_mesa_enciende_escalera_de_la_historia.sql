-- 202612310500 · ENCIENDE LA ESCALERA DE LA HISTORIA EN video_mesa · CC5 (toma la fila de CC1, Lenovo 31-dic 03:16Z) · 31-dic · sin gasto nuevo
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 5 (`video.escalera_de_la_historia`, S4-03) · Lenovo 21:08Z: grupo (b), herramientas
--   del director. Con la llave, la hoja del director lleva, dentro de «## Estructura», «Niveles:» (los que aplica la pieza: guía, no reja; el sello va siempre),
--   «En juego:» y «Pregunta:» (si los declara), «Tensión:» por plano (con «arco») y «Rol: giro» en el cuerpo (con los 6), más la lista de revisión del guion
--   por capas. Lo que la mesa declara se guarda con el guion (`escalera`) y lo leen quienes revisan la pieza y la tarjeta del dueño (`guionLegible`, con la
--   curva de tensión). Lo que falta: en una sola pieza vuelve UNA vez a la mesa con la pregunta; en las propuestas (sin preguntas) se avisa y la pieza va sin
--   escalera. Lector: `escaleraEncendida` (src/lib/oficina/video/escalera.ts), con `=== true`, más la hoja (`mesa/pedidos.ts`), el traductor (`video/guion.ts`)
--   y los parámetros (`video/propuestas.ts`).
-- Solo DATO: `limites.video.escalera_de_la_historia = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. No pide imágenes ni clips ni turnos nuevos; en las propuestas no suma rondas (lo que falta se avisa). En la mesa de UNA pieza, lo que falta
--   vuelve a la mesa dentro de las preguntas que la plantilla ya permite (`maxPreguntas`), como cualquier otra falta de la hoja.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310500_oficina_video_mesa_enciende_escalera_de_la_historia_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310500: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310500: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'escalera_de_la_historia' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310500: la llave escalera_de_la_historia ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,escalera_de_la_historia}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310500: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'escalera_de_la_historia' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310500: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
