-- REVERSA de 202701012230 · apaga las voces como fichas, quita la voz de Náufrago QUE SEMBRÓ esa migración y devuelve el motor a los tres de antes.
--   · La voz de Náufrago se borra solo si es la sembrada (la nota empieza con «202701012230»); una voz que Emilio cambió después no se toca.
--   · El motor vuelve a kokoro · chatterbox · openai solo si no queda ninguna fila con motor fal (si queda, se niega: esa voz aprobada no se borra a ciegas).
--   · La llave se quita solo si está en true; se niega con encargos vivos (la mesa no cambia de biblioteca a mitad de un encargo). version + 1.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso')) THEN
    RAISE EXCEPTION '202701012230 REVERSA: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012230 REVERSA: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'voces_en_la_biblioteca' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012230 REVERSA: limites.video.voces_en_la_biblioteca no está en true; no se toca';
  END IF;
END $$;

UPDATE public.oficina_tipos_de_grupo
   SET limites = jsonb_set(limites, '{video}', (limites->'video') - 'voces_en_la_biblioteca'), version = version + 1
 WHERE familia = 'video_mesa';

DELETE FROM public.oficina_perfiles_de_voz p USING public.clients c
 WHERE c.id = p.client_id AND c.slug = 'naufrago' AND p.motor = 'fal' AND p.voz = 'el_eric' AND p.nota LIKE '202701012230 ·%';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_perfiles_de_voz WHERE motor = 'fal') THEN
    RAISE EXCEPTION '202701012230 REVERSA: quedan voces aprobadas con motor fal (no las sembró esta migración); no se borran a ciegas';
  END IF;
  ALTER TABLE public.oficina_perfiles_de_voz DROP CONSTRAINT IF EXISTS oficina_perfiles_de_voz_motor;
  ALTER TABLE public.oficina_perfiles_de_voz ADD CONSTRAINT oficina_perfiles_de_voz_motor CHECK (motor IN ('kokoro', 'chatterbox', 'openai'));
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
