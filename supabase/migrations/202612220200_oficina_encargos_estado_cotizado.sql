-- El cambio pedido que el editor COTIZA (propone un encargo o una mesa) cierra su encargo en `cotizado` · CC5 · 2026-12-22 · M11 (Lenovo 01:15Z, respuesta 2).
-- No es un fallo: nada se gastó más allá de leer el pedido, la pieza de hoy sigue pendiente y el dueño decide antes de gastar.
-- SOLO AMPLÍA la lista (un estado más); ninguna fila cambia. Se ESCRIBE, no se aplica: la aplica quien publica, con GO.
BEGIN;
ALTER TABLE public.oficina_encargos DROP CONSTRAINT IF EXISTS oficina_encargos_estado_valido;
ALTER TABLE public.oficina_encargos ADD CONSTRAINT oficina_encargos_estado_valido
  CHECK (estado IN ('abierto', 'en_paso', 'cerrado', 'cerrado_por_tope', 'fallido', 'aprobada', 'cotizado'));
COMMIT;

-- REVERSA (solo si ninguna fila quedó en `cotizado`):
-- BEGIN;
-- ALTER TABLE public.oficina_encargos DROP CONSTRAINT IF EXISTS oficina_encargos_estado_valido;
-- ALTER TABLE public.oficina_encargos ADD CONSTRAINT oficina_encargos_estado_valido
--   CHECK (estado IN ('abierto', 'en_paso', 'cerrado', 'cerrado_por_tope', 'fallido', 'aprobada'));
-- COMMIT;
