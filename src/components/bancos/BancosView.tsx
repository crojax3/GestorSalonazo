import { useMemo, useState } from 'react';
import { Landmark, Plus, Pencil, Trash2, ArrowLeftRight, Upload, ClipboardPaste, Check, Zap, Tags, X } from 'lucide-react';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/Badge';
import { STATEMENT_CLASSIFICATIONS, type BankAccount, type BankStatementRow, type PaymentMethod, type Sale, type Expense, type BankTransfer } from '@/lib/supabase';
import { formatUsd, formatBs, formatDate, toNumber, todayISO } from '@/lib/format';

interface Props {
  accounts: BankAccount[];
  methods: PaymentMethod[];
  sales: Sale[];
  expenses: Expense[];
  transfers: BankTransfer[];
  statementRows: BankStatementRow[];
  onSaveAccount: (a: { id?: string; name: string; currency: 'VES' | 'USD'; method_id: string | null; current_balance: number }) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onSaveTransfer: (t: { transfer_date: string; from_account_id: string; to_account_id: string; from_amount: number; to_amount: number; rate: number; notes: string | null }) => Promise<void>;
  onSaveColumnMapping: (accountId: string, mapping: Record<string, string>) => Promise<void>;
  onImportRows: (accountId: string, rows: Omit<BankStatementRow, 'id' | 'status' | 'matched_type' | 'matched_id' | 'classification'>[]) => Promise<void>;
  onConfirmMatch: (rowId: string, matchedType: 'venta' | 'gasto', matchedId: string) => Promise<void>;
  onClassifyRow: (rowId: string, classification: string, rate: number) => Promise<void>;
  onDeleteRow: (rowId: string) => Promise<void>;
}

const COLUMN_OPTIONS = ['Fecha', 'Referencia', 'Descripción', 'Débito/Cargo', 'Crédito/Abono', 'Monto (con signo)'];

interface ParsedRow {
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  amount: number;
}

