import { supabase } from '../lib/supabase';
import { clearAccessToken } from '../services/backend/apiClient';

export type ActiveRole = 'bem' | 'bpm' | 'mpm' | 'biro' | 'superadmin';

export interface ActiveSession {
  role: ActiveRole;
  issuedAt: number;
}

const ACTIVE_SESSION_KEY = 'sibeo_active_session';
const LEGACY_TOKEN_KEYS = ['bemToken', 'bpmToken', 'mpmToken', 'adminToken', 'superadminToken'] as const;

// Hapus hanya artefak autentikasi versi lama yang dibagi antar-tab.
// Data aplikasi lain di localStorage tidak disentuh.
if (typeof window !== 'undefined') {
  window.localStorage.removeItem(ACTIVE_SESSION_KEY);
  window.localStorage.removeItem('si_beo_access_token');
  window.localStorage.removeItem('sibeo_supabase_auth');
  LEGACY_TOKEN_KEYS.forEach((key) => window.localStorage.removeItem(key));
}

export function getActiveSession(): ActiveSession | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const session = parsed as Partial<ActiveSession>;
    const validRoles: ActiveRole[] = ['bem', 'bpm', 'mpm', 'biro', 'superadmin'];
    if (!session.role || !validRoles.includes(session.role)) return null;
    if (typeof session.issuedAt !== 'number') return null;

    const tokenKey = session.role === 'biro' ? 'adminToken' : `${session.role}Token`;
    const expectedToken = session.role === 'biro' ? 'biro-token' : `${session.role}-token`;
    if (sessionStorage.getItem(tokenKey) !== expectedToken) return null;

    return { role: session.role, issuedAt: session.issuedAt };
  } catch {
    return null;
  }
}

export function hasActiveSession(role: ActiveRole): boolean {
  return getActiveSession()?.role === role;
}

/** Memulai satu sesi aktif dan membersihkan seluruh token role sebelumnya. */
export function startSession(role: ActiveRole): void {
  LEGACY_TOKEN_KEYS.forEach((key) => sessionStorage.removeItem(key));

  const tokenKey = role === 'biro' ? 'adminToken' : `${role}Token`;
  const tokenValue = role === 'biro' ? 'biro-token' : `${role}-token`;

  sessionStorage.setItem(tokenKey, tokenValue);
  sessionStorage.setItem(
    ACTIVE_SESSION_KEY,
    JSON.stringify({ role, issuedAt: Date.now() } satisfies ActiveSession),
  );
}

/** Mengakhiri sesi aktif tanpa menyentuh data aplikasi lainnya. */
export function endSession(): void {
  clearAccessToken();
  void supabase.auth.signOut();
  sessionStorage.removeItem(ACTIVE_SESSION_KEY);
  LEGACY_TOKEN_KEYS.forEach((key) => sessionStorage.removeItem(key));
}
