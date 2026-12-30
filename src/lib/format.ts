export type Currency = 'VES' | 'USD';
export type Shift = 'diurno' | 'nocturno';

export function formatUsd(n: number): string {
  return new Intl.NumberFormat('es-VE', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(n);
}

// Evita "+USD-0,00" por ceros negativos flotantes: normaliza y deriva el signo del valor real
export function formatSignedUsd(n: number): string {
  const v = Math.abs(n) < 0.005 ? 0 : n;
  const s = formatUsd(Math.abs(v));
  return v < 0 ? `- ${s}` : `+ ${s}`;
}

export function formatSignedBs(n: number): string {
  const v = Math.abs(n) < 0.005 ? 0 : n;
  const s = formatBs(Math.abs(v));
  return v < 0 ? `- ${s}` : `+ ${s}`;
}

export function formatBs(n: number): string {
  return `Bs ${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

export function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function toNumber(value: string | number): number {
  const n = typeof value === 'number' ? value : parseFloat(value.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
