import { supabase, requireSupabaseConfig } from '../../lib/supabase';
import { startSession, endSession, type ActiveRole } from '../../utils/authStorage';

export type OperationalRole = 'biro' | 'bem' | 'bpm' | 'mpm';
export type AccountStatus = 'pending' | 'aktif' | 'nonaktif';

export interface UserProfile {
  id: string;
  email: string;
  role: ActiveRole;
  status: AccountStatus;
  nama_lengkap: string | null;
}

export async function signInUser(email: string, password: string, allowedRoles?: ActiveRole[]): Promise<UserProfile> {
  requireSupabaseConfig();
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (authError || !authData.user) {
    throw new Error(authError?.message || 'Email atau kata sandi tidak valid.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id,email,role,status,nama_lengkap')
    .eq('id', authData.user.id)
    .single();

    if (profileError || !profile) {
      console.error('Gagal mengambil profil:', {
        profileError,
        authUserId: authData.user.id,
      });
    
      await supabase.auth.signOut();
    
      throw new Error(
        profileError?.message || 'Profil akun tidak ditemukan.'
      );
    }

  const typedProfile = profile as UserProfile;
  if (allowedRoles && !allowedRoles.includes(typedProfile.role)) {
    await supabase.auth.signOut();
    throw new Error('Akun ini tidak memiliki akses ke halaman login tersebut.');
  }
  if (typedProfile.status !== 'aktif') {
    await supabase.auth.signOut();
    if (typedProfile.status === 'pending') {
      throw new Error('Akun Anda masih menunggu persetujuan Super Admin.');
    }
    throw new Error('Akun Anda telah dinonaktifkan oleh Super Admin.');
  }

  startSession(typedProfile.role);
  return typedProfile;
}

export async function registerUser(
  email: string,
  password: string,
  role: OperationalRole,
): Promise<{ message: string }> {
  requireSupabaseConfig();
  const { data: setting, error: settingError } = await supabase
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

  const { data, error } = await supabase.auth.signUp({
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

export async function signOutUser(): Promise<void> {
  if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  }
  endSession();
}

export async function requestPasswordReset(email: string): Promise<void> {
  requireSupabaseConfig();
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  if (error) throw new Error(error.message);
}

export async function getAuthenticatedProfile(): Promise<UserProfile | null> {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id,email,role,status,nama_lengkap')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (error || !data) return null;
  return data as UserProfile;
}

export async function updateAuthenticatedPassword(password: string): Promise<ActiveRole> {
  requireSupabaseConfig();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', auth.user.id).single();
  if (profileError || !profile) throw new Error('Profil akun tidak ditemukan.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
  return profile.role as ActiveRole;
}
