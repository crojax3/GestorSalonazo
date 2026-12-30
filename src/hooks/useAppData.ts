import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, STATEMENT_CLASSIFICATIONS, type PaymentMethod, type Sale, type CashBack, type Tip, type Delivery, type InventoryItem, type InventoryMovement, type InventoryClosure, type InventoryCategory, type InventoryUnit, type Expense, type ExpenseCategory, type ExpenseSubcategory, type Supplier, type OpeningBalance, type BankMovement, type BankAccount, type AccountColumnMapping, type BankTransfer, type BankStatementRow, type Recipe, type RecipeItem } from '@/lib/supabase';

export interface AppData {
  methods: PaymentMethod[];
  sales: Sale[];
  cashBacks: CashBack[];
  tips: Tip[];
  deliveries: Delivery[];
  inventoryItems: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  inventoryClosures: InventoryClosure[];
  inventoryCategories: InventoryCategory[];
  inventoryUnits: InventoryUnit[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  expenses: Expense[];
  expenseCategories: ExpenseCategory[];
  expenseSubcategories: ExpenseSubcategory[];
  suppliers: Supplier[];
  openingBalances: OpeningBalance[];
  bankMovements: BankMovement[];
  bankAccounts: BankAccount[];
  columnMappings: AccountColumnMapping[];
  transfers: BankTransfer[];
  statementRows: BankStatementRow[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addSales: (values: Omit<Sale, 'id' | 'notes'>[]) => Promise<void>;
  updateSale: (id: string, s: Partial<Sale>) => Promise<void>;
  deleteSale: (id: string) => Promise<void>;
  addCashBack: (c: Omit<CashBack, 'id' | 'notes' | 'concept'>) => Promise<void>;
  deleteCashBack: (id: string) => Promise<void>;
  addTip: (t: Omit<Tip, 'id' | 'notes'>) => Promise<void>;
  deleteTip: (id: string) => Promise<void>;
  addDelivery: (d: Omit<Delivery, 'id' | 'notes' | 'description'> & { description?: string | null }) => Promise<void>;
  deleteDelivery: (id: string) => Promise<void>;
  saveInventoryItem: (i: { id?: string; name: string; presentation: string | null; category_id: string | null; unit_id: string | null; price_usd: number; stock: number; min_stock: number; notes: string | null; created_by?: string | null }) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  addInventoryMovements: (values: (Omit<InventoryMovement, 'id' | 'notes' | 'created_by' | 'created_at'> & { notes?: string | null })[]) => Promise<void>;
  deleteInventoryMovement: (id: string) => Promise<void>;
  saveInventoryClosure: (c: { period_month: string; opening_value_usd: number; closing_value_usd: number }) => Promise<void>;
  saveInventoryCategory: (c: { id?: string; name: string }) => Promise<void>;
  deleteInventoryCategory: (id: string) => Promise<void>;
  saveInventoryUnit: (u: { id?: string; name: string }) => Promise<void>;
  deleteInventoryUnit: (id: string) => Promise<void>;
  saveMethod: (m: Omit<PaymentMethod, 'id' | 'sort_order'> & { id?: string }) => Promise<void>;
  toggleMethod: (id: string, active: boolean) => Promise<void>;
  deleteMethod: (id: string) => Promise<void>;
  addExpenses: (values: (Omit<Expense, 'id' | 'notes' | 'created_by'> & { notes?: string | null })[]) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  saveCategory: (c: { id?: string; name: string; kind: 'operativo' | 'liquidaciones' }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveSubcategory: (s: { id?: string; category_id: string; name: string }) => Promise<void>;
  deleteSubcategory: (id: string) => Promise<void>;
  saveSupplier: (s: { id?: string; name: string; tax_id: string | null; default_category_id: string | null; phone: string | null; notes: string | null }) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  saveOpeningBalance: (o: Omit<OpeningBalance, 'updated_at'>) => Promise<void>;
  addBankMovements: (values: Omit<BankMovement, 'id'>[]) => Promise<void>;
  deleteBankMovement: (id: string) => Promise<void>;
  saveBankAccount: (a: { id?: string; name: string; currency: 'VES' | 'USD'; method_id: string | null; current_balance: number }) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;
  saveTransfer: (t: { transfer_date: string; from_account_id: string; to_account_id: string; from_amount: number; to_amount: number; rate: number; notes: string | null }) => Promise<void>;
  saveColumnMapping: (accountId: string, mapping: Record<string, string>) => Promise<void>;
  importStatementRows: (accountId: string, rows: Omit<BankStatementRow, 'id' | 'status' | 'matched_type' | 'matched_id' | 'classification'>[]) => Promise<void>;
  confirmMatch: (rowId: string, matchedType: 'venta' | 'gasto', matchedId: string) => Promise<void>;
  classifyRow: (rowId: string, classification: string, rate: number) => Promise<void>;
  deleteStatementRow: (rowId: string) => Promise<void>;
  saveRecipe: (r: {
    id?: string;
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
    items: { product_id: string; quantity: number; unit: string; calculated_cost: number }[];
  }) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;
}

export function useAppData(options?: { auditName?: string | null }): AppData {
  const auditName = options?.auditName ?? null;
  const auditNameRef = useRef(auditName);
  auditNameRef.current = auditName;
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [cashBacks, setCashBacks] = useState<CashBack[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [inventoryClosures, setInventoryClosures] = useState<InventoryClosure[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [expenseSubcategories, setExpenseSubcategories] = useState<ExpenseSubcategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [openingBalances, setOpeningBalances] = useState<OpeningBalance[]>([]);
  const [bankMovements, setBankMovements] = useState<BankMovement[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [columnMappings, setColumnMappings] = useState<AccountColumnMapping[]>([]);
  const [transfers, setTransfers] = useState<BankTransfer[]>([]);
  const [statementRows, setStatementRows] = useState<BankStatementRow[]>([]);
  const [inventoryCategories, setInventoryCategories] = useState<InventoryCategory[]>([]);
  const [inventoryUnits, setInventoryUnits] = useState<InventoryUnit[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeItems, setRecipeItems] = useState<RecipeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [m, s, c, t, dl, inv, invm, invc, ex, ec, es, sup, ob, bm, ba, acm, bt, bsr, invc2, invu, rc, rci] = await Promise.all([
	supabase.from('payment_methods').select('*').order('sort_order'),
	supabase.from('sales').select('*').order('sale_date', { ascending: false }).order('created_at', { ascending: false }),
	supabase.from('cash_backs').select('*').order('entry_date', { ascending: false }).order('created_at', { ascending: false }),
	supabase.from('tips').select('*').order('entry_date', { ascending: false }).order('created_at', { ascending: false }),
	supabase.from('deliveries').select('*').order('delivery_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('inventory_items').select('*').order('name'),
        supabase.from('inventory_movements').select('*').order('movement_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('inventory_closures').select('*'),
        supabase.from('expenses').select('*').order('expense_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('expense_categories').select('*').order('sort_order'),
        supabase.from('expense_subcategories').select('*').order('sort_order'),
        supabase.from('suppliers').select('*').order('name'),
        supabase.from('opening_balances').select('*'),
        supabase.from('bank_movements').select('*').order('movement_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('bank_accounts').select('*').order('sort_order'),
        supabase.from('account_column_mappings').select('*'),
        supabase.from('bank_transfers').select('*').order('transfer_date', { ascending: false }),
        supabase.from('bank_statement_rows').select('*').order('movement_date', { ascending: false }),
        supabase.from('inventory_categories').select('*').order('sort_order'),
        supabase.from('inventory_units').select('*').order('sort_order'),
        supabase.from('recipes').select('*').order('created_at', { ascending: false }),
        supabase.from('recipe_items').select('*'),
      ]);
      if (m.error) throw m.error;
      if (s.error) throw s.error;
      if (c.error) throw c.error;
      if (t.error) throw t.error;
      if (dl.error) throw dl.error;
      if (inv.error) throw inv.error;
      if (invm.error) throw invm.error;
      if (invc.error) throw invc.error;
      if (ex.error) throw ex.error;
      if (ec.error) throw ec.error;
      if (es.error) throw es.error;
      if (sup.error) throw sup.error;
      if (ob.error) throw ob.error;
      if (bm.error) throw bm.error;
      if (ba.error) throw ba.error;
      if (acm.error) throw acm.error;
      if (bt.error) throw bt.error;
      if (bsr.error) throw bsr.error;
      if (invc2.error) throw invc2.error;
      if (invu.error) throw invu.error;
      if (rc.error) throw rc.error;
      if (rci.error) throw rci.error;
      setMethods(m.data ?? []);
      setSales(s.data ?? []);
      setCashBacks(c.data ?? []);
      setTips(t.data ?? []);
      setDeliveries(dl.data ?? []);
      setInventoryItems(inv.data ?? []);
      setInventoryMovements(invm.data ?? []);
      setInventoryClosures(invc.data ?? []);
      setExpenses(ex.data ?? []);
      setExpenseCategories(ec.data ?? []);
      setExpenseSubcategories(es.data ?? []);
      setSuppliers(sup.data ?? []);
      setOpeningBalances(ob.data ?? []);
      setBankMovements(bm.data ?? []);
      setBankAccounts(ba.data ?? []);
      setColumnMappings(acm.data ?? []);
      setTransfers(bt.data ?? []);
      setStatementRows(bsr.data ?? []);
      setInventoryCategories(invc2.data ?? []);
      setInventoryUnits(invu.data ?? []);
      setRecipes(rc.data ?? []);
      setRecipeItems(rci.data ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addSales: AppData['addSales'] = async (values) => {
    const { error: err } = await supabase.from('sales').insert(values);
    if (err) throw err;
    await refresh();
  };

  const updateSale: AppData['updateSale'] = async (id, s) => {
    const { error: err } = await supabase.from('sales').update(s).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const deleteSale: AppData['deleteSale'] = async (id) => {
    const { error: err } = await supabase.from('sales').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const addCashBack: AppData['addCashBack'] = async (c) => {
    const { error: err } = await supabase.from('cash_backs').insert({ ...c, concept: 'Vuelto' });
    if (err) throw err;
    await refresh();
  };

  const deleteCashBack: AppData['deleteCashBack'] = async (id) => {
    const { error: err } = await supabase.from('cash_backs').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const addTip: AppData['addTip'] = async (t) => {
    const { error: err } = await supabase.from('tips').insert(t);
    if (err) throw err;
    await refresh();
  };

  const deleteTip: AppData['deleteTip'] = async (id) => {
    const { error: err } = await supabase.from('tips').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const addDelivery: AppData['addDelivery'] = async (d) => {
    const { error: err } = await supabase.from('deliveries').insert(d);
    if (err) throw err;
    await refresh();
  };

  const deleteDelivery: AppData['deleteDelivery'] = async (id) => {
    const { error: err } = await supabase.from('deliveries').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveInventoryItem: AppData['saveInventoryItem'] = async (i) => {
    if (i.id) {
      const { id, ...rest } = i;
      const { error: err } = await supabase.from('inventory_items').update(rest).eq('id', id);
      if (err) throw err;
    } else {
      const { error: err } = await supabase.from('inventory_items').insert({ ...i, created_by: i.created_by ?? auditNameRef.current ?? null });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteInventoryItem: AppData['deleteInventoryItem'] = async (id) => {
    const { error: err } = await supabase.from('inventory_items').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Recalcula stock y valor acumulado de un producto desde su historial cronológico de movimientos
  const recomputeItemStock = async (itemId: string) => {
    const { data: movs, error: qErr } = await supabase
      .from('inventory_movements')
      .select('kind, quantity, unit_cost_usd')
      .eq('item_id', itemId)
      .order('movement_date', { ascending: true })
      .order('created_at', { ascending: true });
    if (qErr) throw qErr;
    let stock = 0;
    let value = 0;
    for (const mv of movs ?? []) {
      if (mv.kind === 'entrada') {
        stock += mv.quantity;
        value += mv.quantity * mv.unit_cost_usd;
      } else {
        let cost = 0;
        if (stock > 0) {
          cost = mv.unit_cost_usd > 0
            ? Math.min(mv.quantity * mv.unit_cost_usd, value)
            : Math.min(mv.quantity * (value / stock), value);
        }
        stock = Math.max(0, stock - mv.quantity);
        value = Math.max(0, value - cost);
        if (stock === 0) value = 0;
      }
    }
    const { error: uErr } = await supabase.from('inventory_items').update({ stock, stock_value: value }).eq('id', itemId);
    if (uErr) throw uErr;
  };

  const addInventoryMovements: AppData['addInventoryMovements'] = async (values) => {
    const withAudit = values.map((v) => ({ ...v, created_by: auditNameRef.current ?? null }));
    const { error: err } = await supabase.from('inventory_movements').insert(withAudit);
    if (err) throw err;
    const ids = [...new Set(values.map((v) => v.item_id))];
    for (const id of ids) await recomputeItemStock(id);
    await refresh();
  };

  const deleteInventoryMovement: AppData['deleteInventoryMovement'] = async (id) => {
    const { data: row } = await supabase.from('inventory_movements').select('item_id').eq('id', id).maybeSingle();
    const { error: err } = await supabase.from('inventory_movements').delete().eq('id', id);
    if (err) throw err;
    if (row?.item_id) await recomputeItemStock(row.item_id);
    await refresh();
  };

  const saveInventoryClosure: AppData['saveInventoryClosure'] = async (c) => {
    const { error: err } = await supabase.from('inventory_closures').upsert(c);
    if (err) throw err;
    await refresh();
  };

  const saveRecipe: AppData['saveRecipe'] = async (r) => {
    const { items, id, ...header } = r;
    let recipeId = id;
    if (id) {
      const { error: err } = await supabase.from('recipes').update({ ...header, updated_at: new Date().toISOString() }).eq('id', id);
      if (err) throw err;
      const { error: delErr } = await supabase.from('recipe_items').delete().eq('recipe_id', id);
      if (delErr) throw delErr;
    } else {
      const { data: inserted, error: err } = await supabase
        .from('recipes')
        .insert({ ...header, created_by: auditNameRef.current ?? null })
        .select('id')
        .single();
      if (err || !inserted) throw err ?? new Error('No se pudo crear la receta');
      recipeId = inserted.id;
    }
    if (items.length > 0 && recipeId) {
      const { error: err } = await supabase.from('recipe_items').insert(items.map((it) => ({ ...it, recipe_id: recipeId })));
      if (err) throw err;
    }
    await refresh();
  };

  const deleteRecipe: AppData['deleteRecipe'] = async (id) => {
    const { error: err } = await supabase.from('recipes').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveMethod: AppData['saveMethod'] = async (m) => {
    const { id, ...rest } = m;
    if (id) {
      const { error: err } = await supabase.from('payment_methods').update(rest).eq('id', id);
      if (err) throw err;
    } else {
      const maxOrder = methods.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('payment_methods').insert({ ...rest, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const toggleMethod: AppData['toggleMethod'] = async (id, active) => {
    const { error: err } = await supabase.from('payment_methods').update({ active }).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const deleteMethod: AppData['deleteMethod'] = async (id) => {
    const used = sales.some((s) => s.method_id === id);
    if (used) {
      throw new Error('No se puede eliminar: hay ventas registradas con este método. Puedes desactivarlo.');
    }
    const { error: err } = await supabase.from('payment_methods').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const addExpenses: AppData['addExpenses'] = async (values) => {
    const withAudit = values.map((v) => ({ ...v, created_by: auditNameRef.current ?? null }));
    const { error: err } = await supabase.from('expenses').insert(withAudit);
    if (err) throw err;
    await refresh();
  };

  const deleteExpense: AppData['deleteExpense'] = async (id) => {
    const { error: err } = await supabase.from('expenses').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveCategory: AppData['saveCategory'] = async (c) => {
    if (c.id) {
      const { error: err } = await supabase.from('expense_categories').update({ name: c.name, kind: c.kind }).eq('id', c.id);
      if (err) throw err;
    } else {
      const maxOrder = expenseCategories.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('expense_categories').insert({ name: c.name, kind: c.kind, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteCategory: AppData['deleteCategory'] = async (id) => {
    const usedInExpenses = expenses.some((e) => e.category_id === id);
    const usedInSubcats = expenseSubcategories.some((s) => s.category_id === id);
    if (usedInExpenses || usedInSubcats) {
      throw new Error('No se puede eliminar: hay gastos o subcategorías que usan esta categoría.');
    }
    const { error: err } = await supabase.from('expense_categories').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveSubcategory: AppData['saveSubcategory'] = async (s) => {
    if (s.id) {
      const { error: err } = await supabase.from('expense_subcategories').update({ name: s.name, category_id: s.category_id }).eq('id', s.id);
      if (err) throw err;
    } else {
      const siblings = expenseSubcategories.filter((x) => x.category_id === s.category_id);
      const maxOrder = siblings.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('expense_subcategories').insert({ category_id: s.category_id, name: s.name, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteSubcategory: AppData['deleteSubcategory'] = async (id) => {
    const used = expenses.some((e) => e.subcategory_id === id);
    if (used) {
      throw new Error('No se puede eliminar: hay gastos registrados con esta subcategoría.');
    }
    const { error: err } = await supabase.from('expense_subcategories').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveSupplier: AppData['saveSupplier'] = async (s) => {
    if (s.id) {
      const { error: err } = await supabase.from('suppliers').update(s).eq('id', s.id);
      if (err) throw err;
    } else {
      const { error: err } = await supabase.from('suppliers').insert(s);
      if (err) throw err;
    }
    await refresh();
  };

  const deleteSupplier: AppData['deleteSupplier'] = async (id) => {
    const { error: err } = await supabase.from('suppliers').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveOpeningBalance: AppData['saveOpeningBalance'] = async (o) => {
    const { error: err } = await supabase.from('opening_balances').upsert({ ...o, updated_at: new Date().toISOString() });
    if (err) throw err;
    await refresh();
  };

  const addBankMovements: AppData['addBankMovements'] = async (values) => {
    const { error: err } = await supabase.from('bank_movements').insert(values);
    if (err) throw err;
    await refresh();
  };

  const deleteBankMovement: AppData['deleteBankMovement'] = async (id) => {
    const { error: err } = await supabase.from('bank_movements').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveBankAccount: AppData['saveBankAccount'] = async (a) => {
    if (a.id) {
      const { error: err } = await supabase.from('bank_accounts').update(a).eq('id', a.id);
      if (err) throw err;
    } else {
      const maxOrder = bankAccounts.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('bank_accounts').insert({ ...a, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteBankAccount: AppData['deleteBankAccount'] = async (id) => {
    const usedInTransfers = transfers.some((t) => t.from_account_id === id || t.to_account_id === id);
    const usedInStatement = statementRows.some((r) => r.account_id === id);
    if (usedInTransfers || usedInStatement) {
      throw new Error('No se puede eliminar: hay transferencias o estados de cuenta cargados con esta cuenta.');
    }
    const { error: err } = await supabase.from('bank_accounts').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveTransfer: AppData['saveTransfer'] = async (t) => {
    const from = bankAccounts.find((a) => a.id === t.from_account_id);
    const to = bankAccounts.find((a) => a.id === t.to_account_id);
    if (!from || !to) throw new Error('Cuenta origen o destino no válida.');
    const { error: err } = await supabase.from('bank_transfers').insert(t);
    if (err) throw err;
    await supabase.from('bank_accounts').update({ current_balance: from.current_balance - t.from_amount }).eq('id', from.id);
    await supabase.from('bank_accounts').update({ current_balance: to.current_balance + t.to_amount }).eq('id', to.id);
    await refresh();
  };

  const saveColumnMapping: AppData['saveColumnMapping'] = async (accountId, mapping) => {
    const { error: err } = await supabase.from('account_column_mappings').upsert({ account_id: accountId, mapping, updated_at: new Date().toISOString() });
    if (err) throw err;
    await refresh();
  };

  const importStatementRows: AppData['importStatementRows'] = async (accountId, rows) => {
    const { error: err } = await supabase.from('bank_statement_rows').insert(rows.map((r) => ({ ...r, account_id: accountId })));
    if (err) throw err;
    await refresh();
  };

  const confirmMatch: AppData['confirmMatch'] = async (rowId, matchedType, matchedId) => {
    const row = statementRows.find((r) => r.id === rowId);
    if (!row) return;
    const { error: err } = await supabase
      .from('bank_statement_rows')
      .update({ status: 'conciliado', matched_type: matchedType, matched_id: matchedId })
      .eq('id', rowId);
    if (err) throw err;
    if (matchedType === 'venta') {
      await supabase.from('bank_movements').insert({
        movement_date: row.movement_date,
        account: bankAccounts.find((a) => a.id === row.account_id)?.name ?? '',
        kind: 'venta_recibida',
        description: row.description ?? null,
        amount: Math.abs(row.amount_usd),
        currency: 'USD',
        bcv_rate: row.bcv_rate,
        amount_usd: Math.abs(row.amount_usd),
        amount_ves: row.bcv_rate > 0 ? Math.abs(row.amount_usd) * row.bcv_rate : 0,
      });
    }
    await refresh();
  };

  const classifyRow: AppData['classifyRow'] = async (rowId, classification, rate) => {
    const row = statementRows.find((r) => r.id === rowId);
    if (!row) return;
    const def = STATEMENT_CLASSIFICATIONS.find((c: { id: string }) => c.id === classification);
    if (!def) return;
    const nRate = rate > 0 ? rate : row.bcv_rate;
    const { error: err } = await supabase
      .from('bank_statement_rows')
      .update({ status: 'clasificado', classification })
      .eq('id', rowId);
    if (err) throw err;
    await supabase.from('bank_movements').insert({
      movement_date: row.movement_date,
      account: bankAccounts.find((a) => a.id === row.account_id)?.name ?? '',
      kind: def.kind,
      description: row.description ?? null,
      amount: Math.abs(row.amount_usd),
      currency: 'USD',
      bcv_rate: nRate,
      amount_usd: Math.abs(row.amount_usd),
      amount_ves: nRate > 0 ? Math.abs(row.amount_usd) * nRate : 0,
    });
    await refresh();
  };

  const deleteStatementRow: AppData['deleteStatementRow'] = async (rowId) => {
    const { error: err } = await supabase.from('bank_statement_rows').delete().eq('id', rowId);
    if (err) throw err;
    await refresh();
  };

  const saveInventoryCategory: AppData['saveInventoryCategory'] = async (c) => {
    if (c.id) {
      const { error: err } = await supabase.from('inventory_categories').update({ name: c.name }).eq('id', c.id);
      if (err) throw err;
    } else {
      const maxOrder = inventoryCategories.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('inventory_categories').insert({ name: c.name, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteInventoryCategory: AppData['deleteInventoryCategory'] = async (id) => {
    const { error: err } = await supabase.from('inventory_categories').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const saveInventoryUnit: AppData['saveInventoryUnit'] = async (u) => {
    if (u.id) {
      const { error: err } = await supabase.from('inventory_units').update({ name: u.name }).eq('id', u.id);
      if (err) throw err;
    } else {
      const maxOrder = inventoryUnits.reduce((acc, x) => Math.max(acc, x.sort_order), 0);
      const { error: err } = await supabase.from('inventory_units').insert({ name: u.name, sort_order: maxOrder + 1 });
      if (err) throw err;
    }
    await refresh();
  };

  const deleteInventoryUnit: AppData['deleteInventoryUnit'] = async (id) => {
    const { error: err } = await supabase.from('inventory_units').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  return {
    methods, sales, cashBacks, tips, deliveries, inventoryItems, inventoryMovements, inventoryClosures, inventoryCategories, inventoryUnits, recipes, recipeItems, expenses, expenseCategories, expenseSubcategories, suppliers, openingBalances, bankMovements, bankAccounts, columnMappings, transfers, statementRows, loading, error, refresh,
    addSales, updateSale, deleteSale,
    addCashBack, deleteCashBack, addTip, deleteTip, addDelivery, deleteDelivery,
    saveInventoryItem, deleteInventoryItem, addInventoryMovements, deleteInventoryMovement, saveInventoryClosure,
    saveInventoryCategory, deleteInventoryCategory, saveInventoryUnit, deleteInventoryUnit,
    saveRecipe, deleteRecipe,
    saveMethod, toggleMethod, deleteMethod,
    addExpenses, deleteExpense, saveCategory, deleteCategory, saveSubcategory, deleteSubcategory,
    saveSupplier, deleteSupplier, saveOpeningBalance, addBankMovements, deleteBankMovement,
    saveBankAccount, deleteBankAccount, saveTransfer, saveColumnMapping, importStatementRows, confirmMatch, classifyRow, deleteStatementRow,
  };
}
