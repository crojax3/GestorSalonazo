import { useState } from 'react';
import { ClipboardList, LogIn, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { login, register } from '@/lib/auth';
import type { AppUser } from '@/lib/supabase';

interface Props {
  onSignedIn: (user: AppUser) => void;
}

export function LoginView({ onSignedIn }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition';

  async function handleSubmit() {
    setError(null);
    setInfo(null);
    if (mode === 'login' && (!email.trim() || !password)) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    if (mode === 'register' && (!name.trim() || !email.trim() || password.length < 6)) {
      setError('Completa nombre, correo y una contraseña de al menos 6 caracteres.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        const r = await login(email, password);
        if (!r.ok) {
          setError(r.message);
          setBusy(false);
          return;
        }
        onSignedIn(r.user!);
      } else {
        const r = await register(name, email, password);
        if (!r.ok) {
          setError(r.message);
          setBusy(false);
          return;
        }
        setInfo(r.message);
        setName('');
        setEmail('');
        setPassword('');
        setMode('login');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-6 justify-center">
          <div className="w-12 h-12 rounded-xl bg-sky-600 flex items-center justify-center text-white shadow-sm">
            <ClipboardList size={24} />
          </div>
          <div>
            <h1 className="font-bold text-xl leading-tight text-slate-800">Gestor Salonazo</h1>
            <p className="text-xs text-slate-400">Movimientos Generales</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 mb-5">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setInfo(null);
                }}
                className={`rounded-lg py-2 text-sm font-medium transition ${mode === m ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {m === 'login' ? 'Iniciar sesión' : 'Solicitar registro'}
              </button>
            ))}
          </div>

          {mode === 'register' && (
            <div className="mb-3">
              <label className="block text-xs font-medium text-slate-500 mb-1">Nombre completo</label>
              <input type="text" placeholder="Ej. María Pérez" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </div>
          )}

          <div className="mb-3">
            <label className="block text-xs font-medium text-slate-500 mb-1">Correo / usuario</label>
            <input type="email" placeholder="Ej. admin@salonazo.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-500 mb-1">Contraseña</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit();
              }}
              className={inputCls}
            />
          </div>

          {error && (
            <p className="mb-3 flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              {error}
            </p>
          )}
          {info && (
            <p className="mb-3 flex items-start gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              {info}
            </p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60"
          >
            {mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
            {busy ? 'Procesando…' : mode === 'login' ? 'Entrar' : 'Enviar solicitud'}
          </button>
        </div>
      </div>
    </div>
  );
}
