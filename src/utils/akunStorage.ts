export type RoleAkun = 'biro' | 'bem' | 'bpm' | 'mpm';
export type StatusAkun = 'pending' | 'aktif' | 'nonaktif';

export interface AkunPengguna {
  id: string;
  email: string;
  password: string;
  role: RoleAkun;
  status: StatusAkun;
  tanggalDaftar: string;
}

export interface PengaturanRegistrasi {
  bukaOrmawa: boolean;
  bukaBiro: boolean;
}

const STORAGE_AKUN_TERPUSAT = 'sibeo_akun_terpusat';
const STORAGE_PENGATURAN_REGISTRASI = 'sibeo_pengaturan_registrasi';

export const ambilSemuaAkun = (): AkunPengguna[] => {
  try {
    const raw = localStorage.getItem(STORAGE_AKUN_TERPUSAT);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const simpanSemuaAkun = (daftar: AkunPengguna[]): void => {
  localStorage.setItem(STORAGE_AKUN_TERPUSAT, JSON.stringify(daftar));
};

export const ambilPengaturanRegistrasi = (): PengaturanRegistrasi => {
  try {
    const raw = localStorage.getItem(STORAGE_PENGATURAN_REGISTRASI);
    return raw ? JSON.parse(raw) : { bukaOrmawa: true, bukaBiro: true };
  } catch {
    return { bukaOrmawa: true, bukaBiro: true };
  }
};

export const simpanPengaturanRegistrasi = (pengaturan: PengaturanRegistrasi): void => {
  localStorage.setItem(STORAGE_PENGATURAN_REGISTRASI, JSON.stringify(pengaturan));
};

export const daftarkanAkunBaru = (
  email: string,
  password: string,
  role: RoleAkun
): { ok: boolean; pesan: string } => {
  const pengaturan = ambilPengaturanRegistrasi();
  if (role === 'biro' && !pengaturan.bukaBiro) {
    return { ok: false, pesan: 'Pendaftaran akun Biro Kemahasiswaan saat ini sedang ditutup oleh Super Admin.' };
  }
  if (role !== 'biro' && !pengaturan.bukaOrmawa) {
    return { ok: false, pesan: 'Pendaftaran akun Organisasi Mahasiswa saat ini sedang ditutup oleh Super Admin.' };
  }

  const bersihEmail = email.trim();
  const daftar = ambilSemuaAkun();
  const sudahAda = daftar.some((a) => a.email.toLowerCase() === bersihEmail.toLowerCase());
  if (sudahAda) {
    return { ok: false, pesan: 'Email sudah terdaftar. Silakan gunakan email lain atau masuk ke akun Anda.' };
  }

  daftar.push({
    id: `akun-${Date.now()}`,
    email: bersihEmail,
    password,
    role,
    status: 'pending',
    tanggalDaftar: new Date().toISOString(),
  });

  simpanSemuaAkun(daftar);
  return { ok: true, pesan: 'Akun berhasil dibuat dan sedang menunggu persetujuan Super Admin.' };
};

export const ubahStatusAkun = (id: string, status: StatusAkun): void => {
  const daftar = ambilSemuaAkun().map((a) => (a.id === id ? { ...a, status } : a));
  simpanSemuaAkun(daftar);
};

export const hapusAkun = (id: string): void => {
  const daftar = ambilSemuaAkun().filter((a) => a.id !== id);
  simpanSemuaAkun(daftar);
};

export const resetKataSandiAkun = (id: string, passwordBaru: string): void => {
  const daftar = ambilSemuaAkun().map((a) => (a.id === id ? { ...a, password: passwordBaru } : a));
  simpanSemuaAkun(daftar);
};