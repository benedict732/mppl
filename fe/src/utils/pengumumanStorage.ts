import { getActiveSession } from './authStorage';
import type { ActiveRole } from './authStorage';
import type {
  BuatPengumumanInput,
  KategoriPengumuman,
  PengumumanItem,
  PerbaruiPengumumanInput,
  RoleOrmawa,
} from '../types/pengumuman';

/** Adapter localStorage; kelak dapat diganti repository/API tanpa mengubah halaman. */
const STORAGE_KEY = 'sibeo_pengumuman_v1';

export const NAMA_ORMAWA: Record<RoleOrmawa, string> = {
  bem: 'BEM',
  bpm: 'BPM',
  mpm: 'MPM',
  ukm: 'UKM',
};

export const DAFTAR_BEASISWA_PENGUMUMAN = [
  'KIP Kuliah',
  'Kebanksentralan',
  'VDMI',
] as const;

const tahunAwal = new Date().getFullYear() - 1;
export const TAHUN_AKADEMIK_PENGUMUMAN: readonly string[] = Array.from(
  { length: 6 },
  (_, index) => `${tahunAwal + index}/${tahunAwal + index + 1}`,
);

const namaPenerbit = (role: ActiveRole): string => {
  switch (role) {
    case 'biro': return 'Biro Kemahasiswaan';
    case 'bem': return 'BEM';
    case 'bpm': return 'BPM';
    case 'mpm': return 'MPM';
    case 'ukm': return 'UKM';
    default: return 'Pengguna';
  }
};

const bacaSemua = (): PengumumanItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.error('Format penyimpanan pengumuman tidak valid.');
      return [];
    }
    return parsed as PengumumanItem[];
  } catch (error) {
    console.error('Gagal membaca pengumuman:', error);
    return [];
  }
};

const simpanSemua = (items: PengumumanItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('Gagal menyimpan pengumuman:', error);
    throw new Error('Pengumuman gagal disimpan. Periksa kapasitas penyimpanan browser.');
  }
};

const sesiWajib = () => {
  const session = getActiveSession();
  if (!session) throw new Error('Sesi pengguna tidak valid. Silakan masuk kembali.');
  return session;
};

