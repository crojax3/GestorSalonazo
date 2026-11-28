/*
# Módulo Inventario: productos, movimientos y cierres mensuales

1. Cambios
- No se modifican tablas existentes. Solo se crean tablas nuevas.

2. New Tables
- `inventory_items`: productos del inventario.
  - id (uuid, pk), name (text, nombre del producto), code (text, código/SKU opcional),
    category (text, categoría opcional), price_usd (numeric, precio unitario en USD),
    stock (numeric, cantidad en stock), min_stock (numeric, stock mínimo para reposición),
    notes (text, observación), created_at.
- `inventory_movements`: entradas y salidas/consumo de productos.
  - id (uuid, pk), item_id (uuid, FK -> inventory_items, ON DELETE CASCADE),
    movement_date (date), kind (text: 'entrada' | 'salida'),
    quantity (numeric > 0), unit_cost_usd (numeric >= 0, costo/precio unitario del movimiento),
    notes (text), created_at.
- `inventory_closures`: cierre/valoración mensual del inventario.
  - id (uuid, pk), period_month (text 'YYYY-MM', único),
    opening_value_usd (numeric, valor inicial del mes),
    closing_value_usd (numeric, valor final del mes),
    created_at.

3. Security
- RLS habilitada en las 3 tablas con 4 políticas por tabla (SELECT/INSERT/UPDATE/DELETE)
  TO anon, authenticated, USING/WITH CHECK (true): app single-tenant sin inicio de sesión,
  mismo patrón que el resto de las tablas.
- GRANT SELECT/INSERT/UPDATE/DELETE a anon + authenticated.
- Sin eliminaciones de columnas ni datos existentes.
*/

CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  category text,
  price_usd numeric(14,4) NOT NULL DEFAULT 0 CHECK (price_usd >= 0),
  stock numeric(14,3) NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock numeric(14,3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  movement_date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('entrada', 'salida')),
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost_usd numeric(14,4) NOT NULL DEFAULT 0 CHECK (unit_cost_usd >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_closures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month text NOT NULL UNIQUE,
  opening_value_usd numeric(14,2) NOT NULL DEFAULT 0,
  closing_value_usd numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_date ON inventory_movements (movement_date);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_item ON inventory_movements (item_id);

ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_closures ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_movements TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_closures TO anon, authenticated;

DROP POLICY IF EXISTS "inv_items_select" ON inventory_items;
CREATE POLICY "inv_items_select" ON inventory_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inv_items_insert" ON inventory_items;
CREATE POLICY "inv_items_insert" ON inventory_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inv_items_update" ON inventory_items;
CREATE POLICY "inv_items_update" ON inventory_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inv_items_delete" ON inventory_items;
CREATE POLICY "inv_items_delete" ON inventory_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "inv_mov_select" ON inventory_movements;
CREATE POLICY "inv_mov_select" ON inventory_movements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inv_mov_insert" ON inventory_movements;
CREATE POLICY "inv_mov_insert" ON inventory_movements FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inv_mov_update" ON inventory_movements;
CREATE POLICY "inv_mov_update" ON inventory_movements FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inv_mov_delete" ON inventory_movements;
CREATE POLICY "inv_mov_delete" ON inventory_movements FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "inv_closures_select" ON inventory_closures;
CREATE POLICY "inv_closures_select" ON inventory_closures FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inv_closures_insert" ON inventory_closures;
CREATE POLICY "inv_closures_insert" ON inventory_closures FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inv_closures_update" ON inventory_closures;
CREATE POLICY "inv_closures_update" ON inventory_closures FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inv_closures_delete" ON inventory_closures;
CREATE POLICY "inv_closures_delete" ON inventory_closures FOR DELETE TO anon, authenticated USING (true);
