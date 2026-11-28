import { useEffect, useState } from 'react';
import { UserCog, Check, X, KeyRound, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/Badge';
import { formatDate } from '@/lib/format';
import { fetchAllUsers, approveUser, rejectUser, changeUserRole, setUserActive, resetUserPassword, roleLabel, STATUS_LABELS } from '@/lib/auth';
import type { AppUser, AppRole } from '@/lib/supabase';

interface Props {
  open: boolean;
  onClose: () => void;
  currentUserId: string;
}

const ROLE_OPTIONS: { id: AppRole; label: string }[] = [
  { id: 'admin', label: 'Administrador' },
  { id: 'gastos', label: 'Gastos' },
  { id: 'inventario', label: 'Inventario' },
];

export function UsersPanel({ open, onClose, currentUserId }: Props) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<AppUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setUsers(await fetchAllUsers());
    } catch {
      setError('No se pudieron cargar los usuarios.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) load();
  }, [open]);

  const pending = users.filter((u) => u.status === 'pendiente');
  const active = users.filter((u) => u.status !== 'pendiente');

  async function handleApprove(u: AppUser, role: AppRole) {
    setError(null);
    try {
      await approveUser(u.id, role);
      await load();
    } catch {
      setError('No se pudo aprobar la solicitud.');
    }
  }

  async function handleReject(u: AppUser) {
    setError(null);
    try {
      await rejectUser(u.id);
      await load();
    } catch {
      setError('No se pudo rechazar la solicitud.');
    }
  }

  async function handleRole(u: AppUser, role: AppRole) {
    setError(null);
    try {
      await changeUserRole(u.id, role);
      await load();
    } catch {
      setError('No se pudo cambiar el rol.');
    }
  }

  async function handleToggle(u: AppUser) {
    setError(null);
    try {
      await setUserActive(u.id, u.status !== 'activo');
      await load();
    } catch {
      setError('No se pudo cambiar el estado del usuario.');
    }
  }

  async function handleReset() {
    if (!resetting || newPassword.length < 6) {
      setResetError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    setResetError(null);
    try {
      await resetUserPassword(resetting.id, newPassword);
      setResetting(null);
      setNewPassword('');
    } catch {
      setResetError('No se pudo restablecer la contraseña.');
    } finally {
      setSaving(false);
    }
  }

  const statusVariant = (s: AppUser['status']) => (s === 'activo' ? 'green' : s === 'pendiente' ? 'amber' : 'red');

  if (!open) return null;

  return (
    <Modal title="Usuarios y solicitudes" onClose={onClose}>
      <div className="space-y-4">
        {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
              <UserCog size={15} />
              Solicitudes pendientes ({pending.length})
            </h3>
            <button onClick={load} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition" title="Actualizar">
              <RefreshCw size={14} />
            </button>
          </div>
          {loading ? (
            <p className="text-center py-4 text-slate-400 text-sm flex items-center justify-center gap-2">
              <Loader2 size={15} className="animate-spin" /> Cargando…
            </p>
          ) : pending.length === 0 ? (
            <p className="text-center py-4 text-slate-400 text-sm bg-slate-50 rounded-xl">No hay solicitudes pendientes.</p>
          ) : (
            <ul className="space-y-2">
              {pending.map((u) => (
                <li key={u.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-800 text-sm">{u.full_name}</span>
                    <Badge variant="amber">Pendiente</Badge>
                    <span className="text-xs text-slate-400 ml-auto">{formatDate(u.created_at.slice(0, 10))}</span>
                  </div>
                  <p className="text-xs text-slate-500">{u.email}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500 mr-1">Asignar rol:</span>
                    {ROLE_OPTIONS.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => handleApprove(u, r.id)}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                      >
                        <Check size={13} />
                        {r.label}
                      </button>
                    ))}
                    <button
                      onClick={() => handleReject(u)}
                      className="flex items-center gap-1 rounded-lg border border-rose-200 text-rose-600 px-2.5 py-1.5 text-xs font-semibold hover:bg-rose-50 transition"
                    >
                      <X size={13} />
                      Rechazar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <ShieldCheck size={15} />
            Usuarios ({active.length})
          </h3>
          <ul className="space-y-2">
            {active.map((u) => (
              <li key={u.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-800 text-sm">{u.full_name}</span>
                  {u.id === currentUserId && <Badge variant="blue">Tú</Badge>}
                  <Badge variant={statusVariant(u.status)}>{STATUS_LABELS[u.status]}</Badge>
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      onClick={() => {
                        setResetting(u);
                        setNewPassword('');
                        setResetError(null);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition"
                      title="Restablecer contraseña"
                    >
                      <KeyRound size={14} />
                    </button>
                    <button
                      onClick={() => handleToggle(u)}
                      disabled={u.id === currentUserId}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                      title={u.status === 'activo' ? 'Desactivar acceso' : 'Reactivar acceso'}
                    >
                      {u.status === 'activo' ? <X size={14} /> : <Check size={14} />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-1.5">
                  <span className="text-xs text-slate-500">{u.email}</span>
                  <span className="text-xs text-slate-300">·</span>
                  <span className="text-xs text-slate-400">{formatDate(u.created_at.slice(0, 10))}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-2">
                  <span className="text-xs text-slate-500 mr-1">Rol:</span>
                  {ROLE_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => handleRole(u, r.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        u.role === r.id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {resetting && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 space-y-2">
            <p className="text-sm font-medium text-slate-700">
              Nueva contraseña para <span className="font-semibold">{resetting.full_name}</span>
            </p>
            <input
              type="text"
              placeholder="Mínimo 6 caracteres"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {resetError && <p className="text-xs text-rose-600">{resetError}</p>}
            <div className="flex gap-2">
              <button onClick={() => setResetting(null)} className="flex-1 rounded-xl border border-slate-300 py-2 text-sm font-medium text-slate-600 hover:bg-white transition">
                Cancelar
              </button>
              <button onClick={handleReset} disabled={saving} className="flex-1 rounded-xl bg-sky-600 py-2 text-sm font-semibold text-white hover:bg-sky-700 transition disabled:opacity-60">
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
