-- 202612310205 · ENCIENDE «EL DIRECTOR LEE LAS FICHAS» EN video_mesa · CC2 · 31-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 9 (`video.director_revisa_fichas`, M17 #1393, publicada 31-dic 01:51Z) · Lenovo 21:08Z:
--   la 9 esperaba su publicación; ya está. Herramienta del director que no gasta: con la llave, el turno del director (`dirigir_planos`) suma una sección
--   con la ficha ENTERA de cada ficha de la biblioteca que la mesa citó en la propuesta aprobada (menos los efectos, que ya van en su sección).
--   La ficha describe; el director la lee y decide (Q2 · 23-dic). Lector (con `=== true`): `directorRevisaLasFichas` (src/lib/oficina/video/director.ts),
--   llamado al armar el pedido del director (`orquestador-video.ts`).
-- Solo DATO: `limites.video.director_revisa_fichas = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Suma texto al pedido de un turno que ya se hace; no suma turnos, imágenes ni clips.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- Se niega si el director no está encendido en la plantilla (sin director no hay quien lea las fichas).
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310205_oficina_video_mesa_enciende_director_revisa_fichas_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310205: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310205: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video'->'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310205: el director no está encendido en video_mesa; sin él nadie lee las fichas';
  END IF;
  IF (SELECT limites->'video' ? 'director_revisa_fichas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310205: la llave director_revisa_fichas ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,director_revisa_fichas}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310205: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'director_revisa_fichas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310205: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
