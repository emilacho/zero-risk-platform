-- EL DIRECTOR CREATIVO A FABLE 5.2 · CC1 · 2026-12-16 · SIN APLICAR (se aplica aparte, con ABRE de CC7, 0 encargos vivos y el corredor ya publicado con el mapa nuevo)
-- DECISION de Emilio 16-dic 18:38Z (punto 1): `creative-director-mesa` pasa a `claude-fable-5-2` con esfuerzo máximo (el esfuerzo ya lo pide la mesa).
-- ORDEN: primero se publica el corredor con `claude-fable-5-2` en su mapa y su precio (misma entrega). Si esta migración entrara antes, la fila diría un nombre
-- que el corredor viejo no conoce y correría en Sonnet 4.6 (ahora con aviso `modelo_desconocido`), no en Fable.
-- Dos pasos en UNA transacción:
--   1. ensancha `agents_model_check`: los 9 ids vivos (los de 202610281500) siguen valiendo, más `claude-fable-5-2`;
--   2. cambia SOLO la fila `creative-director-mesa`, y solo si hoy dice `claude-opus-5-5` (la única fila; el director de la gran idea no se toca).
-- Reversa: supabase/reversas/202612162000_agents_director_creativo_fable_5_2_REVERSA.sql
BEGIN;

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.agents WHERE name = 'creative-director-mesa' AND model = 'claude-opus-5-5';
  IF n <> 1 THEN RAISE EXCEPTION 'GUARDA: se esperaba UNA fila creative-director-mesa con model claude-opus-5-5 (hay %)', n; END IF;
  SELECT count(*) INTO n FROM public.agents WHERE model = 'claude-fable-5-2';
  IF n <> 0 THEN RAISE EXCEPTION 'GUARDA: ya hay % agentes con claude-fable-5-2', n; END IF;
END $$;

ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_model_check;
ALTER TABLE public.agents ADD CONSTRAINT agents_model_check
  CHECK (model = ANY (ARRAY[
    'claude-haiku'::text,
    'claude-sonnet'::text,
    'claude-opus'::text,
    'claude-haiku-4-5-20251001'::text,
    'claude-sonnet-4-6'::text,
    'claude-opus-4-6'::text,
    'claude-opus-4-7'::text,
    'claude-sonnet-5-5'::text,
    'claude-opus-5-5'::text,
    'claude-fable-5-2'::text
  ]));

UPDATE public.agents SET model = 'claude-fable-5-2', updated_at = now()
 WHERE name = 'creative-director-mesa' AND model = 'claude-opus-5-5';

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.agents WHERE model = 'claude-fable-5-2';
  IF n <> 1 THEN RAISE EXCEPTION 'POST: se esperaba UN agente en claude-fable-5-2 (hay %)', n; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'creative-director-mesa' AND model = 'claude-fable-5-2') THEN RAISE EXCEPTION 'POST: el director creativo no quedó en Fable 5.2'; END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
