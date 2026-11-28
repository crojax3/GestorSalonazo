import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { toNumber, todayISO } from '@/lib/format';
import type { Shift } from '@/lib/format';
import type { PaymentMethod, Sale } from '@/lib/supabase';

export interface DeliveryFormValues {
  delivery_date: string;
  shift: Shift;
  beneficiary: string;
  description: string | null;
  entry_method_id: string | null;
  exit_method_id: string | null;
  exit_pending: boolean;
  amount: number;
  currency: 'VES' | 'USD';
  bcv_rate: number | null;
}

interface Props {
  methods: PaymentMethod[];
  sales: Sale[];
  onClose: () => void;
  onSubmit: (values: DeliveryFormValues) => Promise<void>;
}

export function DeliveryForm({ methods, sales, onClose, onSubmit }: Props) {
  const activeMethods = methods.filter((m) => m.active);
  const [date, setDate] = useState(todayISO());
  const [shift, setShift] = useState<Shift>('diurno');
  const [beneficiary, setBeneficiary] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('USD');
  const [entryMethodId, setEntryMethodId] = useState('');
  const [exitMode, setExitMode] = useState<'pendiente' | 'pagado'>('pagado');
  const [exitMethodId, setExitMethodId] = useState('');
  const [rate, setRate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const daySales = sales.filter((s) => s.sale_date === date);
    if (daySales.length === 0) return;
    const match = daySales.find((s) => s.shift === shift) ?? daySales[0];
    setRate(String(match.bcv_rate));
  }, [date, shift, sales]);

  async function handleSubmit() {
    const nAmount = toNumber(amount);
    if (!date || nAmount <= 0) {
      setError('Indica la fecha y un monto mayor a cero.');
      return;
    }
    if (!entryMethodId) {
      setError('Selecciona la vía / cuenta de entrada del cobro.');
      return;
    }
    if (exitMode === 'pagado' && !exitMethodId) {
      setError('Selecciona la vía / cuenta de salida o marca como pendiente.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        delivery_date: date,
        shift,
        beneficiary: beneficiary.trim() || 'Repartidor',
        description: description.trim() || null,
        entry_method_id: entryMethodId,
        exit_method_id: exitMode === 'pagado' ? exitMethodId : null,
        exit_pending: exitMode === 'pendiente',
        amount: nAmount,
        currency,
        bcv_rate: rate ? toNumber(rate) : null,
      });
      onClose();
    } catch {
      setError('No se pudo guardar el delivery. Intenta de nuevo.');
      setSaving(false);
    }
  }

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

  return (
    <Modal title="Registrar delivery" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Fecha</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Turno</label>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              {(['diurno', 'nocturno'] as Shift[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShift(s)}
                  className={`rounded-lg py-1.5 text-sm font-medium transition ${shift === s ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {s === 'diurno' ? 'Diurno' : 'Nocturno'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Monto del envío</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 3.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Moneda</label>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              {(['USD', 'VES'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-lg py-1.5 text-sm font-medium transition ${currency === c ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}
                >
                  {c === 'VES' ? 'Bs' : 'USD'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Repartidor / Servicio (opcional)</label>
          <input type="text" placeholder="Ej. Yandel, PedidosYa" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} className={inputCls} />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Descripción (opcional)</label>
          <input type="text" placeholder="Ej. Envío Av. Principal #45" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Vía / cuenta de entrada (cobro al cliente)</label>
          <select value={entryMethodId} onChange={(e) => setEntryMethodId(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {activeMethods.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.currency === 'VES' ? 'Bs' : 'USD'})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Pago al repartidor</label>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 mb-2">
            {(['pagado', 'pendiente'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setExitMode(m)}
                className={`rounded-lg py-1.5 text-sm font-medium transition ${exitMode === m ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {m === 'pagado' ? 'Pagado' : 'Pendiente por pagar'}
              </button>
            ))}
          </div>
          {exitMode === 'pagado' && (
            <select value={exitMethodId} onChange={(e) => setExitMethodId(e.target.value)} className={inputCls}>
              <option value="">—</option>
              {activeMethods.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.currency === 'VES' ? 'Bs' : 'USD'})</option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Tasa BCV (Bs/USD)</label>
          <input type="number" step="0.0001" min="0" placeholder="Ej. 38.50" value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} />
        </div>

        {error && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Guardar delivery'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
