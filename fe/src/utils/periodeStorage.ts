import { apiRequest } from '../services/backend/apiClient';

export type ModulPeriode = 'biro' | 'ormawa';

export interface PeriodeAkademikItem {
  id: string;
  tahun: string; // contoh: '2026/2027'
  aktif: boolean;
  tersedia_biro: boolean;
  tersedia_ormawa: boolean;
  is_active_biro: boolean;
  is_active_ormawa: boolean;
  is_locked_biro: boolean;
  is_locked_ormawa: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PeriodeAkademikWithUsage extends PeriodeAkademikItem {
  total_biro: number;
  total_ormawa: number;
  total_pengumuman: number;
  total_data: number;
  bisa_dihapus_permanen: boolean;
}

export interface TambahPeriodePayload {
  tahun: string;
  tersedia_biro: boolean;
  tersedia_ormawa: boolean;
}

export interface PengaturanPeriodePatch {
  tersedia_biro?: boolean;
  tersedia_ormawa?: boolean;
  is_locked_biro?: boolean;
  is_locked_ormawa?: boolean;
}

export const STORAGE_KEY_PERIODE = 'sibeo_manajemen_periode';
export const EVENT_PERIODE_UPDATED = 'sibeo_periode_updated';
export const PERIODE_DEFAULT_AKTIF = '2026/2027';

// Sesuaikan prefix jika apiClient kamu belum menambahkan '/api' atau memakai path berbeda
const PERIODS_ENDPOINT = '/periods';

// Fallback awal hanya dipakai bila cache localStorage masih kosong (sebelum sinkron server selesai)
const PERIODE_BAWAAN: PeriodeAkademikItem[] = [
  {
    id: 'periode-2026-2027',
    tahun: '2026/2027',
    aktif: true,
    tersedia_biro: true,
    tersedia_ormawa: true,
    is_active_biro: true,
    is_active_ormawa: true,
    is_locked_biro: false,
    is_locked_ormawa: false,
  },
  {
    id: 'periode-2025-2026',
    tahun: '2025/2026',
    aktif: false,
    tersedia_biro: true,
    tersedia_ormawa: true,
    is_active_biro: false,
    is_active_ormawa: false,
    is_locked_biro: false,
    is_locked_ormawa: false,
  },
  {
    id: 'periode-2024-2025',
    tahun: '2024/2025',
    aktif: false,
    tersedia_biro: true,
    tersedia_ormawa: true,
    is_active_biro: false,
    is_active_ormawa: false,
    is_locked_biro: false,
    is_locked_ormawa: false,
  },
];

const isEndpointNotFoundError = (error: unknown): boolean => {
  if (!error) return false;
  const errObj = error as { status?: unknown; statusCode?: unknown; message?: unknown };
  const status =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.statusCode === 'number'
      ? errObj.statusCode
      : 0;

  if (status === 401 || status === 403) return false;
  if (status === 404) return true;

  const pesan =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof errObj.message === 'string'
      ? errObj.message.toLowerCase()
      : String(error).toLowerCase();

  return (
    pesan.includes('endpoint api tidak ditemukan') ||
    pesan.includes('cannot get /')
  );
};

export const normalisasiTahunPeriode = (nilai?: string | null): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT_AKTIF;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';

  const rentang = bersih.match(/^(\d{4})\s*[-/]\s*(\d{4})$/);
  if (rentang) {
    return `${rentang[1]}/${rentang[2]}`;
  }
  return bersih;
};

export const validasiFormatTahunAkademik = (
  tahun: string
): { valid: boolean; normalized: string; pesan?: string } => {
  const normalized = normalisasiTahunPeriode(tahun);
  const match = normalized.match(/^(\d{4})\/(\d{4})$/);

  if (!match) {
    return {
      valid: false,
      normalized,
      pesan: 'Format tahun akademik harus YYYY/YYYY (contoh: 2027/2028).',
    };
  }

  const tahunAwal = Number(match[1]);
  const tahunAkhir = Number(match[2]);
  if (tahunAkhir !== tahunAwal + 1) {
    return {
      valid: false,
      normalized,
      pesan: 'Rentang tahun akademik harus berurutan satu tahun (contoh: 2027/2028).',
    };
  }

  return { valid: true, normalized };
};

