/*
# Inventory categories, units of measure, and product presentation fields

1. Plain-English explanation
- Adds two new catalog tables to the inventory module so categories and units of
  measure are managed in the shared cloud database instead of free text.
- Products (inventory_items) gain three new columns: presentation (free text like
  "1000 ml"), category_id (link to the new categories table) and unit_id (link to
  the new units table). Existing data and columns are preserved untouched.
- The units table is pre-loaded with the basic units: kg, lt, gr, ml, und, caja.

2. New Tables
- `inventory_categories`: id (uuid pk), name (text, unique), sort_order (int), created_at.
- `inventory_units`: id (uuid pk), name (text, unique), sort_order (int), created_at.

3. Modified Tables
- `inventory_items`: adds `presentation` (text, nullable), `category_id` (uuid,
  nullable FK to inventory_categories) and `unit_id` (uuid, nullable FK to
  inventory_units). No column is dropped or renamed; existing `category` text
  column remains for legacy rows.

4. Security
- RLS enabled on both new tables.
- Full CRUD granted to anon + authenticated with permissive policies, matching
  the existing single-tenant pattern used by every other table in this app
  (the app uses its own custom user table, not Supabase auth sessions).

5. Notes
- Migration is idempotent: tables use IF NOT EXISTS, the unit seed rows are
  inserted with ON CONFLICT DO NOTHING against the unique name, and columns are
  added conditionally via a DO block.
*/

CREATE TABLE IF NOT EXISTS inventory_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='presentation') THEN
    ALTER TABLE inventory_items ADD COLUMN presentation text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='category_id') THEN
    ALTER TABLE inventory_items ADD COLUMN category_id uuid REFERENCES inventory_categories(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='unit_id') THEN
    ALTER TABLE inventory_items ADD COLUMN unit_id uuid REFERENCES inventory_units(id) ON DELETE SET NULL;
  END IF;
END $$;

INSERT INTO inventory_units (name, sort_order) VALUES
  ('kg', 1), ('lt', 2), ('gr', 3), ('ml', 4), ('und', 5), ('caja', 6)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE inventory_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_units ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_units TO anon, authenticated;

DROP POLICY IF EXISTS "inv_cat_select" ON inventory_categories;
CREATE POLICY "inv_cat_select" ON inventory_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inv_cat_insert" ON inventory_categories;
CREATE POLICY "inv_cat_insert" ON inventory_categories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inv_cat_update" ON inventory_categories;
CREATE POLICY "inv_cat_update" ON inventory_categories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inv_cat_delete" ON inventory_categories;
CREATE POLICY "inv_cat_delete" ON inventory_categories FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "inv_unit_select" ON inventory_units;
CREATE POLICY "inv_unit_select" ON inventory_units FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "inv_unit_insert" ON inventory_units;
CREATE POLICY "inv_unit_insert" ON inventory_units FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "inv_unit_update" ON inventory_units;
CREATE POLICY "inv_unit_update" ON inventory_units FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "inv_unit_delete" ON inventory_units;
CREATE POLICY "inv_unit_delete" ON inventory_units FOR DELETE TO anon, authenticated USING (true);
