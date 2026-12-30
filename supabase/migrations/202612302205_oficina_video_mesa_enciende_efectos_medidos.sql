-- 202612302205 · ENCIENDE EL NIVEL DE LOS EFECTOS POR MEDIDA (fila 18 de la LISTA de interruptores) · CC3 · 30-dic · US$ 0
-- LISTA aprobada por Lenovo (30-dic 21:08Z), grupo (a) «arreglos que no gastan»; reparto de CC7 (21:05Z): la 18 es de CC3.
-- Qué arregla: hoy el nivel de los efectos va fijo (o de oído). Con la llave, el unidor mide cada toma y la voz y deja los efectos 6 dB bajo la voz
--   (aceptable 3–9 dB, momentánea de 400 ms), y devuelve la medida, que va al artefacto; a Riesgos solo lo fuera de rango (#1404, M6 B ·
--   Emilio 21-dic 21:27Z «medido en cada pieza, Emilio NO elige a oído»). Lector: `efectosMedidosEncendido` (src/lib/oficina/video/mezcla.ts),
--   que lee el video de la mesa al armar la pieza (orquestador-video.ts → `mezclaDeLaPieza`). El grabado no lo lee: por eso va solo en video_mesa.
-- Solo DATO: `limites.video.efectos_medidos = true` en video_mesa. No toca pasos, indicaciones, tope, `activo` ni otra llave. version + 1.
-- Se niega si el sonido de la pieza (`limites.video.sonido`) no está en true: sin efectos no hay nada que medir.
-- Gasto: ninguno. La medida es CPU del unidor (ffmpeg); no se llama a ningún modelo.
-- GUARDA (ORDEN de Emilio 30-dic B): 0 encargos vivos de video_mesa, DENTRO del mismo UPDATE y con la tabla de encargos bloqueada hasta el COMMIT.
-- NO APLICADA: solo con la certificación de otro CC y la aplicación de CC7 (salud 5 min antes y después).
-- Reversa: supabase/reversas/202612302205_oficina_video_mesa_enciende_efectos_medidos_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612302205: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612302205: video_mesa no tiene limites.video como objeto';
  END IF;
  IF (SELECT limites->'video'->'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302205: el sonido de la pieza no está encendido; sin efectos no hay nada que medir';
  END IF;
  IF (SELECT limites->'video' ? 'efectos_medidos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612302205: la llave efectos_medidos ya existe; no se pisa';
  END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = jsonb_set(g.limites, '{video,efectos_medidos}', 'true'::jsonb, true), version = g.version + 1
  WHERE g.familia = 'video_mesa'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612302205: hay encargos vivos de video_mesa; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'efectos_medidos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612302205: la llave no quedó en true (booleano)';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