const buatId = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `pengumuman-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const validasiUrl = (value: string, label: string): void => {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error(`${label} harus berupa URL http atau https yang valid.`);
  }
};

const validasiFotoUnggahan = (value: string): void => {
  const bersih = value.trim();
  if (!bersih) {
    throw new Error('Foto pengumuman wajib diunggah.');
  }

  const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(bersih);
  if (!isDataImage) {
    throw new Error('Format foto harus JPG, JPEG, PNG, atau WEBP yang diunggah dari perangkat.');
  }
};

const validasiLengkap = (item: {
  judul: string;
  isi: string;
  kategori: KategoriPengumuman;
  tahunAkademik: string;
  gambarUrl?: string;
  namaBeasiswa?: string;
  namaOrmawa?: string;
  tanggalMulaiPendaftaran?: string;
  tanggalSelesaiPendaftaran?: string;
  persyaratan?: string[];
  tanggalKegiatan?: string;
  tanggalSelesaiKegiatan?: string;
  waktuMulai?: string;
  waktuSelesai?: string;
  lokasi?: string;
  tautanInformasi?: string;
}): void => {
  if (!item.judul.trim()) throw new Error('Judul pengumuman wajib diisi.');
  if (!item.isi.trim()) throw new Error('Isi pengumuman wajib diisi.');
  if (!item.tahunAkademik || !/^\d{4}\/\d{4}$/.test(item.tahunAkademik)) {
    throw new Error('Tahun akademik wajib dipilih.');
  }
  if (!item.gambarUrl?.trim()) throw new Error('Foto pengumuman wajib diunggah.');
  validasiFotoUnggahan(item.gambarUrl);

  if (item.kategori === 'Beasiswa') {
    if (!item.namaBeasiswa?.trim()) throw new Error('Nama beasiswa wajib dipilih.');
    if (!item.tanggalMulaiPendaftaran || !item.tanggalSelesaiPendaftaran) {
      throw new Error('Tanggal mulai dan tanggal berakhir pendaftaran wajib diisi.');
    }
    if (item.tanggalSelesaiPendaftaran < item.tanggalMulaiPendaftaran) {
      throw new Error('Tanggal berakhir pendaftaran tidak boleh sebelum tanggal mulai.');
    }
    if (!item.persyaratan?.some((syarat) => syarat.trim())) {
      throw new Error('Persyaratan beasiswa wajib diisi.');
    }
  } else if (item.kategori === 'Kegiatan Ormawa') {
    if (!item.namaOrmawa?.trim()) throw new Error('Nama Ormawa wajib ditentukan.');
    if (!item.tanggalKegiatan || !item.tanggalSelesaiKegiatan) {
      throw new Error('Tanggal mulai dan tanggal berakhir kegiatan wajib diisi.');
    }
    if (item.tanggalSelesaiKegiatan < item.tanggalKegiatan) {
      throw new Error('Tanggal berakhir kegiatan tidak boleh sebelum tanggal mulai.');
    }
    if (!item.waktuMulai?.trim() || !item.waktuSelesai?.trim()) {
      throw new Error('Waktu mulai dan waktu selesai kegiatan wajib diisi.');
    }
    if (
      item.tanggalSelesaiKegiatan === item.tanggalKegiatan &&
      item.waktuSelesai <= item.waktuMulai
    ) {
      throw new Error('Waktu selesai harus setelah waktu mulai.');
    }
    if (!item.lokasi?.trim()) throw new Error('Lokasi kegiatan wajib diisi.');
  } else if (item.kategori === 'Umum') {
    const tglMulai = item.tanggalKegiatan?.trim() || '';
    const tglSelesai = item.tanggalSelesaiKegiatan?.trim() || '';
    const wktMulai = item.waktuMulai?.trim() || '';
    const wktSelesai = item.waktuSelesai?.trim() || '';

    if (tglSelesai && !tglMulai) {
      throw new Error('Tanggal mulai wajib diisi jika tanggal berakhir diisi.');
    }
    if (tglMulai && tglSelesai && tglSelesai < tglMulai) {
      throw new Error('Tanggal berakhir tidak boleh sebelum tanggal mulai.');
    }
    if (wktSelesai && !wktMulai) {
      throw new Error('Waktu mulai wajib diisi jika waktu selesai diisi.');
    }
    const lintasHari = Boolean(tglMulai && tglSelesai && tglSelesai > tglMulai);
    if (wktMulai && wktSelesai && !lintasHari && wktSelesai <= wktMulai) {
      throw new Error('Waktu selesai harus setelah waktu mulai.');
    }
  }

  if (item.tautanInformasi?.trim()) validasiUrl(item.tautanInformasi, 'Tautan informasi');
};

const bolehKelola = (item: PengumumanItem, role: ActiveRole): boolean =>
  role === 'biro' || item.pemilikOrmawa === role;

export const ambilPengumumanUntukPengelola = (): PengumumanItem[] => {
  const { role } = sesiWajib();
  const items = bacaSemua();
  return (role === 'biro' ? items : items.filter((item) => item.pemilikOrmawa === role))
    .sort((a, b) => b.diperbaruiPada.localeCompare(a.diperbaruiPada));
};

export const ambilPengumumanPublik = (): PengumumanItem[] => bacaSemua()
  .filter((item) => item.status === 'DIPUBLIKASIKAN')
  .sort((a, b) => b.tanggalPublikasi.localeCompare(a.tanggalPublikasi));

export const ambilDetailPengumumanPublik = (id: string): PengumumanItem | null =>
  ambilPengumumanPublik().find((item) => item.id === id) ?? null;

export const buatPengumuman = (input: BuatPengumumanInput): PengumumanItem => {
  const { role } = sesiWajib();
  if (role !== 'biro' && input.kategori !== 'Kegiatan Ormawa') {
    throw new Error('Akun Ormawa hanya dapat menerbitkan pengumuman Kegiatan Ormawa.');
  }
  const pemilikOrmawa: RoleOrmawa | undefined =
   role === 'bem' || role === 'bpm' || role === 'mpm' || role === 'ukm' ? role : undefined;
  const namaOrmawaOtomatis =
    role === 'bem' ? NAMA_ORMAWA.bem
      : role === 'bpm' ? NAMA_ORMAWA.bpm
        : role === 'mpm' ? NAMA_ORMAWA.mpm
          : role === 'ukm' ? NAMA_ORMAWA.ukm
            : input.kategori === 'Kegiatan Ormawa'
            ? input.namaOrmawa
            : undefined;
  const inputAman: BuatPengumumanInput = {
    ...input,
    namaOrmawa: namaOrmawaOtomatis,
  };
  validasiLengkap(inputAman);

  const sekarang = new Date().toISOString();
  const itemBaru: PengumumanItem = {
    ...inputAman,
    id: buatId(),
    penerbitRole: role,
    penerbitNama: namaPenerbit(role),
    pemilikOrmawa,
    tanggalPublikasi: input.tanggalPublikasi || sekarang,
    dibuatPada: sekarang,
    diperbaruiPada: sekarang,
    status: 'DIPUBLIKASIKAN',
  };
  simpanSemua([itemBaru, ...bacaSemua()]);
  return itemBaru;
};

export const perbaruiPengumuman = (id: string, perubahan: PerbaruiPengumumanInput): PengumumanItem => {
  const { role } = sesiWajib();
  const items = bacaSemua();
  const lama = items.find((item) => item.id === id);
  if (!lama) throw new Error('Pengumuman tidak ditemukan.');
  if (!bolehKelola(lama, role)) throw new Error('Anda tidak memiliki akses untuk mengubah pengumuman ini.');
  if (role !== 'biro' && perubahan.kategori && perubahan.kategori !== 'Kegiatan Ormawa') {
    throw new Error('Akun Ormawa hanya dapat menerbitkan pengumuman Kegiatan Ormawa.');
  }

  const diperbarui: PengumumanItem = {
    ...lama,
    ...perubahan,
    namaOrmawa: role === 'biro'
      ? (perubahan.kategori && perubahan.kategori !== 'Kegiatan Ormawa'
        ? undefined
        : (perubahan.namaOrmawa ?? lama.namaOrmawa))
      : NAMA_ORMAWA[role as RoleOrmawa],
    id: lama.id,
    penerbitRole: lama.penerbitRole,
    penerbitNama: lama.penerbitNama,
    pemilikOrmawa: lama.pemilikOrmawa,
    dibuatPada: lama.dibuatPada,
    diperbaruiPada: new Date().toISOString(),
    status: 'DIPUBLIKASIKAN',
  };
  validasiLengkap(diperbarui);
  simpanSemua(items.map((item) => item.id === id ? diperbarui : item));
  return diperbarui;
};

export const hapusPengumuman = (id: string): void => {
  const { role } = sesiWajib();
  const items = bacaSemua();
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Pengumuman tidak ditemukan.');
  if (!bolehKelola(target, role)) throw new Error('Anda tidak memiliki akses untuk menghapus pengumuman ini.');
  simpanSemua(items.filter((item) => item.id !== id));
};

export const KATEGORI_PENGUMUMAN: readonly KategoriPengumuman[] = ['Beasiswa', 'Kegiatan Ormawa', 'Umum'];