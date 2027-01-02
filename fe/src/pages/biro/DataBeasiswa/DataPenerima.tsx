import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Search,
  SlidersHorizontal,
  Plus,
  Calendar,
  Upload,
  Download,
  FileSpreadsheet,
  FileText,
  UserPlus,
  UserPen,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Lock,
  SquarePen,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { SidebarBiro } from '../components/SidebarBiro';
import {
  EVENT_SCHOLARSHIP_UPDATED,
  migrateLegacyScholarshipData,
  listScholarshipRecipients,
  listScholarshipApplicants,
  listScholarshipHistory,
  saveScholarshipRecipient,
  updateScholarshipRecipient,
  bulkUpdateRecipientStatus,
  bulkDeleteScholarshipRecipients,
  deleteScholarshipRecipient,
  reapplyFromScholarshipRecipient,
  type BulkTargetStatus,
  type ScholarshipApplicant,
  type ScholarshipHistoryItem,
  type ScholarshipRecipient,
  type SemesterPeriode,
} from '../../../services/backend/scholarshipService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
  normalisasiTahunPeriode,
} from '../../../utils/periodeStorage';
import { endSession } from '../../../utils/authStorage';

type StatusPenerimaBaru = 'Penerima' | 'Selesai' | 'Diberhentikan';

type FilterStatusLaporan = '' | StatusPenerimaBaru | 'SelesaiDanDiberhentikan';

type MahasiswaPenerima = Omit<ScholarshipRecipient, 'status' | 'semesterPeriode'> & {
  status: StatusPenerimaBaru;
  semesterPeriode: SemesterPeriode;
};

type TabTambahData = 'manual' | 'excel';

interface NavigasiBeasiswaState {
  beasiswa?: string;
  periode?: string;
  semesterPeriode?: SemesterPeriode | '';
}

interface ParsedExcelRow {
  barisExcel: number;
  nim: string;
  nama: string;
  semester: number | null;
  fakultas: string | null;
  prodi: string | null;
  rawSemester: string;
  rawFakultas: string;
  rawProdi: string;
  masalahDasar: string[];
}

interface EvaluatedExcelRow extends ParsedExcelRow {
  statusValidasi: 'valid' | 'duplikat' | 'invalid';
  pesanValidasi: string;
}

const ITEMS_PER_PAGE = 10;
const UPLOAD_CHUNK_SIZE = 5;
const FOCUS_REFRESH_COOLDOWN_MS = 15_000;

const isAuthExpiredError = (error: unknown): boolean => {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;
  const pesan =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message || '').toLowerCase()
      : String(error).toLowerCase();

  return (
    code === 'pgrst303' ||
    status === 401 ||
    pesan.includes('jwt expired') ||
    pesan.includes('invalid jwt') ||
    pesan.includes('session expired') ||
    pesan.includes('not authenticated') ||
    pesan.includes('refresh_token_not_found')
  );
};

const ALIAS_HEADER = {
  nim: ['nim', 'nomorindukmahasiswa', 'noinduk', 'stambuk'],
  nama: ['namalengkap', 'nama', 'namamahasiswa', 'namamhs'],
  semester: ['semester', 'smt', 'sem'],
  fakultas: ['fakultas', 'fak', 'faculty'],
  prodi: ['programstudi', 'prodi', 'jurusan', 'progdi'],
};

const ALIAS_FAKULTAS: Record<string, string> = {
  ft: 'TEKNIK',
  teknik: 'TEKNIK',
  fp: 'PERTANIAN',
  pertanian: 'PERTANIAN',
  feb: 'EKONOMI DAN BISNIS',
  ekonomi: 'EKONOMI DAN BISNIS',
  ekonomibisnis: 'EKONOMI DAN BISNIS',
  ekonomidanbisnis: 'EKONOMI DAN BISNIS',
  fh: 'HUKUM',
  hukum: 'HUKUM',
  fkep: 'KEPERAWATAN',
  fikep: 'KEPERAWATAN',
  keperawatan: 'KEPERAWATAN',
  fpar: 'PARIWISATA',
  pariwisata: 'PARIWISATA',
  fip: 'ILMU PENDIDIKAN',
  fkip: 'ILMU PENDIDIKAN',
  ilmupendidikan: 'ILMU PENDIDIKAN',
  fk: 'KEDOKTERAN',
  kedokteran: 'KEDOKTERAN',
};

const ALIAS_PRODI: Record<string, string> = {
  informatika: 'Informatika',
  teknikinformatika: 'Informatika',
  ti: 'Informatika',
  elektro: 'Elektro',
  teknikelektro: 'Elektro',
  sipil: 'Sipil',
  tekniksipil: 'Sipil',
  industri: 'Industri',
  teknikindustri: 'Industri',
  agribisnis: 'Agribisnis',
  manajemen: 'Manajemen',
  akuntansi: 'Akuntansi',
  ilmuhukum: 'Ilmu Hukum',
  hukum: 'Ilmu Hukum',
  fisioterapi: 'Fisioterapi',
  ilmukeperawatan: 'Ilmu Keperawatan',
  keperawatan: 'Ilmu Keperawatan',
  profesiners: 'Profesi Ners',
  ners: 'Profesi Ners',
  hospitalitydanpariwisata: 'Hospitality dan Pariwisata',
  hospitalitypariwisata: 'Hospitality dan Pariwisata',
  hospitality: 'Hospitality dan Pariwisata',
  pariwisata: 'Hospitality dan Pariwisata',
  pendidikangurusd: 'Pendidikan Guru SD',
  pendidikangurusekolahdasar: 'Pendidikan Guru SD',
  pgsd: 'Pendidikan Guru SD',
  kedokteran: 'Kedokteran',
  pendidikandokter: 'Kedokteran',
};

const ROMAWI_SEMESTER: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
};

const normalisasiFilterBeasiswa = (nilai?: string): string => {
  const bersih = String(nilai || '').trim().toLowerCase();
  if (!bersih) return '';
  if (bersih.includes('kip')) return 'KIP Kuliah';
  if (bersih.includes('vdmi') || bersih.includes('van deventer')) return 'VDMI';
  if (
    bersih.includes('bank indonesia') ||
    bersih.includes('genbi') ||
    bersih.includes('kebanksentralan')
  ) {
    return 'Kebanksentralan';
  }
  return String(nilai || '').trim();
};

const isKebanksentralan = (beasiswa?: string): boolean => {
  const lower = String(beasiswa || '').trim().toLowerCase();
  return (
    lower.includes('kebanksentralan') ||
    lower.includes('bank indonesia') ||
    lower.includes('genbi')
  );
};

const normalisasiSemesterPeriode = (beasiswa?: string, nilai?: string): SemesterPeriode => {
  const s = String(nilai || '').trim().toLowerCase();
  if (isKebanksentralan(beasiswa)) {
    return s === 'genap' ? 'Genap' : 'Ganjil';
  }
  return 'Tahunan';
};

const classBadgeSemesterPeriode = (semPeriode: SemesterPeriode): string => {
  if (semPeriode === 'Ganjil') return 'bg-indigo-50 text-indigo-800 border-indigo-300';
  if (semPeriode === 'Genap') return 'bg-cyan-50 text-cyan-800 border-cyan-300';
  return 'bg-slate-100 text-slate-700 border-slate-300';
};

const classBadgeStatusPenerima = (status: string): string => {
  if (status === 'Penerima') return 'bg-emerald-50 text-emerald-700 border border-emerald-300';
  if (status === 'Selesai') return 'bg-blue-50 text-blue-700 border border-blue-300';
  if (status === 'Calon Penerima') return 'bg-amber-50 text-amber-800 border border-amber-300';
  return 'bg-rose-50 text-rose-700 border border-rose-300';
};

const deteksiBeasiswaDariNamaFile = (fileName: string): string => {
  const lower = fileName.toLowerCase();
  if (!lower) return '';
  if (lower.includes('kip')) return 'KIP Kuliah';
  if (lower.includes('vdmi') || lower.includes('van deventer') || lower.includes('vandeventer')) {
    return 'VDMI';
  }
  const rapi = lower.replace(/[_.-]/g, ' ');
  if (
    rapi.includes('genbi') ||
    rapi.includes('bank indonesia') ||
    rapi.includes('kebanksentralan') ||
    /\bbi\b/.test(rapi)
  ) {
    return 'Kebanksentralan';
  }
  return '';
};

const normalisasiStatusPenerima = (status?: string): StatusPenerimaBaru => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'selesai' || s === 'mantan penerima') return 'Selesai';
  if (s === 'diberhentikan' || s === 'dikeluarkan') return 'Diberhentikan';
  return 'Penerima';
};

const bersihkanDummyDanDuplikat = (items: ScholarshipRecipient[]): MahasiswaPenerima[] => {
  const seen = new Set<string>();
  const hasil: MahasiswaPenerima[] = [];
  for (const item of items) {
    const nimBersih = String(item.nim || '').trim();
    if (!nimBersih) continue;
    const periodeKey = normalisasiTahunPeriode(item.periode);
    const beasiswaNorm = normalisasiFilterBeasiswa(item.beasiswa);
    const semPeriode = normalisasiSemesterPeriode(item.beasiswa, item.semesterPeriode);
    const kunci = `${nimBersih.toLowerCase()}|${periodeKey}|${beasiswaNorm.toLowerCase()}|${semPeriode.toLowerCase()}`;
    if (seen.has(kunci)) continue;
    seen.add(kunci);
    hasil.push({
      ...item,
      nim: nimBersih,
      periode: periodeKey,
      semesterPeriode: semPeriode,
      status: normalisasiStatusPenerima(item.status),
    });
  }
  return hasil;
};

// Penerima aktif (status Penerima) dengan NIM dan periode yang sama
const cariKonflikAktif = (
  list: MahasiswaPenerima[],
  nim: string,
  periodeKey: string
): MahasiswaPenerima | undefined =>
  list.find(
    (item) =>
      item.status === 'Penerima' &&
      item.nim.toLowerCase() === nim.trim().toLowerCase() &&
      normalisasiTahunPeriode(item.periode) === periodeKey
  );

const formatPesanKonflikAktif = (m: MahasiswaPenerima): string =>
  `Mahasiswa dengan NIM ${m.nim} sudah aktif menerima ${m.beasiswa} (${m.semesterPeriode}) pada periode ${normalisasiTahunPeriode(
    m.periode
  )}. Tandai Selesai/Diberhentikan terlebih dahulu sebelum menambahkan beasiswa baru di periode yang sama.`;

const prodiMapping: Record<string, string[]> = {
  TEKNIK: ['Informatika', 'Elektro', 'Sipil', 'Industri'],
  PERTANIAN: ['Agribisnis'],
  'EKONOMI DAN BISNIS': ['Manajemen', 'Akuntansi'],
  HUKUM: ['Ilmu Hukum'],
  KEPERAWATAN: ['Fisioterapi', 'Ilmu Keperawatan', 'Profesi Ners'],
  PARIWISATA: ['Hospitality dan Pariwisata'],
  'ILMU PENDIDIKAN': ['Pendidikan Guru SD'],
  KEDOKTERAN: ['Kedokteran'],
};

