import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { toNumber, todayISO } from '@/lib/format';
import type { Shift } from '@/lib/format';
import type { PaymentMethod, Sale } from '@/lib/supabase';

export interface CashBackFormValues {
  entry_date: string;
  shift: Shift;
  amount: number;
  currency: 'VES' | 'USD';
  delivery_method: 'pago_movil' | 'efectivo_bs' | 'metodo';
  bank_account: string | null;
  entry_method_id: string | null;
  exit_method_id: string | null;
  bcv_rate: number | null;
  affects_balance: boolean;
}

interface Props {
  methods: PaymentMethod[];
  sales: Sale[];
  onClose: () => void;
  onSubmit: (values: CashBackFormValues) => Promise<void>;
}

export function CashBackForm({ methods, sales, onClose, onSubmit }: Props) {
  const activeMethods = methods.filter((m) => m.active);
  const [date, setDate] = useState(todayISO());
  const [shift, setShift] = useState<Shift>('diurno');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('VES');
  const [exitMethodId, setExitMethodId] = useState('');
  const [rate, setRate] = useState('');
  const [affectsBalance, setAffectsBalance] = useState(true);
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
    const method = activeMethods.find((m) => m.id === exitMethodId);
    if (!method) {
      setError('Selecciona el método o caja de salida del vuelto.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        entry_date: date,
        shift,
        amount: nAmount,
        currency: method.currency,
        delivery_method: 'metodo',
        bank_account: null,
        entry_method_id: null,
        exit_method_id: method.id,
        bcv_rate: method.currency === 'VES' && rate ? toNumber(rate) : null,
        affects_balance: affectsBalance,
      });
      onClose();
    } catch {
      setError('No se pudo guardar el vuelto. Intenta de nuevo.');
      setSaving(false);
    }
  }

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

  return (
    <Modal title="Registrar vuelto" onClose={onClose}>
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
            <label className="block text-xs font-medium text-slate-500 mb-1">Monto</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 50.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tasa BCV (Bs/USD)</label>
            <input type="number" step="0.0001" min="0" placeholder="Ej. 38.50" value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Moneda</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as 'VES' | 'USD')} className={inputCls}>
              <option value="VES">Bs</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Afecta saldo en caja/bancos</label>
            <button
              type="button"
              onClick={() => setAffectsBalance((v) => !v)}
              className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition ${affectsBalance ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white text-slate-500'}`}
            >
              {affectsBalance ? 'Sí, afecta saldos' : 'No afecta saldos'}
              <span className={`w-9 h-5 rounded-full relative transition ${affectsBalance ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${affectsBalance ? 'left-[18px]' : 'left-0.5'}`} />
              </span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Vía / cuenta de salida (método de pago)</label>
          <select value={exitMethodId} onChange={(e) => setExitMethodId(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {activeMethods.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.currency === 'VES' ? 'Bs' : 'USD'})</option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">El vuelto sale de esta cuenta o caja. La moneda se toma del método.</p>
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
            {saving ? 'Guardando…' : 'Guardar vuelto'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
