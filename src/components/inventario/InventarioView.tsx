import { useMemo, useState } from 'react';
import { Plus, Package, Pencil, Trash2, Boxes, DollarSign, ArrowDownToLine, ArrowUpFromLine, Scale, CalendarCheck, Tags, Ruler, AlertTriangle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/Badge';
import { StatCard } from '@/components/StatCard';
import { formatUsd, formatBs, toNumber, toISODate, startOfMonth, endOfMonth } from '@/lib/format';
import type { InventoryItem, InventoryMovement, InventoryClosure, InventoryCategory, InventoryUnit } from '@/lib/supabase';

type InvTab = 'movimientos' | 'productos' | 'catalogos';

type IconType = typeof Package;

interface ItemFormValues {
  name: string;
  presentation: string | null;
  category_id: string | null;
  unit_id: string | null;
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
  categories: InventoryCategory[];
  units: InventoryUnit[];
  refRate: number;
  onSaveItem: (i: ItemFormValues & { id?: string }) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onAddMovements: (values: MovementFormValues[]) => Promise<void>;
  onDeleteMovement: (id: string) => Promise<void>;
  onSaveClosure: (c: { period_month: string; opening_value_usd: number; closing_value_usd: number }) => Promise<void>;
  onSaveCategory: (c: { id?: string; name: string }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSaveUnit: (u: { id?: string; name: string }) => Promise<void>;
  onDeleteUnit: (id: string) => Promise<void>;
}

const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function findSimilar(name: string, items: InventoryItem[]): InventoryItem[] {
  const q = normalizeText(name.trim());
  if (q.length < 3) return [];
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length === 0) return [];
  return items.filter((i) => {
    const n = normalizeText(i.name);
    return words.some((w) => n.includes(w));
  });
}

function ItemForm({ item, items, categories, units, bcvRate, onClose, onSubmit }: {
  item: InventoryItem | null;
  items: InventoryItem[];
  categories: InventoryCategory[];
  units: InventoryUnit[];
  bcvRate: number;
  onClose: () => void;
  onSubmit: (v: ItemFormValues & { id?: string }) => Promise<void>;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [presentation, setPresentation] = useState(item?.presentation ?? '');
  const [categoryId, setCategoryId] = useState(item?.category_id ?? '');
  const [unitId, setUnitId] = useState(item?.unit_id ?? '');
  const [price, setPrice] = useState(item ? String(item.price_usd) : '');
  const [minStock, setMinStock] = useState(item ? String(item.min_stock) : '0');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const similar = useMemo(() => {
    const matches = findSimilar(name, items);
    return matches.filter((m) => m.id !== item?.id);
  }, [name, items, item?.id]);

  async function handleSubmit() {
    if (!name.trim()) {
      setError('Indica el nombre del producto.');
      return;
    }
    if (toNumber(price) <= 0) {
      setError('Indica el precio unitario en USD.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        id: item?.id,
        name: name.trim(),
        presentation: presentation.trim() || null,
        category_id: categoryId || null,
        unit_id: unitId || null,
        price_usd: toNumber(price),
        stock: item ? item.stock : 0,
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
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Nombre del producto *</label>
          <input type="text" placeholder="Ej. Shampoo Keratina" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        {similar.length > 0 && !item && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-amber-800">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <AlertTriangle size={13} />
              Productos similares ya registrados:
            </p>
            <ul className="mt-1.5 space-y-1">
              {similar.slice(0, 4).map((m) => (
                <li key={m.id} className="text-xs">
                  <span className="font-medium">{m.name}</span>
                  {m.presentation && <span className="text-amber-700"> · {m.presentation}</span>}
                  <span className="text-amber-700"> · {formatUsd(m.price_usd)}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-amber-700 mt-1.5">Puedes cambiar el nombre o continuar si vas a registrar otra presentación del mismo producto.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Presentación</label>
            <input type="text" placeholder="Ej. 1000 ml" value={presentation} onChange={(e) => setPresentation(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Categoría</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Unidad</label>
          <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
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
            <label className="block text-xs font-medium text-slate-500 mb-1">Stock mínimo (reposición)</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 2" value={minStock} onChange={(e) => setMinStock(e.target.value)} className={inputCls} />
          </div>
        </div>
        {!item && (
          <p className="text-xs text-slate-400 bg-slate-50 rounded-xl px-3 py-2">
            Todo producto nuevo inicia con stock en 0. El ingreso físico de mercancía se registra desde "Movimientos" para mantener la trazabilidad.
          </p>
        )}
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
  const [unitCost, setUnitCost] = useState(items[0] ? String(items[0].price_usd) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handleItemChange(id: string) {
    setItemId(id);
    const item = items.find((i) => i.id === id);
    if (item) setUnitCost(String(item.price_usd));
  }

  const selectedItem = items.find((i) => i.id === itemId);
  const movementTotal = toNumber(quantity) * toNumber(unitCost);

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
          <select value={itemId} onChange={(e) => handleItemChange(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>{i.name}{i.presentation ? ` (${i.presentation})` : ''}</option>
            ))}
          </select>
          {selectedItem && (
            <p className="text-xs text-slate-400 mt-1">Stock actual: {selectedItem.stock} · Valor acumulado: {formatUsd(selectedItem.stock_value)}</p>
          )}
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
            <label className="block text-xs font-medium text-slate-500 mb-1">Precio del movimiento (USD) *</label>
            <input type="number" step="0.0001" min="0" placeholder="Ej. 6.00" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={inputCls} />
            <p className="text-xs text-slate-400 mt-1">Precio de referencia: {formatUsd(selectedItem?.price_usd ?? 0)} · Monto total: {formatUsd(movementTotal)}</p>
          </div>
        </div>
        {kind === 'salida' && (
          <p className="text-xs text-slate-400 bg-slate-50 rounded-xl px-3 py-2">
            Si dejas el precio en 0, la salida se calcula con el costo proporcional del valor acumulado del producto.
          </p>
        )}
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

function CatalogCard({ title, icon, entries, onSave, onDelete, usedIds, emptyLabel }: {
  title: string;
  icon: React.ReactNode;
  entries: { id: string; name: string }[];
  onSave: (v: { id?: string; name: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  usedIds: Set<string>;
  emptyLabel: string;
}) {
  const [editing, setEditing] = useState<{ id?: string; name: string } | null>(null);  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startNew() {
    setEditing({ name: '' });
    setName('');
    setError(null);
  }

  function startEdit(id: string) {
    const e = entries.find((x) => x.id === id);
    if (!e) return;
    setEditing({ id: e.id, name: e.name });
    setName(e.name);
    setError(null);
  }

  async function handleSave() {
    if (!name.trim()) {
      setError('Indica un nombre.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ id: editing?.id, name: name.trim() });
      setEditing(null);
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title={title} icon={icon} />
      <CardContent className="p-0">
        <div className="flex items-center justify-end px-5 py-3">
          {!editing && (
            <button onClick={startNew} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition">
              <Plus size={16} />
              Agregar
            </button>
          )}
        </div>
        {editing ? (
          <div className="px-5 pb-4 space-y-2">
            <input type="text" placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoFocus />
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex gap-2">
              <button onClick={() => setEditing(null)} className="flex-1 rounded-xl border border-slate-300 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-sky-600 py-2 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        ) : entries.length === 0 ? (
          <p className="text-center py-6 text-slate-400 text-sm">{emptyLabel}</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50/60 transition-colors">
                <span className="text-sm text-slate-800 flex-1 min-w-0 truncate">{e.name}</span>
                {usedIds.has(e.id) && <Badge variant="blue">En uso</Badge>}
                <button onClick={() => startEdit(e.id)} className="p-1.5 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-colors" title="Editar">
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => {
                    if (usedIds.has(e.id)) return;
                    onDelete(e.id).catch(() => undefined);
                  }}
                  disabled={usedIds.has(e.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                  title={usedIds.has(e.id) ? 'No se puede eliminar: está en uso por productos' : 'Eliminar'}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function InventarioView({ items, movements, closures, categories, units, refRate, onSaveItem, onDeleteItem, onAddMovements, onDeleteMovement, onSaveClosure, onSaveCategory, onDeleteCategory, onSaveUnit, onDeleteUnit }: Props) {
  const [tab, setTab] = useState<InvTab>('movimientos');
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
    // Reproduce el historial cronológico completo hasta "Hasta" para replicar
    // exactamente el costo de salidas y valor acumulado que se guarda en la nube
    const chron = movements
      .filter((m) => m.movement_date <= until)
      .slice()
      .sort((a, b) => (a.movement_date < b.movement_date ? -1 : a.movement_date > b.movement_date ? 1 : a.created_at < b.created_at ? -1 : 1));
    const state = new Map<string, { stock: number; value: number }>();
    let entradas = 0;
    let salidas = 0;
    for (const m of chron) {
      const st = state.get(m.item_id) ?? { stock: 0, value: 0 };
      if (m.kind === 'entrada') {
        st.stock += m.quantity;
        st.value += m.quantity * m.unit_cost_usd;
        if (m.movement_date >= since) entradas += m.quantity * m.unit_cost_usd;
      } else {
        let cost = 0;
        if (st.stock > 0) {
          cost = m.unit_cost_usd > 0
            ? Math.min(m.quantity * m.unit_cost_usd, st.value)
            : Math.min(m.quantity * (st.value / st.stock), st.value);
        }
        st.stock = Math.max(0, st.stock - m.quantity);
        st.value = Math.max(0, st.value - cost);
        if (st.stock === 0) st.value = 0;
        if (m.movement_date >= since) salidas += cost;
      }
      state.set(m.item_id, st);
    }
    const totalValue = items.reduce((a, i) => a + i.stock_value, 0);
    return {
      movsInRange,
      entradas,
      salidas,
      totalValue,
      net: entradas - salidas,
      lowStock: items.filter((i) => i.min_stock > 0 && i.stock <= i.min_stock),
    };
  }, [items, movements, since, until]);

  const categoryUsedIds = useMemo(() => new Set(items.map((i) => i.category_id).filter(Boolean) as string[]), [items]);
  const unitUsedIds = useMemo(() => new Set(items.map((i) => i.unit_id).filter(Boolean) as string[]), [items]);

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? null;
  const unitName = (id: string | null) => units.find((u) => u.id === id)?.name ?? null;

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

  const TABS: { id: InvTab; label: string; icon: IconType }[] = [
    { id: 'movimientos', label: 'Movimientos', icon: Scale },
    { id: 'productos', label: 'Productos', icon: Package },
    { id: 'catalogos', label: 'Categorías y Unidades', icon: Tags },
  ];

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
        <StatCard title="Valor total del inventario (USD)" value={formatUsd(openingValue + data.totalValue)} sub={`${items.length} productos · Stock acumulado: ${formatUsd(data.totalValue)}`} icon={<Boxes size={18} />} accent="emerald" />
        <StatCard title="Entradas del período" value={formatUsd(data.entradas)} sub="Valor incorporado al stock" icon={<ArrowDownToLine size={18} />} accent="blue" />
        <StatCard title="Salidas / consumo del período" value={formatUsd(data.salidas)} sub={`Variación neta: ${data.net >= 0 ? '+' : ''}${formatUsd(data.net).replace('$-', '-$')}`} icon={<ArrowUpFromLine size={18} />} accent="rose" />
      </div>

      <nav className="flex gap-1 rounded-xl bg-slate-100 p-1 overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition whitespace-nowrap ${
              tab === id ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>

      {tab === 'movimientos' && (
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
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-100">
                      <th className="px-5 py-2 font-medium">Detalle</th>
                      <th className="px-3 py-2 font-medium">Fecha</th>
                      <th className="px-3 py-2 font-medium text-right">Cantidad</th>
                      <th className="px-3 py-2 font-medium">Unidad</th>
                      <th className="px-3 py-2 font-medium">Tipo</th>
                      <th className="px-3 py-2 font-medium">Registrado por</th>
                      <th className="px-5 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.movsInRange.map((m) => {
                      const item = items.find((i) => i.id === m.item_id);
                      const unit = unitName(item?.unit_id ?? null);
                      return (
                        <tr key={m.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                          <td className="px-5 py-2.5">
                            <p className="font-medium text-slate-800">{item?.name ?? 'Producto eliminado'}{item?.presentation ? ` (${item.presentation})` : ''}</p>
                            {m.unit_cost_usd > 0 && <p className="text-xs text-slate-400">{m.quantity} × {formatUsd(m.unit_cost_usd)} = {formatUsd(m.quantity * m.unit_cost_usd)}</p>}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">{m.movement_date}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{m.quantity}</td>
                          <td className="px-3 py-2.5 text-slate-600">{unit ?? '—'}</td>
                          <td className="px-3 py-2.5"><Badge variant={m.kind === 'entrada' ? 'green' : 'red'}>{m.kind === 'entrada' ? 'Entrada' : 'Salida'}</Badge></td>
                          <td className="px-3 py-2.5 text-slate-600">{m.created_by ?? '—'}</td>
                          <td className="px-5 py-2.5">
                            <div className="flex items-center justify-end">
                              <button onClick={() => onDeleteMovement(m.id).catch(() => undefined)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors" title="Eliminar">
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
      )}

      {tab === 'productos' && (
        <Card>
          <CardHeader title="Catálogo de productos" icon={<Package size={17} />} />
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
                      <th className="px-3 py-2 font-medium">Presentación</th>
                      <th className="px-3 py-2 font-medium">Categoría</th>
                      <th className="px-3 py-2 font-medium">Unidad</th>
                      <th className="px-3 py-2 font-medium text-right">Precio USD</th>
                      <th className="px-3 py-2 font-medium text-right">Stock</th>
                      <th className="px-3 py-2 font-medium text-right">Valor acumulado</th>
                      <th className="px-3 py-2 font-medium text-right">Mínimo</th>
                      <th className="px-3 py-2 font-medium">Estado</th>
                      <th className="px-5 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => {
                      const low = i.min_stock > 0 && i.stock <= i.min_stock;
                      return (
                        <tr key={i.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                          <td className="px-5 py-2.5">
                            <p className="font-medium text-slate-800">{i.name}</p>
                            {i.notes && <p className="text-xs text-slate-400 mt-0.5">{i.notes}</p>}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">{i.presentation ?? '—'}</td>
                          <td className="px-3 py-2.5 text-slate-600">{i.category_id ? categoryName(i.category_id) : (i.category ?? '—')}</td>
                          <td className="px-3 py-2.5 text-slate-600">{i.unit_id ? unitName(i.unit_id) : '—'}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatUsd(i.price_usd)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-800">{i.stock}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatUsd(i.stock_value)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{i.min_stock}</td>
                          <td className="px-3 py-2.5">{low ? <Badge variant="red">Bajo mínimo</Badge> : <Badge variant="green">OK</Badge>}</td>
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
      )}

      {tab === 'catalogos' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <CatalogCard
            title="Categorías"
            icon={<Tags size={17} />}
            entries={categories}
            onSave={onSaveCategory}
            onDelete={onDeleteCategory}
            usedIds={categoryUsedIds}
            emptyLabel="Sin categorías. Agrega la primera (ej. Cuidado capilar)."
          />
          <CatalogCard
            title="Unidades de medida"
            icon={<Ruler size={17} />}
            entries={units}
            onSave={onSaveUnit}
            onDelete={onDeleteUnit}
            usedIds={unitUsedIds}
            emptyLabel="Sin unidades. Agrega una (ej. kg, lt, und)."
          />
        </div>
      )}

      {showItemForm && (
        <ItemForm
          item={editingItem}
          items={items}
          categories={categories}
          units={units}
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
