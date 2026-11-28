/*
# Liquidez: métodos de pago dinámicos en vueltos/propinas + tabla de delivery

1. Cambios en tablas existentes (solo columnas nuevas, NULL permitidas: los
   registros anteriores siguen intactos y legibles)
- `cash_backs`: columnas `entry_method_id` y `exit_method_id` (uuid, referencias a
  payment_methods, NULL). El vuelto siempre es una SALIDA de la caja/cuenta hacia
  el cliente; se guarda el método de salida. Se relaja el CHECK de
  `delivery_method` para permitir el valor 'metodo' (cuando la vía se elige desde
  Métodos de Pago). Los valores históricos 'pago_movil'/'efectivo_bs' siguen válidos.
- `tips`: columnas `entry_method_id` (cómo pagó el cliente) y `exit_method_id`
  (desde qué método/cuenta/caja se le pagó al beneficiario), ambas NULL.
- El texto legado (`via`, `bank_account`, `delivery_method`) se conserva tal cual
  para compatibilidad con la lista y los registros antiguos.

2. Nueva tabla `deliveries`
- Movimientos de envío: cobros de delivery que paga el cliente (entrada) y pagos
  al repartidor/servicio (salida o pendiente por pagar). NO son ventas ni gastos
  operativos: viven solo en liquidez.
- Columnas: id, delivery_date, shift, beneficiary (repartidor/servicio),
  description, entry_method_id (NULL), exit_method_id (NULL),
  exit_pending (boolean, default false), amount, currency (VES|USD), bcv_rate,
  notes, created_at.

3. Seguridad
- RLS habilitada en `deliveries` con 4 políticas TO anon, authenticated
  (USING/WITH CHECK true: app single-tenant sin inicio de sesión, mismo patrón
  que el resto de las tablas).
- GRANT SELECT/INSERT/UPDATE/DELETE a anon + authenticated.
- No hay eliminaciones de columnas ni cambios de tipo: cero riesgo de pérdida de datos.
*/

ALTER TABLE cash_backs
  ADD COLUMN IF NOT EXISTS entry_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL;
ALTER TABLE cash_backs
  ADD COLUMN IF NOT EXISTS exit_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cash_backs_delivery_method_check' AND conrelid = 'cash_backs'::regclass
  ) THEN
    ALTER TABLE cash_backs DROP CONSTRAINT cash_backs_delivery_method_check;
  END IF;
END $$;

ALTER TABLE cash_backs
  ADD CONSTRAINT cash_backs_delivery_method_check
  CHECK (delivery_method IN ('pago_movil', 'efectivo_bs', 'metodo'));

ALTER TABLE tips
  ADD COLUMN IF NOT EXISTS entry_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL;
ALTER TABLE tips
  ADD COLUMN IF NOT EXISTS exit_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_date date NOT NULL,
  shift text NOT NULL CHECK (shift IN ('diurno', 'nocturno')),
  beneficiary text NOT NULL DEFAULT 'Repartidor',
  description text,
  entry_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL,
  exit_method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL,
  exit_pending boolean NOT NULL DEFAULT false,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL CHECK (currency IN ('VES', 'USD')),
  bcv_rate numeric(14,4),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliveries_date ON deliveries (delivery_date);

ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON deliveries TO anon, authenticated;

DROP POLICY IF EXISTS "deliveries_select" ON deliveries;
CREATE POLICY "deliveries_select" ON deliveries FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "deliveries_insert" ON deliveries;
CREATE POLICY "deliveries_insert" ON deliveries FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "deliveries_update" ON deliveries;
CREATE POLICY "deliveries_update" ON deliveries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "deliveries_delete" ON deliveries;
CREATE POLICY "deliveries_delete" ON deliveries FOR DELETE TO anon, authenticated USING (true);
