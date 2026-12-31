-- REVERSA de 202612310810 · apaga la guía de la campaña en post_mesa y carrusel_mesa · CC1 · 31-dic · US$ 0
-- Quita SOLO la llave `limites.guia_de_la_campana` de las dos filas (vuelven a leerse como hoy, apagadas) y version + 1. No toca nada más.
-- Misma GUARDA que la ida: 0 encargos vivos de post_mesa y carrusel_mesa, dentro del UPDATE y con la tabla de encargos bloqueada. Las dos o ninguna.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_mesa', 'carrusel_mesa') FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = g.limites - 'guia_de_la_campana', version = g.version + 1
  WHERE g.familia IN ('post_mesa', 'carrusel_mesa')
    AND g.limites ? 'guia_de_la_campana'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ('post_mesa', 'carrusel_mesa'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN
    RAISE EXCEPTION '202612310810 REVERSA: hay encargos vivos de post_mesa o carrusel_mesa, o la llave no estaba en las dos; nada cambió (filas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
