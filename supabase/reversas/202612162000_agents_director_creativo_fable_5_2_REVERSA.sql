-- REVERSA de 202612162000_agents_director_creativo_fable_5_2 · CC1 · 2026-12-16
-- Devuelve el director creativo a `claude-opus-5-5` y la restricción a sus 9 ids. SE NIEGA si otro agente (no el director) usa `claude-fable-5-2`:
-- angostar la restricción rompería esa fila.
BEGIN;

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.agents WHERE model = 'claude-fable-5-2' AND name <> 'creative-director-mesa';
  IF n <> 0 THEN RAISE EXCEPTION 'REVERSA ABORTADA: % agentes además del director usan claude-fable-5-2', n; END IF;
END $$;

UPDATE public.agents SET model = 'claude-opus-5-5', updated_at = now()
 WHERE name = 'creative-director-mesa' AND model = 'claude-fable-5-2';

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
    'claude-opus-5-5'::text
  ]));

COMMIT;
NOTIFY pgrst, 'reload schema';
