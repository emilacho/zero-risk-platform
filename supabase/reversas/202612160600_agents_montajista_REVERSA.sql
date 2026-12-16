-- REVERSA de 202612160600_agents_montajista · CC1 · 2026-12-16 · quita SOLO la fila `montajista` de agents.
-- Se niega si un encargo vivo de `video_grabado` está en el paso del montajista (no se deja a nadie sin su agente a medio turno).
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos WHERE estado IN ('abierto', 'en_paso') AND familia = 'video_grabado') THEN RAISE EXCEPTION 'hay encargos vivos de video_grabado: no se quita al montajista'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista') THEN RAISE EXCEPTION 'no hay fila «montajista» que quitar'; END IF;
END $$;

DELETE FROM public.agents WHERE name = 'montajista';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista') THEN RAISE EXCEPTION 'la fila «montajista» sigue en agents'; END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
