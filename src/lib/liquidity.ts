import type { CashBack, Tip, Delivery, PaymentMethod } from '@/lib/supabase';

export interface LiquiditySummary {
  vueltosOut: number;
  tipsIn: number;
  tipsOut: number;
  deliveryIn: number;
  deliveryOut: number;
  net: number;
  byMethod: Map<string, { ves: number; usd: number }>;
}

interface Leg {
  methodId: string | null;
  amount: number;
  currency: 'VES' | 'USD';
  rate: number | null;
  sign: 1 | -1;
}

function toUsd(amount: number, currency: 'VES' | 'USD', rate: number | null, fallbackRate: number): number {
  if (currency === 'USD') return amount;
  const r = rate && rate > 0 ? rate : fallbackRate;
  return r > 0 ? amount / r : 0;
}

export function summarizeLiquidity(
  cashBacks: CashBack[],
  tips: Tip[],
  deliveries: Delivery[],
  methods: PaymentMethod[],
  fallbackRate: number
): LiquiditySummary {
  const legs: Leg[] = [];

  for (const c of cashBacks) {
    if (c.affects_balance === false) continue;
    legs.push({ methodId: c.exit_method_id, amount: c.amount, currency: c.currency, rate: c.bcv_rate, sign: -1 });
  }
  for (const t of tips) {
    if (t.affects_balance === false) continue;
    legs.push({ methodId: t.entry_method_id, amount: t.amount, currency: t.currency, rate: t.bcv_rate, sign: 1 });
    if (t.exit_method_id) {
      legs.push({ methodId: t.exit_method_id, amount: t.amount, currency: t.currency, rate: t.bcv_rate, sign: -1 });
    }
  }
  for (const d of deliveries) {
    legs.push({ methodId: d.entry_method_id, amount: d.amount, currency: d.currency, rate: d.bcv_rate, sign: 1 });
    if (!d.exit_pending && d.exit_method_id) {
      legs.push({ methodId: d.exit_method_id, amount: d.amount, currency: d.currency, rate: d.bcv_rate, sign: -1 });
    }
  }

  const methodById = new Map(methods.map((m) => [m.id, m]));
  const byMethod = new Map<string, { ves: number; usd: number }>();

  let vueltosOut = 0;
  let tipsIn = 0;
  let tipsOut = 0;
  let deliveryIn = 0;
  let deliveryOut = 0;

  const push = (methodId: string, currency: 'VES' | 'USD', signed: number) => {
    const bucket = byMethod.get(methodId) ?? { ves: 0, usd: 0 };
    if (currency === 'VES') bucket.ves += signed;
    else bucket.usd += signed;
    byMethod.set(methodId, bucket);
  };

  for (const leg of legs) {
    if (!leg.methodId) continue;
    const usd = toUsd(leg.amount, leg.currency, leg.rate, fallbackRate) * leg.sign;

    const method = methodById.get(leg.methodId);
    if (method) {
      let signedNative = leg.amount * leg.sign;
      if (leg.currency !== method.currency) {
        const r = leg.rate && leg.rate > 0 ? leg.rate : fallbackRate;
        if (r <= 0) continue;
        signedNative = leg.currency === 'USD' ? leg.amount * r * leg.sign : (leg.amount / r) * leg.sign;
      }
      push(leg.methodId, method.currency, signedNative);
    }
  }

  for (const c of cashBacks) {
    vueltosOut += toUsd(c.amount, c.currency, c.bcv_rate, fallbackRate);
  }
  for (const t of tips) {
    tipsIn += toUsd(t.amount, t.currency, t.bcv_rate, fallbackRate);
    if (t.exit_method_id) tipsOut += toUsd(t.amount, t.currency, t.bcv_rate, fallbackRate);
  }
  for (const d of deliveries) {
    deliveryIn += toUsd(d.amount, d.currency, d.bcv_rate, fallbackRate);
    if (!d.exit_pending && d.exit_method_id) deliveryOut += toUsd(d.amount, d.currency, d.bcv_rate, fallbackRate);
  }

  return {
    vueltosOut,
    tipsIn,
    tipsOut,
    deliveryIn,
    deliveryOut,
    net: tipsIn + deliveryIn - vueltosOut - tipsOut - deliveryOut,
    byMethod,
  };
}
