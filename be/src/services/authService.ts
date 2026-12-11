import { createEphemeralSupabase, createScopedSupabase, supabase, supabaseKey, supabaseUrl } from '../config/supabase';
import type { ActiveRole } from '../types/auth';

type SupabaseClient = typeof supabase;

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

export async function signInUser(email: string, password: string, allowedRoles?: ActiveRole[]): Promise<UserProfile> {
  const authClient = createEphemeralSupabase();
  const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (authError || !authData.user || !authData.session?.access_token) {
    throw new Error(authError?.message || 'Email atau kata sandi tidak valid.');
  }

  const scopedClient = createScopedSupabase(`Bearer ${authData.session.access_token}`);
  const { data: profile, error: profileError } = await scopedClient
    .from('profiles')
    .select('id,email,role,status,nama_lengkap')
    .eq('id', authData.user.id)
    .single();

  if (profileError || !profile) {
    await authClient.auth.signOut();
    throw new Error(profileError?.message || 'Profil akun tidak ditemukan.');
  }

  const typedProfile = profile as UserProfile;
  if (allowedRoles && !allowedRoles.includes(typedProfile.role)) {
    await authClient.auth.signOut();
    throw new Error('Akun ini tidak memiliki akses ke halaman login tersebut.');
  }
  if (typedProfile.status !== 'aktif') {
    await authClient.auth.signOut();
    if (typedProfile.status === 'pending') {
      throw new Error('Akun Anda masih menunggu persetujuan Super Admin.');
    }
    throw new Error('Akun Anda telah dinonaktifkan oleh Super Admin.');
  }

  return {
    ...typedProfile,
    accessToken: authData.session.access_token,
  };
}

export async function registerUser(
  email: string,
  password: string,
  role: OperationalRole,
): Promise<{ message: string }> {
  const authClient = createEphemeralSupabase();
  const { data: setting, error: settingError } = await authClient
    .from('app_settings')
    .select('value')
    .eq('key', 'registration')
    .maybeSingle();
  if (settingError) throw new Error(settingError.message);

  const registration = (setting?.value ?? {}) as { bukaBiro?: boolean; bukaOrmawa?: boolean };
  if (role === 'biro' && registration.bukaBiro === false) {
    throw new Error('Pendaftaran akun Biro Kemahasiswaan saat ini sedang ditutup oleh Super Admin.');
  }
  if (role !== 'biro' && registration.bukaOrmawa === false) {
    throw new Error('Pendaftaran akun Organisasi Mahasiswa saat ini sedang ditutup oleh Super Admin.');
  }

  const { data, error } = await authClient.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { role } },
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Pendaftaran belum berhasil. Silakan coba kembali.');
  return {
    message: data.session
      ? 'Akun berhasil dibuat dan sedang menunggu persetujuan Super Admin.'
      : 'Pendaftaran berhasil. Periksa email untuk verifikasi, kemudian tunggu persetujuan Super Admin.',
  };
}

export async function signOutUser(client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.auth.signOut();
  if (error && !/session/i.test(error.message)) throw new Error(error.message);
}

export async function requestPasswordReset(email: string, redirectTo?: string): Promise<void> {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Masukkan alamat email yang valid.');
  }

  const fallbackRedirect = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password`;
  const requestedRedirect = String(redirectTo || fallbackRedirect).trim();
  let targetRedirect: string;
  try {
    const parsed = new URL(requestedRedirect);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname.replace(/\/$/, '') !== '/reset-password') {
      throw new Error('Alamat pengalihan pemulihan tidak valid.');
    }
    targetRedirect = parsed.toString();
  } catch {
    throw new Error('Alamat pengalihan pemulihan tidak valid. Pastikan URL frontend berakhir dengan /reset-password.');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: targetRedirect,
  });
  if (error) throw new Error(error.message);
}

export async function getAuthenticatedProfile(client: SupabaseClient = supabase): Promise<UserProfile | null> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await client
    .from('profiles')
    .select('id,email,role,status,nama_lengkap')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (error || !data) return null;
  return data as UserProfile;
}

export async function updateAuthenticatedPassword(
  password: string,
  authHeader?: string,
  client: SupabaseClient = supabase,
): Promise<ActiveRole> {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error('Kata sandi minimal 8 karakter dan harus mengandung huruf kapital, angka, serta karakter khusus.');
  }

  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
  const { data: profile, error: profileError } = await client.from('profiles').select('role').eq('id', auth.user.id).single();
  if (profileError || !profile) throw new Error('Profil akun tidak ditemukan.');

  if (authHeader) {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        Authorization: authHeader,
        apikey: supabaseKey!,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password }),
    });
    const body = await response.json().catch(() => null) as { msg?: string; message?: string; error_description?: string } | null;
    if (!response.ok) {
      throw new Error(body?.msg || body?.message || body?.error_description || 'Gagal memperbarui kata sandi.');
    }
  } else {
    const { error } = await client.auth.updateUser({ password });
    if (error) throw new Error(error.message);
  }
  return profile.role as ActiveRole;
}