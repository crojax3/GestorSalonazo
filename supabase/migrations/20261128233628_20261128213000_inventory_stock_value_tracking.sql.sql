/*
# Inventory accumulated stock value tracking

1. Plain-English explanation
- Adds a `stock_value` column to inventory products so the system tracks the
  real accumulated USD value of the stock on hand, separate from the catalog's
  reference unit price.
- The value is recalculated from the chronological movement history whenever a
  movement is added or deleted: entries add quantity and their real USD amount
  to the accumulated value; exits subtract quantity and a proportional share of
  the accumulated value.
- Existing products are backfilled: products with movements get stock and
  stock_value recomputed from their full history; products without movements
  get stock_value = stock × reference price so totals stay coherent.

2. Modified Tables
- `inventory_items`: adds `stock_value` (numeric, NOT NULL, default 0). No
  column is dropped or renamed; `price_usd` remains the catalog reference price
  and `stock` the physical quantity.

3. Security
- No policy changes; the table already has RLS enabled with permissive
  policies and grants for anon + authenticated.

4. Notes
- Idempotent: the column is added conditionally and the backfill is a one-time
  computation that is safe to re-run (it derives everything from movement
  history plus current catalog prices).
*/

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='stock_value') THEN
    ALTER TABLE inventory_items ADD COLUMN stock_value numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

DO $$
DECLARE
  v_item record;
  v_stock numeric;
  v_value numeric;
  v_cost numeric;
  v_movcount integer;
  v_mov record;
BEGIN
  FOR v_item IN SELECT id, stock, price_usd FROM inventory_items LOOP
    SELECT count(*) INTO v_movcount FROM inventory_movements WHERE item_id = v_item.id;
    IF v_movcount > 0 THEN
      v_stock := 0;
      v_value := 0;
      FOR v_mov IN
        SELECT kind, quantity, unit_cost_usd
        FROM inventory_movements
        WHERE item_id = v_item.id
        ORDER BY movement_date ASC, created_at ASC
      LOOP
        IF v_mov.kind = 'entrada' THEN
          v_stock := v_stock + v_mov.quantity;
          v_value := v_value + v_mov.quantity * v_mov.unit_cost_usd;
        ELSE
          IF v_stock > 0 THEN
            IF v_mov.unit_cost_usd > 0 THEN
              v_cost := LEAST(v_mov.quantity * v_mov.unit_cost_usd, v_value);
            ELSE
              v_cost := LEAST(v_mov.quantity * (v_value / v_stock), v_value);
            END IF;
          ELSE
            v_cost := 0;
          END IF;
          v_stock := GREATEST(0, v_stock - v_mov.quantity);
          v_value := GREATEST(0, v_value - v_cost);
          IF v_stock = 0 THEN
            v_value := 0;
          END IF;
        END IF;
      END LOOP;
      UPDATE inventory_items SET stock = v_stock, stock_value = v_value WHERE id = v_item.id;
    ELSE
      UPDATE inventory_items SET stock_value = v_item.stock * v_item.price_usd WHERE id = v_item.id;
    END IF;
  END LOOP;
END $$;
