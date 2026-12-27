# Project memory

## Product intent & audience

- Cash/financial + operations management web app ("Gestor Salonazo") for a restaurant/salon business: sales, payment methods, tips, delivery, liquidity movements, inventory, expenses, closings, banks, suppliers, users/roles.
- Audience: Spanish-speaking operators (likely Venezuela, BCV exchange rate references); UI fully in Spanish.
- Modules: Ventas, Liquidez / Terceros, Inventario, Gastos, Cierres, Resumen General, Bancos, Proveedores, Métodos, Usuarios/Roles, and new "Costos de Platos".

## Brand personality & voice

- Practical, operations-oriented; Spanish financial terminology; summary-driven with net effects and per-method breakdowns.

## Visual design & UX direction

- Vite + React + Tailwind + Lucide icons; `@/` alias; card-based dashboard; tabbed navigation with sub-tabs.
- **Strict visual identity (user-mandated):** slate/sky palette, rounded-2xl cards, top navigation bar; preserve all existing styles, data, and module functions.
- Costos de Platos: split view — top "ficha técnica" (2-column: ingredient table left, clean cost-summary card right), bottom saved-dishes table. Suggested price highlighted with soft amber/sky background + bold. Primary buttons "Guardar plato"; cancel when editing.

## Decisions, constraints & rationale

- **Backend is Supabase (cloud), shared with real-time sync** — resolves earlier local-persistence assumption. Tables `recipes` (name, category, yield_portions, labor/profit/tax/waste pct, suggested/manual price, notes, created_by, timestamps) and `recipe_items` (recipe_id, product_id, quantity, unit, calculated_cost).
- **Ingredient costing rule:** always use the unit price from the product's most recent "Entrada" inventory movement (desc by date/creation); fallback to catalog `unit_price` if no entries. Must NOT alter Inventario `stock_value` or totals.
- Unit conversion for cost: kg↔gr, lt↔ml (÷/×1000); units: kg, gr, lt, ml, und.
- Cost defaults: % Merma 0%, % Mano de obra 25%, % Ganancia 50%, % Impuestos 16%; editable, with per-amount USD breakdown and accumulated costs; live recalculation when viewing/editing list.
- Optional real sale price shows live net profit and real margin %.
- Costos de Platos visible only to Administrador role (role-configurable possibility noted).
- Existing rules retained: dynamic payment methods for vueltos/propinas/delivery; BCV rate auto-inheritance with manual edit; tips/delivery entrada-salida tracking; delivery is not a sale or expense; bank balances manually editable; legacy data displays unchanged.
- Avoid extra UI packages; lucide-react for icons.

## Open questions & assumptions

- Role-based visibility for Costos de Platos beyond Administrador is configurable but not yet requested.
- Whether ingredient costs update historical recipe snapshots or always stay live (currently live recalculation).
- Tax % default varied between 16% and 25% in the request; currently 16% used.
- Multi-currency beyond USD/BCV not fully specified.