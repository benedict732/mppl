export type StatusPenerimaBeasiswa = 'Penerima' | 'Selesai' | 'Diberhentikan';

export interface PenerimaBeasiswaItem {
  id: number;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: StatusPenerimaBeasiswa;
  /** Tahun kalender penerimaan, misalnya 2026; dipetakan ke tahun akademik dashboard. */
  periode: string;
}

const STORAGE_KEY = 'sibeo_penerima_beasiswa_v1';
const EVENT_NAME = 'sibeo-penerima-beasiswa-updated';

const normalisasiStatus = (status?: string): StatusPenerimaBeasiswa => {
  const bersih = String(status || '').trim().toLowerCase();
  if (bersih === 'selesai' || bersih === 'mantan penerima') return 'Selesai';
  if (bersih === 'diberhentikan' || bersih === 'dikeluarkan') return 'Diberhentikan';
  return 'Penerima';
};

const DATA_AWAL: PenerimaBeasiswaItem[] = [
  { id: 1, nim: '22041001', nama: 'Benedictus Siby', semester: 6, fakultas: 'TEKNIK', prodi: 'Informatika', beasiswa: 'KIP Kuliah', status: 'Penerima', periode: '2026' },
  { id: 2, nim: '23021005', nama: 'Maria Lestari', semester: 4, fakultas: 'EKONOMI DAN BISNIS', prodi: 'Manajemen', beasiswa: 'Kebanksentralan', status: 'Penerima', periode: '2026' },
  { id: 3, nim: '23051007', nama: 'Daniel Rondonuwu', semester: 4, fakultas: 'PERTANIAN', prodi: 'Agribisnis', beasiswa: 'VDMI', status: 'Selesai', periode: '2026' },
  { id: 4, nim: '21011012', nama: 'Sarah Wowor', semester: 8, fakultas: 'HUKUM', prodi: 'Ilmu Hukum', beasiswa: 'KIP Kuliah', status: 'Diberhentikan', periode: '2026' },
];

export const EVENT_PENERIMA_UPDATED = EVENT_NAME;

const emitUpdate = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_NAME));
};

export const ambilSemuaPenerimaBeasiswa = (): PenerimaBeasiswaItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA_AWAL));
      return [...DATA_AWAL];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PenerimaBeasiswaItem[]).map((item, index) => ({
      ...item,
      id: item.id ?? index + 1,
      status: normalisasiStatus(item.status),
      periode: item.periode ?? '2026',
    }));
  } catch (error) {
    console.error('Gagal membaca data penerima beasiswa:', error);
    return [];
  }
};

export const simpanSemuaPenerimaBeasiswa = (items: PenerimaBeasiswaItem[]): void => {
  const ternormalisasi = items.map((item) => ({
    ...item,
    status: normalisasiStatus(item.status),
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ternormalisasi));
  emitUpdate();
};

export const perbaruiPenerimaBeasiswa = (item: PenerimaBeasiswaItem): void => {
  const semua = ambilSemuaPenerimaBeasiswa();
  if (!semua.some((penerima) => penerima.id === item.id)) throw new Error('Data penerima tidak ditemukan.');
  const itemNorm: PenerimaBeasiswaItem = {
    ...item,
    status: normalisasiStatus(item.status),
  };
  simpanSemuaPenerimaBeasiswa(semua.map((penerima) => penerima.id === item.id ? itemNorm : penerima));
};

export const upsertPenerimaBeasiswa = (input: Omit<PenerimaBeasiswaItem, 'id'>): PenerimaBeasiswaItem => {
  const semua = ambilSemuaPenerimaBeasiswa();
  const lama = semua.find((item) => item.nim === input.nim && item.beasiswa === input.beasiswa && item.periode === input.periode);
  if (lama) {
    const diperbarui: PenerimaBeasiswaItem = {
      ...lama,
      ...input,
      status: normalisasiStatus(input.status),
      id: lama.id,
    };
    simpanSemuaPenerimaBeasiswa(semua.map((item) => item.id === lama.id ? diperbarui : item));
    return diperbarui;
  }
  const baru: PenerimaBeasiswaItem = {
    ...input,
    status: normalisasiStatus(input.status),
    id: Date.now(),
  };
  simpanSemuaPenerimaBeasiswa([baru, ...semua]);
  return baru;
};

export const hapusPenerimaBeasiswaBerdasarkanIdentitas = (nim: string, beasiswa: string, periode: string): void => {
  const semua = ambilSemuaPenerimaBeasiswa();
  simpanSemuaPenerimaBeasiswa(semua.filter((item) => !(item.nim === nim && item.beasiswa === beasiswa && item.periode === periode)));
};

export const hapusPenerimaBeasiswa = (id: number): void => {
  simpanSemuaPenerimaBeasiswa(ambilSemuaPenerimaBeasiswa().filter((item) => item.id !== id));
};