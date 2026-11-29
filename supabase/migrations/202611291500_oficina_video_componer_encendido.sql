-- 202611291500 · M4a · ENCENDER LA COMPOSICIÓN DEL VIDEO · CC4 · GO Lenovo 29-nov (Emilio 12:40Z «todas las mejoras posibles») · US$ 0 (el servicio de render es nuestro)
-- Solo agrega `limites.video.componer = true` a `video_mesa`: después de unir los clips, el video pasa por el servicio de render (RENDER_HTML_URL) y le dibuja
--   el texto de cada plano (solo las palabras), el cierre con la marca y, si la mesa los pidió, los subtítulos. Cualquier fallo entrega el video unido con su aviso.
-- No toca nada más: ni los pasos, ni los topes, ni las otras llaves (se escribe UNA llave con jsonb_set; lo demás de `limites` queda como esté).
-- Se niega con encargos vivos (salvo los parados esperando al dueño) y si la llave ya existe. Reversa: reversas/202611291500_oficina_video_componer_encendido_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202611291500: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202611291500: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202611291500: video_mesa no tiene limites.video; no se pisa';
  END IF;
  IF (SELECT limites->'video' ? 'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202611291500: limites.video.componer ya existe; no se pisa';
  END IF;
END $$;

UPDATE public.oficina_tipos_de_grupo
  SET limites = jsonb_set(limites, '{video,componer}', 'true'::jsonb, true),
      version = version + 1
  WHERE familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202611291500: la composición no quedó encendida';
  END IF;
END $$;

COMMIT;
