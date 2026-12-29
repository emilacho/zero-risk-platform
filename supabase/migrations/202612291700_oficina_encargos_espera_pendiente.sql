-- 202612291700 · EL VIGÍA YA NO ABRE EL MOTOR PARA BUSCAR LAS ESPERAS · CC3 · 29-dic · DALE Emilio «optimizar base y tráfico» · B1 · US$ 0
-- Por qué: el vigía de la oficina (cada 2 min) buscaba los encargos que esperan a la cadena filtrando DENTRO del JSON `estado_del_motor`
-- (`estado_del_motor->artefactos->espera_de_la_cadena->datos->>pendiente = 'true'`). Para eso la base abría el JSON entero de cada encargo cerrado
-- (≈ 135 KB cada uno, ≈ 3,5 MB por vuelta): 1.904 llamadas, media 214 ms, el 22,5 % del tiempo de la base (informe A, 29-dic).
-- Qué hace: UNA columna CALCULADA Y GUARDADA por la propia base con la misma ruta y la misma comparación. El vigía filtra por ella y la base ya no abre el JSON.
--  · La escribe SOLO la base (GENERATED ALWAYS … STORED): ningún código la escribe; se recalcula sola en cada cambio de `estado_del_motor`.
--  · Sin la marca, o con `pendiente: false`, vale false (nunca NULL): el filtro `= true` elige exactamente las filas que elegía el filtro de antes.
--  · La lee `src/lib/oficina/vigia.ts` (`encargosQueEsperan`). Si la columna todavía no existe, el vigía usa el filtro de antes (publicar el código antes de aplicar no rompe nada).
--  · Sin índice: con 38 filas la base recorre la tabla igual, y ahora el recorrido no abre el JSON; la mejora es la columna, no un índice.
-- Aditiva e idempotente (ADD COLUMN IF NOT EXISTS). Al agregarla, la base reescribe la tabla una vez (38 filas, un instante). Ninguna fila cambia de datos.
-- NO APLICADA: después del 🟢 de CC6, con la salud medida 5 min antes y 5 min después (CC7).
-- Reversa: supabase/reversas/202612291700_oficina_encargos_espera_pendiente_REVERSA.sql
BEGIN;

ALTER TABLE public.oficina_encargos
  ADD COLUMN IF NOT EXISTS espera_de_la_cadena_pendiente boolean
  GENERATED ALWAYS AS (coalesce((estado_del_motor #>> '{artefactos,espera_de_la_cadena,datos,pendiente}') = 'true', false)) STORED;

COMMENT ON COLUMN public.oficina_encargos.espera_de_la_cadena_pendiente IS 'B1 29-dic · la calcula la base: estado_del_motor.artefactos.espera_de_la_cadena.datos.pendiente = true; la lee el vigía';

COMMIT;
