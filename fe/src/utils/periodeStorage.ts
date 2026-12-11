import { getAccessToken } from '../services/backend/apiClient';
import {
  createAcademicPeriod,
  listAcademicPeriods,
  setActiveAcademicPeriod,
} from '../services/backend/periodService';

export interface PeriodeAkademikItem {
  id: string;
  tahun: string; // contoh: '2026/2027'
  aktif: boolean;
}

export const STORAGE_KEY_PERIODE = 'sibeo_manajemen_periode';
export const EVENT_PERIODE_UPDATED = 'sibeo_periode_updated';
export const PERIODE_DEFAULT_AKTIF = '2026/2027';

const PERIODE_BAWAAN: PeriodeAkademikItem[] = [
  { id: 'periode-2026-2027', tahun: '2026/2027', aktif: true },
  { id: 'periode-2025-2026', tahun: '2025/2026', aktif: false },
  { id: 'periode-2024-2025', tahun: '2024/2025', aktif: false },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const normalisasiTahunPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT_AKTIF;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

let periodeCache: PeriodeAkademikItem[] = PERIODE_BAWAAN.map((item) => ({ ...item }));
let sinkronInFlight: Promise<PeriodeAkademikItem[]> | null = null;
let terakhirSinkronToken: string | null = null;
let terakhirSinkronMs = 0;
const INTERVAL_RESINKRON_MS = 15_000;

const emitPeriodeUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENT_PERIODE_UPDATED));
  }
};

const normalisasiDaftarPeriode = (daftar: Partial<PeriodeAkademikItem>[]): PeriodeAkademikItem[] => {
  const valid = daftar
    .filter((item) => item && typeof item.tahun === 'string' && item.tahun.trim())
    .map((item) => {
      const tahun = normalisasiTahunPeriode(item.tahun);
      return {
        id: String(item.id || `periode-${tahun.replace(/\//g, '-')}`),
        tahun,
        aktif: Boolean(item.aktif),
      };
    });
  return valid.length > 0 ? valid : PERIODE_BAWAAN.map((item) => ({ ...item }));
};

export const resetCachePeriode = (): void => {
  periodeCache = PERIODE_BAWAAN.map((item) => ({ ...item }));
  terakhirSinkronToken = null;
  terakhirSinkronMs = 0;
  emitPeriodeUpdated();
};

export const sinkronPeriodeDariBackend = async (force = false): Promise<PeriodeAkademikItem[]> => {
  const token = typeof window !== 'undefined' ? getAccessToken() : null;
  if (!token) {
    return periodeCache.map((item) => ({ ...item }));
  }

  const now = Date.now();
  if (
    !force &&
    sinkronInFlight
  ) {
    return sinkronInFlight;
  }
  if (
    !force &&
    terakhirSinkronToken === token &&
    now - terakhirSinkronMs < INTERVAL_RESINKRON_MS
  ) {
    return periodeCache.map((item) => ({ ...item }));
  }

  sinkronInFlight = (async () => {
    try {
      const records = await listAcademicPeriods();
      const terNormalisasi = normalisasiDaftarPeriode(records);
      const berubah = JSON.stringify(terNormalisasi) !== JSON.stringify(periodeCache);
      periodeCache = terNormalisasi;
      terakhirSinkronToken = token;
      terakhirSinkronMs = Date.now();
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem(STORAGE_KEY_PERIODE);
        } catch {
          // Abaikan bila storage tidak tersedia
        }
      }
      if (berubah) {
        emitPeriodeUpdated();
      }
    } catch (error) {
      console.error('Gagal menyinkronkan periode akademik dari backend:', error);
    } finally {
      sinkronInFlight = null;
    }
    return periodeCache.map((item) => ({ ...item }));
  })();

  return sinkronInFlight;
};

const picuSinkronOtomatis = () => {
  if (typeof window === 'undefined') return;
  const token = getAccessToken();
  if (!token) return;
  if (terakhirSinkronToken === token && Date.now() - terakhirSinkronMs < INTERVAL_RESINKRON_MS) {
    return;
  }
  void sinkronPeriodeDariBackend();
};

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    if (getAccessToken()) {
      void sinkronPeriodeDariBackend(true);
    }
  });
  picuSinkronOtomatis();
}

export const ambilSemuaPeriode = (): PeriodeAkademikItem[] => {
  picuSinkronOtomatis();
  return periodeCache.map((item) => ({ ...item }));
};

const sinkronSimpanKeBackend = async (daftar: PeriodeAkademikItem[]): Promise<void> => {
  const token = typeof window !== 'undefined' ? getAccessToken() : null;
  if (!token) return;

  try {
    const existing = await listAcademicPeriods();
    const mapByTahun = new Map(existing.map((item) => [normalisasiTahunPeriode(item.tahun), item]));

    for (const item of daftar) {
      const tahun = normalisasiTahunPeriode(item.tahun);
      if (!mapByTahun.has(tahun)) {
        const created = await createAcademicPeriod(tahun);
        mapByTahun.set(tahun, created);
      }
    }

    const aktifBaru = daftar.find((item) => item.aktif);
    if (aktifBaru) {
      const targetId = UUID_REGEX.test(aktifBaru.id)
        ? aktifBaru.id
        : mapByTahun.get(normalisasiTahunPeriode(aktifBaru.tahun))?.id;
      if (targetId && UUID_REGEX.test(targetId)) {
        await setActiveAcademicPeriod(targetId);
      }
    }

    await sinkronPeriodeDariBackend(true);
  } catch (error) {
    console.error('Gagal menyimpan periode akademik ke backend:', error);
  }
};

export const simpanSemuaPeriode = (daftar: PeriodeAkademikItem[]): void => {
  periodeCache = normalisasiDaftarPeriode(daftar);
  emitPeriodeUpdated();
  void sinkronSimpanKeBackend(periodeCache);
};

export const tambahPeriodeKeBackend = async (tahun: string): Promise<PeriodeAkademikItem> => {
  const created = await createAcademicPeriod(normalisasiTahunPeriode(tahun));
  await sinkronPeriodeDariBackend(true);
  return {
    id: String(created.id),
    tahun: normalisasiTahunPeriode(created.tahun),
    aktif: Boolean(created.aktif),
  };
};

export const aktifkanPeriodeDiBackend = async (idAtauTahun: string): Promise<PeriodeAkademikItem[]> => {
  const target = periodeCache.find(
    (item) => item.id === idAtauTahun || normalisasiTahunPeriode(item.tahun) === normalisasiTahunPeriode(idAtauTahun),
  );
  const periodId = target && UUID_REGEX.test(target.id) ? target.id : idAtauTahun;
  if (!UUID_REGEX.test(periodId)) {
    throw new Error('ID periode akademik tidak valid.');
  }
  await setActiveAcademicPeriod(periodId);
  return sinkronPeriodeDariBackend(true);
};

export const ambilDaftarTahunPeriode = (): string[] => {
  const daftar = ambilSemuaPeriode();
  return Array.from(new Set(daftar.map((item) => item.tahun)));
};

export const ambilPeriodeAktif = (): string => {
  const daftar = ambilSemuaPeriode();
  const aktif = daftar.find((item) => item.aktif);
  return aktif ? aktif.tahun : daftar[0]?.tahun || PERIODE_DEFAULT_AKTIF;
};