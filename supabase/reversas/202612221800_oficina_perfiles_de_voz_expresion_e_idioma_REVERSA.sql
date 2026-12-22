-- REVERSA de 202612221800 · quita `expresion` e `idioma` del perfil de voz. Se NIEGA si alguna fila los usa: una expresión o un idioma aprobados
-- por Emilio no se borran a ciegas (ponerlos en NULL es la manera de volver a la locución de siempre). Sin las columnas, el código lee el perfil de hoy.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz' AND column_name = 'expresion')
     AND EXISTS (SELECT 1 FROM public.oficina_perfiles_de_voz WHERE expresion IS NOT NULL OR idioma IS NOT NULL) THEN
    RAISE EXCEPTION '202612221800 REVERSA: hay perfiles con expresión o idioma; ponerlos en NULL antes';
  END IF;
END $$;

ALTER TABLE IF EXISTS public.oficina_perfiles_de_voz DROP CONSTRAINT IF EXISTS oficina_perfiles_de_voz_expresion;
ALTER TABLE IF EXISTS public.oficina_perfiles_de_voz DROP CONSTRAINT IF EXISTS oficina_perfiles_de_voz_idioma;
ALTER TABLE IF EXISTS public.oficina_perfiles_de_voz DROP COLUMN IF EXISTS expresion;
ALTER TABLE IF EXISTS public.oficina_perfiles_de_voz DROP COLUMN IF EXISTS idioma;

COMMIT;
