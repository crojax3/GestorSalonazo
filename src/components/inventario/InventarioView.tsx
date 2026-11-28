import { useMemo, useState } from 'react';
import { Plus, Package, Pencil, Trash2, Boxes, DollarSign, ArrowDownToLine, ArrowUpFromLine, Scale, CalendarCheck } from 'lucide-react';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/Badge';
import { StatCard } from '@/components/StatCard';
import { formatUsd, formatBs, toNumber, toISODate, startOfMonth, endOfMonth } from '@/lib/format';
import type { InventoryItem, InventoryMovement, InventoryClosure } from '@/lib/supabase';

interface ItemFormValues {
  name: string;
  code: string | null;
  category: string | null;
  price_usd: number;
  stock: number;
  min_stock: number;
  notes: string | null;
}

interface MovementFormValues {
  item_id: string;
  movement_date: string;
  kind: 'entrada' | 'salida';
  quantity: number;
  unit_cost_usd: number;
}

interface Props {
  items: InventoryItem[];
  movements: InventoryMovement[];
  closures: InventoryClosure[];
  refRate: number;
  onSaveItem: (i: ItemFormValues & { id?: string }) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onAddMovements: (values: MovementFormValues[]) => Promise<void>;
  onDeleteMovement: (id: string) => Promise<void>;
  onSaveClosure: (c: { period_month: string; opening_value_usd: number; closing_value_usd: number }) => Promise<void>;
}

const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

