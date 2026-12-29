-- REVERSA de 202612291800 · devuelve `refresh_agent_invocations_daily_rollup()` tal como estaba en producción el 29-dic (leída con pg_get_functiondef):
-- rehace el resumen en cada llamada. Quita la tabla de la huella, que solo usaba la función nueva (no guarda datos de nadie: una fila con un hash).
-- Si también se vuelve atrás el reloj de n8n, usar la foto `scripts/worker-staging/UDAEhFx8FE4wD7ml/refresco-VIVO-2026-12-29.json` (cada 15 min).
BEGIN;

CREATE OR REPLACE FUNCTION public.refresh_agent_invocations_daily_rollup()
 RETURNS TABLE(refreshed_at timestamp with time zone, row_count bigint, duration_ms numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  t_start TIMESTAMPTZ;
  t_end TIMESTAMPTZ;
  rc BIGINT;
BEGIN
  t_start := clock_timestamp();
  REFRESH MATERIALIZED VIEW CONCURRENTLY agent_invocations_daily_rollup;
  t_end := clock_timestamp();
  SELECT COUNT(*) INTO rc FROM agent_invocations_daily_rollup;
  RETURN QUERY SELECT
    t_end,
    rc,
    ROUND(EXTRACT(EPOCH FROM (t_end - t_start)) * 1000)::numeric;
END;
$function$;

-- CREATE OR REPLACE no deja la configuración nueva: se quita a mano (la de antes no fijaba search_path)
ALTER FUNCTION public.refresh_agent_invocations_daily_rollup() RESET search_path;
REVOKE ALL ON FUNCTION public.refresh_agent_invocations_daily_rollup() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_agent_invocations_daily_rollup() TO service_role;

DROP TABLE IF EXISTS public.agent_invocations_rollup_huella;

COMMIT;
