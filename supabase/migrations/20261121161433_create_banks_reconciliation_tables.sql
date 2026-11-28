/*
# Módulo de Bancos y Conciliación

1. Nuevas tablas
- `bank_accounts`: cuentas bancarias y cajas (nombre, moneda VES/USD, método de
  pago vinculado opcional, saldo actual en la moneda de la cuenta).
- `account_column_mappings`: configuración de mapeo de columnas del estado de
  cuenta por cuenta bancaria (para reutilizar en futuras cargas).
- `bank_transfers`: transferencias / cambios de divisas entre cuentas (origen,
  monto origen, destino, monto destino, tasa). No afecta ventas ni gastos.
- `bank_statement_rows`: filas importadas del estado de cuenta (fecha,
  referencia, descripción, débito, crédito, monto con signo, tasa, USD) con
  estado de conciliación ('pendiente', 'conciliado', 'clasificado'),
  referencia al registro emparejado (venta/gasto) y clasificación bancaria.

2. Seguridad
- RLS habilitado en las 4 tablas con políticas TO anon, authenticated
  USING(true) (app single-tenant sin auth, igual que el resto).
- GRANT de CRUD a anon + authenticated.

3. Notas
- La conciliación es client-side; al confirmar coincidencias se insertan
  filas en `bank_movements` (ya existente) para alimentar el Resumen General.
- Los saldos de cuenta se ajustan con las transferencias y pueden editarse
  manualmente (saldo real).
*/

CREATE TABLE IF NOT EXISTS bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  currency text NOT NULL CHECK (currency IN ('VES', 'USD')),
  method_id uuid REFERENCES payment_methods(id) ON DELETE SET NULL,
  current_balance numeric(14,2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS account_column_mappings (
  account_id uuid PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
  mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bank_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_date date NOT NULL,
  from_account_id uuid NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  to_account_id uuid NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  from_amount numeric(14,2) NOT NULL CHECK (from_amount > 0),
  to_amount numeric(14,2) NOT NULL CHECK (to_amount > 0),
  rate numeric(14,4) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bank_statement_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
  movement_date date NOT NULL,
  reference text,
  description text,
  debit numeric(14,2) NOT NULL DEFAULT 0,
  credit numeric(14,2) NOT NULL DEFAULT 0,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  bcv_rate numeric(14,4) NOT NULL DEFAULT 0,
  amount_usd numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'conciliado', 'clasificado')),
  matched_type text CHECK (matched_type IN ('venta', 'gasto')),
  matched_id uuid,
  classification text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bsr_account ON bank_statement_rows (account_id);
CREATE INDEX IF NOT EXISTS idx_bsr_date ON bank_statement_rows (movement_date);
CREATE INDEX IF NOT EXISTS idx_bsr_status ON bank_statement_rows (status);

ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_column_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_statement_rows ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON bank_accounts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON account_column_mappings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON bank_transfers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON bank_statement_rows TO anon, authenticated;

DROP POLICY IF EXISTS "ba_select" ON bank_accounts;
CREATE POLICY "ba_select" ON bank_accounts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ba_insert" ON bank_accounts;
CREATE POLICY "ba_insert" ON bank_accounts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "ba_update" ON bank_accounts;
CREATE POLICY "ba_update" ON bank_accounts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "ba_delete" ON bank_accounts;
CREATE POLICY "ba_delete" ON bank_accounts FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "acm_select" ON account_column_mappings;
CREATE POLICY "acm_select" ON account_column_mappings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "acm_insert" ON account_column_mappings;
CREATE POLICY "acm_insert" ON account_column_mappings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "acm_update" ON account_column_mappings;
CREATE POLICY "acm_update" ON account_column_mappings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "acm_delete" ON account_column_mappings;
CREATE POLICY "acm_delete" ON account_column_mappings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "bt_select" ON bank_transfers;
CREATE POLICY "bt_select" ON bank_transfers FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "bt_insert" ON bank_transfers;
CREATE POLICY "bt_insert" ON bank_transfers FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "bt_update" ON bank_transfers;
CREATE POLICY "bt_update" ON bank_transfers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "bt_delete" ON bank_transfers;
CREATE POLICY "bt_delete" ON bank_transfers FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "bsr_select" ON bank_statement_rows;
CREATE POLICY "bsr_select" ON bank_statement_rows FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "bsr_insert" ON bank_statement_rows;
CREATE POLICY "bsr_insert" ON bank_statement_rows FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "bsr_update" ON bank_statement_rows;
CREATE POLICY "bsr_update" ON bank_statement_rows FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "bsr_delete" ON bank_statement_rows;
CREATE POLICY "bsr_delete" ON bank_statement_rows FOR DELETE TO anon, authenticated USING (true);