const urutkanPeriodeTerbaru = <T extends { tahun: string }>(daftar: T[]): T[] =>
  [...daftar].sort((a, b) => b.tahun.localeCompare(a.tahun, 'id', { numeric: true }));

const normalisasiItemPeriode = (raw: unknown): PeriodeAkademikItem | null => {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.tahun !== 'string' || !item.tahun.trim()) return null;

  const tahun = normalisasiTahunPeriode(item.tahun);
  const aktifLegacy = Boolean(item.aktif);
  const tersediaBiro =
    typeof item.tersedia_biro === 'boolean' ? item.tersedia_biro : true;
  const tersediaOrmawa =
    typeof item.tersedia_ormawa === 'boolean' ? item.tersedia_ormawa : true;
  const isActiveBiro =
    typeof item.is_active_biro === 'boolean'
      ? item.is_active_biro
      : aktifLegacy && tersediaBiro;
  const isActiveOrmawa =
    typeof item.is_active_ormawa === 'boolean'
      ? item.is_active_ormawa
      : aktifLegacy && tersediaOrmawa;

  return {
    id: String(item.id || `periode-${tahun.replace(/\//g, '-')}`),
    tahun,
    aktif: aktifLegacy,
    tersedia_biro: tersediaBiro,
    tersedia_ormawa: tersediaOrmawa,
    is_active_biro: isActiveBiro,
    is_active_ormawa: isActiveOrmawa,
    is_locked_biro: Boolean(item.is_locked_biro),
    is_locked_ormawa: Boolean(item.is_locked_ormawa),
    created_at: typeof item.created_at === 'string' ? item.created_at : undefined,
    updated_at: typeof item.updated_at === 'string' ? item.updated_at : undefined,
  };
};

const deduplikasiDanUrutkan = (
  daftar: PeriodeAkademikItem[]
): PeriodeAkademikItem[] => {
  const byTahun = new Map<string, PeriodeAkademikItem>();
  for (const item of daftar) {
    byTahun.set(item.tahun, item);
  }
  return urutkanPeriodeTerbaru(Array.from(byTahun.values()));
};

const filterMenurutModul = (
  daftar: PeriodeAkademikItem[],
  modul?: ModulPeriode
): PeriodeAkademikItem[] => {
  if (modul === 'biro') return daftar.filter((item) => item.tersedia_biro);
  if (modul === 'ormawa') return daftar.filter((item) => item.tersedia_ormawa);
  return daftar;
};

export const emitPeriodeUpdated = (): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENT_PERIODE_UPDATED));
  }
};

export const ambilSemuaPeriode = (modul?: ModulPeriode): PeriodeAkademikItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PERIODE);
    if (!raw) return filterMenurutModul(PERIODE_BAWAAN, modul);

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return filterMenurutModul(PERIODE_BAWAAN, modul);
    }

    const valid = deduplikasiDanUrutkan(
      parsed
        .map(normalisasiItemPeriode)
        .filter((item): item is PeriodeAkademikItem => item !== null)
    );

    if (valid.length === 0) return filterMenurutModul(PERIODE_BAWAAN, modul);
    return filterMenurutModul(valid, modul);
  } catch {
    return filterMenurutModul(PERIODE_BAWAAN, modul);
  }
};

export const simpanSemuaPeriode = (daftar: PeriodeAkademikItem[]): void => {
  try {
    const rapi = deduplikasiDanUrutkan(daftar);
    localStorage.setItem(STORAGE_KEY_PERIODE, JSON.stringify(rapi));
    emitPeriodeUpdated();
  } catch (error) {
    console.error('Gagal menyimpan daftar periode akademik:', error);
  }
};

export const ambilDaftarTahunPeriode = (modul?: ModulPeriode): string[] => {
  const daftar = ambilSemuaPeriode(modul);
  return Array.from(new Set(daftar.map((item) => item.tahun)));
};

