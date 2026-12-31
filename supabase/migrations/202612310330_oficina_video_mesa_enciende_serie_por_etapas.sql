-- 202612310330 · ENCIENDE LA SERIE POR ETAPAS EN video_mesa · CC5 (toma la fila de CC1, Lenovo 31-dic 03:16Z) · 31-dic · sin gasto nuevo
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 3 (`video.serie_por_etapas`, M10 b) · Lenovo 21:08Z: grupo (b), herramientas
--   del director. Con la llave, la hoja del director ofrece «## Serie por etapas» (imagen guía, encuadre y luz) y la línea «Etapa: k de N · lo que cambia»
--   en cada plano de la serie. Si la mesa la escribe COMPLETA, la imagen guía (una foto propia o generada UNA vez) va de referencia en la imagen clave de
--   cada etapa, y el encuadre y la luz van palabra por palabra en cada imagen clave y cada clip. Si no la escribe, todo como hoy. Lector: `seriePorEtapasEncendida`
--   (src/lib/oficina/video/serie.ts), con `=== true`, más la hoja (`mesa/pedidos.ts`), el traductor (`video/guion.ts`) y los parámetros (`video/propuestas.ts`).
-- Solo DATO: `limites.video.serie_por_etapas = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ningún tope nuevo. La imagen guía generada es UNA imagen más del paso `imagenes_clave`, pedida con el mismo `pedir` y dentro del mismo tope del
--   paso y del encargo (`cabe()`, src/lib/oficina/orquestador-video.ts); si no cabe, queda una ficha y la serie va solo con su texto. Con «foto:», no dibuja nada.
--   En final se reusa la guía del borrador aprobado (no se paga otra).
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310330_oficina_video_mesa_enciende_serie_por_etapas_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310330: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310330: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'serie_por_etapas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310330: la llave serie_por_etapas ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,serie_por_etapas}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310330: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'serie_por_etapas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310330: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
