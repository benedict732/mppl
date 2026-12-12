import { getAccessToken } from '../services/backend/apiClient';
import { listAcademicPeriods } from '../services/backend/periodService';

export interface PeriodeAkademikItem {
  id: string;
  tahun: string;
  aktif: boolean;
}

export const STORAGE_KEY_PERIODE = 'sibeo_manajemen_periode';
export const EVENT_PERIODE_UPDATED = 'sibeo_periode_updated';

const tanggalWita = (): { tahun: number; bulan: number } => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(new Date());
  return {
    tahun: Number(parts.find((part) => part.type === 'year')?.value),
    bulan: Number(parts.find((part) => part.type === 'month')?.value),
  };
};

export const periodeUntukTanggal = (tanggal: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(tanggal);
  const tahun = Number(parts.find((part) => part.type === 'year')?.value);
  const bulan = Number(parts.find((part) => part.type === 'month')?.value);
  const mulai = bulan >= 8 ? tahun : tahun - 1;
  return `${mulai}/${mulai + 1}`;
};

export const PERIODE_DEFAULT_AKTIF = periodeUntukTanggal();

export const normalisasiTahunPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim().replace(/\s/g, '');
  if (!bersih) return periodeUntukTanggal();
  if (/^20\d{2}$/.test(bersih)) {
    const mulai = Number(bersih);
    return `${mulai}/${mulai + 1}`;
  }
  return bersih;
};

const buatPeriodeFallback = (): PeriodeAkademikItem[] => {
  const { tahun, bulan } = tanggalWita();
  const aktifMulai = bulan >= 8 ? tahun : tahun - 1;
  const awal = Math.min(2024, aktifMulai);
  return Array.from({ length: aktifMulai - awal + 1 }, (_, index) => {
    const mulai = aktifMulai - index;
    return {
      id: `periode-${mulai}-${mulai + 1}`,
      tahun: `${mulai}/${mulai + 1}`,
      aktif: mulai === aktifMulai,
    };
  });
};

let periodeCache: PeriodeAkademikItem[] = buatPeriodeFallback();
let sinkronInFlight: Promise<PeriodeAkademikItem[]> | null = null;
let terakhirSinkronToken: string | null = null;
let terakhirSinkronMs = 0;
const INTERVAL_RESINKRON_MS = 15_000;

const emitPeriodeUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_PERIODE_UPDATED));
};

export const resetCachePeriode = (): void => {
  periodeCache = buatPeriodeFallback();
  terakhirSinkronToken = null;
  terakhirSinkronMs = 0;
  emitPeriodeUpdated();
};

export const sinkronPeriodeDariBackend = async (force = false): Promise<PeriodeAkademikItem[]> => {
  const token = typeof window !== 'undefined' ? getAccessToken() : null;
  if (!token) return periodeCache.map((item) => ({ ...item }));

  const now = Date.now();
  if (!force && sinkronInFlight) return sinkronInFlight;
  if (!force && terakhirSinkronToken === token && now - terakhirSinkronMs < INTERVAL_RESINKRON_MS) {
    return periodeCache.map((item) => ({ ...item }));
  }

  sinkronInFlight = (async () => {
    try {
      const records = await listAcademicPeriods();
      const daftar = records
        .filter((item) => item && typeof item.tahun === 'string')
        .map((item) => ({
          id: item.id,
          tahun: normalisasiTahunPeriode(item.tahun),
          aktif: Boolean(item.aktif),
        }))
        .sort((a, b) => b.tahun.localeCompare(a.tahun));

      // Database is authoritative. The current period is always calculated
      // from the campus date and ensured by GET /periods.
      if (daftar.length > 0) periodeCache = daftar;
      terakhirSinkronToken = token;
      terakhirSinkronMs = Date.now();
      emitPeriodeUpdated();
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
  if (typeof window === 'undefined' || !getAccessToken()) return;
  if (terakhirSinkronToken === getAccessToken() && Date.now() - terakhirSinkronMs < INTERVAL_RESINKRON_MS) return;
  void sinkronPeriodeDariBackend();
};

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    if (getAccessToken()) void sinkronPeriodeDariBackend(true);
  });
  picuSinkronOtomatis();
}

export const ambilSemuaPeriode = (): PeriodeAkademikItem[] => {
  picuSinkronOtomatis();
  return periodeCache.map((item) => ({ ...item }));
};


/** Returns the database UUID for a displayed academic-year label, when synced. */
export const ambilIdPeriode = (tahun: string): string | undefined => {
  const normalized = normalisasiTahunPeriode(tahun);
  const found = periodeCache.find((item) => item.tahun === normalized);
  return found && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(found.id)
    ? found.id
    : undefined;
};


/** Compare a module record to a selected period using the database FK first. */
export const cocokPeriodeAkademik = (
  record: { periodId?: string | null; period_id?: string | null; tahunAkademik?: string; periode?: string },
  tahun: string,
): boolean => {
  const selectedId = ambilIdPeriode(tahun);
  const recordId = record.periodId ?? record.period_id;
  if (selectedId && recordId) return recordId === selectedId;
  const label = record.tahunAkademik ?? record.periode ?? '';
  if (!label.trim()) return false;
  return normalisasiTahunPeriode(label) === normalisasiTahunPeriode(tahun);
};

export const ambilDaftarTahunPeriode = (): string[] =>
  Array.from(new Set(ambilSemuaPeriode().map((item) => item.tahun)));

export const ambilPeriodeAktif = (): string => {
  const current = periodeUntukTanggal();
  const cached = periodeCache.find((item) => item.aktif);
  return cached?.tahun === current ? cached.tahun : current;
};
