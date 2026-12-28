import type { RolePengirim } from '../types/dokumen';

export type RoleOrmawaAnggota = RolePengirim;
export type StatusAnggota = 'AKTIF' | 'TIDAK AKTIF';

export interface AnggotaOrmawaItem {
  id: string | number;
  nim: string;
  nama: string;
  semester: number;
  status: StatusAnggota;
  fakultas: string;
  prodi: string;
  jabatan: string;
  ormawa: RoleOrmawaAnggota;
  periode: string;
}

const STORAGE_KEY = 'sibeo_anggota_ormawa_v1';
const EVENT_NAME = 'sibeo-anggota-updated';

const emitUpdate = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_NAME));
};

export const EVENT_ANGGOTA_UPDATED = EVENT_NAME;

export const ambilSemuaAnggota = (): AnggotaOrmawaItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as AnggotaOrmawaItem[] : [];
  } catch (error) {
    console.error('Gagal membaca data anggota:', error);
    return [];
  }
};

export const ambilAnggotaOrmawa = (ormawa?: RoleOrmawaAnggota): AnggotaOrmawaItem[] => {
  const semua = ambilSemuaAnggota();
  return ormawa ? semua.filter((item) => item.ormawa === ormawa) : semua;
};

const simpanSemua = (items: AnggotaOrmawaItem[]): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  emitUpdate();
};

export const tambahAnggota = (input: Omit<AnggotaOrmawaItem, 'id'>): AnggotaOrmawaItem => {
  const semua = ambilSemuaAnggota();
  if (!input.nim.trim() || !input.nama.trim()) throw new Error('Nama dan NIM wajib diisi.');
  if (semua.some((item) => item.nim === input.nim && item.ormawa === input.ormawa && item.periode === input.periode)) {
    throw new Error('Anggota dengan NIM, Ormawa, dan periode tersebut sudah terdaftar.');
  }
  const baru = { ...input, id: Date.now() };
  simpanSemua([baru, ...semua]);
  return baru;
};

export const perbaruiAnggota = (item: AnggotaOrmawaItem): void => {
  const semua = ambilSemuaAnggota();
  if (!semua.some((anggota) => anggota.id === item.id)) throw new Error('Data anggota tidak ditemukan.');
  if (semua.some((anggota) => anggota.id !== item.id && anggota.nim === item.nim && anggota.ormawa === item.ormawa && anggota.periode === item.periode)) {
    throw new Error('NIM tersebut sudah terdaftar pada Ormawa dan periode yang sama.');
  }
  simpanSemua(semua.map((anggota) => anggota.id === item.id ? item : anggota));
};

export const hapusAnggota = (id: string | number): void => {
  const semua = ambilSemuaAnggota();
  simpanSemua(semua.filter((item) => item.id !== id));
};