export const ambilPeriodeAktif = (modul?: ModulPeriode): string => {
  const daftar = ambilSemuaPeriode(modul);

  if (modul === 'biro') {
    const aktifBiro = daftar.find((item) => item.is_active_biro && item.tersedia_biro);
    if (aktifBiro) return aktifBiro.tahun;
    const aktifLegacy = daftar.find((item) => item.aktif && item.tersedia_biro);
    if (aktifLegacy) return aktifLegacy.tahun;
    return daftar[0]?.tahun || PERIODE_DEFAULT_AKTIF;
  }

  if (modul === 'ormawa') {
    const aktifOrmawa = daftar.find(
      (item) => item.is_active_ormawa && item.tersedia_ormawa
    );
    if (aktifOrmawa) return aktifOrmawa.tahun;
    const aktifLegacy = daftar.find((item) => item.aktif && item.tersedia_ormawa);
    if (aktifLegacy) return aktifLegacy.tahun;
    return daftar[0]?.tahun || PERIODE_DEFAULT_AKTIF;
  }

  const aktif =
    daftar.find((item) => item.aktif) ||
    daftar.find((item) => item.is_active_biro) ||
    daftar.find((item) => item.is_active_ormawa);
  return aktif ? aktif.tahun : daftar[0]?.tahun || PERIODE_DEFAULT_AKTIF;
};

export const ambilStatePeriodeModul = (
  modul: ModulPeriode
): { daftar: string[]; aktif: string } => {
  const daftar = ambilDaftarTahunPeriode(modul);
  const aktifServer = ambilPeriodeAktif(modul);
  const aktif = daftar.includes(aktifServer)
    ? aktifServer
    : daftar[0] ?? aktifServer ?? '';
  return { daftar, aktif };
};

export const gabungDanUrutkanTahunPeriode = (
  daftarUtama: readonly string[],
  tambahan: ReadonlyArray<string | null | undefined> = []
): string[] => {
  const unik = new Set<string>();
  for (const item of [...daftarUtama, ...tambahan]) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    unik.add(normalisasiTahunPeriode(trimmed));
  }
  return Array.from(unik).sort((a, b) =>
    b.localeCompare(a, 'id', { numeric: true })
  );
};

export const cekPeriodeTersedia = (tahun: string, modul: ModulPeriode): boolean => {
  const target = normalisasiTahunPeriode(tahun);
  return ambilSemuaPeriode(modul).some((item) => item.tahun === target);
};

export const cekPeriodeTerkunci = (tahun: string, modul: ModulPeriode): boolean => {
  const target = normalisasiTahunPeriode(tahun);
  const found = ambilSemuaPeriode().find((item) => item.tahun === target);
  if (!found) return false;
  return modul === 'biro' ? found.is_locked_biro : found.is_locked_ormawa;
};

export const berlanggananUpdatePeriode = (callback: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY_PERIODE) {
      callback();
    }
  };

  window.addEventListener(EVENT_PERIODE_UPDATED, callback);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(EVENT_PERIODE_UPDATED, callback);
    window.removeEventListener('storage', handleStorage);
  };
};

// =========================
// SINKRONISASI BACKEND API
// =========================

export const fetchPeriodeDariServer = async (
  modul?: ModulPeriode
): Promise<PeriodeAkademikItem[]> => {
  const raw = await apiRequest<unknown[]>(PERIODS_ENDPOINT);
  const daftar = deduplikasiDanUrutkan(
    (Array.isArray(raw) ? raw : [])
      .map(normalisasiItemPeriode)
      .filter((item): item is PeriodeAkademikItem => item !== null)
  );

  simpanSemuaPeriode(daftar);
  return filterMenurutModul(daftar, modul);
};

