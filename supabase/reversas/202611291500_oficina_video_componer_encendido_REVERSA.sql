-- REVERSA de 202611291500 · quita `limites.video.componer` de `video_mesa`: el video unido vuelve a salir sin textos ni cierre de marca · CC4 · US$ 0
-- Se niega con encargos vivos y si la llave no está en `true`. No toca nada más.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202611291500 (reversa): hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202611291500 (reversa): limites.video.componer no está encendida; no se toca';
  END IF;
END $$;

UPDATE public.oficina_tipos_de_grupo
  SET limites = jsonb_set(limites, '{video}', (limites->'video') - 'componer'),
      version = version + 1
  WHERE familia = 'video_mesa';

DO $$
BEGIN
  IF (SELECT limites->'video' ? 'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202611291500 (reversa): la llave no se quitó';
  END IF;
END $$;

COMMIT;
