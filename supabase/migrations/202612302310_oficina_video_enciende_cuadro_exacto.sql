-- 202612302310 · ENCIENDE EL CUADRO EXACTO DEL UNIDOR (fila 17 de la LISTA de interruptores) · CC3 · 30-dic · US$ 0
-- LISTA aprobada por Lenovo (30-dic 21:08Z), grupo (a) «arreglos que no gastan»; reparto de CC7 (21:05Z): la 17 es de CC3.
-- Qué arregla: hoy el unidor corta cada clip y después lo lleva a 30 cuadros, y la imagen se adelanta al sonido un cuadro por cada clip anterior.
--   Con la llave, la plataforma le pide `cuadro_exacto: true` y el cuadro del clip cae en el mismo cuadro del video unido (#1402 · hallazgo
--   raw/findings/2026-12-22-cc3-unidor-adelanta-un-cuadro-por-clip.md). Lector: `cuadroExactoEncendido` (src/lib/oficina/video/cuadro-exacto.ts),
--   que leen el video de la mesa (orquestador-video.ts, la pieza y los borradores) y el video grabado (video/paso-grabado.ts).
-- Solo DATO: `limites.video.cuadro_exacto = true` en las DOS plantillas que unen clips, video_mesa y video_grabado. No toca pasos, indicaciones,
--   tope, `activo` ni otra llave. version + 1 en cada una. NO ACTIVA el grabado (sigue `activo = false`: activarlo es decisión de Emilio).
-- Gasto: ninguno. Es el mismo ffmpeg del unidor con otro orden (primero 30 cuadros, después el corte).
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de las dos familias, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612302310_oficina_video_enciende_cuadro_exacto_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado') FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado')) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION '202612302310: no hay exactamente una plantilla video_mesa y una video_grabado';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado') AND jsonb_typeof(limites->'video') = 'object') IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION '202612302310: alguna de las dos no tiene limites.video como objeto';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado') AND limites->'video' ? 'cuadro_exacto') THEN
    RAISE EXCEPTION '202612302310: la llave cuadro_exacto ya existe en alguna; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,cuadro_exacto}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia IN ('video_mesa', 'video_grabado')
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ('video_mesa', 'video_grabado'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN
    RAISE EXCEPTION '202612302310: hay encargos vivos de video; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ('video_mesa', 'video_grabado') AND limites->'video'->'cuadro_exacto' = 'true'::jsonb) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION '202612302310: la llave no quedó en true (booleano) en las dos';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