export const fetchPeriodeWithUsage = async (): Promise<PeriodeAkademikWithUsage[]> => {
  try {
    const raw = await apiRequest<Array<Record<string, unknown>>>(
      `${PERIODS_ENDPOINT}/with-usage`
    );

    const hasil: PeriodeAkademikWithUsage[] = (Array.isArray(raw) ? raw : [])
      .map((row) => {
        const base = normalisasiItemPeriode(row);
        if (!base) return null;
        return {
          ...base,
          total_biro: Number(row.total_biro ?? 0),
          total_ormawa: Number(row.total_ormawa ?? 0),
          total_pengumuman: Number(row.total_pengumuman ?? 0),
          total_data: Number(row.total_data ?? 0),
          bisa_dihapus_permanen: Boolean(row.bisa_dihapus_permanen),
        };
      })
      .filter((item): item is PeriodeAkademikWithUsage => item !== null);

    const terurut = urutkanPeriodeTerbaru(hasil);

    // Sinkronkan versi dasar ke cache lokal agar Biro/Ormawa di tab lain ikut terbarui
    simpanSemuaPeriode(
      terurut.map((item) => ({
        id: item.id,
        tahun: item.tahun,
        aktif: item.aktif,
        tersedia_biro: item.tersedia_biro,
        tersedia_ormawa: item.tersedia_ormawa,
        is_active_biro: item.is_active_biro,
        is_active_ormawa: item.is_active_ormawa,
        is_locked_biro: item.is_locked_biro,
        is_locked_ormawa: item.is_locked_ormawa,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }))
    );

    return terurut;
  } catch (error) {
    if (!isEndpointNotFoundError(error)) {
      throw error;
    }

    // Fallback sementara bila endpoint /periods/with-usage belum terpasang di backend.
    // Hapus permanen dikunci (false) sampai hitung relasi tersedia dari server.
    console.warn(
      'Endpoint /periods/with-usage tidak ditemukan (404); memakai fallback GET /periods.'
    );
    const daftarDasar = await fetchPeriodeDariServer();
    return urutkanPeriodeTerbaru(
      daftarDasar.map((item) => ({
        ...item,
        total_biro: 0,
        total_ormawa: 0,
        total_pengumuman: 0,
        total_data: 0,
        bisa_dihapus_permanen: false,
      }))
    );
  }
};

export const tambahPeriodeServer = async (
  payload: TambahPeriodePayload
): Promise<PeriodeAkademikItem> => {
  const cek = validasiFormatTahunAkademik(payload.tahun);
  if (!cek.valid) {
    throw new Error(cek.pesan || 'Format tahun akademik tidak valid.');
  }
  if (!payload.tersedia_biro && !payload.tersedia_ormawa) {
    throw new Error('Pilih minimal satu modul tujuan (Biro atau Ormawa).');
  }

  const created = await apiRequest<unknown>(PERIODS_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify({
      tahun: cek.normalized,
      tersedia_biro: payload.tersedia_biro,
      tersedia_ormawa: payload.tersedia_ormawa,
    }),
  });

  const normalized = normalisasiItemPeriode(created);
  await fetchPeriodeDariServer();

  if (!normalized) {
    throw new Error('Respons server tidak memuat data periode yang valid.');
  }
  return normalized;
};

export const aktifkanPeriodeGlobalServer = async (id: string): Promise<void> => {
  await apiRequest<unknown>(`${PERIODS_ENDPOINT}/${encodeURIComponent(id)}/activate`, {
    method: 'PATCH',
  });
  await fetchPeriodeDariServer();
};

export const aktifkanPeriodeModulServer = async (
  id: string,
  modul: ModulPeriode
): Promise<void> => {
  await apiRequest<unknown>(
    `${PERIODS_ENDPOINT}/${encodeURIComponent(id)}/activate-module`,
    {
      method: 'PATCH',
      body: JSON.stringify({ modul }),
    }
  );
  await fetchPeriodeDariServer();
};

export const ubahPengaturanPeriodeServer = async (
  id: string,
  patch: PengaturanPeriodePatch
): Promise<PeriodeAkademikItem> => {
  if (Object.keys(patch).length === 0) {
    throw new Error('Tidak ada perubahan pengaturan yang dipilih.');
  }

  const updated = await apiRequest<unknown>(
    `${PERIODS_ENDPOINT}/${encodeURIComponent(id)}/settings`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }
  );

  const normalized = normalisasiItemPeriode(updated);
  await fetchPeriodeDariServer();

  if (!normalized) {
    throw new Error('Respons server tidak memuat data periode yang diperbarui.');
  }
  return normalized;
};

export const hapusPeriodeServer = async (id: string): Promise<void> => {
  await apiRequest<unknown>(`${PERIODS_ENDPOINT}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await fetchPeriodeDariServer();
};