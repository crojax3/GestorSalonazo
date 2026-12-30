/*
# Add affects_balance to cash_backs and tips

1. Modified Tables
- `cash_backs`: new column `affects_balance` (boolean, NOT NULL, default true).
- `tips`: new column `affects_balance` (boolean, NOT NULL, default true).
2. Purpose
- Lets each "vueltos" and "propinas" record declare whether it moves real
  cash/bank balances (switch "Afecta saldo en caja/bancos", default on).
- Additive only: existing rows default to true, matching prior behavior.
3. Security
- No RLS changes; existing table policies continue to apply.
*/

ALTER TABLE cash_backs ADD COLUMN IF NOT EXISTS affects_balance boolean NOT NULL DEFAULT true;
ALTER TABLE tips ADD COLUMN IF NOT EXISTS affects_balance boolean NOT NULL DEFAULT true;
