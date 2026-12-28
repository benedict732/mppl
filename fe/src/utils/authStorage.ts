import { supabase } from '../lib/supabase';
import { clearAccessToken } from '../services/backend/apiClient';

export type ActiveRole = 'bem' | 'bpm' | 'mpm' | 'ukm' | 'biro' | 'superadmin';

export interface ActiveSession {
  role: ActiveRole;
  issuedAt: number;
}

const ACTIVE_SESSION_KEY = 'sibeo_active_session';
const VALID_ROLES: readonly ActiveRole[] = ['bem', 'bpm', 'mpm', 'ukm', 'biro', 'superadmin'];
const LEGACY_TOKEN_KEYS = [
  'bemToken',
  'bpmToken',
  'mpmToken',
  'ukmToken',
  'adminToken',
  'superadminToken',
] as const;

export function getActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const session = parsed as Partial<ActiveSession>;
    if (!session.role || !VALID_ROLES.includes(session.role)) return null;
    if (typeof session.issuedAt !== 'number') return null;

    const tokenKey = session.role === 'biro' ? 'adminToken' : `${session.role}Token`;
    const expectedToken = session.role === 'biro' ? 'biro-token' : `${session.role}-token`;
    if (localStorage.getItem(tokenKey) !== expectedToken) return null;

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
  LEGACY_TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));

  const tokenKey = role === 'biro' ? 'adminToken' : `${role}Token`;
  const tokenValue = role === 'biro' ? 'biro-token' : `${role}-token`;

  localStorage.setItem(tokenKey, tokenValue);
  localStorage.setItem(
    ACTIVE_SESSION_KEY,
    JSON.stringify({ role, issuedAt: Date.now() } satisfies ActiveSession),
  );
}

/** Mengakhiri sesi aktif tanpa menyentuh data aplikasi lainnya. */
export function endSession(): void {
  clearAccessToken();
  void supabase.auth.signOut();
  localStorage.removeItem(ACTIVE_SESSION_KEY);
  LEGACY_TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));
}