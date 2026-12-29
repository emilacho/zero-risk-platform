-- 202612291800 · EL RESUMEN DIARIO DE INVOCACIONES SE REHACE SOLO SI CAMBIÓ ALGO · CC3 · 29-dic · DALE Emilio «optimizar base y tráfico» · B2 · US$ 0
-- Por qué: `refresh_agent_invocations_daily_rollup()` rehacía TODO el resumen (con percentiles, y con REFRESH … CONCURRENTLY, que además compara fila
-- por fila) cada 15 min, aunque en 10 días solo hubo 2 invocaciones nuevas: 251 llamadas, media 1,3 s y hasta 7 s, el 18,5 % del tiempo de la base (informe A).
-- Qué hace (cambio de función, misma firma, mismos permisos):
--  · Antes de rehacer, calcula una HUELLA de las columnas de `agent_invocations` que usa el resumen (una pasada liviana, sin percentiles ni comparaciones).
--  · Si la huella es igual a la de la última vez, no rehace nada. Si cambió (una invocación nueva, o una que cambió su estado, costo, tokens o duración),
--    rehace el resumen como siempre y guarda la huella nueva.
--  · La huella se calcula ANTES de rehacer: si llega una invocación justo en medio, la próxima vuelta ve la diferencia y vuelve a rehacer (nunca se pierde un dato).
--  · Devuelve lo mismo de siempre (`refreshed_at`, `row_count`, `duration_ms`); quien la llama (n8n `UDAEhFx8FE4wD7ml`) no cambia.
--  · La huella vive en una tabla nueva de UNA fila, `agent_invocations_rollup_huella`, que solo toca esta función (sin permisos para ningún rol de la API).
--  · Aunque nada cambie, rehace si la huella guardada tiene más de 24 h: el vigía de gastos (`Gi2wq9baSRB3jQ0L`) muestra «refrescado hace X h»
--    con `refreshed_at`, y así esa frase nunca pasa de 24 h (1 vez al día, sigue barato). Pedido de CC6, 29-dic.
-- Sin la huella guardada (la primera vez), rehace. Aditiva: una tabla nueva y la función reemplazada; ninguna fila de datos cambia al aplicar.
-- Junto con esto el reloj de n8n pasa de cada 15 min a cada hora (minuto 55, antes del vigía de gastos del minuto 0, su único lector).
-- NO APLICADA: después del 🟢 de CC6, con la salud medida 5 min antes y 5 min después (CC7).
-- Reversa: supabase/reversas/202612291800_resumen_de_invocaciones_solo_si_cambio_REVERSA.sql (devuelve la función medida en producción el 29-dic).
BEGIN;

CREATE TABLE IF NOT EXISTS public.agent_invocations_rollup_huella (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  huella text NOT NULL,
  calculada_en timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.agent_invocations_rollup_huella IS 'B2 29-dic · la huella de agent_invocations con la que se rehizo por última vez agent_invocations_daily_rollup; la escribe solo refresh_agent_invocations_daily_rollup()';
ALTER TABLE public.agent_invocations_rollup_huella ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_invocations_rollup_huella FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.refresh_agent_invocations_daily_rollup()
RETURNS TABLE (refreshed_at timestamptz, row_count bigint, duration_ms numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  t_start timestamptz := clock_timestamp();
  t_end timestamptz;
  rc bigint;
  nueva text;
  guardada text;
  guardada_en timestamptz;
BEGIN
  -- la huella: cuántas filas y la suma de un hash por fila de TODAS las columnas que lee el resumen (la vista de 202605140001)
  SELECT count(*)::text || ':' || coalesce(sum(hashtextextended(format('%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s',
           ai.id, ai.agent_id, ai.model, ai.status, ai.cost_usd, ai.tokens_input, ai.tokens_output, ai.tokens_cache_read, ai.tokens_cache_creation,
           ai.duration_ms, extract(epoch FROM ai.started_at)), 0)::numeric), 0)::text
    INTO nueva
    FROM public.agent_invocations ai;
  SELECT h.huella, h.calculada_en INTO guardada, guardada_en FROM public.agent_invocations_rollup_huella h WHERE h.id = 1;
  -- también rehace una vez al día aunque nada cambie: el vigía de gastos muestra «refrescado hace X h» (refreshed_at); así nunca pasa de 24 h (pedido de CC6, 29-dic)
  IF guardada IS DISTINCT FROM nueva OR guardada_en IS NULL OR guardada_en < clock_timestamp() - interval '24 hours' THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY public.agent_invocations_daily_rollup;
    INSERT INTO public.agent_invocations_rollup_huella AS h (id, huella, calculada_en) VALUES (1, nueva, clock_timestamp())
      ON CONFLICT (id) DO UPDATE SET huella = EXCLUDED.huella, calculada_en = EXCLUDED.calculada_en;
  END IF;
  t_end := clock_timestamp();
  SELECT count(*) INTO rc FROM public.agent_invocations_daily_rollup;
  RETURN QUERY SELECT t_end, rc, round(extract(epoch FROM (t_end - t_start)) * 1000)::numeric;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_agent_invocations_daily_rollup() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_agent_invocations_daily_rollup() TO service_role;

COMMIT;
