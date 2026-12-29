-- 202612221800 · LA EXPRESIÓN Y EL IDIOMA DE LA VOZ DEL CLIENTE · CC3 · 22-dic · Sprint 4 · S4-16 (b) · US$ 0
-- Decisión de Emilio (S4-16, 16:11Z): «(2) tono, edad y ritmo como campos del perfil de voz». Lenovo (16:55Z): «(1) sí, migración NUEVA aparte,
-- sin aplicar; la `202611291600` no se toca. (2) sí: edad y tono se fijan al crear la voz; ritmo, expresión e idioma al leer».
-- Tres columnas OPCIONALES en `oficina_perfiles_de_voz`:
--  · `expresion`: sobria · media · viva (Chatterbox → exaggeration 0,3 · 0,5 · 0,7; OpenAI → instrucción de lectura; Kokoro no la cambia → aviso).
--  · `idioma`: código de dos letras (Chatterbox lee 23; OpenAI sigue la instrucción; Kokoro solo español → aviso).
--  · `ritmo` (Lenovo 18:55Z, «opción (b) ampliada»): × la velocidad de hoy, 0,7–1,3. OpenAI → instrucción; Chatterbox → `atempo` después de
--    generar, solo 0,9–1,1 (fuera → aviso); Kokoro usa su `velocidad` (la del CHECK de 202611291600, que no se toca) → aviso.
--  · NULL = la locución de hoy, idéntica. Ninguna fila cambia al aplicar. La lee `src/lib/oficina/video/perfil-de-voz.ts` (pide la fila entera).
--  · Que el MOTOR admita cada control no lo comprueba la base: lo decide `src/lib/voz/controles.ts` al leer (aviso, no error).
-- Va DESPUÉS de 202611291600 (que crea la tabla) y depende de ella: si la tabla no existe, se niega. Aditiva e idempotente.
-- NO APLICADA: después del 🟢 de CC6/CC7, de publicar el código y de aplicar 202611291600.
-- Reversa: supabase/reversas/202612221800_oficina_perfiles_de_voz_expresion_e_idioma_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz') THEN
    RAISE EXCEPTION '202612221800: falta la tabla oficina_perfiles_de_voz (aplicar antes 202611291600)';
  END IF;
END $$;

ALTER TABLE public.oficina_perfiles_de_voz ADD COLUMN IF NOT EXISTS expresion text NULL;
ALTER TABLE public.oficina_perfiles_de_voz ADD COLUMN IF NOT EXISTS idioma text NULL;
ALTER TABLE public.oficina_perfiles_de_voz ADD COLUMN IF NOT EXISTS ritmo numeric NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oficina_perfiles_de_voz_expresion') THEN
    ALTER TABLE public.oficina_perfiles_de_voz ADD CONSTRAINT oficina_perfiles_de_voz_expresion CHECK (expresion IS NULL OR expresion IN ('sobria', 'media', 'viva'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oficina_perfiles_de_voz_idioma') THEN
    ALTER TABLE public.oficina_perfiles_de_voz ADD CONSTRAINT oficina_perfiles_de_voz_idioma CHECK (idioma IS NULL OR idioma ~ '^[a-z]{2}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oficina_perfiles_de_voz_ritmo') THEN
    ALTER TABLE public.oficina_perfiles_de_voz ADD CONSTRAINT oficina_perfiles_de_voz_ritmo CHECK (ritmo IS NULL OR (ritmo >= 0.7 AND ritmo <= 1.3));
  END IF;
END $$;

COMMENT ON COLUMN public.oficina_perfiles_de_voz.expresion IS 'S4-16 (b) · sobria · media · viva; NULL = la de siempre (media)';
COMMENT ON COLUMN public.oficina_perfiles_de_voz.idioma IS 'S4-16 (b) · código de dos letras; NULL = español';
COMMENT ON COLUMN public.oficina_perfiles_de_voz.ritmo IS 'S4-16 (b) · × la velocidad de hoy (0,7–1,3; la voz fija aplica 0,9–1,1); NULL = la de siempre';

DO $$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz' AND column_name IN ('expresion', 'idioma', 'ritmo')) <> 3 THEN
    RAISE EXCEPTION '202612221800: las columnas expresion, idioma y ritmo no quedaron creadas';
  END IF;
END $$;

COMMIT;
