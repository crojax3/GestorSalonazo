import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface PaymentMethod {
  id: string;
  name: string;
  currency: 'VES' | 'USD';
  active: boolean;
  reconciliation_columns: string[];
  sort_order: number;
}

export interface Sale {
  id: string;
  sale_date: string;
  shift: 'diurno' | 'nocturno';
  bcv_rate: number;
  method_id: string;
  amount: number;
  method_currency: 'VES' | 'USD';
  amount_usd: number;
  amount_ves: number;
  notes: string | null;
}

export interface CashBack {
  id: string;
  entry_date: string;
  shift: 'diurno' | 'nocturno';
  concept: string;
  amount: number;
  currency: 'VES' | 'USD';
  delivery_method: 'pago_movil' | 'efectivo_bs' | 'metodo';
  bank_account: string | null;
  entry_method_id: string | null;
  exit_method_id: string | null;
  bcv_rate: number | null;
  affects_balance: boolean;
  notes: string | null;
}

export interface Tip {
  id: string;
  entry_date: string;
  shift: 'diurno' | 'nocturno';
  person: string;
  amount: number;
  currency: 'VES' | 'USD';
  via: string;
  bank_account: string | null;
  entry_method_id: string | null;
  exit_method_id: string | null;
  bcv_rate: number | null;
  affects_balance: boolean;
  notes: string | null;
}

export interface Delivery {
  id: string;
  delivery_date: string;
  shift: 'diurno' | 'nocturno';
  beneficiary: string;
  description: string | null;
  entry_method_id: string | null;
  exit_method_id: string | null;
  exit_pending: boolean;
  amount: number;
  currency: 'VES' | 'USD';
  bcv_rate: number | null;
  notes: string | null;
}

export interface InventoryItem {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  presentation: string | null;
  category_id: string | null;
  unit_id: string | null;
  price_usd: number;
  stock: number;
  stock_value: number;
  min_stock: number;
  notes: string | null;
  created_by: string | null;
}

export interface InventoryCategory {
  id: string;
  name: string;
  sort_order: number;
}

export interface InventoryUnit {
  id: string;
  name: string;
  sort_order: number;
}

export interface InventoryMovement {
  id: string;
  item_id: string;
  movement_date: string;
  kind: 'entrada' | 'salida';
  quantity: number;
  unit_cost_usd: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface InventoryClosure {
  period_month: string;
  opening_value_usd: number;
  closing_value_usd: number;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  kind: 'operativo' | 'liquidaciones';
  sort_order: number;
}

export interface ExpenseSubcategory {
  id: string;
  category_id: string;
  name: string;
  sort_order: number;
}

export interface Expense {
  id: string;
  expense_date: string;
  bcv_rate: number;
  egress_type: 'operativo' | 'vueltos_propinas';
  category_id: string | null;
  subcategory_id: string | null;
  provider: string;
  method_id: string;
  amount: number;
  method_currency: 'VES' | 'USD';
  amount_usd: number;
  amount_ves: number;
  notes: string | null;
  created_by: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  tax_id: string | null;
  default_category_id: string | null;
  phone: string | null;
  notes: string | null;
}

export interface OpeningBalance {
  period_month: string;
  petty_cash_usd: number;
  petty_cash_ves: number;
  capital_usd: number;
  ref_rate: number;
}

export type AppRole = 'admin' | 'gastos' | 'inventario';
export type AppUserStatus = 'pendiente' | 'activo' | 'rechazado';

export interface AppUser {
  id: string;
  full_name: string;
  email: string;
  password_salt: string;
  password_hash: string;
  role: AppRole | null;
  status: AppUserStatus;
  created_at: string;
}

export interface BankMovement {
  id: string;
  movement_date: string;
  account: string;
  kind: 'venta_recibida' | 'comision' | 'compra_divisas' | 'adelanto_socios' | 'temporal';
  description: string | null;
  amount: number;
  currency: 'VES' | 'USD';
  bcv_rate: number;
  amount_usd: number;
  amount_ves: number;
}

export const MOVEMENT_KINDS: { id: BankMovement['kind']; label: string }[] = [
  { id: 'venta_recibida', label: 'Venta recibida' },
  { id: 'comision', label: 'Comisión' },
  { id: 'compra_divisas', label: 'Compra de divisas' },
  { id: 'adelanto_socios', label: 'Adelanto a socios' },
  { id: 'temporal', label: 'Movimiento temporal (vueltos/propinas)' },
];

export interface BankAccount {
  id: string;
  name: string;
  currency: 'VES' | 'USD';
  method_id: string | null;
  current_balance: number;
  sort_order: number;
}

export interface AccountColumnMapping {
  account_id: string;
  mapping: Record<string, string>;
}

export interface BankTransfer {
  id: string;
  transfer_date: string;
  from_account_id: string;
  to_account_id: string;
  from_amount: number;
  to_amount: number;
  rate: number;
  notes: string | null;
}

export interface BankStatementRow {
  id: string;
  account_id: string;
  movement_date: string;
  reference: string | null;
  description: string | null;
  debit: number;
  credit: number;
  amount: number;
  bcv_rate: number;
  amount_usd: number;
  status: 'pendiente' | 'conciliado' | 'clasificado';
  matched_type: 'venta' | 'gasto' | null;
  matched_id: string | null;
  classification: string | null;
}

export const STATEMENT_CLASSIFICATIONS: { id: string; label: string; kind: BankMovement['kind'] }[] = [
  { id: 'comision', label: 'Comisión Bancaria', kind: 'comision' },
  { id: 'compra_divisas', label: 'Compra de Divisas', kind: 'compra_divisas' },
  { id: 'adelanto_socios', label: 'Adelanto a Socios', kind: 'adelanto_socios' },
  { id: 'temporal', label: 'Movimiento Temporal (Vuelto/Propina)', kind: 'temporal' },
];

export interface Recipe {
  id: string;
  name: string;
  category: string;
  yield_portions: number;
  labor_pct: number;
  profit_pct: number;
  tax_pct: number;
  waste_pct: number;
  final_suggested_price: number;
  manual_sale_price: number | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecipeItem {
  id: string;
  recipe_id: string;
  product_id: string | null;
  quantity: number;
  unit: string;
  calculated_cost: number;
}
