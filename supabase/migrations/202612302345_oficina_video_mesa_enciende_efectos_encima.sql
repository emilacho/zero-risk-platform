-- 202612302345 · ENCIENDE LOS EFECTOS ENCIMA EN video_mesa · CC4 · 30-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 12 (`video.efectos_encima`, M4 #1391 y #1420) · Lenovo 21:08Z: grupo (b), herramientas
--   del director que no gastan. El director ya tiene los efectos en su caja: la línea «Efecto:» de cada plano de la hoja y las fichas de la biblioteca
--   del estudio (clase `efecto`, a pedido con `pedir_estudio`), que describen qué hace cada uno, sin reglas de uso; elige uno o «ninguno».
--   Con la llave, los efectos que van ENCIMA del clip (`EFECTOS_ENCIMA`: palabra a lápiz, billete, glitch en el corte…) se dibujan de verdad en el
--   render (`efectosEncimaEncendidos` en src/lib/oficina/orquestador-video.ts → `efectosEncimaDeLaPieza`); apagada, la pieza avisa que no se dibujan.
-- Solo DATO: `limites.video.efectos_encima = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Se dibujan en el mismo render que ya se pide (HTML a video); no se llama a ningún modelo.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612302345_oficina_video_mesa_enciende_efectos_encima_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302345: no hay exactamente una plantilla video_mesa';
  END IF;
  -- sin componer, nadie lee la llave (los efectos encima los dibuja la composición)
  IF (SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302345: video_mesa no tiene componer encendido; los efectos encima no tendrían quién los dibuje';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302345: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'efectos_encima' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612302345: la llave efectos_encima ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,efectos_encima}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302345: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'efectos_encima' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302345: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
