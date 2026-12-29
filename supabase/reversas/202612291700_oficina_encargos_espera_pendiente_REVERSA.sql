-- REVERSA de 202612291700 · quita la columna calculada `espera_de_la_cadena_pendiente` de `oficina_encargos`.
-- No pierde nada: la columna solo repite un dato que sigue guardado en `estado_del_motor`. Sin ella, el vigía vuelve solo al filtro de antes (el JSON del motor).
BEGIN;

ALTER TABLE IF EXISTS public.oficina_encargos DROP COLUMN IF EXISTS espera_de_la_cadena_pendiente;

COMMIT;