function parseNumber(s: string): number {
  const cleaned = s.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseDate(s: string): string {
  const t = s.trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = t.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${month}-${day}`;
  }
  return todayISO();
}

export function BancosView(props: Props) {
  const { accounts, methods, sales, expenses, transfers, statementRows } = props;
  const methodById = new Map(methods.map((m) => [m.id, m]));

  const [tab, setTab] = useState<'cuentas' | 'importar' | 'conciliar'>('cuentas');
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAcc, setEditingAcc] = useState<BankAccount | null>(null);
  const [accName, setAccName] = useState('');
  const [accCurrency, setAccCurrency] = useState<'VES' | 'USD'>('VES');
  const [accMethod, setAccMethod] = useState('');
  const [accBalance, setAccBalance] = useState('');
  const [accError, setAccError] = useState<string | null>(null);
  const [savingAcc, setSavingAcc] = useState(false);

  const [showTransfer, setShowTransfer] = useState(false);
  const [tDate, setTDate] = useState(todayISO());
  const [tFrom, setTFrom] = useState('');
  const [tTo, setTTo] = useState('');
  const [tFromAmount, setTFromAmount] = useState('');
  const [tToAmount, setTToAmount] = useState('');
  const [tRate, setTRate] = useState('');
  const [tError, setTError] = useState<string | null>(null);
  const [savingTransfer, setSavingTransfer] = useState(false);

  const [importAccountId, setImportAccountId] = useState(accounts[0]?.id ?? '');
  const [pasteText, setPasteText] = useState('');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parsed, setParsed] = useState<ParsedRow[] | null>(null);
  const [importRate, setImportRate] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const pendingRows = statementRows.filter((r) => r.status === 'pendiente');

  const matches = useMemo(() => {
    const result: { row: BankStatementRow; match: { type: 'venta' | 'gasto'; id: string; label: string; date: string; amountUsd: number }; diffUsd: number }[] = [];
    for (const row of pendingRows) {
      const acc = accountById.get(row.account_id);
      const rowUsd = Math.abs(row.amount_usd);
      const near = (d: string) => {
        const [y, m, day] = d.split('-').map(Number);
        const dt = new Date(y, m - 1, day);
        const [ry, rm, rday] = row.movement_date.split('-').map(Number);
        const rd = new Date(ry, rm - 1, rday);
        const diff = Math.abs((rd.getTime() - dt.getTime()) / 86400000);
        return diff <= 1.5;
      };
      if (row.credit > 0) {
        const candidates = sales.filter((s) => s.sale_date && near(s.sale_date)).map((s) => ({ type: 'venta' as const, id: s.id, date: s.sale_date, amountUsd: s.amount_usd, label: methodById.get(s.method_id)?.name ?? 'Venta' }));
        const exact = candidates.find((c) => Math.abs(c.amountUsd - rowUsd) < 0.02);
        const partial = exact ?? candidates.find((c) => c.amountUsd > rowUsd && rowUsd / c.amountUsd > 0.9);
        if (exact ?? partial) {
          const m = (exact ?? partial)!;
          result.push({ row, match: { type: m.type, id: m.id, label: m.label, date: m.date, amountUsd: m.amountUsd }, diffUsd: Math.round((m.amountUsd - rowUsd) * 100) / 100 });
        }
      } else if (row.debit > 0) {
        const candidates = expenses.filter((e) => near(e.expense_date)).map((e) => ({ type: 'gasto' as const, id: e.id, date: e.expense_date, amountUsd: e.amount_usd, label: e.provider || 'Gasto' }));
        const m = candidates.find((c) => Math.abs(c.amountUsd - rowUsd) < 0.02);
        if (m) result.push({ row, match: { type: m.type, id: m.id, label: m.label, date: m.date, amountUsd: m.amountUsd }, diffUsd: 0 });
      }
    }
    return result;
  }, [pendingRows, sales, expenses, accounts]);

  function openNewAccount() {
    setEditingAcc(null);
    setAccName('');
    setAccCurrency('VES');
    setAccMethod('');
    setAccBalance('');
    setAccError(null);
    setShowAccountForm(true);
  }

  function openEditAccount(a: BankAccount) {
    setEditingAcc(a);
    setAccName(a.name);
    setAccCurrency(a.currency);
    setAccMethod(a.method_id ?? '');
    setAccBalance(String(a.current_balance));
    setAccError(null);
    setShowAccountForm(true);
  }

  async function handleSaveAccount() {
    if (!accName.trim()) {
      setAccError('Indica el nombre de la cuenta.');
      return;
    }
    setSavingAcc(true);
    setAccError(null);
    try {
      await props.onSaveAccount({
        id: editingAcc?.id,
        name: accName.trim(),
        currency: accCurrency,
        method_id: accMethod || null,
        current_balance: toNumber(accBalance),
      });
      setShowAccountForm(false);
    } catch {
      setAccError('No se pudo guardar. ¿El nombre ya existe?');
      setSavingAcc(false);
    }
  }

  async function handleTransfer() {
    const from = toNumber(tFromAmount);
    const to = toNumber(tToAmount);
    if (!tFrom || !tTo || tFrom === tTo) {
      setTError('Selecciona cuentas origen y destino distintas.');
      return;
    }
    if (from <= 0 || to <= 0) {
      setTError('Indica montos mayores a cero.');
      return;
    }
    setSavingTransfer(true);
    setTError(null);
    try {
      await props.onSaveTransfer({
        transfer_date: tDate,
        from_account_id: tFrom,
        to_account_id: tTo,
        from_amount: from,
        to_amount: to,
        rate: toNumber(tRate),
        notes: null,
      });
      setShowTransfer(false);
      setTFromAmount('');
      setTToAmount('');
      setTRate('');
    } catch {
      setTError('No se pudo registrar la transferencia.');
      setSavingTransfer(false);
    }
  }

  function handleParse() {
    setImportError(null);
    const text = pasteText.trim();
    if (!text) {
      setImportError('Pega las filas del estado de cuenta o sube un archivo CSV.');
      return;
    }
    if (!importAccountId) {
      setImportError('Selecciona primero una cuenta bancaria.');
      return;
    }
    const lines = text.split('\n').filter((l) => l.trim());
    if (lines.length === 0) return;

    const detectSep = (l: string) => (l.includes(';') && !l.includes('\t') ? ';' : l.includes('\t') ? '\t' : ',');
    const sep = detectSep(lines[0]);
    const cells = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')));

    let headerRow: string[] | null = null;
    const first = cells[0].map((c) => c.toLowerCase());
    if (first.some((c) => c.includes('fecha') || c.includes('date'))) {
      headerRow = cells[0];
    }
    const cols: Record<string, number> = {};
    if (headerRow) {
      headerRow.forEach((c, i) => {
        const lc = c.toLowerCase();
        if (lc.includes('fecha') || lc.includes('date')) cols.date = i;
        else if (lc.includes('referencia') || lc.includes('ref') || lc.includes('número') || lc.includes('numero')) cols.reference = i;
        else if (lc.includes('descri') || lc.includes('concepto')) cols.description = i;
        else if (lc.includes('débito') || lc.includes('debito') || lc.includes('cargo')) cols.debit = i;
        else if (lc.includes('crédito') || lc.includes('credito') || lc.includes('abono')) cols.credit = i;
        else if (lc.includes('monto') || lc.includes('importe') || lc.includes('amount')) cols.amount = i;
      });
      setMapping(Object.fromEntries(Object.entries(cols).map(([k, i]) => [k, String(i)])));
    } else {
      Object.entries(mapping).forEach(([k, v]) => {
        const i = parseInt(v, 10);
        if (Number.isInteger(i)) cols[k] = i;
      });
      if (cols.date === undefined) cols.date = 0;
      if (cols.description === undefined) cols.description = 1;
      if (cols.amount === undefined && cols.credit === undefined && cols.debit === undefined) cols.amount = 2;
    }

    const dataRows = headerRow ? cells.slice(1) : cells;
    const out: ParsedRow[] = [];
    for (const r of dataRows) {
      if (r.every((c) => !c)) continue;
      const date = parseDate(r[cols.date] ?? '');
      let debit = 0;
      let credit = 0;
      let amount = 0;
      if (cols.debit !== undefined || cols.credit !== undefined) {
        debit = cols.debit !== undefined ? parseNumber(r[cols.debit] ?? '') : 0;
        credit = cols.credit !== undefined ? parseNumber(r[cols.credit] ?? '') : 0;
        amount = credit > 0 ? credit : -debit;
      } else if (cols.amount !== undefined) {
        amount = parseNumber(r[cols.amount] ?? '');
      }
      if (debit === 0 && credit === 0 && amount === 0) continue;
      out.push({
        date,
        reference: cols.reference !== undefined ? (r[cols.reference] ?? '') : '',
        description: cols.description !== undefined ? (r[cols.description] ?? '') : '',
        debit,
        credit,
        amount,
      });
    }
    if (out.length === 0) {
      setImportError('No se detectaron filas con montos válidos. Revisa el mapeo de columnas.');
      return;
    }
    setParsed(out);
  }

  async function handleImport() {
    if (!parsed || parsed.length === 0) return;
    const acc = accountById.get(importAccountId);
    const rate = toNumber(importRate);
    setImporting(true);
    setImportError(null);
    try {
      await props.onImportRows(
        importAccountId,
        parsed.map((r) => {
          const isVes = acc?.currency === 'VES';
          const native = Math.abs(r.amount);
          const usd = isVes && rate > 0 ? native / rate : native;
          return {
            account_id: importAccountId,
            movement_date: r.date,
            reference: r.reference || null,
            description: r.description || null,
            debit: r.debit,
            credit: r.credit,
            amount: r.amount,
            bcv_rate: isVes ? rate : 0,
            amount_usd: Math.round(usd * 100) / 100 * Math.sign(r.amount || 1),
          };
        })
      );
      await props.onSaveColumnMapping(importAccountId, mapping);
      setPasteText('');
      setParsed(null);
      setTab('conciliar');
    } catch {
      setImportError('No se pudieron importar las filas. Intenta de nuevo.');
      setImporting(false);
    }
  }

  async function handleFile(f: File) {
    const text = await f.text();
    setPasteText(text);
  }

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';
  const inputSm = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 transition min-w-0';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {([
            ['cuentas', 'Cuentas y Cajas'],
            ['importar', 'Importar Estado de Cuenta'],
            ['conciliar', `Conciliación (${pendingRows.length})`],
          ] as [typeof tab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition sm:px-4 ${tab === id ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowTransfer(true)}
          className="ml-auto flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 active:scale-[0.98] transition shrink-0"
        >
          <ArrowLeftRight size={16} />
          Transferencia / Divisas
        </button>
      </div>

      {tab === 'cuentas' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">Cuentas bancarias y cajas con su saldo real. Vincúlalas a un método de pago para la conciliación.</p>
            <button onClick={openNewAccount} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition shrink-0">
              <Plus size={16} />
              Nueva cuenta
            </button>
          </div>
          {accounts.length === 0 ? (
            <Card>
              <CardContent className="text-center py-10 text-slate-400">
                No hay cuentas registradas todavía.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {accounts.map((a) => (
                <Card key={a.id}>
                  <CardHeader
                    title={a.name}
                    icon={<Landmark size={18} />}
                    action={
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEditAccount(a)} className="p-1.5 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-colors" title="Editar">
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => props.onDeleteAccount(a.id).catch(() => undefined)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    }
                  />
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={a.currency === 'USD' ? 'green' : 'blue'}>{a.currency === 'USD' ? 'Dólares' : 'Bolívares'}</Badge>
                      {a.method_id && <Badge variant="gray">{methodById.get(a.method_id)?.name ?? '—'}</Badge>}
                    </div>
                    <p className="text-xl font-bold text-slate-800 tabular-nums">
                      {a.currency === 'USD' ? formatUsd(a.current_balance) : formatBs(a.current_balance)}
                    </p>
                    <p className="text-xs text-slate-400">Saldo actual real (editable)</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {transfers.length > 0 && (
            <Card>
              <CardHeader title="Transferencias / cambios de divisas recientes" />
              <CardContent className="p-0">
                <ul className="divide-y divide-slate-50">
                  {transfers.slice(0, 10).map((t) => (
                    <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                      <ArrowLeftRight size={15} className="text-slate-400 shrink-0" />
                      <span className="text-slate-600">{formatDate(t.transfer_date)}</span>
                      <span className="text-slate-700">
                        {accountById.get(t.from_account_id)?.name ?? '—'} → {accountById.get(t.to_account_id)?.name ?? '—'}
                      </span>
                      <span className="ml-auto tabular-nums text-slate-500">
                        {formatBs(t.from_amount)} → {formatUsd(t.to_amount)} {t.rate > 0 ? `(tasa ${t.rate})` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {tab === 'importar' && (
        <Card>
          <CardHeader title="Importador universal de estados de cuenta" icon={<Upload size={17} />} />
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Cuenta bancaria</label>
                <select
                  value={importAccountId}
                  onChange={(e) => {
                    setImportAccountId(e.target.value);
                    setParsed(null);
                  }}
                  className={inputCls}
                >
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency === 'VES' ? 'Bs' : 'USD'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Tasa BCV del día (solo cuentas en Bs)
                </label>
                <input type="number" step="0.0001" min="0" placeholder="Ej. 38.50" value={importRate} onChange={(e) => setImportRate(e.target.value)} className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {([
                ['Fecha', 'date'],
                ['Referencia', 'reference'],
                ['Descripción', 'description'],
                ['Débito/Cargo', 'debit'],
                ['Crédito/Abono', 'credit'],
                ['Monto (con signo)', 'amount'],
              ] as [string, string][]).map(([label, key]) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-slate-500 mb-1 truncate">{label}</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Nº col."
                    value={mapping[key] ?? ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [key]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">Si tu archivo trae encabezados, el mapeo se detecta solo y se guarda para próximas cargas.</p>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <ClipboardPaste size={14} />
                  Pega aquí las filas del banco (o usa un archivo)
                </label>
                <label className="flex items-center gap-1.5 text-sm text-sky-600 hover:text-sky-700 font-medium cursor-pointer">
                  <Upload size={15} />
                  Subir CSV
                  <input type="file" accept=".csv,.txt,.tsv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                </label>
              </div>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={7}
                placeholder={'20/11/2026,AB12345,TRANSFERENCIA RECIBIDA,,950.00\n20/11/2026,AB12346,PAGO COMISIÓN,12.50,'}
                className={`${inputCls} font-mono text-xs`}
              />
            </div>

            {importError && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{importError}</p>}

            {parsed && parsed.length > 0 && (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <p className="px-4 py-2 bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-100">
                  Vista previa: {parsed.length} filas detectadas
                </p>
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-slate-500 border-b border-slate-100">
                        <th className="px-3 py-1.5 font-medium">Fecha</th>
                        <th className="px-3 py-1.5 font-medium">Ref.</th>
                        <th className="px-3 py-1.5 font-medium">Descripción</th>
                        <th className="px-3 py-1.5 font-medium text-right">Débito</th>
                        <th className="px-3 py-1.5 font-medium text-right">Crédito</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.slice(0, 30).map((r, i) => (
                        <tr key={i} className="border-b border-slate-50">
                          <td className="px-3 py-1 text-slate-600">{r.date}</td>
                          <td className="px-3 py-1 text-slate-500">{r.reference || '—'}</td>
                          <td className="px-3 py-1 text-slate-600 max-w-40 truncate">{r.description || '—'}</td>
                          <td className="px-3 py-1 text-right text-rose-600 tabular-nums">{r.debit > 0 ? r.debit.toFixed(2) : ''}</td>
                          <td className="px-3 py-1 text-right text-emerald-600 tabular-nums">{r.credit > 0 ? r.credit.toFixed(2) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button type="button" onClick={handleParse} className="flex-1 rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition">
                Analizar filas
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={!parsed || parsed.length === 0 || importing}
                className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60"
              >
                {importing ? 'Importando…' : `Importar ${parsed?.length ?? 0} filas`}
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'conciliar' && (
        <>
          <Card>
            <CardHeader title={`Coincidencias automáticas (${matches.length})`} icon={<Zap size={17} />} />
            <CardContent className="p-0">
              {matches.length === 0 ? (
                <p className="text-center py-8 text-slate-400 text-sm">No hay coincidencias automáticas pendientes.</p>
              ) : (
                <ul className="divide-y divide-slate-50">
                  {matches.map(({ row, match, diffUsd }) => (
                    <li key={row.id} className="flex items-center gap-3 px-5 py-3 flex-wrap hover:bg-slate-50/60 transition-colors">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="green">{match.type === 'venta' ? 'Venta' : 'Gasto'}</Badge>
                          <span className="text-sm font-medium text-slate-700">{match.label}</span>
                          <span className="text-xs text-slate-400">{formatDate(match.date)}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Banco: {formatUsd(Math.abs(row.amount_usd))} · Sistema: {formatUsd(match.amountUsd)}
                          {diffUsd > 0.01 && <span className="text-amber-600 font-medium"> · diferencia {formatUsd(diffUsd)} (comisión de punto)</span>}
                        </p>
                      </div>
                      <button
                        onClick={() => props.onConfirmMatch(row.id, match.type, match.id).catch(() => undefined)}
                        className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                      >
                        <Check size={14} />
                        Confirmar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={`Movimientos solo en banco (${pendingRows.filter((r) => !matches.some((m) => m.row.id === r.id)).length})`} icon={<Tags size={17} />} />
            <CardContent className="p-0">
              {pendingRows.filter((r) => !matches.some((m) => m.row.id === r.id)).length === 0 ? (
                <p className="text-center py-8 text-slate-400 text-sm">Todo clasificado. No hay movimientos sin clasificar.</p>
              ) : (
                <ul className="divide-y divide-slate-50">
                  {pendingRows
                    .filter((r) => !matches.some((m) => m.row.id === r.id))
                    .map((row) => (
                      <ClassifyRowItem key={row.id} row={row} accountName={accountById.get(row.account_id)?.name ?? '—'} onClassify={props.onClassifyRow} onDelete={props.onDeleteRow} />
                    ))}
                </ul>
              )}
            </CardContent>
            <CardFooter>
              <p className="text-xs text-slate-400">Clasifica con un clic. Los movimientos en Bs te pedirán la tasa del día para pasarlos a USD.</p>
            </CardFooter>
          </Card>

          {statementRows.filter((r) => r.status !== 'pendiente').length > 0 && (
            <Card>
              <CardHeader title={`Procesados (${statementRows.filter((r) => r.status !== 'pendiente').length})`} />
              <CardContent className="p-0">
                <ul className="divide-y divide-slate-50">
                  {statementRows
                    .filter((r) => r.status !== 'pendiente')
                    .slice(0, 30)
                    .map((r) => (
                      <li key={r.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                        <Badge variant={r.status === 'conciliado' ? 'green' : 'blue'}>
                          {r.status === 'conciliado' ? 'Conciliado' : STATEMENT_CLASSIFICATIONS.find((c) => c.id === r.classification)?.label ?? 'Clasificado'}
                        </Badge>
                        <span className="text-slate-600 text-xs">{formatDate(r.movement_date)}</span>
                        <span className="text-slate-600 truncate max-w-40">{r.description ?? '—'}</span>
                        <span className="ml-auto tabular-nums font-medium text-slate-700">{formatUsd(Math.abs(r.amount_usd))}</span>
                      </li>
                    ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {showAccountForm && (
        <Modal title={editingAcc ? 'Editar cuenta' : 'Nueva cuenta o caja'} onClose={() => setShowAccountForm(false)}>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nombre</label>
              <input type="text" placeholder="Ej. Banesco, Caja Efectivo USD" value={accName} onChange={(e) => setAccName(e.target.value)} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Moneda</label>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  {(['VES', 'USD'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAccCurrency(c)}
                      className={`rounded-lg py-1.5 text-sm font-medium transition ${accCurrency === c ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}
                    >
                      {c === 'VES' ? 'Bs' : 'USD'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Saldo actual</label>
                <input type="number" step="0.01" min="0" placeholder="Ej. 500.00" value={accBalance} onChange={(e) => setAccBalance(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Método de pago vinculado</label>
              <select value={accMethod} onChange={(e) => setAccMethod(e.target.value)} className={inputCls}>
                <option value="">—</option>
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            {accError && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{accError}</p>}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setShowAccountForm(false)} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                Cancelar
              </button>
              <button type="button" onClick={handleSaveAccount} disabled={savingAcc} className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
                {savingAcc ? 'Guardando…' : 'Guardar cuenta'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showTransfer && (
        <Modal title="Transferencia / Cambio de divisas" onClose={() => setShowTransfer(false)}>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Fecha</label>
              <input type="date" value={tDate} onChange={(e) => setTDate(e.target.value)} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Cuenta origen</label>
                <select value={tFrom} onChange={(e) => setTFrom(e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency === 'VES' ? 'Bs' : 'USD'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Monto origen</label>
                <input type="number" step="0.01" min="0" placeholder="Ej. 3800.00" value={tFromAmount} onChange={(e) => setTFromAmount(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Cuenta destino</label>
                <select value={tTo} onChange={(e) => setTTo(e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency === 'VES' ? 'Bs' : 'USD'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Monto destino</label>
                <input type="number" step="0.01" min="0" placeholder="Ej. 100.00" value={tToAmount} onChange={(e) => setTToAmount(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Tasa aplicada (opcional)</label>
              <input type="number" step="0.0001" min="0" placeholder="Ej. 38.00" value={tRate} onChange={(e) => setTRate(e.target.value)} className={inputCls} />
            </div>
            <p className="text-xs text-slate-400">Actualiza los saldos de ambas cuentas sin alterar ventas ni gastos.</p>
            {tError && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2">{tError}</p>}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setShowTransfer(false)} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                Cancelar
              </button>
              <button type="button" onClick={handleTransfer} disabled={savingTransfer} className="flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
                {savingTransfer ? 'Guardando…' : 'Registrar'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ClassifyRowItem({ row, accountName, onClassify, onDelete }: {
  row: BankStatementRow;
  accountName: string;
  onClassify: (rowId: string, classification: string, rate: number) => Promise<void>;
  onDelete: (rowId: string) => Promise<void>;
}) {
  const [needsRateRow, setNeedsRateRow] = useState(false);
  const [rate, setRate] = useState('');

  return (
    <li className="flex items-center gap-3 px-5 py-3 flex-wrap hover:bg-slate-50/60 transition-colors">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={row.credit > 0 ? 'green' : 'amber'}>{row.credit > 0 ? 'Abono' : 'Cargo'}</Badge>
          <span className="text-sm text-slate-700 truncate max-w-48">{row.description || 'Sin descripción'}</span>
          <span className="text-xs text-slate-400">{accountName}</span>
        </div>
        <p className="text-xs text-slate-400 mt-0.5">
          {formatDate(row.movement_date)} · {formatUsd(Math.abs(row.amount_usd))}
          {row.reference ? ` · Ref. ${row.reference}` : ''}
        </p>
        {needsRateRow && (
          <div className="flex items-center gap-2 mt-2">
            <input type="number" step="0.0001" min="0" placeholder="Tasa Bs/USD del día" value={rate} onChange={(e) => setRate(e.target.value)} className="w-40 rounded-lg border border-slate-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500" autoFocus />
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        {STATEMENT_CLASSIFICATIONS.map((c) => (
          <button
            key={c.id}
            onClick={async () => {
              if (c.id === 'compra_divisas' && !needsRateRow) {
                setNeedsRateRow(true);
                return;
              }
              await onClassify(row.id, c.id, toNumber(rate)).catch(() => undefined);
            }}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 transition"
            title={c.label}
          >
            {c.label}
          </button>
        ))}
        <button
          onClick={() => onDelete(row.id).catch(() => undefined)}
          className="p-1.5 rounded-lg text-slate-300 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          title="Descartar fila"
        >
          <X size={15} />
        </button>
      </div>
    </li>
  );
}
