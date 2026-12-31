-- 202612310810 · ENCIENDE LA GUÍA DE LA CAMPAÑA EN post_mesa Y carrusel_mesa · CC1 · 31-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 30 (`guia_de_la_campana`, M15 a #1397) · Lenovo 07:58Z: primero lo que no gasta.
--   Con la llave, el post y el carrusel congelan al abrir la mesa la guía de estilo que la gran idea dejó en LO DECIDIDO del brief
--   («FIJO · paleta / lente / textura / estilo: …»); la dirección la recibe al integrar («La heredas, no la eliges») y el CÓDIGO cierra cada pedido
--   de imagen (borrador de cada propuesta, imagen final y su corrección) con el mismo bloque fijo. Sin guía en LO DECIDIDO, todo como hoy.
--   Lectores, todos con `=== true`: `guiaEnImagenEncendida` (src/lib/oficina/video/estilos.ts) desde `guiaDeLaPiezaDeImagen`
--   (src/lib/oficina/mesa/orquestador.ts), que solo deja pasar post y carrusel; después leen lo congelado `reglaDeLaGuiaEnImagen` (mesa/pedidos.ts)
--   y `conLaGuiaDeLaCampana` (video/estilos.ts) en los pedidos de imagen.
-- Solo DATO: `limites.guia_de_la_campana = true` en la fila de post_mesa y en la de carrusel_mesa. No toca pasos, indicaciones, topes, `activo`
--   ni otra llave. version + 1 en cada una.
-- Gasto: ninguno. La guía cambia el TEXTO de cada pedido, no cuántas imágenes se piden ni cuántas vueltas da la mesa.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de post_mesa y de carrusel_mesa, DENTRO del mismo UPDATE y con la tabla de encargos
--   bloqueada hasta el COMMIT. Las dos filas cambian juntas o ninguna.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310810_oficina_mesas_de_imagen_enciende_guia_de_la_campana_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_mesa', 'carrusel_mesa') FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'post_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310810: no hay exactamente una plantilla post_mesa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'carrusel_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310810: no hay exactamente una plantilla carrusel_mesa';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_mesa', 'carrusel_mesa') AND jsonb_typeof(limites) IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION '202612310810: post_mesa o carrusel_mesa no tiene limites como objeto';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_mesa', 'carrusel_mesa') AND limites ? 'guia_de_la_campana') THEN
    RAISE EXCEPTION '202612310810: la llave guia_de_la_campana ya existe en post_mesa o carrusel_mesa; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{guia_de_la_campana}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia IN ('post_mesa', 'carrusel_mesa')
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ('post_mesa', 'carrusel_mesa'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN
    RAISE EXCEPTION '202612310810: hay encargos vivos de post_mesa o carrusel_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_mesa', 'carrusel_mesa') AND limites->'guia_de_la_campana' = 'true'::jsonb) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION '202612310810: la llave no quedó en true (booleano) en las dos plantillas';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
