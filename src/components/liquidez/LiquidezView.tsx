import { useState } from 'react';
import { HandCoins, Gift, Bike, Plus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { CashBackForm, type CashBackFormValues } from '@/components/registro/CashBackForm';
import { TipForm, type TipFormValues } from '@/components/registro/TipForm';
import { DeliveryForm, type DeliveryFormValues } from '@/components/registro/DeliveryForm';
import { ExtrasList } from '@/components/registro/ExtrasList';
import { toISODate, startOfMonth, endOfMonth } from '@/lib/format';
import type { PaymentMethod, Sale, CashBack, Tip, Delivery } from '@/lib/supabase';

interface Props {
  methods: PaymentMethod[];
  sales: Sale[];
  cashBacks: CashBack[];
  tips: Tip[];
  deliveries: Delivery[];
  onAddCashBack: (v: CashBackFormValues) => Promise<void>;
  onDeleteCashBack: (id: string) => void;
  onAddTip: (v: TipFormValues) => Promise<void>;
  onDeleteTip: (id: string) => void;
  onAddDelivery: (v: DeliveryFormValues) => Promise<void>;
  onDeleteDelivery: (id: string) => void;
}

type Tab = 'vueltos' | 'propinas' | 'delivery';

export function LiquidezView(props: Props) {
  const [tab, setTab] = useState<Tab>('vueltos');
  const [showCashBackForm, setShowCashBackForm] = useState(false);
  const [showTipForm, setShowTipForm] = useState(false);
  const [showDeliveryForm, setShowDeliveryForm] = useState(false);
  const [since, setSince] = useState(() => toISODate(startOfMonth(new Date())));
  const [until, setUntil] = useState(() => toISODate(endOfMonth(new Date())));

  const tabs: { id: Tab; label: string; icon: typeof HandCoins }[] = [
    { id: 'vueltos', label: 'Vueltos', icon: HandCoins },
    { id: 'propinas', label: 'Propinas', icon: Gift },
    { id: 'delivery', label: 'Delivery', icon: Bike },
  ];

  const activeForm = tab === 'vueltos' ? showCashBackForm : tab === 'propinas' ? showTipForm : showDeliveryForm;
  const openForm = () => (tab === 'vueltos' ? setShowCashBackForm(true) : tab === 'propinas' ? setShowTipForm(true) : setShowDeliveryForm(true));
  const addLabel = tab === 'vueltos' ? 'Nuevo vuelto' : tab === 'propinas' ? 'Nueva propina' : 'Nuevo delivery';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition sm:px-4 ${
                tab === id ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={openForm}
          className="ml-auto flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition"
        >
          <Plus size={16} />
          {addLabel}
        </button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Desde</label>
            <input
              type="date"
              value={since}
              onChange={(e) => setSince(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Hasta</label>
            <input
              type="date"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <p className="text-xs text-slate-400 sm:ml-auto max-w-xs">
            Los vueltos, propinas y delivery se registran con los métodos de pago activos y mueven dinero entre cuentas y cajas. Se resumen en el Resumen General.
          </p>
        </CardContent>
      </Card>

      <ExtrasList
        methods={props.methods}
        cashBacks={props.cashBacks}
        tips={props.tips}
        deliveries={props.deliveries}
        onDeleteCashBack={props.onDeleteCashBack}
        onDeleteTip={props.onDeleteTip}
        onDeleteDelivery={props.onDeleteDelivery}
        filterSince={since}
        filterUntil={until}
      />

      {activeForm && tab === 'vueltos' && (
        <CashBackForm methods={props.methods} sales={props.sales} onClose={() => setShowCashBackForm(false)} onSubmit={props.onAddCashBack} />
      )}
      {activeForm && tab === 'propinas' && (
        <TipForm methods={props.methods} sales={props.sales} onClose={() => setShowTipForm(false)} onSubmit={props.onAddTip} />
      )}
      {activeForm && tab === 'delivery' && (
        <DeliveryForm methods={props.methods} sales={props.sales} onClose={() => setShowDeliveryForm(false)} onSubmit={props.onAddDelivery} />
      )}
    </div>
  );
}
