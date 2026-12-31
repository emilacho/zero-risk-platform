-- 202612310640 · ENCIENDE «EL ÚLTIMO CUADRO CONTINÚA» EN video_mesa · CC5 (toma la fila de CC1, Lenovo 31-dic 03:16Z) · 31-dic · sin gasto nuevo
-- ORDEN de Emilio 30-dic (B) · LISTA de interruptores fila 4 (`video.ultimo_cuadro_continua`, M10 c) · Lenovo 21:08Z: grupo (b), herramientas
--   del director. Vara de Emilio (21-dic 21:30Z): «último cuadro de un plano = inicio del siguiente cuando la escena sigue». La hoja ya lleva «Continúa: sí | no»
--   (la trae la corrida única, encendida). Con esta llave, el clip de un plano que continúa ESPERA al clip anterior y arranca de su último cuadro REAL (el del
--   segundo en que la unión lo corta). Con la corrida única también encendida, los planos que continúan y caben en un clip ya van en una sola toma; esta llave
--   cubre el plano que NO cabe: abre la toma siguiente desde el último cuadro de la anterior. Respaldo B: si el cuadro no sale, la imagen de cierre del plano
--   anterior; si tampoco, el primer cuadro de siempre; cada respaldo con su aviso en el video. Lector: `ultimoCuadroContinuaEncendido`
--   (src/lib/oficina/video/continuidad.ts), con `=== true`, más el traductor (`video/guion.ts`), los pedidos (`video/planos.ts`) y el motor (`orquestador-video.ts`).
-- Solo DATO: `limites.video.ultimo_cuadro_continua = true` en la fila de video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Gasto: ningún tope nuevo y ningún clip más. Los clips son los mismos; solo cambia el orden (el que continúa sale cuando el anterior está listo). Todos se
--   cotizan juntos contra el tope antes del primer envío y a los que esperan se les reserva su parte (`cotizarYEnviar`). El último cuadro lo saca ffmpeg en
--   el servidor (el mismo `@ffmpeg-installer` de los videos del cerebro), sin proveedor: US$ 0. Si el anterior falla, los que continúan NO se envían (no se cobran).
--   Lo único que crece es la espera: el plazo suma una tanda por eslabón de la cadena más larga (`plazoDeLaCadena`).
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612310640_oficina_video_mesa_enciende_ultimo_cuadro_continua_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310640: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310640: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video' ? 'ultimo_cuadro_continua' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310640: la llave ultimo_cuadro_continua ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,ultimo_cuadro_continua}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310640: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'ultimo_cuadro_continua' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310640: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
