-- 202701012230 · LISTA de interruptores, filas 14 + 10 · LAS VOCES NATURALES DE FAL, LA VOZ DE NÁUFRAGO Y LAS VOCES COMO FICHAS · CC3 · ORDEN de Emilio 1-ene 20:00Z ·
--   ESCRITA, NO APLICADA. No gasta por sí sola: la locución sigue apagada hasta la 202612212300, y sus pasos tienen tope US$ 0 (una voz de pago no se pide).
-- Encargo: raw/tasks/2027-01-01-ORDEN-EMILIO-a-CC1-CC7-terminar-sprint-mejoras-video.md (fila 14 + 10: «perfiles de voz activos como fichas; las 4 voces naturales;
--   la voz 4 es la elegida por Emilio») · LISTA: raw/evidencia/2026-12-30-interruptores/LISTA.md
-- Tres cambios, en una sola transacción:
--   (1) `oficina_perfiles_de_voz.motor` admite 'fal' (las 4 voces naturales de `src/lib/voz/biblioteca.ts`: mm_jovial, mm_narrador, el_liam, el_eric). La CHECK de
--       202611291600 NO se edita (esa migración no se toca): se reemplaza aquí la restricción del motor por una con nombre fijo. Que la voz sea de ESE motor lo sigue
--       comprobando el código al leer (`video/perfil-de-voz.ts`). La regla «solo Kokoro cambia la velocidad» queda igual: fal va a 1,0.
--   (2) el perfil de voz de Náufrago (cliente `naufrago`): motor fal, voz `el_eric` (la voz 4), velocidad 1,0, aprobado por Emilio Pérez el 1-ene 20:00Z (la ORDEN).
--       Se niega si Náufrago ya tiene una voz activa: una voz aprobada no se pisa (cambiarla = desactivar la vieja a propósito).
--   (3) `limites.video.voces_en_la_biblioteca = true` en video_mesa: las voces entran como fichas a la biblioteca de la mesa (`fichasDeVoces()`, #1396). No mete
--       ni saca pasos; version + 1.
-- Se niega con CUALQUIER encargo vivo de la oficina (la mesa relee la plantilla en cada turno: la biblioteca que ve no cambia a mitad de un encargo), si no hay
--   exactamente una plantilla video_mesa, si `limites.video` no es un objeto, si la llave ya existe, si la tabla no está o no tiene exactamente una restricción
--   del motor, o si no hay exactamente un cliente `naufrago`.
-- Reversa: reversas/202701012230_oficina_voces_de_fal_y_voz_de_naufrago_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz') THEN
    RAISE EXCEPTION '202701012230: falta la tabla oficina_perfiles_de_voz (aplicar antes 202611291600)';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso')) THEN
    RAISE EXCEPTION '202701012230: hay encargos de la oficina vivos (también los que esperan al dueño); esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012230: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202701012230: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'voces_en_la_biblioteca' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202701012230: limites.video.voces_en_la_biblioteca ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.clients WHERE slug = 'naufrago') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202701012230: no hay exactamente un cliente naufrago';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_perfiles_de_voz p JOIN public.clients c ON c.id = p.client_id WHERE c.slug = 'naufrago' AND p.activo) THEN
    RAISE EXCEPTION '202701012230: Náufrago ya tiene una voz activa; no se pisa (desactivarla a propósito antes)';
  END IF;
END $$;

-- (1) el motor admite fal: se busca la restricción del motor por su definición (el nombre lo puso Postgres en 202611291600), debe ser exactamente una
DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN SELECT conname FROM pg_constraint
            WHERE conrelid = 'public.oficina_perfiles_de_voz'::regclass AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%motor%' AND pg_get_constraintdef(oid) NOT LIKE '%velocidad%'
  LOOP
    n := n + 1;
    EXECUTE format('ALTER TABLE public.oficina_perfiles_de_voz DROP CONSTRAINT %I', r.conname);
  END LOOP;
  IF n <> 1 THEN
    RAISE EXCEPTION '202701012230: se esperaba exactamente una restricción del motor y hay %', n;
  END IF;
  ALTER TABLE public.oficina_perfiles_de_voz ADD CONSTRAINT oficina_perfiles_de_voz_motor CHECK (motor IN ('kokoro', 'chatterbox', 'openai', 'fal'));
END $$;

-- (2) la voz de Náufrago: Eric por fal (la voz 4, elegida por Emilio · ORDEN 1-ene 20:00Z)
INSERT INTO public.oficina_perfiles_de_voz (client_id, motor, voz, velocidad, aprobado_por, aprobado_en, activo, nota)
SELECT c.id, 'fal', 'el_eric', 1.0, 'Emilio Pérez', '2027-01-01T20:00:00Z'::timestamptz, true,
       '202701012230 · fila 14 + 10 · la voz 4 (Eric, ElevenLabs por fal), elegida por Emilio entre las 4 voces naturales del reel de Andrés'
  FROM public.clients c WHERE c.slug = 'naufrago';

-- (3) las voces como fichas en la biblioteca de la mesa
CREATE TEMP TABLE antes_202701012230 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo t
     SET limites = jsonb_set(t.limites, '{video}', (t.limites->'video') || '{"voces_en_la_biblioteca": true}'::jsonb),
         version = t.version + 1
   WHERE t.familia = 'video_mesa'
     AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202701012230: hay encargos de la oficina vivos; esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.oficina_perfiles_de_voz'::regclass AND conname = 'oficina_perfiles_de_voz_motor') <> 1 THEN
    RAISE EXCEPTION '202701012230: la restricción nueva del motor no quedó';
  END IF;
  IF (SELECT count(*) FROM public.oficina_perfiles_de_voz p JOIN public.clients c ON c.id = p.client_id
       WHERE c.slug = 'naufrago' AND p.activo AND p.motor = 'fal' AND p.voz = 'el_eric' AND p.velocidad = 1.0) <> 1 THEN
    RAISE EXCEPTION '202701012230: la voz de Náufrago no quedó (una sola activa: Eric por fal a 1,0)';
  END IF;
  IF (SELECT limites->'video'->'voces_en_la_biblioteca' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202701012230: la llave no quedó en true (booleano)';
  END IF;
  IF (SELECT jsonb_set(limites, '{video}', (limites->'video') - 'voces_en_la_biblioteca') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202701012230) THEN
    RAISE EXCEPTION '202701012230: limites cambió en algo más que video.voces_en_la_biblioteca; no se aplica';
  END IF;
  IF (SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT pasos FROM antes_202701012230)
     OR (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT indicaciones FROM antes_202701012230) THEN
    RAISE EXCEPTION '202701012230: cambiaron los pasos o las indicaciones; no se aplica';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202701012230) THEN
    RAISE EXCEPTION '202701012230: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
