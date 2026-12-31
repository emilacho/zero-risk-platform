-- 202612310820 · ENCIENDE «LAS FRASES QUE SUENAN A IA, FUERA DEL VIDEO» EN EL POST Y EL CARRUSEL · CC5 (Lenovo 31-dic 07:58Z) · 31-dic · sin gasto
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 31 (`frases_de_ia.fuera_del_video`, S4-05 c, #1410 de CC2). El chequeo de código que ya corre
--   en el video (frases y formas que suenan a texto generado) se suma a los controles del copy del post y del carrusel: cada hallazgo es una ficha de
--   SUGERENCIA en «texto» (nunca bloquea), con la reescritura exacta cuando la hay (sin modelo). Lector: `frasesDeIAFueraDelVideo`
--   (src/lib/oficina/frases-de-ia.ts), con `=== true`; lo usan los controles del post (`orquestador.ts`, paso `chequeos`) y del carrusel
--   (`orquestador-laminas.ts`, paso `chequeos_laminas`). El kit queda fuera por código, aunque la llave estuviera puesta (por eso no se toca kit_mesa ni kit_historias).
-- Solo DATO, en 4 plantillas: post_img, post_mesa, carrusel_ig_v1 y carrusel_mesa. Hoy ninguna tiene `limites.frases_de_ia`: la ida crea ese objeto con
--   solo `fuera_del_video: true` (si ya existiera, lo conserva y solo suma la llave). No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1 en cada una.
-- Gasto: ninguno. Es código puro, sin modelo ni proveedor: US$ 0 por pieza.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de CADA una de las 4 familias, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el
--   COMMIT. Si una sola familia tiene vivos, cambian menos de 4 filas y se niega TODO (nada a medias).
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310820_oficina_post_y_carrusel_enciende_frases_de_ia_fuera_del_video_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa') FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')) IS DISTINCT FROM 4
     OR (SELECT count(DISTINCT familia) FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')) IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION '202612310820: no hay exactamente una plantilla de cada una (post_img, post_mesa, carrusel_ig_v1, carrusel_mesa)';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')
             AND limites ? 'frases_de_ia' AND jsonb_typeof(limites->'frases_de_ia') IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION '202612310820: alguna plantilla tiene limites.frases_de_ia y no es un objeto';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')
             AND limites->'frases_de_ia' ? 'fuera_del_video') THEN
    RAISE EXCEPTION '202612310820: la llave fuera_del_video ya existe en alguna plantilla; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{frases_de_ia}', COALESCE(g.limites->'frases_de_ia', '{}'::jsonb) || '{"fuera_del_video": true}'::jsonb, true), version = g.version + 1
  WHERE g.familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = g.familia);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 4 THEN
    RAISE EXCEPTION '202612310820: hay encargos vivos en alguna de las 4 familias; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')
      AND limites->'frases_de_ia'->'fuera_del_video' = 'true'::jsonb) IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION '202612310820: la llave no quedó en true (booleano) en las 4 plantillas';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
