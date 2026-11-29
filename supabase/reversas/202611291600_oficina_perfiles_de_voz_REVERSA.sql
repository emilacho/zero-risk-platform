-- REVERSA de 202611291600 · quita la tabla de voces aprobadas. Se NIEGA si alguna fila existe: una voz aprobada por Emilio no se borra a ciegas
-- (desactivarla con `activo = false` es la manera de dejar de usarla). Con la tabla vacía, el estudio vuelve a salir sin locución, como antes.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz')
     AND EXISTS (SELECT 1 FROM public.oficina_perfiles_de_voz) THEN
    RAISE EXCEPTION '202611291600 REVERSA: hay voces aprobadas en oficina_perfiles_de_voz; no se borra';
  END IF;
END $$;

DROP TABLE IF EXISTS public.oficina_perfiles_de_voz;

COMMIT;
