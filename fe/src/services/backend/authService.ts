import { apiRequest, clearAccessToken, setAccessToken } from './apiClient';
import { endSession, startSession, type ActiveRole } from '../../utils/authStorage';
import { resetCachePeriode, sinkronPeriodeDariBackend } from '../../utils/periodeStorage';

export type { ActiveRole };
export type OperationalRole = 'biro' | 'bem' | 'bpm' | 'mpm';
export type AccountStatus = 'pending' | 'aktif' | 'nonaktif';

export interface UserProfile {
  id: string;
  email: string;
  role: ActiveRole;
  status: AccountStatus;
  nama_lengkap: string | null;
  accessToken?: string;
}

export async function signInUser(
  email: string,
  password: string,
  allowedRoles?: ActiveRole[],
): Promise<UserProfile> {
  const profile = await apiRequest<UserProfile>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, allowedRoles }),
  });
  setAccessToken(profile.accessToken);
  startSession(profile.role);
  void sinkronPeriodeDariBackend(true);
  return profile;
}

export const registerUser = (email: string, password: string, role: OperationalRole) =>
  apiRequest<{ message: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, role }),
  });

export async function signOutUser(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } finally {
    // Pembersihan lokal hanya memengaruhi tab ini karena seluruh state auth
    // kini disimpan di sessionStorage dengan storageKey Supabase per-tab.
    clearAccessToken();
    endSession();
    resetCachePeriode();
  }
}

export const requestPasswordReset = (email: string) =>
  apiRequest<void>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email, redirectTo: `${window.location.origin}/reset-password` }),
  });

export async function getAuthenticatedProfile(): Promise<UserProfile | null> {
  try {
    return await apiRequest<UserProfile>('/auth/me');
  } catch {
    return null;
  }
}

export async function updateAuthenticatedPassword(password: string): Promise<ActiveRole> {
  const res = await apiRequest<{ role: ActiveRole }>('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ password }),
  });
  return res.role;
}