const normalisasiNamaFakultas = (raw: string): string | null => {
  const bersih = raw.trim().replace(/\s+/g, ' ');
  if (!bersih) return null;
  const upper = bersih.toUpperCase();
  if (prodiMapping[upper]) return upper;

  const tanpaPrefix = bersih
    .replace(/^fakultas\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  return ALIAS_FAKULTAS[tanpaPrefix] ?? null;
};

const normalisasiNamaProdi = (raw: string, fakultas: string | null): string | null => {
  const bersih = raw.trim().replace(/\s+/g, ' ');
  if (!bersih) return null;

  const daftarProdi = fakultas ? prodiMapping[fakultas] || [] : Object.values(prodiMapping).flat();
  const exact = daftarProdi.find((p) => p.toLowerCase() === bersih.toLowerCase());
  if (exact) return exact;

  const kunci = bersih
    .replace(/^(program\s+studi|prodi|jurusan|s-?1|d-?3|d-?4)\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const kandidat = ALIAS_PRODI[kunci];
  if (!kandidat) return null;
  if (fakultas && !prodiMapping[fakultas]?.includes(kandidat)) return null;
  return kandidat;
};

const normalisasiSemester = (raw: string): number | null => {
  const bersih = raw.trim().toUpperCase();
  if (!bersih) return null;

  const tanpaPrefix = bersih.replace(/^(SEMESTER|SMT|SEM)\.?\s*/i, '').trim();
  if (ROMAWI_SEMESTER[tanpaPrefix]) return ROMAWI_SEMESTER[tanpaPrefix];

  const angkaCocok = tanpaPrefix.match(/\d+/);
  if (!angkaCocok) return null;
  const nilai = Number(angkaCocok[0]);
  return Number.isInteger(nilai) && nilai >= 1 && nilai <= 8 ? nilai : null;
};

const filterKosong = {
  beasiswa: '',
  semesterPeriode: '' as SemesterPeriode | '',
  fakultas: '',
  prodi: '',
  statusMahasiswa: '',
};

const bersihkanKeyHeader = (key: string): string =>
  key.toLowerCase().replace(/[^a-z0-9]/g, '');

const ambilNilaiKolom = (row: Record<string, unknown>, keys: string[]): string => {
  const normalizedEntries = Object.entries(row).map(([k, v]) => [bersihkanKeyHeader(k), v]);

  for (const target of keys) {
    const cleanTarget = bersihkanKeyHeader(target);
    const found = normalizedEntries.find(([k]) => k === cleanTarget);
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
};

const bersihkanTeksPdf = (nilai: unknown, fallback = '-'): string => {
  const hasil = String(nilai ?? '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return hasil || fallback;
};

const buatSlugNamaFile = (nilai: string): string =>
  nilai
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Semua';

const labelStatusLaporan = (status: FilterStatusLaporan): string => {
  if (status === 'SelesaiDanDiberhentikan') return 'Selesai & Diberhentikan';
  if (status) return status;
  return 'Semua Status';
};

const formatTanggalIndonesia = (tanggal: Date = new Date()): string =>
  tanggal.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const cardClass =
  'bg-white rounded-none border border-slate-300 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_6px_16px_-4px_rgba(15,23,42,0.07)]';

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-none text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 transition-colors disabled:bg-slate-100 disabled:text-slate-600 disabled:font-semibold disabled:cursor-not-allowed';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-none text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

const disabledFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-100 border border-slate-300 rounded-none text-xs font-semibold text-slate-600 outline-none cursor-not-allowed';

export const DataPenerima: React.FC = () => {
  const location = useLocation();
  const stateNavigasi = (location.state as NavigasiBeasiswaState | null) ?? null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const hasMigratedRef = useRef(false);
  const hasRedirectedRef = useRef(false);
  const isBatchBusyRef = useRef(false);
  const lastFetchAtRef = useRef(0);
  const userPickedPeriodeRef = useRef(Boolean(stateNavigasi?.periode));
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('biro'), []);

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);
  const [periode, setPeriode] = useState<string>(() => {
    const dariState = stateNavigasi?.periode ? normalisasiTahunPeriode(stateNavigasi.periode) : '';
    if (dariState && periodeAwal.daftar.includes(dariState)) return dariState;
    return periodeAwal.aktif;
  });
  const [currentPage, setCurrentPage] = useState(1);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isTambahOpen, setIsTambahOpen] = useState(false);
  const [tabTambah, setTabTambah] = useState<TabTambahData>('manual');
  const [isSubmittingTambah, setIsSubmittingTambah] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [isSubmittingDaftarBaru, setIsSubmittingDaftarBaru] = useState(false);
  const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaPenerima | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');

  // State modal laporan (dipakai bersama oleh modal PDF dan Excel)
  const [isPdfOpen, setIsPdfOpen] = useState(false);
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [lapBeasiswa, setLapBeasiswa] = useState<string>('');
  const [lapPeriode, setLapPeriode] = useState<string>(periodeAwal.aktif);
  const [lapSemester, setLapSemester] = useState<SemesterPeriode | ''>('');
  const [lapStatus, setLapStatus] = useState<FilterStatusLaporan>('');
  const [lapError, setLapError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setIsDownloadMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDownloadMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] = useState<BulkTargetStatus>('Selesai');
  const [bulkError, setBulkError] = useState('');

  const [manualForm, setManualForm] = useState<{
    nim: string;
    nama: string;
    semester: string;
    fakultas: string;
    prodi: string;
    beasiswa: string;
    periode: string;
    semesterPeriode: SemesterPeriode | '';
  }>(() => ({
    nim: '',
    nama: '',
    semester: '',
    fakultas: '',
    prodi: '',
    beasiswa: '',
    periode: periodeAwal.aktif,
    semesterPeriode: '',
  }));
  const [manualError, setManualError] = useState('');

  const [uploadBeasiswa, setUploadBeasiswa] = useState<string>('');
  const [uploadPeriode, setUploadPeriode] = useState<string>(periodeAwal.aktif);
  const [uploadSemesterPeriode, setUploadSemesterPeriode] = useState<SemesterPeriode | ''>('');
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [parsedUploadRows, setParsedUploadRows] = useState<ParsedExcelRow[]>([]);
  const [uploadError, setUploadError] = useState<string>('');

  const [activeModal, setActiveModal] = useState<
    'edit' | 'konfirmasi-baru' | 'daftar-baru' | 'hapus' | 'bulk-status' | 'bulk-delete' | null
  >(null);

  const [editError, setEditError] = useState('');
  const [daftarBaruError, setDaftarBaruError] = useState('');

  const [formData, setFormData] = useState<{
    nim: string;
    nama: string;
    semester: string;
    fakultas: string;
    prodi: string;
    beasiswa: string;
    status: StatusPenerimaBaru;
    periode: string;
    semesterPeriode: SemesterPeriode | '';
  }>({
    nim: '',
    nama: '',
    semester: '6',
    fakultas: 'TEKNIK',
    prodi: 'Informatika',
    beasiswa: 'KIP Kuliah',
    status: 'Penerima',
    periode: periodeAwal.aktif,
    semesterPeriode: 'Tahunan',
  });

  const [filterState, setFilterState] = useState(() => ({
    ...filterKosong,
    beasiswa: normalisasiFilterBeasiswa(stateNavigasi?.beasiswa),
    semesterPeriode: (stateNavigasi?.semesterPeriode || '') as SemesterPeriode | '',
  }));

  useEffect(() => {
    if (!stateNavigasi) return;

    const programTerpilih = normalisasiFilterBeasiswa(stateNavigasi.beasiswa);
    const periodeTerpilih = stateNavigasi.periode
      ? normalisasiTahunPeriode(stateNavigasi.periode)
      : '';

    setFilterState((prev) => ({
      ...prev,
      beasiswa: programTerpilih,
      semesterPeriode: stateNavigasi.semesterPeriode ?? prev.semesterPeriode,
    }));

    if (periodeTerpilih) {
      userPickedPeriodeRef.current = true;
      setDaftarPeriodeMaster((prev) =>
        prev.includes(periodeTerpilih) ? prev : [...prev, periodeTerpilih]
      );
      setPeriode(periodeTerpilih);
    }

    setCurrentPage(1);
  }, [stateNavigasi]);

  useEffect(() => {
    setSelectedIds([]);
  }, [
    periode,
    search,
    filterState.beasiswa,
    filterState.semesterPeriode,
    filterState.fakultas,
    filterState.prodi,
    filterState.statusMahasiswa,
  ]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  const [dataMahasiswa, setDataMahasiswa] = useState<MahasiswaPenerima[]>([]);
  const [arsipRiwayat, setArsipRiwayat] = useState<ScholarshipHistoryItem[]>([]);
  const [riwayatSeleksiCalon, setRiwayatSeleksiCalon] = useState<ScholarshipApplicant[]>([]);
  const [isLoadingRiwayat, setIsLoadingRiwayat] = useState(false);
  const [riwayatError, setRiwayatError] = useState('');

  const handleSessionExpired = useCallback(() => {
    if (hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    endSession();
    window.location.href = '/biro/login';
  }, []);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('biro');
    setDaftarPeriodeMaster(daftar);
    setPeriode((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
    setLapPeriode((prev) => (prev && daftar.includes(prev) ? prev : aktif));
    setUploadPeriode((prev) => (prev && daftar.includes(prev) ? prev : aktif));
    setManualForm((prev) =>
      prev.periode && daftar.includes(prev.periode) ? prev : { ...prev, periode: aktif }
    );
  }, []);

  const muatPenerima = useCallback(
    async (opsi?: { force?: boolean }) => {
      if (hasRedirectedRef.current) return;
      if (
        !opsi?.force &&
        lastFetchAtRef.current > 0 &&
        Date.now() - lastFetchAtRef.current < FOCUS_REFRESH_COOLDOWN_MS
      ) {
        return;
      }

      try {
        if (!hasMigratedRef.current) {
          hasMigratedRef.current = true;
          await migrateLegacyScholarshipData();
        }
        const [hasilPeriode, rows] = await Promise.all([
          fetchPeriodeDariServer('biro').catch((err) => {
            console.error('Gagal memuat daftar periode akademik:', err);
            return null;
          }),
          listScholarshipRecipients(),
        ]);
        if (hasilPeriode) {
          terapkanPeriodeDariCache();
        }
        lastFetchAtRef.current = Date.now();
        const cleaned = bersihkanDummyDanDuplikat(rows);
        setDataMahasiswa(cleaned);
        const activeSet = new Set(cleaned.filter((m) => m.status === 'Penerima').map((m) => m.id));
        setSelectedIds((prev) => prev.filter((id) => activeSet.has(id)));
      } catch (error) {
        if (isAuthExpiredError(error)) {
          handleSessionExpired();
          return;
        }
        console.error('Gagal memuat penerima beasiswa dari Supabase:', error);
      }
    },
    [handleSessionExpired, terapkanPeriodeDariCache]
  );

  useEffect(() => {
    void muatPenerima({ force: true });
    const refreshFromFocus = () => {
      if (isBatchBusyRef.current) return;
      void muatPenerima();
    };
    const refreshFromEvent = () => {
      if (isBatchBusyRef.current) return;
      void muatPenerima({ force: true });
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('focus', refreshFromFocus);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, refreshFromEvent);
    window.addEventListener('storage', terapkanPeriodeDariCache);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('focus', refreshFromFocus);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, refreshFromEvent);
      window.removeEventListener('storage', terapkanPeriodeDariCache);
    };
  }, [muatPenerima, terapkanPeriodeDariCache]);

  useEffect(() => {
    if (!isDetailOpen || !selectedMhs) {
      setArsipRiwayat([]);
      setRiwayatSeleksiCalon([]);
      setRiwayatError('');
      setIsLoadingRiwayat(false);
      return;
    }

    let aktif = true;
    const nimTarget = selectedMhs.nim.trim();
    setArsipRiwayat([]);
    setRiwayatSeleksiCalon([]);
    setRiwayatError('');
    setIsLoadingRiwayat(true);

    Promise.all([
      listScholarshipHistory(nimTarget),
      listScholarshipApplicants(undefined, undefined, nimTarget),
    ])
      .then(([history, applicants]) => {
        if (!aktif) return;
        setArsipRiwayat(history);
        setRiwayatSeleksiCalon(
          applicants.filter((item) => item.nim.trim().toLowerCase() === nimTarget.toLowerCase())
        );
      })
      .catch((error) => {
        if (!aktif) return;
        console.error('Gagal memuat riwayat penerima beasiswa:', error);
        setRiwayatError('Gagal memuat riwayat beasiswa untuk NIM ini.');
      })
      .finally(() => {
        if (aktif) setIsLoadingRiwayat(false);
      });

    return () => {
      aktif = false;
    };
  }, [isDetailOpen, selectedMhs]);

  const opsiPeriodeTersedia = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(daftarPeriodeMaster, [
        periode,
        lapPeriode,
        uploadPeriode,
        manualForm.periode,
        formData.periode,
        ...dataMahasiswa.map((item) => item.periode),
      ]),
    [
      daftarPeriodeMaster,
      periode,
      lapPeriode,
      uploadPeriode,
      manualForm.periode,
      formData.periode,
      dataMahasiswa,
    ]
  );

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleOpenTambahData = (tabAwal: TabTambahData = 'manual') => {
    setTabTambah(tabAwal);
    setManualForm({
      nim: '',
      nama: '',
      semester: '',
      fakultas: '',
      prodi: '',
      beasiswa: '',
      periode,
      semesterPeriode: '',
    });
    setManualError('');
    setUploadBeasiswa('');
    setUploadPeriode(periode);
    setUploadSemesterPeriode('');
    setUploadError('');
    setUploadFileName('');
    setParsedUploadRows([]);
    resetFileInput();
    setIsTambahOpen(true);
  };

  const handleTutupTambahData = () => {
    if (isSubmittingTambah) return;
    setIsTambahOpen(false);
  };

  // Data laporan PDF & Excel hanya mengikuti pilihan di modal
  const dataLaporanTerfilter = useMemo(() => {
    const periodeTarget = normalisasiTahunPeriode(lapPeriode);
    const beasiswaTarget = normalisasiFilterBeasiswa(lapBeasiswa);

    const hasil = bersihkanDummyDanDuplikat(
      dataMahasiswa.filter((item) => {
        const statusNorm = normalisasiStatusPenerima(item.status);
        const cocokPeriode = normalisasiTahunPeriode(item.periode) === periodeTarget;
        const cocokBeasiswa =
          !beasiswaTarget || normalisasiFilterBeasiswa(item.beasiswa) === beasiswaTarget;
        const cocokSemPeriode =
          !beasiswaTarget || isKebanksentralan(beasiswaTarget)
            ? !lapSemester || item.semesterPeriode === lapSemester
            : item.semesterPeriode === 'Tahunan';
        let cocokStatus = true;
        if (lapStatus === 'SelesaiDanDiberhentikan') {
          cocokStatus = statusNorm === 'Selesai' || statusNorm === 'Diberhentikan';
        } else if (lapStatus) {
          cocokStatus = statusNorm === lapStatus;
        }
        return cocokPeriode && cocokBeasiswa && cocokSemPeriode && cocokStatus;
      })
    );

    return [...hasil].sort((a, b) => {
      const bandingBeasiswa = normalisasiFilterBeasiswa(a.beasiswa).localeCompare(
        normalisasiFilterBeasiswa(b.beasiswa),
        'id'
      );
      if (bandingBeasiswa !== 0) return bandingBeasiswa;

      const bandingBatch = a.semesterPeriode.localeCompare(b.semesterPeriode, 'id');
      if (bandingBatch !== 0) return bandingBatch;

      return a.nim.localeCompare(b.nim, 'id', { numeric: true });
    });
  }, [dataMahasiswa, lapPeriode, lapBeasiswa, lapSemester, lapStatus]);

  const ringkasanLaporan = useMemo(() => {
    let penerima = 0;
    let selesai = 0;
    let diberhentikan = 0;
    for (const item of dataLaporanTerfilter) {
      const s = normalisasiStatusPenerima(item.status);
      if (s === 'Selesai') selesai += 1;
      else if (s === 'Diberhentikan') diberhentikan += 1;
      else penerima += 1;
    }
    return { penerima, selesai, diberhentikan };
  }, [dataLaporanTerfilter]);

  const metaLaporan = () => {
    const labelBeasiswa = lapBeasiswa || 'Semua Beasiswa';
    const periodeLabel = normalisasiTahunPeriode(lapPeriode);
    const semPeriodeLabel =
      lapBeasiswa && !isKebanksentralan(lapBeasiswa) ? 'Tahunan' : lapSemester || 'Semua Batch';
    const statusLabel = labelStatusLaporan(lapStatus);
    return { labelBeasiswa, periodeLabel, semPeriodeLabel, statusLabel };
  };

  const bukaModalLaporan = (jenis: 'pdf' | 'excel') => {
    const beasiswaAwal = normalisasiFilterBeasiswa(filterState.beasiswa);
    const semAwal: SemesterPeriode | '' = !beasiswaAwal
      ? filterState.semesterPeriode || ''
      : isKebanksentralan(beasiswaAwal)
      ? filterState.semesterPeriode === 'Ganjil' || filterState.semesterPeriode === 'Genap'
        ? filterState.semesterPeriode
        : ''
      : 'Tahunan';

    setLapBeasiswa(beasiswaAwal);
    setLapPeriode(periode);
    setLapSemester(semAwal);
    setLapStatus((filterState.statusMahasiswa as FilterStatusLaporan) || '');
    setLapError('');
    if (jenis === 'pdf') setIsPdfOpen(true);
    else setIsExcelOpen(true);
  };

  const tutupModalLaporan = (jenis: 'pdf' | 'excel') => {
    if (isExporting) return;
    if (jenis === 'pdf') setIsPdfOpen(false);
    else setIsExcelOpen(false);
  };

  const handleUnduhExcel = (e: React.FormEvent) => {
    e.preventDefault();
    setLapError('');

    if (dataLaporanTerfilter.length === 0) {
      setLapError('Tidak ada data penerima yang cocok dengan filter yang dipilih.');
      return;
    }

    setIsExporting(true);
    try {
      const { labelBeasiswa, periodeLabel, semPeriodeLabel, statusLabel } = metaLaporan();

      const rows = dataLaporanTerfilter.map((item, idx) => ({
        No: idx + 1,
        NIM: String(item.nim),
        'Nama Lengkap': item.nama,
        Semester: item.semester,
        Fakultas: item.fakultas,
        'Program Studi': item.prodi,
        Beasiswa: item.beasiswa,
        Status: normalisasiStatusPenerima(item.status),
        Periode: periodeLabel,
        'Semester Periode': item.semesterPeriode,
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet['!cols'] = [
        { wch: 5 }, { wch: 16 }, { wch: 28 }, { wch: 10 },
        { wch: 22 }, { wch: 26 }, { wch: 22 }, { wch: 18 },
        { wch: 16 }, { wch: 20 },
      ];

      // NIM disimpan sebagai teks agar digit panjang tetap utuh
      for (let row = 2; row <= rows.length + 1; row += 1) {
        const cell = worksheet[`B${row}`];
        if (cell) {
          cell.t = 's';
          cell.z = '@';
        }
      }

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');

      const namaFile = `Data_Penerima_${buatSlugNamaFile(labelBeasiswa)}_${periodeLabel.replace(
        /\//g,
        '-'
      )}_${buatSlugNamaFile(semPeriodeLabel)}_${buatSlugNamaFile(statusLabel)}.xlsx`;
      XLSX.writeFile(workbook, namaFile);

      setIsExcelOpen(false);
      setPesanSukses(
        `File Excel berhasil diunduh: ${namaFile} (${dataLaporanTerfilter.length} data penerimaan).`
      );
    } catch (error) {
      setLapError(
        error instanceof Error ? `Gagal membuat file Excel: ${error.message}` : 'Gagal membuat file Excel.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleUnduhPdf = (e: React.FormEvent) => {
    e.preventDefault();
    setLapError('');

    if (dataLaporanTerfilter.length === 0) {
      setLapError('Tidak ada data penerima yang cocok dengan filter yang dipilih.');
      return;
    }

    setIsExporting(true);
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 12;
      const contentWidth = pageWidth - marginX * 2;

      const { labelBeasiswa, periodeLabel, semPeriodeLabel, statusLabel } = metaLaporan();
      const tanggalUnduh = formatTanggalIndonesia(new Date());

      doc.setFillColor(11, 30, 54);
      doc.rect(marginX, 10, contentWidth, 1.6, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('BIRO KEMAHASISWAAN - UNIVERSITAS KATOLIK DE LA SALLE MANADO', marginX, 16.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(11, 30, 54);
      doc.text('LAPORAN DATA PENERIMA BEASISWA', marginX, 22.5);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.rect(marginX, 26.5, contentWidth, 16, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('Program Beasiswa:', marginX + 4, 32.5);
      doc.text('Status Keterangan:', marginX + 4, 38.5);
      doc.text('Periode (TA):', 115, 32.5);
      doc.text('Tanggal Unduh:', 115, 38.5);
      doc.text('Semester Periode:', 205, 32.5);
      doc.text('Total Data:', 205, 38.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(bersihkanTeksPdf(labelBeasiswa), marginX + 35, 32.5, { maxWidth: 64 });
      doc.text(bersihkanTeksPdf(statusLabel), marginX + 35, 38.5, { maxWidth: 64 });
      doc.text(bersihkanTeksPdf(periodeLabel), 141, 32.5, { maxWidth: 59 });
      doc.text(bersihkanTeksPdf(tanggalUnduh), 141, 38.5, { maxWidth: 59 });
      doc.text(bersihkanTeksPdf(semPeriodeLabel), 235, 32.5, { maxWidth: 46 });
      doc.text(`${dataLaporanTerfilter.length} Penerimaan`, 235, 38.5, { maxWidth: 46 });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Rincian Status: Penerima: ${ringkasanLaporan.penerima}  |  Selesai: ${ringkasanLaporan.selesai}  |  Diberhentikan: ${ringkasanLaporan.diberhentikan}`,
        marginX,
        46
      );

      const bodyRows = dataLaporanTerfilter.map((item, idx) => {
        const semesterStr =
          item.semester !== null &&
          item.semester !== undefined &&
          String(item.semester).trim() !== '' &&
          Number(item.semester) > 0
            ? String(item.semester)
            : '-';
        return [
          String(idx + 1),
          bersihkanTeksPdf(item.nim),
          bersihkanTeksPdf(item.nama),
          semesterStr,
          bersihkanTeksPdf(item.fakultas),
          bersihkanTeksPdf(item.prodi),
          bersihkanTeksPdf(item.beasiswa),
          bersihkanTeksPdf(item.semesterPeriode),
          bersihkanTeksPdf(normalisasiStatusPenerima(item.status)),
        ];
      });

      autoTable(doc, {
        startY: 49.5,
        margin: { top: 20, right: marginX, bottom: 16, left: marginX },
        head: [
          [
            'NO',
            'NIM',
            'NAMA LENGKAP',
            'SEMESTER',
            'FAKULTAS',
            'PROGRAM STUDI',
            'BEASISWA',
            'PERIODE SMT',
            'KETERANGAN',
          ],
        ],
        body: bodyRows,
        theme: 'grid',
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        tableWidth: contentWidth,
        styles: {
          font: 'helvetica',
          fontSize: 8,
          textColor: [30, 41, 59],
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          cellPadding: { top: 2.6, right: 2, bottom: 2.6, left: 2 },
          valign: 'middle',
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [11, 30, 54],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
          valign: 'middle',
          cellPadding: { top: 3, right: 2, bottom: 3, left: 2 },
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 11, halign: 'center' },
          1: { cellWidth: 26, halign: 'center' },
          2: { cellWidth: 54, halign: 'left' },
          3: { cellWidth: 19, halign: 'center' },
          4: { cellWidth: 36, halign: 'left' },
          5: { cellWidth: 42, halign: 'left' },
          6: { cellWidth: 33, halign: 'left' },
          7: { cellWidth: 24, halign: 'center' },
          8: { cellWidth: 28, halign: 'center' },
        },
        didParseCell: (hookData) => {
          if (hookData.section === 'body' && hookData.column.index === 8) {
            const nilaiStatus = String(hookData.cell.raw || '');
            hookData.cell.styles.fontStyle = 'bold';
            if (nilaiStatus === 'Penerima') {
              hookData.cell.styles.textColor = [4, 120, 87];
              hookData.cell.styles.fillColor = [236, 253, 245];
            } else if (nilaiStatus === 'Selesai') {
              hookData.cell.styles.textColor = [29, 78, 216];
              hookData.cell.styles.fillColor = [239, 246, 255];
            } else if (nilaiStatus === 'Diberhentikan') {
              hookData.cell.styles.textColor = [190, 18, 60];
              hookData.cell.styles.fillColor = [255, 241, 242];
            }
          }
        },
      });

      const totalHalaman = doc.getNumberOfPages();
      for (let hal = 1; hal <= totalHalaman; hal += 1) {
        doc.setPage(hal);
        if (hal > 1) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(100, 116, 139);
          doc.text(
            bersihkanTeksPdf(`SI-BEO | Data Penerima Beasiswa - ${labelBeasiswa} (${periodeLabel})`),
            marginX,
            12,
            { maxWidth: contentWidth }
          );
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.25);
          doc.line(marginX, 15, pageWidth - marginX, 15);
        }

        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          'SI-BEO - Biro Kemahasiswaan Universitas Katolik De La Salle Manado',
          marginX,
          pageHeight - 7.5
        );
        doc.text(`Halaman ${hal} dari ${totalHalaman}`, pageWidth - marginX, pageHeight - 7.5, {
          align: 'right',
        });
      }

      const namaFile = `Data_Penerima_${buatSlugNamaFile(labelBeasiswa)}_${periodeLabel.replace(
        /\//g,
        '-'
      )}_${buatSlugNamaFile(semPeriodeLabel)}_${buatSlugNamaFile(statusLabel)}.pdf`;

      doc.save(namaFile);

      setIsPdfOpen(false);
      setPesanSukses(
        `File PDF berhasil diunduh: ${namaFile} (${dataLaporanTerfilter.length} data penerimaan).`
      );
    } catch (error) {
      setLapError(
        error instanceof Error
          ? `Gagal membuat file PDF: ${error.message}`
          : 'Gagal membuat file PDF. Pastikan library jspdf dan jspdf-autotable telah terpasang.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleUnduhTemplateExcel = () => {
    const headerTemplate: (string | number)[][] = [
      ['NIM', 'Nama Lengkap', 'Semester', 'Fakultas', 'Program Studi'],
      ['24013099', 'Contoh Mahasiswa (hapus baris ini)', 4, 'TEKNIK', 'Informatika'],
    ];
    const wsData = XLSX.utils.aoa_to_sheet(headerTemplate);
    wsData['!cols'] = [{ wch: 16 }, { wch: 36 }, { wch: 12 }, { wch: 22 }, { wch: 28 }];

    if (wsData['A2']) {
      wsData['A2'].t = 's';
      wsData['A2'].z = '@';
    }

    const barisPanduan: (string | number)[][] = [
      ['PANDUAN PENGISIAN TEMPLATE DATA PENERIMA SI-BEO'],
      ['1. Jangan ubah nama header pada sheet "Data Penerima" (baris 1).'],
      ['2. Hapus baris contoh (baris 2) sebelum menyimpan dan mengunggah file.'],
      ['3. Format kolom NIM sebagai teks agar tidak berubah menjadi notasi ilmiah.'],
      ['4. Program Beasiswa, Periode, Semester Periode, dan Keterangan (Penerima) dipilih di aplikasi.'],
      ['5. Untuk Kebanksentralan wajib pilih Ganjil/Genap. KIP Kuliah & VDMI otomatis Tahunan.'],
      ['6. Kolom tambahan di luar 5 kolom utama akan diabaikan otomatis.'],
      ['7. Gunakan penulisan Fakultas & Program Studi sesuai daftar berikut:'],
      [],
      ['FAKULTAS', 'PROGRAM STUDI'],
    ];

    Object.entries(prodiMapping).forEach(([fakultas, daftarProdi]) => {
      daftarProdi.forEach((prodi) => {
        barisPanduan.push([fakultas, prodi]);
      });
    });

    const wsPanduan = XLSX.utils.aoa_to_sheet(barisPanduan);
    wsPanduan['!cols'] = [{ wch: 28 }, { wch: 32 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsData, 'Data Penerima');
    XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan');
    XLSX.writeFile(wb, 'Template_Data_Penerima_SIBEO.xlsx');
  };

  const handleFileExcelChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    setParsedUploadRows([]);
    setUploadFileName('');

    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      const barisHeader = (
        XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' })[0] || []
      ).map((h) => bersihkanKeyHeader(String(h)));

      const headerHilang: string[] = [];
      if (!ALIAS_HEADER.nim.some((k) => barisHeader.includes(k))) headerHilang.push('NIM');
      if (!ALIAS_HEADER.nama.some((k) => barisHeader.includes(k))) headerHilang.push('Nama Lengkap');
      if (!ALIAS_HEADER.semester.some((k) => barisHeader.includes(k))) headerHilang.push('Semester');
      if (!ALIAS_HEADER.fakultas.some((k) => barisHeader.includes(k))) headerHilang.push('Fakultas');
      if (!ALIAS_HEADER.prodi.some((k) => barisHeader.includes(k))) headerHilang.push('Program Studi');

      if (headerHilang.length > 0) {
        setUploadError(
          `Kolom wajib tidak ditemukan: ${headerHilang.join(', ')}. Gunakan tombol "Unduh Template" untuk menyesuaikan format.`
        );
        resetFileInput();
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
        raw: false,
      });

      const parsed: ParsedExcelRow[] = [];
      rawRows.forEach((row, index) => {
        const nim = ambilNilaiKolom(row, ALIAS_HEADER.nim).replace(/\s+/g, '');
        const nama = ambilNilaiKolom(row, ALIAS_HEADER.nama).replace(/\s+/g, ' ').trim();
        const rawSemester = ambilNilaiKolom(row, ALIAS_HEADER.semester);
        const rawFakultas = ambilNilaiKolom(row, ALIAS_HEADER.fakultas);
        const rawProdi = ambilNilaiKolom(row, ALIAS_HEADER.prodi);

        if (!nim && !nama && !rawSemester && !rawFakultas && !rawProdi) return;

        const masalahDasar: string[] = [];
        if (!nim) masalahDasar.push('NIM kosong');
        else if (!/^\d+$/.test(nim)) {
          masalahDasar.push('NIM harus berupa angka murni (format kolom sebagai teks di Excel)');
        }

        if (!nama) masalahDasar.push('Nama kosong');
        else if (nama.toLowerCase().includes('contoh mahasiswa')) {
          masalahDasar.push('Baris contoh template — hapus sebelum impor');
        }

        const semester = normalisasiSemester(rawSemester);
        if (semester === null) {
          masalahDasar.push(rawSemester ? `Semester "${rawSemester}" tidak valid (1–8)` : 'Semester kosong');
        }

        const fakultas = normalisasiNamaFakultas(rawFakultas);
        if (!fakultas) {
          masalahDasar.push(rawFakultas ? `Fakultas "${rawFakultas}" tidak dikenali` : 'Fakultas kosong');
        }

        const prodi = normalisasiNamaProdi(rawProdi, fakultas);
        if (!prodi) {
          masalahDasar.push(
            rawProdi
              ? fakultas
                ? `Prodi "${rawProdi}" tidak sesuai fakultas ${fakultas}`
                : `Prodi "${rawProdi}" tidak dikenali`
              : 'Program Studi kosong'
          );
        }

        parsed.push({
          barisExcel: index + 2,
          nim,
          nama,
          semester,
          fakultas,
          prodi,
          rawSemester,
          rawFakultas,
          rawProdi,
          masalahDasar,
        });
      });

      if (parsed.length === 0) {
        setUploadError('File tidak berisi baris data mahasiswa. Pastikan data diisi mulai baris ke-2.');
        resetFileInput();
        return;
      }

      setUploadFileName(file.name);
      setParsedUploadRows(parsed);
    } catch {
      setUploadError('Gagal membaca file Excel. Pastikan format file .xlsx, .xls, atau .csv valid.');
      resetFileInput();
    }
  };

  const uploadSemesterPeriodeValid = Boolean(
    uploadBeasiswa &&
      (!isKebanksentralan(uploadBeasiswa) ||
        uploadSemesterPeriode === 'Ganjil' ||
        uploadSemesterPeriode === 'Genap')
  );

  const evaluasiUploadRows: EvaluatedExcelRow[] = useMemo(() => {
    const periodeKey = normalisasiTahunPeriode(uploadPeriode || periode);
    const beasiswaNorm = normalisasiFilterBeasiswa(uploadBeasiswa).toLowerCase();
    const semPeriodeEfektif = !uploadBeasiswa
      ? ''
      : isKebanksentralan(uploadBeasiswa)
      ? uploadSemesterPeriode
      : 'Tahunan';

    const kunciTersimpan = new Set(
      dataMahasiswa.map(
        (m) =>
          `${m.nim.toLowerCase()}|${normalisasiTahunPeriode(m.periode)}|${normalisasiFilterBeasiswa(m.beasiswa).toLowerCase()}|${m.semesterPeriode.toLowerCase()}`
      )
    );

    const nimDiDalamFile = new Set<string>();

    return parsedUploadRows.map((row) => {
      if (row.masalahDasar.length > 0) {
        return { ...row, statusValidasi: 'invalid', pesanValidasi: row.masalahDasar.join('; ') };
      }

      const nimKey = row.nim.toLowerCase();
      if (nimDiDalamFile.has(nimKey)) {
        return { ...row, statusValidasi: 'duplikat', pesanValidasi: 'NIM ganda di dalam file Excel' };
      }
      nimDiDalamFile.add(nimKey);

      if (
        beasiswaNorm &&
        semPeriodeEfektif &&
        kunciTersimpan.has(`${nimKey}|${periodeKey}|${beasiswaNorm}|${semPeriodeEfektif.toLowerCase()}`)
      ) {
        return {
          ...row,
          statusValidasi: 'duplikat',
          pesanValidasi: `Sudah terdaftar di ${uploadBeasiswa} (${semPeriodeEfektif} · ${periodeKey})`,
        };
      }

      const aktifLain = cariKonflikAktif(dataMahasiswa, row.nim, periodeKey);
      if (aktifLain) {
        return {
          ...row,
          statusValidasi: 'invalid',
          pesanValidasi: `Aktif menerima ${aktifLain.beasiswa} (${aktifLain.semesterPeriode}) di ${periodeKey}`,
        };
      }

      return { ...row, statusValidasi: 'valid', pesanValidasi: 'Siap disimpan' };
    });
  }, [parsedUploadRows, uploadBeasiswa, uploadPeriode, uploadSemesterPeriode, periode, dataMahasiswa]);

  const barisValidSiapSimpan = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'valid'),
    [evaluasiUploadRows]
  );

  const jumlahDuplikatUpload = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'duplikat').length,
    [evaluasiUploadRows]
  );

  const jumlahInvalidUpload = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'invalid').length,
    [evaluasiUploadRows]
  );

  const peringatanNamaFile = useMemo(() => {
    const terdeteksi = deteksiBeasiswaDariNamaFile(uploadFileName);
    if (!terdeteksi || !uploadBeasiswa || terdeteksi === uploadBeasiswa) return '';
    return `Nama file mengarah ke "${terdeteksi}", sedangkan program yang dipilih "${uploadBeasiswa}". Pastikan pilihan program sudah benar sebelum menyimpan.`;
  }, [uploadFileName, uploadBeasiswa]);

  const handleSimpanManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');

    const nimBersih = manualForm.nim.trim().replace(/\s+/g, '');
    const namaBersih = manualForm.nama.trim().replace(/\s+/g, ' ');
    const semesterAngka = Number(manualForm.semester);
    const periodeDipilih = normalisasiTahunPeriode(manualForm.periode || periode);

    if (!manualForm.beasiswa) {
      setManualError('Pilih program beasiswa terlebih dahulu.');
      return;
    }

    let semPeriodeFinal: SemesterPeriode;
    if (isKebanksentralan(manualForm.beasiswa)) {
      if (manualForm.semesterPeriode !== 'Ganjil' && manualForm.semesterPeriode !== 'Genap') {
        setManualError('Pilih semester periode Ganjil atau Genap untuk Beasiswa Kebanksentralan.');
        return;
      }
      semPeriodeFinal = manualForm.semesterPeriode;
    } else {
      semPeriodeFinal = 'Tahunan';
    }

    if (!nimBersih) {
      setManualError('NIM wajib diisi.');
      return;
    }
    if (!namaBersih) {
      setManualError('Nama lengkap mahasiswa wajib diisi.');
      return;
    }
    if (!Number.isInteger(semesterAngka) || semesterAngka < 1 || semesterAngka > 8) {
      setManualError('Pilih semester antara 1 sampai 8.');
      return;
    }
    if (!manualForm.fakultas || !prodiMapping[manualForm.fakultas]) {
      setManualError('Pilih fakultas yang valid.');
      return;
    }
    if (!manualForm.prodi || !prodiMapping[manualForm.fakultas].includes(manualForm.prodi)) {
      setManualError('Pilih program studi sesuai fakultas.');
      return;
    }

    const sudahAda = dataMahasiswa.some(
      (item) =>
        item.nim.toLowerCase() === nimBersih.toLowerCase() &&
        normalisasiTahunPeriode(item.periode) === periodeDipilih &&
        normalisasiFilterBeasiswa(item.beasiswa) === normalisasiFilterBeasiswa(manualForm.beasiswa) &&
        item.semesterPeriode === semPeriodeFinal
    );
    if (sudahAda) {
      setManualError(
        `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar pada ${manualForm.beasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}.`
      );
      return;
    }

    const konflikLokal = cariKonflikAktif(dataMahasiswa, nimBersih, periodeDipilih);
    if (konflikLokal) {
      setManualError(formatPesanKonflikAktif(konflikLokal));
      return;
    }

    setIsSubmittingTambah(true);
    try {
      // Cek ulang dengan data terbaru dari server sebelum menyimpan
      const terbaru = bersihkanDummyDanDuplikat(await listScholarshipRecipients());
      setDataMahasiswa(terbaru);
      const konflikTerbaru = cariKonflikAktif(terbaru, nimBersih, periodeDipilih);
      if (konflikTerbaru) {
        setManualError(formatPesanKonflikAktif(konflikTerbaru));
        return;
      }

      await saveScholarshipRecipient({
        nim: nimBersih,
        nama: namaBersih,
        semester: semesterAngka,
        fakultas: manualForm.fakultas,
        prodi: manualForm.prodi,
        beasiswa: manualForm.beasiswa,
        status: 'Penerima',
        periode: periodeDipilih,
        semesterPeriode: semPeriodeFinal,
      });
      await muatPenerima({ force: true });
      setPeriode(periodeDipilih);
      setCurrentPage(1);
      setPesanSukses(
        `${namaBersih} (${nimBersih}) berhasil ditambahkan sebagai Penerima ${manualForm.beasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}.`
      );
      setIsTambahOpen(false);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setManualError(error instanceof Error ? error.message : 'Gagal menyimpan data mahasiswa ke server.');
    } finally {
      setIsSubmittingTambah(false);
    }
  };

  const handleSimpanUploadExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError('');

    if (!uploadBeasiswa) {
      setUploadError('Pilih program beasiswa tujuan terlebih dahulu.');
      return;
    }

    let semPeriodeFinal: SemesterPeriode;
    if (isKebanksentralan(uploadBeasiswa)) {
      if (uploadSemesterPeriode !== 'Ganjil' && uploadSemesterPeriode !== 'Genap') {
        setUploadError('Pilih semester periode Ganjil atau Genap untuk Beasiswa Kebanksentralan.');
        return;
      }
      semPeriodeFinal = uploadSemesterPeriode;
    } else {
      semPeriodeFinal = 'Tahunan';
    }

    if (parsedUploadRows.length === 0) {
      setUploadError('Pilih file Excel terlebih dahulu.');
      return;
    }
    if (barisValidSiapSimpan.length === 0) {
      setUploadError('Tidak ada baris data valid yang siap disimpan. Perbaiki file Excel Anda terlebih dahulu.');
      return;
    }

    const periodeDipilih = normalisasiTahunPeriode(uploadPeriode || periode);
    setIsSubmittingTambah(true);
    isBatchBusyRef.current = true;
    let authExpired = false;
    try {
      const terbaru = bersihkanDummyDanDuplikat(await listScholarshipRecipients());
      setDataMahasiswa(terbaru);
      const barisSiap = barisValidSiapSimpan.filter(
        (row) => !cariKonflikAktif(terbaru, row.nim, periodeDipilih)
      );
      const jumlahDiblokirAktif = barisValidSiapSimpan.length - barisSiap.length;

      if (barisSiap.length === 0) {
        setUploadError(
          'Seluruh baris valid tidak dapat disimpan karena mahasiswa masih aktif menerima beasiswa pada periode ini.'
        );
        return;
      }

      let berhasil = 0;
      const gagalList: PromiseRejectedResult[] = [];

      for (let i = 0; i < barisSiap.length; i += UPLOAD_CHUNK_SIZE) {
        const chunk = barisSiap.slice(i, i + UPLOAD_CHUNK_SIZE);
        const hasilChunk = await Promise.allSettled(
          chunk.map((row) =>
            saveScholarshipRecipient({
              nim: row.nim,
              nama: row.nama,
              semester: row.semester as number,
              fakultas: row.fakultas as string,
              prodi: row.prodi as string,
              beasiswa: uploadBeasiswa,
              status: 'Penerima',
              periode: periodeDipilih,
              semesterPeriode: semPeriodeFinal,
            })
          )
        );

        for (const r of hasilChunk) {
          if (r.status === 'fulfilled') {
            berhasil += 1;
          } else {
            if (isAuthExpiredError(r.reason)) {
              authExpired = true;
              handleSessionExpired();
              return;
            }
            gagalList.push(r);
          }
        }
      }

      const gagal = gagalList.length;

      if (gagal > 0 && berhasil === 0) {
        const alasanPertama = gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        setUploadError(
          alasanPertama || 'Seluruh data gagal disimpan ke server. Silakan periksa koneksi atau coba lagi.'
        );
        return;
      }

      setPeriode(periodeDipilih);
      setCurrentPage(1);

      const rincianSkip: string[] = [];
      if (jumlahDuplikatUpload > 0) rincianSkip.push(`${jumlahDuplikatUpload} duplikat dilewati`);
      if (jumlahDiblokirAktif > 0) rincianSkip.push(`${jumlahDiblokirAktif} masih penerima aktif dilewati`);
      if (jumlahInvalidUpload > 0) rincianSkip.push(`${jumlahInvalidUpload} baris tidak valid/konflik dilewati`);
      if (gagal > 0) {
        const alasanPertama = gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        rincianSkip.push(alasanPertama ? `${gagal} gagal disimpan (${alasanPertama})` : `${gagal} gagal disimpan`);
      }

      setPesanSukses(
        `${berhasil} mahasiswa berhasil diimpor sebagai Penerima ${uploadBeasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}${
          rincianSkip.length > 0 ? ` (${rincianSkip.join(', ')}).` : '.'
        }`
      );
      setIsTambahOpen(false);
      setUploadFileName('');
      setParsedUploadRows([]);
      setUploadSemesterPeriode('');
      resetFileInput();
    } catch (error) {
      if (isAuthExpiredError(error)) {
        authExpired = true;
        handleSessionExpired();
        return;
      }
      setUploadError(error instanceof Error ? error.message : 'Gagal menyimpan data Excel ke server.');
    } finally {
      isBatchBusyRef.current = false;
      if (!authExpired) {
        await muatPenerima({ force: true });
      }
      setIsSubmittingTambah(false);
    }
  };

  const handleOpenDetail = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (mhs: MahasiswaPenerima) => {
    if (mhs.status === 'Diberhentikan' || mhs.status === 'Selesai') return;
    setSelectedMhs(mhs);
    setEditError('');
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      beasiswa: mhs.beasiswa,
      status: normalisasiStatusPenerima(mhs.status),
      periode: normalisasiTahunPeriode(mhs.periode || periode),
      semesterPeriode: mhs.semesterPeriode,
    });
    setActiveModal('edit');
  };

  const handleOpenKonfirmasiDaftarBaru = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setActiveModal('konfirmasi-baru');
  };

  const handleOpenFormDaftarBaru = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setDaftarBaruError('');
    const semesterBerikutnya = Math.min(8, (Number(mhs.semester) || 1) + 1);
    const kandidatBeasiswa = normalisasiFilterBeasiswa(mhs.beasiswa);
    const defaultBeasiswa =
      kandidatBeasiswa === 'KIP Kuliah' || kandidatBeasiswa === 'VDMI' || kandidatBeasiswa === 'Kebanksentralan'
        ? kandidatBeasiswa
        : 'KIP Kuliah';
    const defaultSemPeriode: SemesterPeriode | '' = isKebanksentralan(defaultBeasiswa)
      ? mhs.semesterPeriode === 'Ganjil'
        ? 'Genap'
        : ''
      : 'Tahunan';
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(semesterBerikutnya),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      beasiswa: defaultBeasiswa,
      status: 'Penerima',
      periode: normalisasiTahunPeriode(mhs.periode || periode),
      semesterPeriode: defaultSemPeriode,
    });
    setActiveModal('daftar-baru');
  };

  const handleOpenHapus = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setActiveModal('hapus');
  };

  const handleOpenBulkModal = (target: BulkTargetStatus) => {
    if (selectedIds.length === 0) return;
    setBulkTargetStatus(target);
    setBulkError('');
    setActiveModal('bulk-status');
  };

  const handleOpenBulkDeleteModal = () => {
    if (selectedIds.length === 0) return;
    setBulkError('');
    setActiveModal('bulk-delete');
  };

  const handleKonfirmasiBulkStatus = async () => {
    if (selectedIds.length === 0 || isSubmittingBulk) return;
    setIsSubmittingBulk(true);
    setBulkError('');
    let authExpired = false;
    try {
      const hasil = await bulkUpdateRecipientStatus(selectedIds, bulkTargetStatus);
      await muatPenerima({ force: true });
      setSelectedIds([]);
      setActiveModal(null);
      setPesanSukses(
        `${hasil.updatedCount} mahasiswa berhasil ditandai ${bulkTargetStatus}${
          hasil.skippedCount > 0 ? ` (${hasil.skippedCount} dilewati karena sudah terkunci).` : '.'
        }`
      );
    } catch (error) {
      if (isAuthExpiredError(error)) {
        authExpired = true;
        handleSessionExpired();
        return;
      }
      setBulkError(error instanceof Error ? error.message : 'Gagal memperbarui status penerima secara massal.');
    } finally {
      if (!authExpired) {
        setIsSubmittingBulk(false);
      }
    }
  };

  const handleKonfirmasiBulkDelete = async () => {
    if (selectedIds.length === 0 || isSubmittingBulk) return;
    setIsSubmittingBulk(true);
    setBulkError('');
    let authExpired = false;
    try {
      const hasil = await bulkDeleteScholarshipRecipients(selectedIds);
      await muatPenerima({ force: true });
      setSelectedIds([]);
      setActiveModal(null);
      setPesanSukses(`${hasil.deletedCount} data penerima berhasil dihapus.`);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        authExpired = true;
        handleSessionExpired();
        return;
      }
      setBulkError(error instanceof Error ? error.message : 'Gagal menghapus data penerima secara massal.');
    } finally {
      if (!authExpired) {
        setIsSubmittingBulk(false);
      }
    }
  };

  const handleResetFilter = () => {
    setFilterState(filterKosong);
    setCurrentPage(1);
  };

  const ringkasanFilter = [
    filterState.beasiswa,
    filterState.semesterPeriode,
    filterState.fakultas,
    filterState.prodi,
    filterState.statusMahasiswa,
  ].filter(Boolean);

  const availableProdi = filterState.fakultas ? prodiMapping[filterState.fakultas] || [] : [];
  const availableProdiManual = manualForm.fakultas ? prodiMapping[manualForm.fakultas] || [] : [];

  const dataTerfilter = useMemo(
    () =>
      bersihkanDummyDanDuplikat(
        dataMahasiswa.filter((item) => {
          const statusNorm = normalisasiStatusPenerima(item.status);
          const cocokPeriode = normalisasiTahunPeriode(item.periode) === normalisasiTahunPeriode(periode);
          const cocokCari =
            item.nama.toLowerCase().includes(search.toLowerCase()) ||
            item.nim.toLowerCase().includes(search.toLowerCase());
          const cocokBeasiswa =
            !filterState.beasiswa ||
            normalisasiFilterBeasiswa(item.beasiswa) === normalisasiFilterBeasiswa(filterState.beasiswa);
          const cocokSemPeriode =
            !filterState.semesterPeriode || item.semesterPeriode === filterState.semesterPeriode;
          const cocokFakultas = !filterState.fakultas || item.fakultas === filterState.fakultas;
          const cocokProdi = !filterState.prodi || item.prodi === filterState.prodi;
          const cocokStatus = !filterState.statusMahasiswa || statusNorm === filterState.statusMahasiswa;
          return (
            cocokPeriode &&
            cocokCari &&
            cocokBeasiswa &&
            cocokSemPeriode &&
            cocokFakultas &&
            cocokProdi &&
            cocokStatus
          );
        })
      ),
    [dataMahasiswa, periode, search, filterState]
  );

  const dataAktifTerfilter = useMemo(
    () => dataTerfilter.filter((m) => m.status === 'Penerima'),
    [dataTerfilter]
  );

  const totalBarisTerfilter = dataTerfilter.length;
  const totalPages = Math.max(1, Math.ceil(totalBarisTerfilter / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const dataHalaman = useMemo(
    () => dataTerfilter.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE),
    [dataTerfilter, safePage]
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const activeIdsOnPage = useMemo(
    () => dataHalaman.filter((m) => m.status === 'Penerima').map((m) => m.id),
    [dataHalaman]
  );
  const selectedCountOnPage = useMemo(
    () => activeIdsOnPage.filter((id) => selectedIdSet.has(id)).length,
    [activeIdsOnPage, selectedIdSet]
  );
  const isAllPageSelected =
    activeIdsOnPage.length > 0 && selectedCountOnPage === activeIdsOnPage.length;
  const isSomePageSelected = selectedCountOnPage > 0 && !isAllPageSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = isSomePageSelected;
    }
  }, [isSomePageSelected]);

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllPage = () => {
    if (activeIdsOnPage.length === 0) return;
    if (isAllPageSelected) {
      const pageSet = new Set(activeIdsOnPage);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...activeIdsOnPage])));
    }
  };

  const handlePilihSemuaAktifTerfilter = () => {
    setSelectedIds(dataAktifTerfilter.map((m) => m.id));
  };

  const previewBulkRows = useMemo(
    () => dataMahasiswa.filter((m) => selectedIdSet.has(m.id)).slice(0, 5),
    [dataMahasiswa, selectedIdSet]
  );

  const riwayatTerpadu = useMemo(() => {
    if (!selectedMhs) return [];

    const buatKunciBatch = (beasiswa: string, periodeVal: string, semVal: string) =>
      `${normalisasiFilterBeasiswa(beasiswa).toLowerCase()}|${normalisasiTahunPeriode(
        periodeVal
      )}|${normalisasiSemesterPeriode(beasiswa, semVal).toLowerCase()}`;

    const urutanBatch = (sem: SemesterPeriode) => (sem === 'Genap' ? 2 : sem === 'Ganjil' ? 1 : 0);

    const tahunAwalPeriode = (p: string) => {
      const m = normalisasiTahunPeriode(p).match(/^(\d{4})/);
      return m ? Number(m[1]) : 0;
    };

    const nimTarget = selectedMhs.nim.trim().toLowerCase();
    const penerimaLain = bersihkanDummyDanDuplikat(dataMahasiswa).filter(
      (m) => m.nim.trim().toLowerCase() === nimTarget && m.id !== selectedMhs.id
    );

    const recipientIds = new Set<string>([selectedMhs.id, ...penerimaLain.map((r) => r.id)]);
    const linkedApplicantIds = new Set<string>(
      [selectedMhs.applicantId, ...penerimaLain.map((r) => r.applicantId)].filter(
        (val): val is string => Boolean(val)
      )
    );
    const recipientBatchKeys = new Set<string>([
      buatKunciBatch(selectedMhs.beasiswa, selectedMhs.periode, selectedMhs.semesterPeriode),
      ...penerimaLain.map((r) => buatKunciBatch(r.beasiswa, r.periode, r.semesterPeriode)),
    ]);
    const applicantIds = new Set<string>(riwayatSeleksiCalon.map((c) => c.id));

    const hasil: Array<{
      key: string;
      beasiswa: string;
      sumberLabel: string;
      periode: string;
      semesterPeriode: SemesterPeriode;
      semester: number | null;
      status: string;
      sortTime: number;
    }> = [];

    for (const r of penerimaLain) {
      hasil.push({
        key: `rec-${r.id}`,
        beasiswa: r.beasiswa,
        sumberLabel: 'Data Penerima',
        periode: normalisasiTahunPeriode(r.periode),
        semesterPeriode: r.semesterPeriode,
        semester: r.semester,
        status: r.status,
        sortTime: Date.parse(r.updatedAt || r.createdAt) || 0,
      });
    }

    for (const c of riwayatSeleksiCalon) {
      const periodeNorm = normalisasiTahunPeriode(c.periode);
      const semNorm = normalisasiSemesterPeriode(c.mendaftarBeasiswa, c.semesterPeriode);
      const batchKey = buatKunciBatch(c.mendaftarBeasiswa, periodeNorm, semNorm);

      if (linkedApplicantIds.has(c.id)) continue;
      if (c.status === 'Penerima' && recipientBatchKeys.has(batchKey)) continue;

      hasil.push({
        key: `app-${c.id}`,
        beasiswa: c.mendaftarBeasiswa || 'Beasiswa',
        sumberLabel: 'Pendaftaran',
        periode: periodeNorm,
        semesterPeriode: semNorm,
        semester: c.semester || null,
        status: c.status || 'Calon Penerima',
        sortTime: Date.parse(c.updatedAt || c.createdAt) || 0,
      });
    }

    const arsipKeys = new Set<string>();
    for (const a of arsipRiwayat) {
      if (a.nim.trim().toLowerCase() !== nimTarget) continue;

      const periodeNorm = normalisasiTahunPeriode(a.periode);
      const semNorm = normalisasiSemesterPeriode(a.beasiswa, a.semesterPeriode);
      const batchKey = buatKunciBatch(a.beasiswa, periodeNorm, semNorm);
      const dedupeKey = a.sourceId
        ? `${a.sumber}|${a.sourceId}|${a.status.toLowerCase()}`
        : `${a.sumber}|${batchKey}|${a.status.toLowerCase()}`;
      if (arsipKeys.has(dedupeKey)) continue;
      arsipKeys.add(dedupeKey);

      if (a.sourceId && a.sumber === 'Penerima' && recipientIds.has(a.sourceId)) continue;
      if (
        a.sourceId &&
        a.sumber === 'Calon Penerima' &&
        (linkedApplicantIds.has(a.sourceId) || applicantIds.has(a.sourceId))
      ) {
        continue;
      }
      if (a.sumber === 'Penerima' && recipientBatchKeys.has(batchKey)) continue;
      if (a.sumber === 'Calon Penerima' && a.status === 'Penerima' && recipientBatchKeys.has(batchKey)) {
        continue;
      }

      hasil.push({
        key: `his-${a.id}`,
        beasiswa: a.beasiswa,
        sumberLabel: `Arsip ${a.sumber}`,
        periode: periodeNorm,
        semesterPeriode: semNorm,
        semester: a.semester ?? null,
        status: a.status,
        sortTime: Date.parse(a.archivedAt) || 0,
      });
    }

    return hasil.sort((a, b) => {
      const diffTahun = tahunAwalPeriode(b.periode) - tahunAwalPeriode(a.periode);
      if (diffTahun !== 0) return diffTahun;
      const diffBatch = urutanBatch(b.semesterPeriode) - urutanBatch(a.semesterPeriode);
      if (diffBatch !== 0) return diffBatch;
      return b.sortTime - a.sortTime;
    });
  }, [selectedMhs, dataMahasiswa, riwayatSeleksiCalon, arsipRiwayat]);

  // Form filter laporan (dipakai bersama modal PDF dan Excel)
  const renderFormLaporan = () => (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Program Beasiswa</label>
          <div className="relative">
            <select
              value={lapBeasiswa}
              onChange={(e) => {
                const val = e.target.value;
                setLapBeasiswa(val);
                setLapSemester(!val ? '' : isKebanksentralan(val) ? '' : 'Tahunan');
                setLapError('');
              }}
              className={selectFieldClass}
            >
              <option value="">Semua Beasiswa</option>
              <option value="KIP Kuliah">KIP Kuliah</option>
              <option value="VDMI">VDMI</option>
              <option value="Kebanksentralan">Kebanksentralan</option>
            </select>
            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Periode (Tahun Akademik)</label>
          <div className="relative">
            <select
              value={lapPeriode}
              onChange={(e) => {
                setLapPeriode(e.target.value);
                setLapError('');
              }}
              className={selectFieldClass}
            >
              {opsiPeriodeTersedia.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Semester Periode</label>
          {lapBeasiswa && !isKebanksentralan(lapBeasiswa) ? (
            <div className="relative">
              <input
                type="text"
                value="Tahunan"
                disabled
                className={`${disabledFieldClass} pr-9`}
                title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan"
              />
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          ) : (
            <div className="relative">
              <select
                value={lapSemester}
                onChange={(e) => {
                  setLapSemester(e.target.value as SemesterPeriode | '');
                  setLapError('');
                }}
                className={selectFieldClass}
              >
                <option value="">Semua Batch</option>
                {!lapBeasiswa && <option value="Tahunan">Tahunan</option>}
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Status Keterangan</label>
          <div className="relative">
            <select
              value={lapStatus}
              onChange={(e) => {
                setLapStatus(e.target.value as FilterStatusLaporan);
                setLapError('');
              }}
              className={selectFieldClass}
            >
              <option value="">Semua Status</option>
              <option value="Penerima">Penerima</option>
              <option value="Selesai">Selesai</option>
              <option value="Diberhentikan">Diberhentikan</option>
              <option value="SelesaiDanDiberhentikan">Selesai &amp; Diberhentikan</option>
            </select>
            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-none bg-slate-50 border border-slate-300 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-700">Jumlah data siap diunduh:</span>
          <span className="font-bold text-[#0B1E36]">{dataLaporanTerfilter.length} Penerimaan</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="px-2.5 py-0.5 rounded-none bg-emerald-50 text-emerald-700 border border-emerald-300">
            Penerima: {ringkasanLaporan.penerima}
          </span>
          <span className="px-2.5 py-0.5 rounded-none bg-blue-50 text-blue-700 border border-blue-300">
            Selesai: {ringkasanLaporan.selesai}
          </span>
          <span className="px-2.5 py-0.5 rounded-none bg-rose-50 text-rose-700 border border-rose-300">
            Diberhentikan: {ringkasanLaporan.diberhentikan}
          </span>
        </div>
      </div>

      {dataLaporanTerfilter.length === 0 && (
        <div className="p-3 rounded-none bg-amber-50 border border-amber-400 text-amber-900 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Tidak ada data penerima yang sesuai dengan kombinasi filter ini. Ubah filter terlebih dahulu untuk mengunduh laporan.
          </span>
        </div>
      )}

      {lapError && (
        <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{lapError}</span>
        </div>
      )}
    </>
  );

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.99);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI (TETAP / STILL) */}
      <SidebarBiro currentMenu="beasiswa-penerima" onLogout={handleLogout} />

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter relative z-50 ${cardClass} border-l-4 border-l-[#0B1E36] bg-gradient-to-r from-[#0B1E36]/[0.03] via-white to-white px-5 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <span>Beasiswa</span>
              <span className="text-slate-300">/</span>
              <span className="text-[#0B1E36] font-semibold">Data Penerima</span>
            </nav>
            <h1 className="text-lg sm:text-[21px] font-bold text-[#0B1E36] tracking-[-0.02em] mt-0.5 leading-tight">
              Data Penerima
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Data mahasiswa penerima beasiswa, riwayat penerimaan, serta pengelolaan data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-[#0B1E36]/60 rounded-none px-3 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-[#0B1E36] shrink-0" />
              <label htmlFor="filter-periode-penerima" className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Periode:
              </label>
              <select
                id="filter-periode-penerima"
                value={periode}
                onChange={(e) => {
                  userPickedPeriodeRef.current = true;
                  setPeriode(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-[#0B1E36] outline-none cursor-pointer pr-1"
              >
                {opsiPeriodeTersedia.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-[#0B1E36]/60 rounded-none px-3 transition-colors">
              <label htmlFor="filter-beasiswa-penerima" className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Beasiswa:
              </label>
              <select
                id="filter-beasiswa-penerima"
                value={filterState.beasiswa}
                onChange={(e) => {
                  setFilterState({ ...filterState, beasiswa: e.target.value });
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-[#0B1E36] outline-none cursor-pointer pr-1"
              >
                <option value="">Semua Beasiswa</option>
                <option value="KIP Kuliah">KIP Kuliah</option>
                <option value="VDMI">VDMI</option>
                <option value="Kebanksentralan">Kebanksentralan</option>
              </select>
            </div>

            <div ref={downloadMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                disabled={dataMahasiswa.length === 0 || isExporting}
                aria-haspopup="menu"
                aria-expanded={isDownloadMenuOpen}
                title={dataMahasiswa.length === 0 ? 'Tidak ada data untuk diunduh' : 'Pilih format laporan yang akan diunduh'}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-800 disabled:text-slate-400 border border-slate-300 hover:border-[#0B1E36]/60 disabled:border-slate-300 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Membuat file...' : 'Unduh'}</span>
                <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${isDownloadMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDownloadMenuOpen && (
                <div
                  role="menu"
                  aria-label="Pilih format unduhan"
                  className="absolute left-0 lg:left-auto lg:right-0 mt-1.5 w-52 bg-white rounded-none border border-slate-300 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] py-1 z-[60]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      bukaModalLaporan('pdf');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5 border-b border-slate-200"
                  >
                    <span className="w-7 h-7 rounded-none bg-rose-50 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-900">Unduh PDF</span>
                      <span className="block text-[10px] text-slate-500">Dokumen siap cetak</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      bukaModalLaporan('excel');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-none bg-emerald-50 border border-emerald-300 text-emerald-700 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-900">Unduh Excel</span>
                      <span className="block text-[10px] text-slate-500">Spreadsheet (.xlsx)</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            <span className="hidden sm:block h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => handleOpenTambahData('manual')}
              className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none shadow-[0_2px_6px_rgba(11,30,54,0.22)] transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data</span>
            </button>
          </div>
        </header>

        {pesanSukses && (
          <div className="mb-5 rounded-none border border-emerald-400 border-l-4 border-l-emerald-700 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3 shrink-0">
            <span>{pesanSukses}</span>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              aria-label="Tutup pesan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Kartu Pencarian & Filter */}
        <div
          style={{ animationDelay: '70ms' }}
          className={`animate-card-enter ${cardClass} p-5 mb-6 shrink-0`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Cari Nama atau NIM Mahasiswa
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Masukkan nama atau NIM..."
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 rounded-none text-xs outline-none bg-slate-50/70 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-800 mb-1.5">Filter</label>
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="w-full px-4 py-2.5 border border-slate-300 hover:border-[#0B1E36]/60 rounded-none text-xs flex justify-between items-center gap-2 cursor-pointer bg-slate-50/70 hover:bg-slate-100/80 text-slate-700 transition-colors"
              >
                <span className="truncate font-medium">
                  {ringkasanFilter.length > 0 ? `Filter: ${ringkasanFilter.join(' · ')}` : 'Semua kriteria'}
                </span>
                <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* Bar Bulk Action Mahasiswa */}
        {selectedIds.length > 0 && (
          <div
            style={{ animationDelay: '105ms' }}
            className={`animate-card-enter ${cardClass} border-l-4 border-l-[#0B1E36] px-4 py-3 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0`}
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="min-w-[26px] h-[26px] px-2 rounded-none bg-[#0B1E36] text-white font-bold tabular-nums inline-flex items-center justify-center text-[11px] shrink-0">
                {selectedIds.length}
              </span>
              <span className="font-medium text-slate-700">mahasiswa dipilih untuk pembaruan status</span>
              {dataAktifTerfilter.length > selectedIds.length && (
                <button
                  type="button"
                  onClick={handlePilihSemuaAktifTerfilter}
                  className="underline text-[#1B5299] hover:text-[#0B1E36] font-semibold cursor-pointer"
                >
                  Pilih semua {dataAktifTerfilter.length} aktif hasil filter
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenBulkModal('Selesai')}
                className="px-4 py-1.5 rounded-none bg-emerald-700 hover:bg-emerald-800 border border-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tandai Selesai
              </button>
              <button
                type="button"
                onClick={() => handleOpenBulkModal('Diberhentikan')}
                className="px-4 py-1.5 rounded-none bg-rose-600 hover:bg-rose-700 border border-rose-600 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tandai Diberhentikan
              </button>
              <button
                type="button"
                onClick={handleOpenBulkDeleteModal}
                className="px-4 py-1.5 rounded-none bg-rose-800 hover:bg-rose-900 border border-rose-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Hapus Terpilih
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-4 py-1.5 rounded-none bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* Kartu Daftar Mahasiswa */}
        <section
          style={{ animationDelay: '140ms' }}
          className={`animate-card-enter ${cardClass} p-6 mb-20 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-4 mb-5 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-[#0B1E36] tracking-[-0.01em]">Daftar mahasiswa</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Menampilkan data mahasiswa penerima beasiswa</p>
            </div>
            <span className="text-xs bg-slate-50 border border-slate-300 text-slate-700 font-semibold px-3.5 py-1.5 rounded-none self-start sm:self-auto">
              Total Data:{' '}
              <span className="font-bold text-[#0B1E36]">{totalBarisTerfilter} Penerimaan</span>
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300 rounded-none">
            <table className="w-full border-collapse text-left text-xs whitespace-nowrap">
              <thead className="bg-[#0B1E36] text-white font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-3.5 py-3 w-10 text-center border-r border-[#1F3A5E]">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={isAllPageSelected}
                      disabled={activeIdsOnPage.length === 0}
                      onChange={handleToggleSelectAllPage}
                      aria-label="Pilih semua penerima aktif di halaman ini"
                      title={
                        activeIdsOnPage.length === 0
                          ? 'Tidak ada penerima aktif di halaman ini'
                          : 'Pilih semua penerima aktif di halaman ini'
                      }
                      className="w-4 h-4 rounded-none border border-slate-300 accent-[#1B5299] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed align-middle"
                    />
                  </th>
                  <th className="px-3.5 py-3 w-12 text-center border-r border-[#1F3A5E]">NO</th>
                  <th className="px-3.5 py-3 border-r border-[#1F3A5E]">NIM</th>
                  <th className="px-3.5 py-3 border-r border-[#1F3A5E]">NAMA LENGKAP</th>
                  <th className="px-3.5 py-3 text-center border-r border-[#1F3A5E]">SEMESTER</th>
                  <th className="px-3.5 py-3 border-r border-[#1F3A5E]">FAKULTAS</th>
                  <th className="px-3.5 py-3 border-r border-[#1F3A5E]">PROGRAM STUDI</th>
                  <th className="px-3.5 py-3 border-r border-[#1F3A5E]">BEASISWA</th>
                  <th className="px-3.5 py-3 text-center border-r border-[#1F3A5E]">KETERANGAN</th>
                  <th className="px-3.5 py-3 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody>
                {dataHalaman.length > 0 ? (
                  dataHalaman.map((item: MahasiswaPenerima, index: number) => {
                    const nomorUrut = (safePage - 1) * ITEMS_PER_PAGE + index + 1;
                    const terkunci = item.status === 'Diberhentikan' || item.status === 'Selesai';
                    const isSelected = selectedIdSet.has(item.id);
                    const isLastRow = index === dataHalaman.length - 1;
                    const cellBorder = `border-r border-slate-300 last:border-r-0 ${
                      isLastRow ? '' : 'border-b border-b-slate-300'
                    }`;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-blue-50/80 hover:bg-blue-100/70'
                            : 'odd:bg-white even:bg-slate-50/70 hover:bg-slate-100/90'
                        }`}
                      >
                        <td className={`px-3.5 py-3 text-center ${cellBorder}`}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={terkunci}
                            onChange={() => handleToggleSelectRow(item.id)}
                            aria-label={`Pilih ${item.nama}`}
                            title={terkunci ? `Data terkunci (${item.status})` : `Pilih ${item.nama}`}
                            className="w-4 h-4 rounded-none border border-slate-300 accent-[#0B1E36] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed align-middle"
                          />
                        </td>
                        <td className={`px-3.5 py-3 text-center text-slate-600 font-medium tabular-nums ${cellBorder}`}>
                          {nomorUrut}
                        </td>
                        <td className={`px-3.5 py-3 font-mono text-slate-800 font-semibold ${cellBorder}`}>
                          {item.nim}
                        </td>
                        <td className={`px-3.5 py-3 font-bold text-slate-900 ${cellBorder}`}>
                          {item.nama}
                        </td>
                        <td className={`px-3.5 py-3 text-center text-slate-700 font-medium tabular-nums ${cellBorder}`}>
                          {item.semester}
                        </td>
                        <td className={`px-3.5 py-3 text-slate-700 ${cellBorder}`}>{item.fakultas}</td>
                        <td className={`px-3.5 py-3 text-slate-700 ${cellBorder}`}>{item.prodi}</td>
                        <td className={`px-3.5 py-3 ${cellBorder}`}>
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-none text-[10px] font-semibold bg-white border border-slate-300 text-slate-800">
                              {item.beasiswa}
                            </span>
                            <span
                              className={`px-2.5 py-1 rounded-none text-[10px] font-semibold border ${classBadgeSemesterPeriode(
                                item.semesterPeriode
                              )}`}
                            >
                              {item.semesterPeriode}
                            </span>
                          </div>
                        </td>
                        <td className={`px-3.5 py-3 text-center ${cellBorder}`}>
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-none text-[10px] font-semibold ${classBadgeStatusPenerima(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className={`px-3.5 py-3 text-center ${cellBorder}`}>
                          <div className="flex justify-center items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(item)}
                              className="px-3 py-1.5 bg-white hover:bg-[#0B1E36] border border-slate-300 hover:border-[#0B1E36] text-slate-700 hover:text-white rounded-none font-semibold text-xs transition-colors cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarBaru(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-300 hover:border-amber-500 rounded-none transition-colors cursor-pointer"
                                title={`Data terkunci (${item.status}) · Klik untuk mendaftarkan beasiswa baru`}
                                aria-label="Data terkunci"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-[#0B1E36]/5 hover:bg-[#0B1E36] text-[#0B1E36] hover:text-amber-300 border border-[#0B1E36]/30 hover:border-[#0B1E36] rounded-none transition-colors cursor-pointer"
                                title="Edit"
                                aria-label="Edit"
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenHapus(item)}
                              className="w-8 h-8 inline-flex items-center justify-center bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-300 hover:border-rose-600 rounded-none transition-colors cursor-pointer"
                              title="Hapus"
                              aria-label="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={10} className="p-10 text-center bg-white">
                      <p className="text-xs font-semibold text-slate-600">Belum ada data penerima beasiswa</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Data mahasiswa penerima pada periode {periode} akan tampil di sini.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

   <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-5 pt-4 border-t border-slate-300 text-xs text-slate-600">
            <span className="font-medium">
              {totalBarisTerfilter > 0 ? (
                <>
                  Menampilkan{' '}
                  <span className="font-bold text-[#0B1E36]">
                    {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                    {Math.min(safePage * ITEMS_PER_PAGE, totalBarisTerfilter)}
                  </span>{' '}
                  dari <span className="font-bold text-[#0B1E36]">{totalBarisTerfilter}</span> data · TA{' '}
                  {periode}
                </>
              ) : (
                <>Menampilkan 0 data · TA {periode}</>
              )}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-white border border-slate-300 text-[#0B1E36] disabled:text-slate-400 text-xs font-semibold rounded-none inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                const isActive = pageNum === safePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-9 h-9 text-xs font-bold rounded-none border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-[#0B1E36]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-white border border-slate-300 text-[#0B1E36] disabled:text-slate-400 text-xs font-semibold rounded-none inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-4 border-t border-slate-300 text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
          <span>© 2026 SI-BEO · Satu Akses.</span>
          <span>Biro Kemahasiswaan · Universitas Katolik De La Salle Manado</span>
        </footer>
      </main>

      {/* MODAL UNDUH LAPORAN PDF */}
      {isPdfOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36]">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Unduh Laporan PDF</h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih program beasiswa, periode, dan status data yang akan diunduh
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => tutupModalLaporan('pdf')}
                disabled={isExporting}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUnduhPdf} className="p-6 space-y-4 text-xs">
              {renderFormLaporan()}

              <div className="flex justify-between items-center pt-4 border-t border-slate-300">
                <button
                  type="button"
                  onClick={() => tutupModalLaporan('pdf')}
                  disabled={isExporting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isExporting || dataLaporanTerfilter.length === 0}
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Menyiapkan PDF...' : `Unduh PDF (${dataLaporanTerfilter.length})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UNDUH LAPORAN EXCEL */}
      {isExcelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-emerald-700">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Unduh Laporan Excel</h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih program beasiswa, periode, dan status data yang akan diunduh
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => tutupModalLaporan('excel')}
                disabled={isExporting}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUnduhExcel} className="p-6 space-y-4 text-xs">
              {renderFormLaporan()}

              <div className="flex justify-between items-center pt-4 border-t border-slate-300">
                <button
                  type="button"
                  onClick={() => tutupModalLaporan('excel')}
                  disabled={isExporting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isExporting || dataLaporanTerfilter.length === 0}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 border border-emerald-700 text-white text-xs font-semibold rounded-none cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Menyiapkan Excel...' : `Unduh Excel (${dataLaporanTerfilter.length})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH DATA (INPUT MANUAL & UNGGAH EXCEL) */}
      {isTambahOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-2xl rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36] max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Tambah Data Penerima</h3>
                  <p className="text-[11px] text-slate-500">
                    Input mahasiswa satuan secara manual atau impor massal dari file Excel
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleTutupTambahData}
                disabled={isSubmittingTambah}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pt-4 shrink-0">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-none border border-slate-300">
                <button
                  type="button"
                  disabled={isSubmittingTambah}
                  onClick={() => {
                    setTabTambah('manual');
                    setManualError('');
                  }}
                  className={`py-2 px-3 rounded-none text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'manual'
                      ? 'bg-[#0B1E36] text-white border border-[#0B1E36]'
                      : 'text-slate-600 hover:text-[#0B1E36] border border-transparent'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Input Manual</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmittingTambah}
                  onClick={() => {
                    setTabTambah('excel');
                    setUploadError('');
                  }}
                  className={`py-2 px-3 rounded-none text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'excel'
                      ? 'bg-[#0B1E36] text-white border border-[#0B1E36]'
                      : 'text-slate-600 hover:text-[#0B1E36] border border-transparent'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Excel</span>
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {tabTambah === 'manual' ? (
                <form onSubmit={handleSimpanManual} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Program Beasiswa <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={manualForm.beasiswa}
                          onChange={(e) => {
                            const val = e.target.value;
                            setManualForm({
                              ...manualForm,
                              beasiswa: val,
                              semesterPeriode: !val ? '' : isKebanksentralan(val) ? '' : 'Tahunan',
                            });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">— Pilih Program —</option>
                          <option value="KIP Kuliah">KIP Kuliah</option>
                          <option value="VDMI">VDMI</option>
                          <option value="Kebanksentralan">Kebanksentralan</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Periode Penerimaan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={manualForm.periode}
                          onChange={(e) => {
                            setManualForm({ ...manualForm, periode: e.target.value });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          {opsiPeriodeTersedia.map((tahun) => (
                            <option key={tahun} value={tahun}>
                              {tahun}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Semester Periode <span className="text-rose-500">*</span>
                      </label>
                      {isKebanksentralan(manualForm.beasiswa) ? (
                        <div className="relative">
                          <select
                            value={manualForm.semesterPeriode}
                            onChange={(e) => {
                              setManualForm({
                                ...manualForm,
                                semesterPeriode: e.target.value as SemesterPeriode | '',
                              });
                              setManualError('');
                            }}
                            className={selectFieldClass}
                            required
                          >
                            <option value="">— Pilih Batch —</option>
                            <option value="Ganjil">Ganjil</option>
                            <option value="Genap">Genap</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      ) : (
                        <div className="relative">
                          <input
                            type="text"
                            value={manualForm.beasiswa ? 'Tahunan' : '—'}
                            disabled
                            className={`${disabledFieldClass} pr-9`}
                            title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan"
                          />
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Nama Lengkap <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={manualForm.nama}
                        onChange={(e) => {
                          setManualForm({ ...manualForm, nama: e.target.value });
                          setManualError('');
                        }}
                        placeholder="Masukkan nama lengkap mahasiswa"
                        className={inputFieldClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        NIM <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={manualForm.nim}
                        onChange={(e) => {
                          setManualForm({ ...manualForm, nim: e.target.value.replace(/\D/g, '') });
                          setManualError('');
                        }}
                        placeholder="Contoh: 24013011"
                        className={inputFieldClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Fakultas <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={manualForm.fakultas}
                          onChange={(e) => {
                            const fak = e.target.value;
                            setManualForm({ ...manualForm, fakultas: fak, prodi: '' });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">— Pilih Fakultas —</option>
                          {Object.keys(prodiMapping).map((f: string) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Program Studi <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={manualForm.prodi}
                          disabled={!manualForm.fakultas}
                          onChange={(e) => {
                            setManualForm({ ...manualForm, prodi: e.target.value });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">
                            {manualForm.fakultas ? '— Pilih Program Studi —' : 'Pilih fakultas terlebih dahulu'}
                          </option>
                          {availableProdiManual.map((p: string) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Semester <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={manualForm.semester}
                          onChange={(e) => {
                            setManualForm({ ...manualForm, semester: e.target.value });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">— Pilih Semester —</option>
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                            <option key={s} value={s}>
                              Semester {s}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Keterangan Awal</label>
                      <input type="text" value="Penerima" disabled className={disabledFieldClass} />
                    </div>
                  </div>

                  {manualError && (
                    <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{manualError}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-4 border-t border-slate-300">
                    <button
                      type="button"
                      onClick={handleTutupTambahData}
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-60"
                    >
                      {isSubmittingTambah ? 'Menyimpan...' : 'Simpan Penerima'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSimpanUploadExcel} className="space-y-4 text-xs">
                  <div className="p-3.5 rounded-none bg-slate-50 border border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0B1E36] text-[11px]">Format Baku Excel (5 Kolom)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Kolom lain otomatis diabaikan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUnduhTemplateExcel}
                      className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 hover:border-[#0B1E36]/60 text-slate-700 rounded-none text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Template</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Program Beasiswa <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadBeasiswa}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUploadBeasiswa(val);
                            setUploadSemesterPeriode(!val ? '' : isKebanksentralan(val) ? '' : 'Tahunan');
                            setUploadError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">— Pilih Program —</option>
                          <option value="KIP Kuliah">KIP Kuliah</option>
                          <option value="VDMI">VDMI</option>
                          <option value="Kebanksentralan">Kebanksentralan</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Periode Penerimaan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadPeriode}
                          onChange={(e) => setUploadPeriode(e.target.value)}
                          className={selectFieldClass}
                          required
                        >
                          {opsiPeriodeTersedia.map((tahun) => (
                            <option key={tahun} value={tahun}>
                              {tahun}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Semester Periode <span className="text-rose-500">*</span>
                      </label>
                      {isKebanksentralan(uploadBeasiswa) ? (
                        <div className="relative">
                          <select
                            value={uploadSemesterPeriode}
                            onChange={(e) => {
                              setUploadSemesterPeriode(e.target.value as SemesterPeriode | '');
                              setUploadError('');
                            }}
                            className={selectFieldClass}
                            required
                          >
                            <option value="">— Pilih Batch —</option>
                            <option value="Ganjil">Ganjil</option>
                            <option value="Genap">Genap</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      ) : (
                        <div className="relative">
                          <input
                            type="text"
                            value={uploadBeasiswa ? 'Tahunan' : '—'}
                            disabled
                            className={`${disabledFieldClass} pr-9`}
                            title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan"
                          />
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      File Excel (.xlsx, .xls, .csv) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileExcelChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-none bg-slate-50/70 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-none file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                      required={parsedUploadRows.length === 0}
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Semua baris valid otomatis dicatat sebagai <span className="font-semibold text-slate-700">Penerima</span>. Mahasiswa yang masih aktif di beasiswa lain pada periode yang sama akan ditandai tidak valid.
                    </p>
                  </div>

                  {peringatanNamaFile && (
                    <div className="p-3 rounded-none bg-amber-50 border border-amber-400 text-amber-900 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{peringatanNamaFile}</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {evaluasiUploadRows.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-none bg-slate-50 border border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="inline-flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="font-bold text-slate-800 truncate">{uploadFileName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                          <span className="px-2 py-0.5 rounded-none bg-emerald-50 text-emerald-700 border border-emerald-300">
                            {barisValidSiapSimpan.length} Valid
                          </span>
                          {jumlahDuplikatUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-none bg-amber-50 text-amber-800 border border-amber-300">
                              {jumlahDuplikatUpload} Duplikat
                            </span>
                          )}
                          {jumlahInvalidUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-none bg-rose-50 text-rose-700 border border-rose-300">
                              {jumlahInvalidUpload} Perlu Diperbaiki
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border border-slate-300 rounded-none overflow-hidden">
                        <div className="overflow-x-auto max-h-52 overflow-y-auto">
                          <table className="w-full border-separate border-spacing-0 text-left text-[11px] whitespace-nowrap">
                            <thead className="bg-[#0B1E36] text-white font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10">
                              <tr>
                                <th className="py-2.5 px-3 border-r border-[#1F3A5E] border-b border-b-[#0B1E36]">Baris</th>
                                <th className="py-2.5 px-3 border-r border-[#1F3A5E] border-b border-b-[#0B1E36]">NIM</th>
                                <th className="py-2.5 px-3 border-r border-[#1F3A5E] border-b border-b-[#0B1E36]">Nama</th>
                                <th className="py-2.5 px-3 text-center border-r border-[#1F3A5E] border-b border-b-[#0B1E36]">Smt</th>
                                <th className="py-2.5 px-3 border-r border-[#1F3A5E] border-b border-b-[#0B1E36]">Fakultas / Prodi</th>
                                <th className="py-2.5 px-3 border-b border-b-[#0B1E36]">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {evaluasiUploadRows.slice(0, 20).map((row, idx, arr) => {
                                const isLastPreviewRow = idx === arr.length - 1;
                                const previewCellBorder = `border-r border-slate-300 last:border-r-0 ${
                                  isLastPreviewRow ? '' : 'border-b border-b-slate-300'
                                }`;
                                return (
                                  <tr
                                    key={`${row.barisExcel}-${row.nim}`}
                                    className={
                                      row.statusValidasi === 'invalid'
                                        ? 'bg-rose-50/70'
                                        : row.statusValidasi === 'duplikat'
                                        ? 'bg-amber-50/70'
                                        : 'odd:bg-white even:bg-slate-50/70'
                                    }
                                  >
                                    <td className={`py-2 px-3 text-slate-500 font-mono ${previewCellBorder}`}>
                                      #{row.barisExcel}
                                    </td>
                                    <td className={`py-2 px-3 font-mono font-semibold text-slate-800 ${previewCellBorder}`}>
                                      {row.nim || '—'}
                                    </td>
                                    <td className={`py-2 px-3 font-semibold text-slate-900 max-w-[160px] truncate ${previewCellBorder}`}>
                                      {row.nama || '—'}
                                    </td>
                                    <td className={`py-2 px-3 text-center text-slate-700 ${previewCellBorder}`}>
                                      {row.semester ?? (row.rawSemester || '—')}
                                    </td>
                                    <td className={`py-2 px-3 text-slate-700 ${previewCellBorder}`}>
                                      {row.fakultas ?? (row.rawFakultas || '—')} / {row.prodi ?? (row.rawProdi || '—')}
                                    </td>
                                    <td className={`py-2 px-3 ${previewCellBorder}`}>
                                      {row.statusValidasi === 'valid' ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          Valid
                                        </span>
                                      ) : (
                                        <span
                                          className={`font-semibold ${
                                            row.statusValidasi === 'duplikat' ? 'text-amber-800' : 'text-rose-700'
                                          }`}
                                        >
                                          {row.pesanValidasi}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {evaluasiUploadRows.length > 20 && (
                          <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-300 text-[10px] text-slate-600">
                            Menampilkan 20 dari {evaluasiUploadRows.length} baris pertama.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-between sm:items-center gap-2 pt-4 border-t border-slate-300">
                    <button
                      type="button"
                      onClick={handleTutupTambahData}
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingTambah || !uploadSemesterPeriodeValid || barisValidSiapSimpan.length === 0}
                      className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmittingTambah
                        ? 'Menyimpan...'
                        : uploadSemesterPeriodeValid && barisValidSiapSimpan.length > 0
                        ? `Simpan ${barisValidSiapSimpan.length} Data ke ${uploadBeasiswa}`
                        : 'Simpan Data Excel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI BULK STATUS */}
      {activeModal === 'bulk-status' && selectedIds.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div
            className={`animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 border border-slate-300 border-t-4 ${
              bulkTargetStatus === 'Selesai' ? 'border-t-blue-700' : 'border-t-rose-600'
            } space-y-4`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-none flex items-center justify-center shrink-0 border ${
                  bulkTargetStatus === 'Selesai'
                    ? 'bg-blue-50 border-blue-300 text-blue-700'
                    : 'bg-rose-50 border-rose-300 text-rose-600'
                }`}
              >
                {bulkTargetStatus === 'Selesai' ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0B1E36]">
                  Tandai {selectedIds.length} Mahasiswa sebagai {bulkTargetStatus}?
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Baris yang diubah menjadi <span className="font-semibold">{bulkTargetStatus}</span> akan dikunci secara permanen.
                </p>
              </div>
            </div>

            <div className="rounded-none border border-slate-300 bg-slate-50 divide-y divide-slate-300 text-[11px]">
              {previewBulkRows.map((m) => (
                <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{m.nama}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {m.nim} · {m.beasiswa} ({m.semesterPeriode})
                    </p>
                  </div>
                </div>
              ))}
              {selectedIds.length > previewBulkRows.length && (
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-600">
                  + {selectedIds.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkTargetStatus === 'Selesai' && (
              <p className="text-[11px] text-slate-700 bg-blue-50 border border-blue-300 rounded-none p-3 leading-relaxed">
                Setelah ditandai <span className="font-bold">Selesai</span>, mahasiswa ini otomatis bisa didaftarkan lagi pada batch berikutnya (misalnya Kebanksentralan <span className="font-semibold">Genap</span> di periode yang sama).
              </p>
            )}

            {bulkError && (
              <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bulkError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => void handleKonfirmasiBulkStatus()}
                className={`py-2.5 text-white text-xs font-semibold rounded-none border transition-colors cursor-pointer disabled:opacity-60 ${
                  bulkTargetStatus === 'Selesai'
                    ? 'bg-blue-700 hover:bg-blue-800 border-blue-700'
                    : 'bg-rose-600 hover:bg-rose-700 border-rose-600'
                }`}
              >
                {isSubmittingBulk ? 'Memproses...' : `Ya, Tandai ${bulkTargetStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI BULK HAPUS */}
      {activeModal === 'bulk-delete' && selectedIds.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 border border-slate-300 border-t-4 border-t-rose-600 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-none bg-rose-50 border border-rose-300 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0B1E36]">
                  Hapus {selectedIds.length} Data Penerima Terpilih?
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tindakan ini permanen dan data yang dihapus tidak dapat dikembalikan.
                </p>
              </div>
            </div>

            <div className="rounded-none border border-slate-300 bg-slate-50 divide-y divide-slate-300 text-[11px]">
              {previewBulkRows.map((m) => (
                <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{m.nama}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {m.nim} · {m.beasiswa} ({m.semesterPeriode})
                    </p>
                  </div>
                </div>
              ))}
              {selectedIds.length > previewBulkRows.length && (
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-600">
                  + {selectedIds.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkError && (
              <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bulkError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => void handleKonfirmasiBulkDelete()}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 border border-rose-600 text-white text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmittingBulk ? 'Menghapus...' : `Ya, Hapus ${selectedIds.length} Data`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36] max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300 shrink-0">
              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">INFORMASI &amp; RIWAYAT</p>
                <h3 className="text-sm font-bold text-[#0B1E36] mt-0.5">Detail Penerima Beasiswa</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-none border border-slate-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 bg-[#0B1E36] text-white rounded-none flex items-center justify-center font-bold text-sm shrink-0">
                    {selectedMhs.nama
                      .split(' ')
                      .slice(0, 2)
                      .map((bagian) => bagian[0])
                      .join('')
                      .toUpperCase() || 'M'}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-slate-900 truncate">{selectedMhs.nama}</h4>
                    <p className="text-[11px] font-mono text-slate-600">NIM {selectedMhs.nim}</p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-none text-[10px] font-semibold shrink-0 inline-flex items-center gap-1.5 ${classBadgeStatusPenerima(
                    selectedMhs.status
                  )}`}
                >
                  <span className="w-1.5 h-1.5 bg-current inline-block" aria-hidden="true" />
                  {selectedMhs.status}
                </span>
              </div>

              <div className="grid grid-cols-3 border border-slate-300 divide-x divide-slate-300 bg-white text-xs">
                <div className="p-3">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Fakultas</p>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedMhs.fakultas}</p>
                </div>
                <div className="p-3">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Program Studi</p>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedMhs.prodi}</p>
                </div>
                <div className="p-3">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Semester</p>
                  <p className="font-bold text-slate-900 mt-0.5">Semester {selectedMhs.semester}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">DATA PENERIMAAN SAAT INI</p>
                <div className="p-3.5 border border-slate-300 border-l-4 border-l-[#0B1E36] bg-slate-50 rounded-none flex justify-between items-center gap-3">
                  <div>
                    <p className="font-bold text-xs text-slate-900">{selectedMhs.beasiswa}</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Periode {selectedMhs.periode} · {selectedMhs.semesterPeriode} · Semester {selectedMhs.semester}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-none text-[10px] font-semibold shrink-0 ${classBadgeStatusPenerima(
                      selectedMhs.status
                    )}`}
                  >
                    {selectedMhs.status}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">RIWAYAT BEASISWA &amp; SELEKSI LAIN</p>

                {isLoadingRiwayat ? (
                  <div className="p-3 rounded-none border border-dashed border-slate-300 bg-slate-50 text-[11px] text-slate-500">
                    Memuat riwayat beasiswa...
                  </div>
                ) : riwayatError ? (
                  <div className="p-3 rounded-none border border-rose-300 bg-rose-50 text-[11px] text-rose-700">
                    {riwayatError}
                  </div>
                ) : riwayatTerpadu.length === 0 ? (
                  <div className="p-3 rounded-none border border-dashed border-slate-300 bg-slate-50 text-[11px] text-slate-500">
                    Belum ada catatan riwayat beasiswa lain atau seleksi tambahan untuk NIM ini.
                  </div>
                ) : (
                  <div className="border border-slate-300 divide-y divide-slate-300">
                    {riwayatTerpadu.map((item) => (
                      <div
                        key={item.key}
                        className="p-3 bg-white odd:bg-white even:bg-slate-50/70 flex justify-between items-center gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{item.beasiswa}</p>
                          <p className="text-[10px] text-slate-500">
                            {item.sumberLabel} · {item.periode} ({item.semesterPeriode}) · Semester {item.semester ?? '-'}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-none text-[10px] font-semibold shrink-0 ${classBadgeStatusPenerima(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 flex justify-end border-t border-slate-300 shrink-0">
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white rounded-none font-semibold text-xs cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36]">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Edit Data Penerima</h3>
                  <p className="text-[11px] text-slate-500">Perbarui data dan status keterangan penerima beasiswa</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmittingEdit}
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!selectedMhs) return;
                setEditError('');
                const nimBersih = formData.nim.trim().replace(/\s+/g, '');
                const namaBersih = formData.nama.trim().replace(/\s+/g, ' ');
                const statusBaru = normalisasiStatusPenerima(formData.status);

                if (!nimBersih || !namaBersih) {
                  setEditError('NIM dan nama lengkap wajib diisi.');
                  return;
                }

                setIsSubmittingEdit(true);
                let authExpired = false;
                try {
                  await updateScholarshipRecipient(selectedMhs.id, {
                    nim: nimBersih,
                    nama: namaBersih,
                    semester: Number(formData.semester) || selectedMhs.semester,
                    status: statusBaru,
                  });
                  await muatPenerima({ force: true });
                  setActiveModal(null);
                } catch (error) {
                  if (isAuthExpiredError(error)) {
                    authExpired = true;
                    handleSessionExpired();
                    return;
                  }
                  setEditError(error instanceof Error ? error.message : 'Gagal memperbarui data penerima.');
                } finally {
                  if (!authExpired) {
                    setIsSubmittingEdit(false);
                  }
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) => {
                      setFormData({ ...formData, nama: e.target.value });
                      setEditError('');
                    }}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">NIM</label>
                  <input
                    type="text"
                    value={formData.nim}
                    onChange={(e) => {
                      setFormData({ ...formData, nim: e.target.value });
                      setEditError('');
                    }}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Fakultas</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={selectedMhs.fakultas}
                      disabled
                      title="Tidak dapat diubah selama masa berlaku beasiswa"
                      className={`${disabledFieldClass} pr-9`}
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Program Studi</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={selectedMhs.prodi}
                      disabled
                      title="Tidak dapat diubah selama masa berlaku beasiswa"
                      className={`${disabledFieldClass} pr-9`}
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Semester</label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectFieldClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Beasiswa</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={selectedMhs.beasiswa}
                      disabled
                      title="Tidak dapat diubah selama masa berlaku beasiswa"
                      className={`${disabledFieldClass} pr-9`}
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Periode Penerimaan</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={normalisasiTahunPeriode(selectedMhs.periode || periode)}
                      disabled
                      title="Tidak dapat diubah selama masa berlaku beasiswa"
                      className={`${disabledFieldClass} pr-9`}
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Semester Periode</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={selectedMhs.semesterPeriode}
                      disabled
                      title="Tidak dapat diubah selama masa berlaku beasiswa"
                      className={`${disabledFieldClass} pr-9`}
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Status Keterangan</label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as StatusPenerimaBaru })}
                      className={selectFieldClass}
                    >
                      <option value="Penerima">Penerima</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Diberhentikan">Diberhentikan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {(formData.status === 'Selesai' || formData.status === 'Diberhentikan') && (
                <div className="p-3 rounded-none bg-amber-50 border border-amber-400 text-amber-900 text-[11px] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Perhatian: Setelah disimpan sebagai <span className="font-bold">{formData.status}</span>, baris ini akan terkunci.
                    Klik ikon gembok kapan saja jika mahasiswa ini mendaftar program/batch baru.
                  </span>
                </div>
              )}

              {editError && (
                <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-between items-center gap-2 pt-4 border-t border-slate-300">
                <button
                  type="button"
                  disabled={isSubmittingEdit}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      bukaModalLaporan('excel');
                    }}
                    disabled={dataMahasiswa.length === 0}
                    className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 border border-emerald-700 text-white text-xs font-semibold rounded-none cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Unduh Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      bukaModalLaporan('pdf');
                    }}
                    disabled={dataMahasiswa.length === 0}
                    className="px-4 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingEdit}
                    className="px-5 py-2.5 bg-[#1B5299] hover:bg-[#15427c] border border-[#1B5299] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SAAT KLIK GEMBOK */}
      {activeModal === 'konfirmasi-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 border border-slate-300 border-t-4 border-t-amber-500 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-none bg-amber-50 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0B1E36]">Data Beasiswa Terkunci ({selectedMhs.status})</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.beasiswa} ({selectedMhs.periode} · {selectedMhs.semesterPeriode})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-none bg-slate-50 border border-slate-300 text-[11px] text-slate-700 space-y-1.5 leading-relaxed">
              <p>Data penerimaan ini sudah bersifat final dan tidak dapat diedit lagi.</p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program atau batch baru? Data penerimaan lama tetap tersimpan pada periode
                asalnya, dan pengajuan baru akan ditambahkan sebagai baris baru di{' '}
                <span className="font-bold text-[#0B1E36]">Data Calon Penerima</span>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleOpenFormDaftarBaru(selectedMhs)}
                className="py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM DAFTAR BEASISWA BARU */}
      {activeModal === 'daftar-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36]">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Pendaftaran Beasiswa Baru</h3>
                  <p className="text-[11px] text-slate-500">
                    Data lama tetap tersimpan · Pengajuan baru masuk ke Data Calon Penerima
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmittingDaftarBaru}
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setDaftarBaruError('');
                const periodeDipilih = normalisasiTahunPeriode(formData.periode || periode);
                let semPeriodeFinal: SemesterPeriode;
                if (isKebanksentralan(formData.beasiswa)) {
                  if (formData.semesterPeriode !== 'Ganjil' && formData.semesterPeriode !== 'Genap') {
                    setDaftarBaruError('Pilih semester periode Ganjil atau Genap untuk Kebanksentralan.');
                    return;
                  }
                  semPeriodeFinal = formData.semesterPeriode;
                } else {
                  semPeriodeFinal = 'Tahunan';
                }

                setIsSubmittingDaftarBaru(true);
                let authExpired = false;
                try {
                  await reapplyFromScholarshipRecipient(selectedMhs.id, {
                    nim: selectedMhs.nim,
                    nama: selectedMhs.nama,
                    semester: Number(formData.semester) || Number(selectedMhs.semester) || 1,
                    fakultas: formData.fakultas,
                    prodi: formData.prodi,
                    mendaftarBeasiswa: formData.beasiswa,
                    status: 'Calon Penerima',
                    periode: periodeDipilih,
                    semesterPeriode: semPeriodeFinal,
                  });
                  await muatPenerima({ force: true });
                  setPesanSukses(
                    `${selectedMhs.nama} (${selectedMhs.nim}) telah ditambahkan ke Data Calon Penerima untuk pengajuan ${formData.beasiswa} (${semPeriodeFinal} · ${periodeDipilih}). Data penerimaan lama tetap tersimpan.`
                  );
                  setActiveModal(null);
                } catch (error) {
                  if (isAuthExpiredError(error)) {
                    authExpired = true;
                    handleSessionExpired();
                    return;
                  }
                  setDaftarBaruError(error instanceof Error ? error.message : 'Gagal mendaftarkan ulang penerima beasiswa.');
                } finally {
                  if (!authExpired) {
                    setIsSubmittingDaftarBaru(false);
                  }
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Nama Lengkap</label>
                  <input type="text" value={selectedMhs.nama} disabled className={disabledFieldClass} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">NIM</label>
                  <input type="text" value={selectedMhs.nim} disabled className={disabledFieldClass} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Semester</label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectFieldClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Fakultas</label>
                  <div className="relative">
                    <select
                      value={formData.fakultas}
                      onChange={(e) => {
                        const fak = e.target.value;
                        setFormData({ ...formData, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' });
                      }}
                      className={selectFieldClass}
                    >
                      {Object.keys(prodiMapping).map((f: string) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Program Studi</label>
                  <div className="relative">
                    <select
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectFieldClass}
                    >
                      {(prodiMapping[formData.fakultas] || ['Informatika']).map((p: string) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Mendaftar Beasiswa Baru</label>
                  <div className="relative">
                    <select
                      value={formData.beasiswa}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData({
                          ...formData,
                          beasiswa: val,
                          semesterPeriode: isKebanksentralan(val) ? '' : 'Tahunan',
                        });
                        setDaftarBaruError('');
                      }}
                      className={selectFieldClass}
                    >
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Program Bantuan Kebanksentralan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Periode</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>
                          {tahun}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Semester Periode</label>
                  {isKebanksentralan(formData.beasiswa) ? (
                    <div className="relative">
                      <select
                        value={formData.semesterPeriode}
                        onChange={(e) => {
                          setFormData({ ...formData, semesterPeriode: e.target.value as SemesterPeriode | '' });
                          setDaftarBaruError('');
                        }}
                        className={selectFieldClass}
                        required
                      >
                        <option value="">— Pilih Batch —</option>
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  ) : (
                    <div className="relative">
                      <input type="text" value="Tahunan" disabled className={`${disabledFieldClass} pr-9`} />
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Status Pengajuan</label>
                  <input type="text" value="Calon Penerima" disabled className={disabledFieldClass} />
                </div>
              </div>

              {daftarBaruError && (
                <div className="p-3 rounded-none bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{daftarBaruError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-slate-300">
                <button
                  type="button"
                  disabled={isSubmittingDaftarBaru}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 bg-white text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDaftarBaru}
                  className="px-6 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingDaftarBaru ? 'Memproses...' : 'Simpan Pengajuan Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 text-center border border-slate-300 border-t-4 border-t-rose-600">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-none bg-rose-50 border border-rose-300 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-[#0B1E36] mb-1">Hapus data penerima ini?</h4>
            <p className="text-[11px] text-slate-500 mb-5">
              {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.beasiswa} ({selectedMhs.periode} · {selectedMhs.semesterPeriode})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteScholarshipRecipient(selectedMhs.id);
                    await muatPenerima({ force: true });
                    setActiveModal(null);
                  } catch (error) {
                    if (isAuthExpiredError(error)) {
                      handleSessionExpired();
                      return;
                    }
                    window.alert(error instanceof Error ? error.message : 'Gagal menghapus data penerima.');
                  }
                }}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 border border-rose-600 text-white text-xs font-semibold rounded-none transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FILTER */}
      {isFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl overflow-hidden border border-slate-300 border-t-4 border-t-[#0B1E36]">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-300">
              <div>
                <h3 className="text-sm font-bold text-[#0B1E36]">Filter Data Penerima</h3>
                <p className="text-[11px] text-slate-500">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="w-8 h-8 rounded-none hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Beasiswa</label>
                <div className="relative">
                  <select
                    value={filterState.beasiswa}
                    onChange={(e) => {
                      setFilterState({ ...filterState, beasiswa: e.target.value });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Beasiswa</option>
                    <option value="KIP Kuliah">KIP Kuliah</option>
                    <option value="VDMI">VDMI</option>
                    <option value="Kebanksentralan">Kebanksentralan</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Semester Periode</label>
                <div className="relative">
                  <select
                    value={filterState.semesterPeriode}
                    onChange={(e) => {
                      setFilterState({ ...filterState, semesterPeriode: e.target.value as SemesterPeriode | '' });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Batch</option>
                    <option value="Tahunan">Tahunan</option>
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Fakultas</label>
                <div className="relative">
                  <select
                    value={filterState.fakultas}
                    onChange={(e) => {
                      setFilterState({ ...filterState, fakultas: e.target.value, prodi: '' });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Fakultas</option>
                    {Object.keys(prodiMapping).map((f: string) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Program Studi</label>
                <div className="relative">
                  <select
                    value={filterState.prodi}
                    disabled={!filterState.fakultas}
                    onChange={(e) => {
                      setFilterState({ ...filterState, prodi: e.target.value });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">
                      {filterState.fakultas ? 'Semua Program Studi' : 'Pilih fakultas terlebih dahulu'}
                    </option>
                    {availableProdi.map((p: string) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Status Keterangan</label>
                <div className="relative">
                  <select
                    value={filterState.statusMahasiswa}
                    onChange={(e) => {
                      setFilterState({ ...filterState, statusMahasiswa: e.target.value });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Status</option>
                    <option value="Penerima">Penerima</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Diberhentikan">Diberhentikan</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-300">
                <button
                  type="button"
                  onClick={handleResetFilter}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none cursor-pointer transition-colors"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] border border-[#0B1E36] text-white text-xs font-semibold rounded-none cursor-pointer transition-colors"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataPenerima;