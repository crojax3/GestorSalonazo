import { supabase, type AppUser, type AppRole, type AppUserStatus } from '@/lib/supabase';

const SESSION_KEY = 'salonazo_session_user_id';

const encoder = new TextEncoder();

export async function hashPassword(salt: string, password: string): Promise<string> {
  const data = encoder.encode(salt + password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function getStoredUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function storeUserId(id: string) {
  localStorage.setItem(SESSION_KEY, id);
}

export function clearStoredUserId() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

async function fetchUserById(id: string): Promise<AppUser | null> {
  const { data, error } = await supabase.from('app_users').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as AppUser) ?? null;
}

export async function fetchUserByEmail(email: string): Promise<AppUser | null> {
  const { data, error } = await supabase.from('app_users').select('*').eq('email', email.trim().toLowerCase()).maybeSingle();
  if (error) throw error;
  return (data as AppUser) ?? null;
}

export interface LoginResult {
  ok: boolean;
  message: string;
  user?: AppUser;
}

export async function login(email: string, password: string): Promise<LoginResult> {
  let user: AppUser | null;
  try {
    user = await fetchUserByEmail(email);
  } catch {
    return { ok: false, message: 'No se pudo conectar con el servidor. Intenta de nuevo.' };
  }
  if (!user || user.status === 'rechazado') {
    return { ok: false, message: 'Correo o contraseña incorrectos.' };
  }
  const hash = await hashPassword(user.password_salt, password);
  if (hash !== user.password_hash) {
    return { ok: false, message: 'Correo o contraseña incorrectos.' };
  }
  if (user.status === 'pendiente') {
    return { ok: false, message: 'Tu solicitud fue enviada. Un administrador debe aprobar tu cuenta y asignarte un rol.' };
  }
  storeUserId(user.id);
  return { ok: true, message: '', user };
}

export async function register(name: string, email: string, password: string): Promise<{ ok: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const existing = await fetchUserByEmail(cleanEmail);
    if (existing) {
      if (existing.status === 'pendiente') {
        return { ok: false, message: 'Ya existe una solicitud pendiente para este correo.' };
      }
      return { ok: false, message: 'Ya existe una cuenta con este correo.' };
    }
    const { data, error } = await supabase
      .from('app_users')
      .insert({ full_name: name.trim(), email: cleanEmail, password_salt: '', password_hash: '' })
      .select('id')
      .single();
    if (error || !data) {
      return { ok: false, message: 'No se pudo enviar la solicitud. Intenta de nuevo.' };
    }
    const salt = crypto.randomUUID().replace(/-/g, '');
    const hash = await hashPassword(salt, password);
    const { error: upErr } = await supabase
      .from('app_users')
      .update({ password_salt: salt, password_hash: hash })
      .eq('id', data.id);
    if (upErr) {
      await supabase.from('app_users').delete().eq('id', data.id);
      return { ok: false, message: 'No se pudo enviar la solicitud. Intenta de nuevo.' };
    }
    return { ok: true, message: 'Tu solicitud fue enviada. Un administrador debe aprobar tu cuenta y asignarte un rol.' };
  } catch {
    return { ok: false, message: 'No se pudo enviar la solicitud. Intenta de nuevo.' };
  }
}

export async function loadSessionUser(): Promise<AppUser | null> {
  const id = getStoredUserId();
  if (!id) return null;
  try {
    const user = await fetchUserById(id);
    if (!user || user.status !== 'activo') {
      clearStoredUserId();
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

export function logout() {
  clearStoredUserId();
}

const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  gastos: 'Gastos',
  inventario: 'Inventario',
};

export function roleLabel(role: AppRole | null): string {
  if (!role) return 'Sin rol';
  return ROLE_LABELS[role];
}

export const STATUS_LABELS: Record<AppUserStatus, string> = {
  pendiente: 'Pendiente',
  activo: 'Activo',
  rechazado: 'Rechazado',
};

export async function fetchAllUsers(): Promise<AppUser[]> {
  const { data, error } = await supabase.from('app_users').select('*').order('created_at', { ascending: true });
  if (error) throw error;
  return (data as AppUser[]) ?? [];
}

export async function approveUser(id: string, role: AppRole): Promise<void> {
  const { error } = await supabase.from('app_users').update({ role, status: 'activo' }).eq('id', id);
  if (error) throw error;
}

export async function rejectUser(id: string): Promise<void> {
  const { error } = await supabase.from('app_users').update({ role: null, status: 'rechazado' }).eq('id', id);
  if (error) throw error;
}

export async function changeUserRole(id: string, role: AppRole): Promise<void> {
  const { error } = await supabase.from('app_users').update({ role }).eq('id', id);
  if (error) throw error;
}

export async function setUserActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('app_users').update({ status: active ? 'activo' : 'rechazado' }).eq('id', id);
  if (error) throw error;
}

export async function resetUserPassword(id: string, newPassword: string): Promise<void> {
  const salt = crypto.randomUUID().replace(/-/g, '');
  const hash = await hashPassword(salt, newPassword);
  const { error } = await supabase.from('app_users').update({ password_salt: salt, password_hash: hash }).eq('id', id);
  if (error) throw error;
}
