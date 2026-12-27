/*
# Recipe costing module (Costos de Platos)

1. Plain-English explanation
- Adds two tables to support recipe/plate costing: `recipes` holds the dish
  header (name, category, yield, cost percentages, suggested and manual sale
  price, notes) and `recipe_items` holds each ingredient line linked to an
  inventory product with its quantity, unit and calculated cost snapshot.
- Ingredient pricing is resolved at read time in the app: the latest "entrada"
  movement unit cost of the product wins; the catalog reference price is only a
  fallback. This does NOT modify stock_value or inventory totals logic.

2. New Tables
- `recipes`: id (uuid pk), name (text), category (text), yield_portions
  (numeric, default 1), labor_pct / profit_pct / tax_pct / waste_pct (numeric
  percentages), final_suggested_price (numeric), manual_sale_price (numeric
  nullable), notes (text nullable), created_by (text nullable), created_at and
  updated_at timestamps.
- `recipe_items`: id (uuid pk), recipe_id (uuid FK to recipes ON DELETE
  CASCADE), product_id (uuid FK to inventory_items, nullable on delete set
  null), quantity (numeric), unit (text), calculated_cost (numeric).

3. Security
- RLS enabled on both tables.
- Full CRUD granted to anon + authenticated with permissive policies, matching
  the existing single-tenant pattern of every other table in this app.

4. Notes
- Idempotent via IF NOT EXISTS; no existing tables are modified.
*/

CREATE TABLE IF NOT EXISTS recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  yield_portions numeric NOT NULL DEFAULT 1,
  labor_pct numeric NOT NULL DEFAULT 25,
  profit_pct numeric NOT NULL DEFAULT 50,
  tax_pct numeric NOT NULL DEFAULT 16,
  waste_pct numeric NOT NULL DEFAULT 0,
  final_suggested_price numeric NOT NULL DEFAULT 0,
  manual_sale_price numeric,
  notes text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  product_id uuid REFERENCES inventory_items(id) ON DELETE SET NULL,
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'und',
  calculated_cost numeric NOT NULL DEFAULT 0
);

ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON recipes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON recipe_items TO anon, authenticated;

DROP POLICY IF EXISTS "recipes_select" ON recipes;
CREATE POLICY "recipes_select" ON recipes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "recipes_insert" ON recipes;
CREATE POLICY "recipes_insert" ON recipes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "recipes_update" ON recipes;
CREATE POLICY "recipes_update" ON recipes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "recipes_delete" ON recipes;
CREATE POLICY "recipes_delete" ON recipes FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "recipe_items_select" ON recipe_items;
CREATE POLICY "recipe_items_select" ON recipe_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "recipe_items_insert" ON recipe_items;
CREATE POLICY "recipe_items_insert" ON recipe_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "recipe_items_update" ON recipe_items;
CREATE POLICY "recipe_items_update" ON recipe_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "recipe_items_delete" ON recipe_items;
CREATE POLICY "recipe_items_delete" ON recipe_items FOR DELETE TO anon, authenticated USING (true);
