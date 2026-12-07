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

const DATA_AWAL: AnggotaOrmawaItem[] = [
  { id: 1, nim: '22041001', nama: 'Andi Pratama', semester: 6, status: 'AKTIF', fakultas: 'TEKNIK', prodi: 'Informatika', jabatan: 'Ketua', ormawa: 'BPM', periode: '2026/2027' },
  { id: 2, nim: '23021005', nama: 'Maria Lestari', semester: 4, status: 'AKTIF', fakultas: 'EKONOMI DAN BISNIS', prodi: 'Manajemen', jabatan: 'Sekretaris', ormawa: 'BPM', periode: '2026/2027' },
  { id: 3, nim: '22031012', nama: 'Rizky Saputra', semester: 6, status: 'AKTIF', fakultas: 'HUKUM', prodi: 'Ilmu Hukum', jabatan: 'Anggota', ormawa: 'BEM', periode: '2026/2027' },
  { id: 4, nim: '24011009', nama: 'Clara Manoppo', semester: 2, status: 'TIDAK AKTIF', fakultas: 'KEPERAWATAN', prodi: 'Ilmu Keperawatan', jabatan: 'Bendahara', ormawa: 'BEM', periode: '2025/2026' },
  { id: 5, nim: '23051007', nama: 'Daniel Rondonuwu', semester: 4, status: 'TIDAK AKTIF', fakultas: 'PERTANIAN', prodi: 'Agribisnis', jabatan: 'Koordinator', ormawa: 'MPM', periode: '2025/2026' },
  { id: 6, nim: '22041022', nama: 'Siti Rahmawati', semester: 6, status: 'AKTIF', fakultas: 'TEKNIK', prodi: 'Elektro', jabatan: 'Wakil Ketua', ormawa: 'BEM', periode: '2026/2027' },
  { id: 7, nim: '23021088', nama: 'Kevin Lumingkewas', semester: 4, status: 'AKTIF', fakultas: 'EKONOMI DAN BISNIS', prodi: 'Akuntansi', jabatan: 'Sekretaris', ormawa: 'MPM', periode: '2026/2027' },
  { id: 8, nim: '24041015', nama: 'Priscilla Tangkudung', semester: 2, status: 'AKTIF', fakultas: 'PARIWISATA', prodi: 'Hospitality dan Pariwisata', jabatan: 'Anggota', ormawa: 'BPM', periode: '2026/2027' },
  { id: 9, nim: '21061003', nama: 'Yohanes Kakunsi', semester: 8, status: 'TIDAK AKTIF', fakultas: 'KEDOKTERAN', prodi: 'Kedokteran', jabatan: 'Ketua', ormawa: 'BEM', periode: '2025/2026' },
  { id: 10, nim: '23011044', nama: 'Angelina Sumilat', semester: 4, status: 'AKTIF', fakultas: 'ILMU PENDIDIKAN', prodi: 'Pendidikan Guru SD', jabatan: 'Bendahara', ormawa: 'MPM', periode: '2026/2027' },
];

const emitUpdate = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_NAME));
};

export const EVENT_ANGGOTA_UPDATED = EVENT_NAME;

export const ambilSemuaAnggota = (): AnggotaOrmawaItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA_AWAL));
      return [...DATA_AWAL];
    }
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
