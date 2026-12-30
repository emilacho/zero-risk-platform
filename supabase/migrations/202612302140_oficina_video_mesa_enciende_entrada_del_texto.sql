-- 202612302140 · ENCIENDE LA ENTRADA DEL TEXTO EN video_mesa · CC4 · 30-dic · US$ 0
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 20 (`video.entrada_del_texto`, #1378) · Lenovo 21:08Z: va en el grupo (a), los
--   arreglos que no gastan, como base (no es una opción del director). OBSERVACIÓN de Emilio (muestra 06, 16-dic): cada texto de plano ENTRA
--   (sube un poco y aparece) en vez de estar fijo desde el primer cuadro. Lo lee el paso de componer al pedir el render
--   (`entradaDelTextoEncendida`, src/lib/oficina/orquestador-video.ts) y lo dibuja la composición (`entradasDeLosTextos`).
-- Solo DATO: `limites.video.entrada_del_texto = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ninguno. Son dos animaciones por texto en el mismo render que ya se pide (opacidad y subida); no se llama a ningún modelo.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612302140_oficina_video_mesa_enciende_entrada_del_texto_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302140: no hay exactamente una plantilla video_mesa';
  END IF;
  -- sin componer, nadie lee la llave (la entrada la dibuja la composición)
  IF (SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302140: video_mesa no tiene componer encendido; la entrada del texto no tendría quién la dibuje';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302140: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'entrada_del_texto' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612302140: la llave entrada_del_texto ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,entrada_del_texto}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302140: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'entrada_del_texto' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302140: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
