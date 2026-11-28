import { Trash2 } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/Badge';
import { formatDate, formatUsd, formatBs } from '@/lib/format';
import type { PaymentMethod, CashBack, Tip, Delivery } from '@/lib/supabase';

interface Props {
  methods: PaymentMethod[];
  cashBacks: CashBack[];
  tips: Tip[];
  deliveries: Delivery[];
  onDeleteCashBack: (id: string) => void;
  onDeleteTip: (id: string) => void;
  onDeleteDelivery: (id: string) => void;
  filterSince?: string | null;
  filterUntil?: string | null;
}

export function ExtrasList({ methods, cashBacks, tips, deliveries, onDeleteCashBack, onDeleteTip, onDeleteDelivery, filterSince, filterUntil }: Props) {
  const methodById = new Map(methods.map((m) => [m.id, m]));
  const methodName = (id: string | null) => (id ? methodById.get(id)?.name ?? '—' : null);

  const cb = cashBacks.filter((c) => {
    if (filterSince && c.entry_date < filterSince) return false;
    if (filterUntil && c.entry_date > filterUntil) return false;
    return true;
  });
  const tp = tips.filter((t) => {
    if (filterSince && t.entry_date < filterSince) return false;
    if (filterUntil && t.entry_date > filterUntil) return false;
    return true;
  });
  const dl = deliveries.filter((d) => {
    if (filterSince && d.delivery_date < filterSince) return false;
    if (filterUntil && d.delivery_date > filterUntil) return false;
    return true;
  });

  const fmt = (amount: number, currency: 'VES' | 'USD') => (currency === 'USD' ? formatUsd(amount) : formatBs(amount));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title={`Vueltos entregados (${cb.length})`} />
        <CardContent className="p-0">
          {cb.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin vueltos en este período.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {cb.map((c) => {
                const exitName = methodName(c.exit_method_id);
                const legacy = c.delivery_method === 'pago_movil' ? 'Pago Móvil' : c.delivery_method === 'efectivo_bs' ? 'Efectivo Bs' : null;
                return (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-800 tabular-nums">{fmt(c.amount, c.currency)}</span>
                        <Badge variant={c.shift === 'diurno' ? 'amber' : 'blue'}>{c.shift === 'diurno' ? 'Diurno' : 'Nocturno'}</Badge>
                        <Badge variant="green">{exitName ?? legacy ?? '—'}</Badge>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatDate(c.entry_date)}
                        {c.bank_account ? ` · ${c.bank_account}` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => onDeleteCashBack(c.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={`Propinas del personal (${tp.length})`} />
        <CardContent className="p-0">
          {tp.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin propinas en este período.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {tp.map((t) => {
                const exitName = methodName(t.exit_method_id);
                return (
                  <li key={t.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-800">{t.person}</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">{fmt(t.amount, t.currency)}</span>
                        <Badge variant={t.shift === 'diurno' ? 'amber' : 'blue'}>{t.shift === 'diurno' ? 'Diurno' : 'Nocturno'}</Badge>
                        {exitName && <Badge variant="gray">Sale: {exitName}</Badge>}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatDate(t.entry_date)} · Entra: {t.via}
                        {t.bank_account ? ` · ${t.bank_account}` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => onDeleteTip(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={`Delivery (${dl.length})`} />
        <CardContent className="p-0">
          {dl.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Sin movimientos de delivery en este período.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {dl.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition-colors">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-slate-800">{d.beneficiary}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">{fmt(d.amount, d.currency)}</span>
                      <Badge variant={d.shift === 'diurno' ? 'amber' : 'blue'}>{d.shift === 'diurno' ? 'Diurno' : 'Nocturno'}</Badge>
                      {d.exit_pending ? (
                        <Badge variant="red">Pendiente por pagar</Badge>
                      ) : (
                        d.exit_method_id && <Badge variant="gray">Sale: {methodName(d.exit_method_id) ?? '—'}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatDate(d.delivery_date)} · Entra: {methodName(d.entry_method_id) ?? '—'}
                      {d.description ? ` · ${d.description}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => onDeleteDelivery(d.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
