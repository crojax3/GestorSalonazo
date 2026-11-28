# Project memory

## Product intent & audience

- Cash/financial management web app for tracking sales, payment methods, tips, delivery, and liquidity movements.
- Audience: operators managing daily cash flow, likely in Venezuela (references BCV exchange rate, Spanish UI).
- Language: Spanish throughout the UI.

## Brand personality & voice

- Practical, operations-oriented tone; clear labels and financial terminology in Spanish.
- Summary-driven: values net effects and per-method breakdowns.

## Visual design & UX direction

- Vite + React + Tailwind CSS + Lucide React icons; `@/` path alias for imports.
- Card-based dashboard layout (e.g., Resumen General with grouped cards).
- Tabbed/sub-tabbed navigation (e.g., Registro with sub-pestañas).
- Production-quality, non-cookie-cutter aesthetic expected per global instructions.

## Decisions, constraints & rationale

- **Payment methods are dynamic:** Vueltos (cash back), Propinas (tips), and Delivery select their payment channels/accounts from the system's active configured methods, each with its currency.
- **BCV rate inheritance:** Tasa BCV auto-inherits from same-day/shift sales; manually editable.
- **Tips (Propinas):** tracked with entrada (how customer paid) and salida (from which method/box the beneficiary was paid), so each balance reflects the movement.
- **Delivery:** registers customer shipping payment (entrada) and payment to delivery person (salida — via a method or marked pending). Does NOT count as a sale or operational expense.
- **Liquidity card in Resumen General:** "Movimientos temporales / Liquidez" shows breakdown (vueltos, propinas, delivery, entradas, salidas), net for the period, and effect per payment method/box.
- **Bank account balances:** remain manually editable; liquidity movements are shown broken down and netted in the Resumen.
- **Legacy data:** old vueltos/tips records continue to display without changes.
- Avoid extra UI packages; use lucide-react for icons.

## Open questions & assumptions

- Assumed the app persists data locally (no backend mentioned); persistence mechanism not confirmed.
- Multi-currency handling beyond BCV rate not fully specified.
- Whether delivery pending payments trigger follow-up tracking or alerts is unconfirmed.