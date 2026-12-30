import { useMemo, useState } from 'react';
import { Plus, UtensilsCrossed, Pencil, Trash2, Search, X, Loader2, Calculator, Receipt } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/Badge';
import { formatUsd, toNumber } from '@/lib/format';
import { normalizeText } from '@/components/inventario/InventarioView';
import type { InventoryItem, InventoryMovement, InventoryUnit, Recipe, RecipeItem } from '@/lib/supabase';

interface RecipeLine {
  product_id: string;
  quantity: number;
  unit: string;
  calculated_cost: number;
}

interface RecipeFormValues {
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
  items: RecipeLine[];
}

interface Props {
  items: InventoryItem[];
  movements: InventoryMovement[];
  units: InventoryUnit[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  onSaveRecipe: (r: RecipeFormValues) => Promise<void>;
  onDeleteRecipe: (id: string) => Promise<void>;
}

const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

const RECIPE_CATEGORIES = ['Platos Fuertes', 'Entradas', 'Panadería', 'Postres', 'Bebidas', 'Salsas'];
const RECIPE_UNITS = ['kg', 'gr', 'lt', 'ml', 'und'];

type InventoryItemLookup = Pick<InventoryMovement, 'item_id' | 'kind' | 'unit_cost_usd' | 'movement_date' | 'created_at'>;

function lastEntryUnitCost(itemId: string, movements: InventoryMovement[]): number {
  const entries = movements
    .filter((m) => m.item_id === itemId && m.kind === 'entrada' && m.unit_cost_usd > 0)
    .sort((a, b) => {
      if (a.movement_date !== b.movement_date) return a.movement_date < b.movement_date ? 1 : -1;
      return a.created_at < b.created_at ? 1 : -1;
    });
  return entries[0]?.unit_cost_usd ?? 0;
}

// Normaliza cantidades a una unidad base (kg→gr, lt→ml); und no es convertible
function toBaseQty(quantity: number, unit: string): { base: 'gr' | 'ml' | 'und'; qty: number } | null {
  if (unit === 'kg') return { base: 'gr', qty: quantity * 1000 };
  if (unit === 'gr') return { base: 'gr', qty: quantity };
  if (unit === 'lt') return { base: 'ml', qty: quantity * 1000 };
  if (unit === 'ml') return { base: 'ml', qty: quantity };
  if (unit === 'und') return { base: 'und', qty: quantity };
  return null;
}

function lineCost(item: InventoryItem, itemUnit: string, quantity: number, unit: string, movements: InventoryMovement[]): number {
  const price = lastEntryUnitCost(item.id, movements) || item.price_usd;
  const itemBase = toBaseQty(1, itemUnit || 'und');
  const lineBase = toBaseQty(quantity, unit);
  if (!itemBase || !lineBase || itemBase.base !== lineBase.base) return quantity * price;
  const pricePerBase = itemBase.base === 'und' ? price : price / itemBase.qty;
  return pricePerBase * lineBase.qty;
}

export function RecipeCostingView({ items, movements, units, recipes, recipeItems, onSaveRecipe, onDeleteRecipe }: Props) {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(RECIPE_CATEGORIES[0]);
  const [yieldPortions, setYieldPortions] = useState('1');
  const [notes, setNotes] = useState('');
  const [wastePct, setWastePct] = useState('0');
  const [laborPct, setLaborPct] = useState('25');
  const [profitPct, setProfitPct] = useState('50');
  const [taxPct, setTaxPct] = useState('16');
  const [manualPrice, setManualPrice] = useState('');
  const [lines, setLines] = useState<RecipeLine[]>([]);
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState('gr');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const headerReady = name.trim().length > 0 && category.trim().length > 0 && (toNumber(yieldPortions) || 0) >= 1;
  const lockCls = ' opacity-50 pointer-events-none select-none';

  const unitById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of units) map[u.id] = u.name;
    return map;
  }, [units]);

  const itemUnitName = (item: InventoryItem | undefined) => (item?.unit_id ? unitById[item.unit_id] ?? 'und' : 'und');

  function startNew() {
    setEditingId(undefined);
    setName('');
    setCategory(RECIPE_CATEGORIES[0]);
    setYieldPortions('1');
    setNotes('');
    setWastePct('0');
    setLaborPct('25');
    setProfitPct('50');
    setTaxPct('16');
    setManualPrice('');
    setLines([]);
    setProductId('');
    setQty('');
    setError(null);
  }

  function startEdit(r: Recipe) {
    setEditingId(r.id);
    setName(r.name);
    setCategory(r.category || RECIPE_CATEGORIES[0]);
    setYieldPortions(String(r.yield_portions));
    setNotes(r.notes ?? '');
    setWastePct(String(r.waste_pct));
    setLaborPct(String(r.labor_pct));
    setProfitPct(String(r.profit_pct));
    setTaxPct(String(r.tax_pct));
    setManualPrice(r.manual_sale_price != null ? String(r.manual_sale_price) : '');
    const its = recipeItems.filter((ri) => ri.recipe_id === r.id);
    setLines(its.map((ri) => ({
      product_id: ri.product_id ?? '',
      quantity: ri.quantity,
      unit: ri.unit,
      calculated_cost: ri.calculated_cost,
    })));
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const selectedProduct = items.find((i) => i.id === productId);

  function addLine() {
    const q = toNumber(qty);
    if (!selectedProduct || q <= 0) {
      setError('Selecciona un ingrediente y una cantidad mayor a cero.');
      return;
    }
    setError(null);
    const cost = lineCost(selectedProduct, itemUnitName(selectedProduct), q, unit, movements);
    setLines((prev) => [...prev, { product_id: selectedProduct.id, quantity: q, unit, calculated_cost: cost }]);
    setQty('');
  }

  // Costos recalculados en vivo con el último precio de entrada vigente
  const liveLines = useMemo(() => lines.map((l) => {
    const item = items.find((i) => i.id === l.product_id);
    return { ...l, calculated_cost: item ? lineCost(item, itemUnitName(item), l.quantity, l.unit, movements) : 0 };
  }), [lines, items, movements, unitById]);

  const totalIngredients = liveLines.reduce((a, l) => a + l.calculated_cost, 0);
  const yieldN = Math.max(1, toNumber(yieldPortions) || 1);
  const costPerPortion = totalIngredients / yieldN;
  const wasteAmt = costPerPortion * (toNumber(wastePct) / 100);
  const costWithWaste = costPerPortion + wasteAmt;
  const laborAmt = costWithWaste * (toNumber(laborPct) / 100);
  const costWithLabor = costWithWaste + laborAmt;
  const profitAmt = costWithLabor * (toNumber(profitPct) / 100);
  const costWithProfit = costWithLabor + profitAmt;
  const taxAmt = costWithProfit * (toNumber(taxPct) / 100);
  const suggestedPrice = costWithProfit + taxAmt;
  const realPrice = toNumber(manualPrice);
  const realProfit = realPrice > 0 ? realPrice - costWithLabor : 0;
  const realMargin = realPrice > 0 ? (realProfit / realPrice) * 100 : 0;

  async function handleSave() {
    if (!name.trim()) {
      setError('Indica el nombre del plato.');
      return;
    }
    if (lines.length === 0) {
      setError('Agrega al menos un ingrediente.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveRecipe({
        id: editingId,
        name: name.trim(),
        category,
        yield_portions: yieldN,
        labor_pct: toNumber(laborPct),
        profit_pct: toNumber(profitPct),
        tax_pct: toNumber(taxPct),
        waste_pct: toNumber(wastePct),
        final_suggested_price: suggestedPrice,
        manual_sale_price: realPrice > 0 ? realPrice : null,
        notes: notes.trim() || null,
        items: lines,
      });
      startNew();
    } catch {
      setError('No se pudo guardar el plato. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  const filtered = recipes.filter((r) => {
    const okSearch = !search.trim() || normalizeText(r.name).includes(normalizeText(search.trim()));
    const okCat = !catFilter || r.category === catFilter;
    return okSearch && okCat;
  });

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title={editingId ? 'Editar plato' : 'Nueva ficha técnica de plato'} icon={<UtensilsCrossed size={17} />} />
        <CardContent className="space-y-4">
        <div className="space-y-4">
          {/* Bloqueo progresivo: cabecera obligatoria primero */}
          {(() => { return null; })()}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nombre del plato *</label>
              <input type="text" placeholder="Ej. Pabellón criollo" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Categoría</label>
              <input type="text" list="recipe-cats" placeholder="Ej. Platos Fuertes" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
              <datalist id="recipe-cats">
                {RECIPE_CATEGORIES.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Rendimiento / Porciones *</label>
              <input type="number" step="1" min="1" value={yieldPortions} onChange={(e) => setYieldPortions(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Observaciones</label>
              <input type="text" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
            </div>
          </div>

          {!headerReady && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Completa Nombre, Categoría y Rendimiento/Porciones para habilitar los ingredientes y el cálculo del precio.
            </p>
          )}
          <div className={`grid gap-5 lg:grid-cols-2${headerReady ? '' : lockCls}`}>
            {/* Columna izquierda: ingredientes */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5"><Receipt size={15} /> Ingredientes</p>
              </div>
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_100px_auto] gap-2 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Ingrediente</label>
                    <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
                      <option value="">—</option>
                      {items.map((i) => (
                        <option key={i.id} value={i.id}>{i.name}{i.presentation ? ` (${i.presentation})` : ''}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Cantidad</label>
                    <input type="number" step="0.01" min="0" placeholder="Ej. 500" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Unidad</label>
                    <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls}>
                      {RECIPE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <button onClick={addLine} className="h-[42px] flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700 active:scale-[0.98] transition">
                    <Plus size={15} />
                    Agregar
                  </button>
                </div>
                {selectedProduct && (
                  <p className="text-xs text-slate-400">
                    Precio vigente: <span className="font-medium text-slate-600">{formatUsd(lastEntryUnitCost(selectedProduct.id, movements) || selectedProduct.price_usd)}</span> por {itemUnitName(selectedProduct)}
                    {(lastEntryUnitCost(selectedProduct.id, movements) || 0) === 0 && ' (precio base del catálogo, sin entradas registradas)'}
                  </p>
                )}
                {error && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{error}</p>}
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-100 bg-slate-50/60">
                        <th className="px-3 py-2 font-medium">Ingrediente</th>
                        <th className="px-2 py-2 font-medium text-right">Cant.</th>
                        <th className="px-2 py-2 font-medium">Un.</th>
                        <th className="px-3 py-2 font-medium text-right">Subtotal</th>
                        <th className="px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {liveLines.length === 0 ? (
                        <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-400 text-xs">Sin ingredientes. Agrega el primero.</td></tr>
                      ) : liveLines.map((l, idx) => {
                        const item = items.find((i) => i.id === l.product_id);
                        return (
                          <tr key={`${l.product_id}-${idx}`} className="border-b border-slate-50">
                            <td className="px-3 py-2 text-slate-800">{item?.name ?? 'Producto eliminado'}{item?.presentation ? ` (${item.presentation})` : ''}</td>
                            <td className="px-2 py-2 text-right tabular-nums text-slate-700">{l.quantity}</td>
                            <td className="px-2 py-2 text-slate-600">{l.unit}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-700">{formatUsd(l.calculated_cost)}</td>
                            <td className="px-2 py-2">
                              <button onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))} className="p-1 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors" title="Quitar">
                                <X size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {liveLines.length > 0 && (
                        <tr className="bg-slate-50 font-semibold">
                          <td className="px-3 py-2 text-slate-700" colSpan={3}>Total Ingredientes (Receta completa)</td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-800">{formatUsd(totalIngredients)}</td>
                          <td />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Columna derecha: resumen de costos */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5"><Calculator size={15} /> Resumen de costos y precio final</p>
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Costo ingredientes / porción</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{formatUsd(costPerPortion)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Costo ingredientes (receta completa)</span>
                  <span className="text-slate-700 tabular-nums">{formatUsd(totalIngredients)}</span>
                </div>
                <div className="border-t border-slate-100 pt-3 space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-500">% Merma</label>
                      <input type="number" step="0.5" min="0" value={wastePct} onChange={(e) => setWastePct(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-sky-500" />
                    </div>
                    {wasteAmt > 0 && <p className="text-xs text-slate-400 mt-0.5 text-right">+ {formatUsd(wasteAmt)} · Costo con merma: {formatUsd(costWithWaste)}</p>}
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-500">% Mano de obra y producción</label>
                      <input type="number" step="1" min="0" value={laborPct} onChange={(e) => setLaborPct(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-sky-500" />
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 text-right">+ {formatUsd(laborAmt)} · Costo con gastos directos: <span className="font-medium text-slate-600">{formatUsd(costWithLabor)}</span></p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-500">% Ganancia estimada</label>
                      <input type="number" step="1" min="0" value={profitPct} onChange={(e) => setProfitPct(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-sky-500" />
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 text-right">+ {formatUsd(profitAmt)} · Costo con ganancias: <span className="font-medium text-slate-600">{formatUsd(costWithProfit)}</span></p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-500">% Impuestos / Gastos venta</label>
                      <input type="number" step="1" min="0" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-sky-500" />
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 text-right">+ {formatUsd(taxAmt)}</p>
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-amber-800">PRECIO FINAL SUGERIDO (USD)</span>
                    <span className="text-xl font-bold text-amber-900 tabular-nums">{formatUsd(suggestedPrice)}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-sky-800">Precio de venta real (redondeado)</label>
                    <input type="number" step="0.01" min="0" placeholder="Ej. 8.00" value={manualPrice} onChange={(e) => setManualPrice(e.target.value)} className="w-28 rounded-lg border border-sky-300 px-2 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-sky-500" />
                  </div>
                  {realPrice > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-700">Ganancia neta real</span>
                      <span className={`font-semibold tabular-nums ${realProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatUsd(realProfit)}</span>
                    </div>
                  )}
                  {realPrice > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-700">Margen real</span>
                      <Badge variant={realMargin >= 0 ? 'green' : 'red'}>{realMargin.toFixed(1)}%</Badge>
                    </div>
                  )}
                </div>
                <div className="flex gap-3 pt-1">
                  {editingId && (
                    <button onClick={startNew} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                      Cancelar edición
                    </button>
                  )}
                  <button onClick={handleSave} disabled={saving} className={`flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60 ${editingId ? '' : 'sm:col-span-2'}`}>
                    {saving ? <Loader2 size={15} className="animate-spin inline mr-1.5" /> : null}
                    Guardar plato
                  </button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Platos guardados" icon={<UtensilsCrossed size={17} />} />
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center gap-2 px-5 py-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Buscar plato por nombre…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
            </div>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500">
              <option value="">Todas las categorías</option>
              {[...new Set(recipes.map((r) => r.category).filter(Boolean))].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          {filtered.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin platos guardados{recipes.length > 0 ? ' para esta búsqueda.' : '. Crea el primero con la ficha de arriba.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="px-5 py-2 font-medium">Plato</th>
                    <th className="px-3 py-2 font-medium">Categoría</th>
                    <th className="px-3 py-2 font-medium text-right">Rendimiento</th>
                    <th className="px-3 py-2 font-medium text-right">Costo por porción</th>
                    <th className="px-3 py-2 font-medium text-right">Precio sugerido</th>
                    <th className="px-3 py-2 font-medium text-right">Precio real</th>
                    <th className="px-3 py-2 font-medium text-right">Margen real</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const its = recipeItems.filter((ri) => ri.recipe_id === r.id);
                    const liveTotal = its.reduce((a, ri) => {
                      const item = items.find((i) => i.id === ri.product_id);
                      return a + (item ? lineCost(item, itemUnitName(item), ri.quantity, ri.unit, movements) : 0);
                    }, 0);
                    const y = Math.max(1, r.yield_portions || 1);
                    const w = costPerPortionOf(liveTotal / y, r.waste_pct, r.labor_pct);
                    const suggested = applyPcts(liveTotal / y, r.waste_pct, r.labor_pct, r.profit_pct, r.tax_pct);
                    const real = r.manual_sale_price ?? 0;
                    const margin = real > 0 ? ((real - w) / real) * 100 : 0;
                    return (
                      <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-2.5">
                          <p className="font-medium text-slate-800">{r.name}</p>
                          {r.notes && <p className="text-xs text-slate-400 mt-0.5">{r.notes}</p>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{r.category || '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{r.yield_portions}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatUsd(liveTotal / y)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-amber-700">{formatUsd(suggested)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{real > 0 ? formatUsd(real) : '—'}</td>
                        <td className="px-3 py-2.5 text-right">{real > 0 ? <Badge variant={margin >= 0 ? 'green' : 'red'}>{margin.toFixed(1)}%</Badge> : '—'}</td>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-1 justify-end">
                            <button onClick={() => startEdit(r)} className="p-1.5 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-colors" title="Editar">
                              <Pencil size={15} />
                            </button>
                            <button onClick={() => onDeleteRecipe(r.id).catch(() => undefined)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors" title="Eliminar">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function costPerPortionOf(costPerPortion: number, wastePct: number, laborPct: number): number {
  return costPerPortion * (1 + wastePct / 100) * (1 + laborPct / 100);
}

function applyPcts(costPerPortion: number, wastePct: number, laborPct: number, profitPct: number, taxPct: number): number {
  const c1 = costPerPortion * (1 + wastePct / 100);
  const c2 = c1 * (1 + laborPct / 100);
  const c3 = c2 * (1 + profitPct / 100);
  return c3 * (1 + taxPct / 100);
}
