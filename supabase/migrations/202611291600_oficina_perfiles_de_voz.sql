-- 202611291600 · LA VOZ APROBADA DE CADA CLIENTE · CC3 · 29-nov · Sprint 3 · M5 «voz propia» · US$ 0
-- Una tabla nueva, `oficina_perfiles_de_voz`: la voz con la que el estudio lee la locución de las piezas de un cliente (motor, voz, velocidad) y QUIÉN la
-- aprobó y cuándo. La lee `src/lib/oficina/video/perfil-de-voz.ts` para el paso `locucion` (`video/locucion.ts`).
--  · Fuera del cerebro: NO va en `client_brand_books` (fuente del cerebro, no se toca).
--  · Una sola voz ACTIVA por cliente (índice único parcial). Cambiar de voz = desactivar la vieja y agregar la nueva (queda la historia).
--  · Sin filas: ningún cliente tiene voz → toda pieza sale sin locución, como hoy. La migración NO siembra ninguna voz: la elige Emilio.
--  · Solo el servidor la lee y la escribe; nada para anon ni authenticated (mismo patrón que oficina_fichas_de_plano + la limpieza del 10-nov).
-- 01-dic · voz a pedido (CC3 · DALE de Emilio 11:11Z y 12:16Z): ANTES de aplicarla se ensanchó a los tres motores de la biblioteca (`src/lib/voz/biblioteca.ts`):
--   kokoro y chatterbox (nuestros) y openai (de pago por uso); el nombre de la voz pasa a `^[a-z][a-z0-9_-]{1,40}$` (`cb_locutor_grave`, `oa_coral`).
--   Que la voz sea de ESE motor lo comprueba el código al leer la fila (`video/perfil-de-voz.ts`), no la base: la biblioteca crece sin migrar.
--   Solo Kokoro cambia la velocidad: con chatterbox u openai la fila va a 1,0 (CHECK de la tabla).
-- Aditiva e idempotente. NO APLICADA: después del 🟢 de CC6 y de publicar el código.
-- Después de aplicar: leer `role_table_grants` de la tabla (el esquema puede dar privilegios por omisión de más).
-- Reversa: supabase/reversas/202611291600_oficina_perfiles_de_voz_REVERSA.sql
BEGIN;

CREATE TABLE IF NOT EXISTS public.oficina_perfiles_de_voz (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  motor        text NOT NULL CHECK (motor IN ('kokoro', 'chatterbox', 'openai')),
  voz          text NOT NULL CHECK (voz ~ '^[a-z][a-z0-9_-]{1,40}$'),
  velocidad    numeric NOT NULL DEFAULT 1.0 CHECK (velocidad >= 0.7 AND velocidad <= 1.3),
  aprobado_por text NOT NULL CHECK (length(btrim(aprobado_por)) > 0),
  aprobado_en  timestamptz NOT NULL,
  activo       boolean NOT NULL DEFAULT true,
  nota         text NOT NULL DEFAULT '',
  creado_en    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT oficina_perfiles_de_voz_velocidad_solo_kokoro CHECK (motor = 'kokoro' OR velocidad = 1.0)
);
COMMENT ON TABLE public.oficina_perfiles_de_voz IS 'Sprint 3 · M5 · la voz aprobada de cada cliente para la locución del estudio (fuera del cerebro). Una activa por cliente; sin fila = sin locución.';

CREATE UNIQUE INDEX IF NOT EXISTS oficina_perfiles_de_voz_una_activa ON public.oficina_perfiles_de_voz (client_id) WHERE activo;

ALTER TABLE public.oficina_perfiles_de_voz ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.oficina_perfiles_de_voz FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.oficina_perfiles_de_voz TO service_role;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'oficina_perfiles_de_voz' AND policyname = 'oficina_perfiles_de_voz_servidor') THEN
    CREATE POLICY oficina_perfiles_de_voz_servidor ON public.oficina_perfiles_de_voz FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'oficina_perfiles_de_voz') THEN
    RAISE EXCEPTION '202611291600: la tabla oficina_perfiles_de_voz no quedó creada';
  END IF;
END $$;

COMMIT;