function ItemForm({ item, bcvRate, onClose, onSubmit }: { item: InventoryItem | null; bcvRate: number; onClose: () => void; onSubmit: (v: ItemFormValues & { id?: string }) => Promise<void> }) {
  const [name, setName] = useState(item?.name ?? '');
  const [code, setCode] = useState(item?.code ?? '');
  const [category, setCategory] = useState(item?.category ?? '');
  const [price, setPrice] = useState(item ? String(item.price_usd) : '');
  const [stock, setStock] = useState(item ? String(item.stock) : '');
  const [minStock, setMinStock] = useState(item ? String(item.min_stock) : '0');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    const nPrice = toNumber(price);
    if (!name.trim()) {
      setError('Indica el nombre del producto.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        id: item?.id,
        name: name.trim(),
        code: code.trim() || null,
        category: category.trim() || null,
        price_usd: nPrice,
        stock: toNumber(stock),
        min_stock: toNumber(minStock),
        notes: notes.trim() || null,
      });
      onClose();
    } catch {
      setError('No se pudo guardar el producto. Intenta de nuevo.');
      setSaving(false);
    }
  }

  return (
    <Modal title={item ? 'Editar producto' : 'Nuevo producto'} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Nombre *</label>
            <input type="text" placeholder="Ej. Shampoo Keratina" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Código / SKU</label>
            <input type="text" placeholder="Ej. SHP-001" value={code} onChange={(e) => setCode(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Categoría</label>
          <input type="text" placeholder="Ej. Cuidado capilar" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Precio unitario (USD) *</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 8.50" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
            {toNumber(price) > 0 && bcvRate > 0 && (
              <p className="text-xs text-slate-400 mt-1">≈ {formatBs(toNumber(price) * bcvRate)} a tasa {bcvRate.toFixed(4)}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Cantidad en stock *</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 10" value={stock} onChange={(e) => setStock(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Stock mínimo (reposición)</label>
          <input type="number" step="0.01" min="0" placeholder="Ej. 2" value={minStock} onChange={(e) => setMinStock(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Observación</label>
          <input type="text" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </div>
        {error && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
            Cancelar
          </button>
          <button type="button" onClick={handleSubmit} disabled={saving} className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
            {saving ? 'Guardando…' : 'Guardar producto'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function MovementForm({ items, onClose, onSubmit }: { items: InventoryItem[]; onClose: () => void; onSubmit: (v: MovementFormValues[]) => Promise<void> }) {
  const [itemId, setItemId] = useState(items[0]?.id ?? '');
  const [date, setDate] = useState(toISODate(new Date()));
  const [kind, setKind] = useState<'entrada' | 'salida'>('entrada');
  const [quantity, setQuantity] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    const qty = toNumber(quantity);
    if (!itemId || !date || qty <= 0) {
      setError('Indica el producto, la fecha y una cantidad mayor a cero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit([{ item_id: itemId, movement_date: date, kind, quantity: qty, unit_cost_usd: toNumber(unitCost) }]);
      onClose();
    } catch {
      setError('No se pudo guardar el movimiento. Intenta de nuevo.');
      setSaving(false);
    }
  }

  return (
    <Modal title="Registrar movimiento de stock" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Producto *</label>
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>{i.name}{i.code ? ` (${i.code})` : ''}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Fecha *</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tipo *</label>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              {(['entrada', 'salida'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`rounded-lg py-1.5 text-sm font-medium transition ${kind === k ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {k === 'entrada' ? 'Entrada' : 'Salida / Consumo'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Cantidad *</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 5" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Costo unitario (USD)</label>
            <input type="number" step="0.0001" min="0" placeholder="Ej. 6.00" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={inputCls} />
          </div>
        </div>
        {error && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
            Cancelar
          </button>
          <button type="button" onClick={handleSubmit} disabled={saving} className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
            {saving ? 'Guardando…' : 'Guardar movimiento'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function InventarioView({ items, movements, closures, refRate, onSaveItem, onDeleteItem, onAddMovements, onDeleteMovement, onSaveClosure }: Props) {
  const [since, setSince] = useState(() => toISODate(startOfMonth(new Date())));
  const [until, setUntil] = useState(() => toISODate(endOfMonth(new Date())));
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [showMovementForm, setShowMovementForm] = useState(false);
  const [showClosure, setShowClosure] = useState(false);
  const [closureValue, setClosureValue] = useState('');
  const [closureError, setClosureError] = useState<string | null>(null);
  const [closureSaving, setClosureSaving] = useState(false);

  const periodMonth = until.slice(0, 7);
  const closure = closures.find((c) => c.period_month === periodMonth);
  const priorMonths = closures
    .filter((c) => c.period_month < periodMonth && c.closing_value_usd > 0)
    .sort((a, b) => (a.period_month < b.period_month ? 1 : -1));
  const priorClosure = priorMonths[0];
  const openingValue = closure ? closure.opening_value_usd : priorClosure ? priorClosure.closing_value_usd : 0;

  const data = useMemo(() => {
    const movsInRange = movements.filter((m) => m.movement_date >= since && m.movement_date <= until);
    const entradas = movsInRange.filter((m) => m.kind === 'entrada').reduce((a, m) => a + m.quantity * (m.unit_cost_usd > 0 ? m.unit_cost_usd : 0), 0);
    const salidas = movsInRange.filter((m) => m.kind === 'salida').reduce((a, m) => a + m.quantity * (m.unit_cost_usd > 0 ? m.unit_cost_usd : 0), 0);
    const totalValue = items.reduce((a, i) => a + i.price_usd * i.stock, 0);
    return {
      movsInRange,
      entradas,
      salidas,
      totalValue,
      net: entradas - salidas,
      lowStock: items.filter((i) => i.min_stock > 0 && i.stock <= i.min_stock),
    };
  }, [items, movements, since, until]);

  async function handleSaveClosure() {
    setClosureSaving(true);
    setClosureError(null);
    try {
      await onSaveClosure({
        period_month: periodMonth,
        opening_value_usd: openingValue,
        closing_value_usd: toNumber(closureValue),
      });
      setShowClosure(false);
    } catch {
      setClosureError('No se pudo guardar el cierre. Intenta de nuevo.');
      setClosureSaving(false);
    }
  }

  const canEditOpening = !priorClosure;

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Desde</label>
            <input type="date" value={since} onChange={(e) => setSince(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Hasta</label>
            <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
          </div>
          <button
            onClick={() => { setClosureValue(closure ? String(closure.closing_value_usd) : ''); setClosureError(null); setShowClosure(true); }}
            className="sm:ml-auto flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 transition"
          >
            <CalendarCheck size={16} />
            Cierre mensual
          </button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Valor inicial del inventario ($)" value={formatUsd(openingValue)} sub={priorClosure ? `Cierre de ${priorClosure.period_month}` : 'Configurable manualmente'} icon={<DollarSign size={18} />} accent="blue" />
        <StatCard title="Valor total del inventario (USD)" value={formatUsd(data.totalValue)} sub={`${items.length} productos en stock`} icon={<Boxes size={18} />} accent="emerald" />
        <StatCard title="Entradas del período" value={formatUsd(data.entradas)} sub="Valor incorporado al stock" icon={<ArrowDownToLine size={18} />} accent="blue" />
        <StatCard title="Salidas / consumo del período" value={formatUsd(data.salidas)} sub={`Variación neta: ${data.net >= 0 ? '+' : ''}${formatUsd(data.net).replace('$-', '-$')}`} icon={<ArrowUpFromLine size={18} />} accent="rose" />
      </div>

      <Card>
        <CardHeader title="Productos" icon={<Package size={17} />} />
        <CardContent className="p-0">
          <div className="flex items-center justify-end gap-2 px-5 py-3">
            <button onClick={() => { setEditingItem(null); setShowItemForm(true); }} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition">
              <Plus size={16} />
              Nuevo producto
            </button>
          </div>
          {items.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin productos registrados. Crea el primero con "Nuevo producto".</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="px-5 py-2 font-medium">Producto</th>
                    <th className="px-3 py-2 font-medium">Categoría</th>
                    <th className="px-3 py-2 font-medium text-right">Precio USD</th>
                    <th className="px-3 py-2 font-medium text-right">Precio Bs</th>
                    <th className="px-3 py-2 font-medium text-right">Stock</th>
                    <th className="px-3 py-2 font-medium text-right">Valor total</th>
                    <th className="px-3 py-2 font-medium">Estado</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const total = i.price_usd * i.stock;
                    const low = i.min_stock > 0 && i.stock <= i.min_stock;
                    return (
                      <tr key={i.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-2.5">
                          <p className="font-medium text-slate-800">{i.name}</p>
                          {i.code && <p className="text-xs text-slate-400">{i.code}</p>}
                          {i.notes && <p className="text-xs text-slate-400 mt-0.5">{i.notes}</p>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{i.category ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatUsd(i.price_usd)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{i.price_usd > 0 ? formatBs(i.price_usd) : '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{i.stock}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-800">{formatUsd(total)}</td>
                        <td className="px-3 py-2.5">{low ? <Badge variant="red">Reponer</Badge> : <Badge variant="green">OK</Badge>}</td>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-1 justify-end">
                            <button onClick={() => { setEditingItem(i); setShowItemForm(true); }} className="p-1.5 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-colors" title="Editar">
                              <Pencil size={15} />
                            </button>
                            <button onClick={() => onDeleteItem(i.id).catch(() => undefined)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors" title="Eliminar">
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
          {data.lowStock.length > 0 && (
            <CardFooter>
              <p className="text-xs text-amber-600">Hay {data.lowStock.length} producto(s) en o por debajo del stock mínimo: {data.lowStock.map((i) => i.name).join(', ')}.</p>
            </CardFooter>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Movimientos de stock del período" icon={<Scale size={17} />} />
        <CardContent className="p-0">
          <div className="flex items-center justify-end px-5 py-3">
            <button onClick={() => setShowMovementForm(true)} disabled={items.length === 0} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 transition disabled:opacity-50">
              <Plus size={16} />
              Registrar movimiento
            </button>
          </div>
          {data.movsInRange.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin movimientos en este período.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {data.movsInRange.map((m) => {
                const item = items.find((i) => i.id === m.item_id);
                const value = m.quantity * m.unit_cost_usd;
                return (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={m.kind === 'entrada' ? 'green' : 'red'}>{m.kind === 'entrada' ? 'Entrada' : 'Salida'}</Badge>
                        <span className="font-medium text-slate-800">{item?.name ?? 'Producto eliminado'}</span>
                        <span className="text-slate-600 tabular-nums">{m.quantity} × {formatUsd(m.unit_cost_usd)}</span>
                        {m.unit_cost_usd > 0 && <span className="text-xs text-slate-400">= {formatUsd(value)}</span>}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{m.movement_date}</p>
                    </div>
                    <button onClick={() => onDeleteMovement(m.id).catch(() => undefined)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors" title="Eliminar">
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {showItemForm && (
        <ItemForm
          item={editingItem}
          bcvRate={refRate}
          onClose={() => setShowItemForm(false)}
          onSubmit={onSaveItem}
        />
      )}
      {showMovementForm && <MovementForm items={items} onClose={() => setShowMovementForm(false)} onSubmit={onAddMovements} />}

      {showClosure && (
        <Modal title={`Cierre de inventario · ${periodMonth}`} onClose={() => setShowClosure(false)}>
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
              <p className="text-slate-500">Valor inicial del mes: <span className="font-semibold text-slate-700">{formatUsd(openingValue)}</span></p>
              <p className="text-xs text-slate-400 mt-0.5">
                {canEditOpening
                  ? 'No hay cierre de mes anterior: puedes ajustar este valor en la próxima pantalla si es necesario.'
                  : `Tomado automáticamente del cierre de ${priorClosure.period_month}.`}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Valor final del inventario al cierre (USD) *</label>
              <input type="number" step="0.01" min="0" placeholder="Ej. 1450.00" value={closureValue} onChange={(e) => setClosureValue(e.target.value)} className={inputCls} />
              <p className="text-xs text-slate-400 mt-1">Sugerido según stock actual: {formatUsd(data.totalValue)}</p>
            </div>
            {closureError && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{closureError}</p>}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setShowClosure(false)} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                Cancelar
              </button>
              <button type="button" onClick={handleSaveClosure} disabled={closureSaving} className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
                {closureSaving ? 'Guardando…' : 'Guardar cierre'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
