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

export const normalisasiTahunPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT_AKTIF;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

export const ambilSemuaPeriode = (): PeriodeAkademikItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PERIODE);
    if (!raw) return PERIODE_BAWAAN;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return PERIODE_BAWAAN;

    const valid: PeriodeAkademikItem[] = parsed
      .filter((item) => item && typeof item.tahun === 'string' && item.tahun.trim())
      .map((item) => ({
        id: String(item.id || `periode-${item.tahun.replace(/\//g, '-')}`),
        tahun: normalisasiTahunPeriode(item.tahun),
        aktif: Boolean(item.aktif),
      }));

    return valid.length > 0 ? valid : PERIODE_BAWAAN;
  } catch {
    return PERIODE_BAWAAN;
  }
};

export const simpanSemuaPeriode = (daftar: PeriodeAkademikItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_PERIODE, JSON.stringify(daftar));
    window.dispatchEvent(new Event(EVENT_PERIODE_UPDATED));
  } catch (error) {
    console.error('Gagal menyimpan daftar periode akademik:', error);
  }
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