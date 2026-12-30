import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { toNumber, todayISO } from '@/lib/format';
import type { Shift } from '@/lib/format';
import type { PaymentMethod, Sale } from '@/lib/supabase';

export interface TipFormValues {
  entry_date: string;
  shift: Shift;
  person: string;
  amount: number;
  currency: 'VES' | 'USD';
  via: string;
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
  onSubmit: (values: TipFormValues) => Promise<void>;
}

export function TipForm({ methods, sales, onClose, onSubmit }: Props) {
  const activeMethods = methods.filter((m) => m.active);
  const [date, setDate] = useState(todayISO());
  const [shift, setShift] = useState<Shift>('diurno');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'VES' | 'USD'>('USD');
  const [entryMethodId, setEntryMethodId] = useState('');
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
    if (!date || nAmount <= 0 || !entryMethodId) {
      setError('Indica la fecha, el monto y la vía de entrada.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        entry_date: date,
        shift,
        person: person.trim() || 'Personal',
        amount: nAmount,
        currency,
        via: activeMethods.find((m) => m.id === entryMethodId)?.name ?? '—',
        bank_account: null,
        entry_method_id: entryMethodId,
        exit_method_id: exitMethodId || null,
        bcv_rate: rate ? toNumber(rate) : null,
        affects_balance: affectsBalance,
      });
      onClose();
    } catch {
      setError('No se pudo guardar la propina. Intenta de nuevo.');
      setSaving(false);
    }
  }

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

  return (
    <Modal title="Registrar propina" onClose={onClose}>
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

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Beneficiario</label>
          <input type="text" placeholder="Nombre del personal (opcional)" value={person} onChange={(e) => setPerson(e.target.value)} className={inputCls} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Monto</label>
            <input type="number" step="0.01" min="0" placeholder="Ej. 5.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tasa BCV (Bs/USD)</label>
            <input type="number" step="0.0001" min="0" placeholder="Ej. 38.50" value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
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
          <label className="block text-xs font-medium text-slate-500 mb-1">Vía / cuenta de entrada</label>
          <select value={entryMethodId} onChange={(e) => setEntryMethodId(e.target.value)} className={inputCls}>
            <option value="">—</option>
            {activeMethods.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.currency === 'VES' ? 'Bs' : 'USD'})</option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">Cómo pagó el cliente la propina.</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Vía / cuenta de salida (opcional)</label>
          <select value={exitMethodId} onChange={(e) => setExitMethodId(e.target.value)} className={inputCls}>
            <option value="">Sin salida aún</option>
            {activeMethods.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.currency === 'VES' ? 'Bs' : 'USD'})</option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">Desde qué método o caja se le pagó al beneficiario. Si entra por un medio y sale por otro, cada saldo se ajusta.</p>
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
            {saving ? 'Guardando…' : 'Guardar propina'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
