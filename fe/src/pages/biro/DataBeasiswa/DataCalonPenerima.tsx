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
  listScholarshipApplicants,
  listScholarshipHistory,
  listScholarshipRecipients,
  saveScholarshipApplicant,
  updateScholarshipApplicant,
  deleteScholarshipApplicant,
  reapplyFromScholarshipApplicant,
  type ScholarshipHistoryItem,
  type ScholarshipRecipient,
  type SemesterPeriode,
} from '../../../services/backend/scholarshipService';
import {
  EVENT_PERIODE_UPDATED,
  ambilPeriodeAktif,
  normalisasiTahunPeriode,
} from '../../../utils/periodeStorage';
import { endSession } from '../../../utils/authStorage';

type StatusCalon = 'Calon Penerima' | 'Tidak Lulus';
type FilterStatusCalonPdf = '' | StatusCalon;
type BulkTargetCalonStatus = 'Penerima' | 'Tidak Lulus';

interface MahasiswaCalon {
  id: string;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: string;
  periode: string;
  semesterPeriode: SemesterPeriode;
}

interface FormState {
  nim: string;
  nama: string;
  semester: string;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: string;
  periode: string;
  semesterPeriode: SemesterPeriode;
}

interface FilterState {
  beasiswa: string;
  fakultas: string;
  prodi: string;
  statusMahasiswa: string;
  semesterPeriode: '' | SemesterPeriode;
}

type TabTambahData = 'manual' | 'excel';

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

const isKebanksentralan = (beasiswa?: string): boolean => {
  const lower = String(beasiswa || '').trim().toLowerCase();
  return (
    lower.includes('kebanksentralan') ||
    lower.includes('bank indonesia') ||
    lower.includes('genbi')
  );
};

const defaultSemesterGenBI = (
  sekarang: Date = new Date()
): Exclude<SemesterPeriode, 'Tahunan'> =>
  sekarang.getMonth() >= 7 || sekarang.getMonth() === 0 ? 'Ganjil' : 'Genap';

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

const normalisasiSemesterPeriode = (
  beasiswa?: string,
  value?: string | null
): SemesterPeriode => {
  if (!isKebanksentralan(beasiswa)) return 'Tahunan';
  if (value === 'Ganjil' || value === 'Genap') return value;
  return defaultSemesterGenBI();
};

const normalisasiStatusCalon = (status?: string): StatusCalon =>
  String(status || '').trim().toLowerCase() === 'tidak lulus'
    ? 'Tidak Lulus'
    : 'Calon Penerima';

const bersihkanDummyDanDuplikatCalon = (items: MahasiswaCalon[]): MahasiswaCalon[] => {
  const seen = new Set<string>();
  const hasil: MahasiswaCalon[] = [];
  for (const item of items) {
    const nimBersih = String(item.nim || '').trim();
  if (!nimBersih) continue;
    const periodeKey = normalisasiTahunPeriode(item.periode);
    const beasiswaNorm = normalisasiFilterBeasiswa(item.mendaftarBeasiswa);
    const semPeriode = normalisasiSemesterPeriode(item.mendaftarBeasiswa, item.semesterPeriode);
    const kunci = `${nimBersih.toLowerCase()}|${periodeKey}|${beasiswaNorm.toLowerCase()}|${semPeriode.toLowerCase()}`;
    if (seen.has(kunci)) continue;
    seen.add(kunci);
    hasil.push({
      ...item,
      nim: nimBersih,
      periode: periodeKey,
      semesterPeriode: semPeriode,
      status: normalisasiStatusCalon(item.status),
    });
  }
  return hasil;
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

const formatLabelPeriode = (periode: string, semesterPeriode: SemesterPeriode): string =>
  `TA ${normalisasiTahunPeriode(periode)} · ${semesterPeriode}`;

const cariPenerimaAktifByNim = (
  recipients: ScholarshipRecipient[],
  nim: string,
  excludeApplicantId?: string
): ScholarshipRecipient | undefined => {
  const nimTarget = String(nim || '').trim().toLowerCase();
  if (!nimTarget) return undefined;
  return recipients.find(
    (p) =>
      (!excludeApplicantId || p.applicantId !== excludeApplicantId) &&
      String(p.nim || '').trim().toLowerCase() === nimTarget &&
      String(p.status || '').trim().toLowerCase() === 'penerima'
  );
};

const formatPesanPenerimaAktif = (p: ScholarshipRecipient): string => {
  const sem = normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode);
  return `Mahasiswa dengan NIM ${String(p.nim || '').trim()} masih berstatus Penerima aktif pada ${
    normalisasiFilterBeasiswa(p.beasiswa) || p.beasiswa
  } (${formatLabelPeriode(
    p.periode,
    sem
  )}). Ubah statusnya menjadi "Selesai" di Data Penerima terlebih dahulu sebelum mendaftarkan beasiswa baru.`;
};

const getBadgeSemesterPeriodeClass = (semesterPeriode: SemesterPeriode): string => {
  if (semesterPeriode === 'Ganjil') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (semesterPeriode === 'Genap') return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  return 'bg-slate-50 text-slate-500 border-slate-200';
};

const buatPeriodeDasarTahunAkademik = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunMulaiTerakhirMinimum = 2030;
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunMulaiTerakhirMinimum, tahunAkademikBerjalan);
  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
};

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

const bersihkanKeyHeader = (key: string): string =>
  key.toLowerCase().replace(/[^a-z0-9]/g, '');

const ambilNilaiKolom = (row: Record<string, unknown>, keys: string[]): string => {
  const normalizedEntries = Object.entries(row).map(([k, v]) => [
    bersihkanKeyHeader(k),
    v,
  ]);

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

const labelStatusLaporan = (status: FilterStatusCalonPdf): string =>
  status || 'Semua Status';

const formatTanggalIndonesia = (tanggal: Date = new Date()): string =>
  tanggal.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const filterKosong: FilterState = {
  beasiswa: '',
  fakultas: '',
  prodi: '',
  statusMahasiswa: '',
  semesterPeriode: '',
};

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors disabled:bg-slate-100/90 disabled:text-slate-600 disabled:font-semibold disabled:cursor-not-allowed';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

const disabledFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-100/90 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none cursor-not-allowed';

export const DataCalonPenerima: React.FC = () => {
  const location = useLocation();
  const statePeriode = (location.state as { periode?: string } | null)?.periode;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const hasMigratedRef = useRef(false);
  const hasRedirectedRef = useRef(false);
  const isBatchBusyRef = useRef(false);
  const lastFetchAtRef = useRef(0);

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(() =>
    buatPeriodeDasarTahunAkademik()
  );
  const [periode, setPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const dariState = statePeriode ? normalisasiTahunPeriode(statePeriode) : '';
    if (dariState && dasar.includes(dariState)) return dariState;
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [currentPage, setCurrentPage] = useState(1);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isTambahOpen, setIsTambahOpen] = useState(false);
  const [tabTambah, setTabTambah] = useState<TabTambahData>('manual');
  const [isSubmittingTambah, setIsSubmittingTambah] = useState(false);
  const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaCalon | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [errorMuat, setErrorMuat] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State modal laporan (dipakai bersama oleh modal PDF dan Excel)
  const [isPdfOpen, setIsPdfOpen] = useState(false);
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [lapBeasiswa, setLapBeasiswa] = useState<string>('');
  const [lapPeriode, setLapPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [lapSemester, setLapSemester] = useState<SemesterPeriode | ''>('');
  const [lapStatus, setLapStatus] = useState<FilterStatusCalonPdf>('');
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
  const [bulkTargetStatus, setBulkTargetStatus] = useState<BulkTargetCalonStatus>('Penerima');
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
    periode: buatPeriodeDasarTahunAkademik()[0],
    semesterPeriode: '',
  }));
  const [manualError, setManualError] = useState('');

  const [uploadBeasiswa, setUploadBeasiswa] = useState<string>('');
  const [uploadPeriode, setUploadPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [uploadSemesterPeriode, setUploadSemesterPeriode] = useState<SemesterPeriode | ''>('');
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [parsedUploadRows, setParsedUploadRows] = useState<ParsedExcelRow[]>([]);
  const [uploadError, setUploadError] = useState<string>('');

  const [activeModal, setActiveModal] = useState<
    'edit' | 'konfirmasi-ulang' | 'daftar-ulang' | 'hapus' | 'bulk-status' | 'bulk-delete' | null
  >(null);

  const [formData, setFormData] = useState<FormState>({
    nim: '',
    nama: '',
    semester: '2',
    fakultas: 'KEPERAWATAN',
    prodi: 'Ilmu Keperawatan',
    mendaftarBeasiswa: 'KIP Kuliah',
    status: 'Calon Penerima',
    periode: buatPeriodeDasarTahunAkademik()[0],
    semesterPeriode: 'Tahunan',
  });

  const [filterState, setFilterState] = useState<FilterState>(filterKosong);

  const [dataCalonMahasiswa, setDataCalonMahasiswa] = useState<MahasiswaCalon[]>([]);
  const [dataPenerimaSnapshot, setDataPenerimaSnapshot] = useState<ScholarshipRecipient[]>([]);
  const [arsipRiwayat, setArsipRiwayat] = useState<ScholarshipHistoryItem[]>([]);
  const [riwayatPenerima, setRiwayatPenerima] = useState<ScholarshipRecipient[]>([]);
  const [riwayatError, setRiwayatError] = useState('');
  const [isLoadingRiwayat, setIsLoadingRiwayat] = useState(false);

  const handleSessionExpired = useCallback(() => {
    if (hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    endSession();
    window.location.href = '/biro/login';
  }, []);

  const muatCalon = useCallback(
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

        const [rows, recipientRows] = await Promise.all([
          listScholarshipApplicants(),
          listScholarshipRecipients(),
        ]);
        lastFetchAtRef.current = Date.now();
        setErrorMuat('');
        setDataPenerimaSnapshot(recipientRows);

        const normalizedRows = rows
          .map((row) => ({
            id: row.id,
            nim: String(row.nim || '').trim(),
            nama: String(row.nama || '').trim(),
            semester: row.semester,
            fakultas: row.fakultas,
            prodi: row.prodi,
            mendaftarBeasiswa:
              normalisasiFilterBeasiswa(row.mendaftarBeasiswa) || row.mendaftarBeasiswa,
            status: row.status,
            periode: normalisasiTahunPeriode(row.periode),
            semesterPeriode: normalisasiSemesterPeriode(
              row.mendaftarBeasiswa,
              row.semesterPeriode
            ),
          }));
        setDataCalonMahasiswa(normalizedRows);
        setSelectedIds((prev) => {
          if (prev.length === 0) return prev;
          const validIds = new Set(
            normalizedRows
              .filter((item) => item.status !== 'Tidak Lulus' && item.status !== 'Penerima')
              .map((item) => item.id)
          );
          const next = prev.filter((id) => validIds.has(id));
          return next.length === prev.length ? prev : next;
        });
      } catch (error) {
        if (isAuthExpiredError(error)) {
          handleSessionExpired();
          return;
        }
        console.error('Gagal memuat calon penerima dari Supabase:', error);
        setErrorMuat(
          error instanceof Error ? error.message : 'Gagal memuat data calon penerima.'
        );
      }
    },
    [handleSessionExpired]
  );

  useEffect(() => {
    if (!statePeriode) return;
    const dasar = buatPeriodeDasarTahunAkademik();
    const dariState = normalisasiTahunPeriode(statePeriode);
    if (dasar.includes(dariState)) {
      setPeriode(dariState);
      setCurrentPage(1);
    }
  }, [statePeriode]);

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

  useEffect(() => {
    void muatCalon({ force: true });

    const handlePeriodeUpdate = () => {
      const opsiBaru = buatPeriodeDasarTahunAkademik();
      setDaftarPeriodeMaster(opsiBaru);
      setPeriode((prev) => {
        if (opsiBaru.includes(prev)) return prev;
        const aktif = ambilPeriodeAktif();
        return opsiBaru.includes(aktif) ? aktif : opsiBaru[0];
      });
    };

    handlePeriodeUpdate();
    const refreshFromFocus = () => {
      if (isBatchBusyRef.current) return;
      void muatCalon();
    };
    const refreshFromEvent = () => {
      if (isBatchBusyRef.current) return;
      void muatCalon({ force: true });
    };

    window.addEventListener('focus', refreshFromFocus);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, refreshFromEvent);
    window.addEventListener(EVENT_PERIODE_UPDATED, handlePeriodeUpdate);
    return () => {
      window.removeEventListener('focus', refreshFromFocus);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, refreshFromEvent);
      window.removeEventListener(EVENT_PERIODE_UPDATED, handlePeriodeUpdate);
    };
  }, [muatCalon]);

  useEffect(() => {
    if (!isDetailOpen || !selectedMhs) {
      setArsipRiwayat([]);
      setRiwayatPenerima([]);
      setRiwayatError('');
      setIsLoadingRiwayat(false);
      return;
    }

    let aktif = true;
    const targetNim = selectedMhs.nim.trim().toLowerCase();
    setArsipRiwayat([]);
    setRiwayatPenerima([]);
    setRiwayatError('');
    setIsLoadingRiwayat(true);

    Promise.all([
      listScholarshipHistory(selectedMhs.nim),
      listScholarshipRecipients(undefined, undefined, selectedMhs.nim),
    ])
      .then(([history, recipients]) => {
        if (!aktif) return;
        setArsipRiwayat(history);
        setRiwayatPenerima(
          recipients.filter((item) => item.nim.trim().toLowerCase() === targetNim)
        );
      })
      .catch((error) => {
        if (!aktif) return;
        if (isAuthExpiredError(error)) {
          handleSessionExpired();
          return;
        }
        console.error('Gagal memuat riwayat beasiswa:', error);
        setRiwayatError(
          error instanceof Error
            ? error.message
            : 'Gagal memuat riwayat beasiswa. Silakan coba lagi.'
        );
      })
      .finally(() => {
        if (aktif) setIsLoadingRiwayat(false);
      });

    return () => {
      aktif = false;
    };
  }, [isDetailOpen, selectedMhs, handleSessionExpired]);

  const opsiPeriodeTersedia = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...buatPeriodeDasarTahunAkademik(),
            ...daftarPeriodeMaster,
            periode,
            lapPeriode,
            uploadPeriode,
            manualForm.periode,
            formData.periode,
            ...dataCalonMahasiswa.map((item) => normalisasiTahunPeriode(item.periode)),
          ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026')
        )
      ),
    [
      daftarPeriodeMaster,
      periode,
      lapPeriode,
      uploadPeriode,
      manualForm.periode,
      formData.periode,
      dataCalonMahasiswa,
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

    const hasil = bersihkanDummyDanDuplikatCalon(
      dataCalonMahasiswa.filter((item) => {
        if (String(item.status || '').trim().toLowerCase() === 'penerima') return false;
        const cocokPeriode = normalisasiTahunPeriode(item.periode) === periodeTarget;
        const cocokBeasiswa =
          !beasiswaTarget ||
          normalisasiFilterBeasiswa(item.mendaftarBeasiswa) === beasiswaTarget;
        const cocokSemPeriode =
          !beasiswaTarget || isKebanksentralan(beasiswaTarget)
            ? !lapSemester || item.semesterPeriode === lapSemester
            : item.semesterPeriode === 'Tahunan';
        const cocokStatus = !lapStatus || normalisasiStatusCalon(item.status) === lapStatus;
        return cocokPeriode && cocokBeasiswa && cocokSemPeriode && cocokStatus;
      })
    );

    return [...hasil].sort((a, b) => {
      const bandingBeasiswa = normalisasiFilterBeasiswa(a.mendaftarBeasiswa).localeCompare(
        normalisasiFilterBeasiswa(b.mendaftarBeasiswa),
        'id'
      );
      if (bandingBeasiswa !== 0) return bandingBeasiswa;

      const bandingBatch = a.semesterPeriode.localeCompare(b.semesterPeriode, 'id');
      if (bandingBatch !== 0) return bandingBatch;

      return a.nim.localeCompare(b.nim, 'id', { numeric: true });
    });
  }, [dataCalonMahasiswa, lapPeriode, lapBeasiswa, lapSemester, lapStatus]);

  const ringkasanLaporan = useMemo(() => {
    let calonPenerima = 0;
    let tidakLulus = 0;
    for (const item of dataLaporanTerfilter) {
      if (normalisasiStatusCalon(item.status) === 'Tidak Lulus') tidakLulus += 1;
      else calonPenerima += 1;
    }
    return { calonPenerima, tidakLulus };
  }, [dataLaporanTerfilter]);

  const metaLaporan = () => {
    const labelBeasiswa = lapBeasiswa || 'Semua Beasiswa';
    const periodeLabel = normalisasiTahunPeriode(lapPeriode);
    const semPeriodeLabel =
      lapBeasiswa && !isKebanksentralan(lapBeasiswa)
        ? 'Tahunan'
        : lapSemester || 'Semua Batch';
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
    setLapStatus((filterState.statusMahasiswa as FilterStatusCalonPdf) || '');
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
      setLapError('Tidak ada data calon penerima yang cocok dengan filter yang dipilih.');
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
        Beasiswa: item.mendaftarBeasiswa,
        Status: normalisasiStatusCalon(item.status),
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

      const namaFile = `Data_Calon_Penerima_${buatSlugNamaFile(labelBeasiswa)}_${periodeLabel.replace(
        /\//g,
        '-'
      )}_${buatSlugNamaFile(semPeriodeLabel)}_${buatSlugNamaFile(statusLabel)}.xlsx`;
      XLSX.writeFile(workbook, namaFile);

      setIsExcelOpen(false);
      setPesanSukses(
        `File Excel berhasil diunduh: ${namaFile} (${dataLaporanTerfilter.length} data calon penerima).`
      );
    } catch (error) {
      setLapError(
        error instanceof Error
          ? `Gagal membuat file Excel: ${error.message}`
          : 'Gagal membuat file Excel.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleUnduhPdf = (e: React.FormEvent) => {
    e.preventDefault();
    setLapError('');

    if (dataLaporanTerfilter.length === 0) {
      setLapError('Tidak ada data calon penerima yang cocok dengan filter yang dipilih.');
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
      doc.text('LAPORAN DATA CALON PENERIMA BEASISWA', marginX, 22.5);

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
      doc.text(`${dataLaporanTerfilter.length} Pendaftar`, 235, 38.5, { maxWidth: 46 });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Rincian Status: Calon Penerima: ${ringkasanLaporan.calonPenerima}  |  Tidak Lulus: ${ringkasanLaporan.tidakLulus}`,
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
          bersihkanTeksPdf(item.mendaftarBeasiswa),
          bersihkanTeksPdf(item.semesterPeriode),
          bersihkanTeksPdf(normalisasiStatusCalon(item.status)),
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
            if (nilaiStatus === 'Calon Penerima') {
              hookData.cell.styles.textColor = [180, 83, 9];
              hookData.cell.styles.fillColor = [255, 251, 235];
            } else if (nilaiStatus === 'Tidak Lulus') {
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
            bersihkanTeksPdf(
              `SI-BEO | Data Calon Penerima Beasiswa - ${labelBeasiswa} (${periodeLabel})`
            ),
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
        doc.text(
          `Halaman ${hal} dari ${totalHalaman}`,
          pageWidth - marginX,
          pageHeight - 7.5,
          { align: 'right' }
        );
      }

      const namaFile = `Data_Calon_Penerima_${buatSlugNamaFile(labelBeasiswa)}_${periodeLabel.replace(
        /\//g,
        '-'
      )}_${buatSlugNamaFile(semPeriodeLabel)}_${buatSlugNamaFile(statusLabel)}.pdf`;

      doc.save(namaFile);

      setIsPdfOpen(false);
      setPesanSukses(
        `File PDF berhasil diunduh: ${namaFile} (${dataLaporanTerfilter.length} data calon penerima).`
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
      ['PANDUAN PENGISIAN TEMPLATE DATA CALON PENERIMA SI-BEO'],
      ['1. Jangan ubah nama header pada sheet "Data Calon Penerima" (baris 1).'],
      ['2. Hapus baris contoh (baris 2) sebelum menyimpan dan mengunggah file.'],
      ['3. Format kolom NIM sebagai teks agar tidak berubah menjadi notasi ilmiah.'],
      ['4. Program Beasiswa, Periode, Semester Periode, dan Keterangan (Calon Penerima) dipilih di aplikasi.'],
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
    XLSX.utils.book_append_sheet(wb, wsData, 'Data Calon Penerima');
    XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan');
    XLSX.writeFile(wb, 'Template_Data_Calon_Penerima_SIBEO.xlsx');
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
          masalahDasar.push(
            rawSemester ? `Semester "${rawSemester}" tidak valid (1–8)` : 'Semester kosong'
          );
        }

        const fakultas = normalisasiNamaFakultas(rawFakultas);
        if (!fakultas) {
          masalahDasar.push(
            rawFakultas ? `Fakultas "${rawFakultas}" tidak dikenali` : 'Fakultas kosong'
          );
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

    const kunciTersimpan = new Set([
      ...dataCalonMahasiswa.map(
        (m) =>
          `${m.nim.trim().toLowerCase()}|${normalisasiTahunPeriode(m.periode)}|${normalisasiFilterBeasiswa(m.mendaftarBeasiswa).toLowerCase()}|${m.semesterPeriode.toLowerCase()}`
      ),
      ...dataPenerimaSnapshot.map(
        (p) =>
          `${String(p.nim || '').trim().toLowerCase()}|${normalisasiTahunPeriode(p.periode)}|${normalisasiFilterBeasiswa(p.beasiswa).toLowerCase()}|${normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode).toLowerCase()}`
      ),
    ]);

    const penerimaAktifByNim = new Map<string, ScholarshipRecipient>();
    for (const p of dataPenerimaSnapshot) {
      const nimKey = String(p.nim || '').trim().toLowerCase();
      if (!nimKey) continue;
      if (String(p.status || '').trim().toLowerCase() !== 'penerima') continue;
      if (!penerimaAktifByNim.has(nimKey)) {
        penerimaAktifByNim.set(nimKey, p);
      }
    }

    const nimDiDalamFile = new Set<string>();

    return parsedUploadRows.map((row) => {
      if (row.masalahDasar.length > 0) {
        return {
          ...row,
          statusValidasi: 'invalid',
          pesanValidasi: row.masalahDasar.join('; '),
        };
      }

      const nimKey = row.nim.trim().toLowerCase();
      if (nimDiDalamFile.has(nimKey)) {
        return {
          ...row,
          statusValidasi: 'duplikat',
          pesanValidasi: 'NIM ganda di dalam file Excel',
        };
      }
      nimDiDalamFile.add(nimKey);

      const penerimaAktif = penerimaAktifByNim.get(nimKey);
      if (penerimaAktif) {
        const semAktif = normalisasiSemesterPeriode(
          penerimaAktif.beasiswa,
          penerimaAktif.semesterPeriode
        );
        return {
          ...row,
          statusValidasi: 'duplikat',
          pesanValidasi: `Masih berstatus Penerima aktif di ${
            normalisasiFilterBeasiswa(penerimaAktif.beasiswa) || penerimaAktif.beasiswa
          } (${formatLabelPeriode(penerimaAktif.periode, semAktif)})`,
        };
      }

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

      return {
        ...row,
        statusValidasi: 'valid',
        pesanValidasi: 'Siap disimpan',
      };
    });
  }, [parsedUploadRows, uploadBeasiswa, uploadPeriode, uploadSemesterPeriode, periode, dataCalonMahasiswa, dataPenerimaSnapshot]);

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

    const penerimaAktif = cariPenerimaAktifByNim(dataPenerimaSnapshot, nimBersih);
    if (penerimaAktif) {
      setManualError(formatPesanPenerimaAktif(penerimaAktif));
      return;
    }

    const sudahAda =
      dataCalonMahasiswa.some(
        (item) =>
          item.nim.trim().toLowerCase() === nimBersih.toLowerCase() &&
          normalisasiTahunPeriode(item.periode) === periodeDipilih &&
          normalisasiFilterBeasiswa(item.mendaftarBeasiswa).toLowerCase() ===
            normalisasiFilterBeasiswa(manualForm.beasiswa).toLowerCase() &&
          item.semesterPeriode === semPeriodeFinal
      ) ||
      dataPenerimaSnapshot.some(
        (p) =>
          String(p.nim || '').trim().toLowerCase() === nimBersih.toLowerCase() &&
          normalisasiTahunPeriode(p.periode) === periodeDipilih &&
          normalisasiFilterBeasiswa(p.beasiswa).toLowerCase() ===
            normalisasiFilterBeasiswa(manualForm.beasiswa).toLowerCase() &&
          normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode) === semPeriodeFinal
      );
    if (sudahAda) {
      setManualError(
        `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar pada ${manualForm.beasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}.`
      );
      return;
    }

    setIsSubmittingTambah(true);
    try {
      const latestRecipients = await listScholarshipRecipients();
      setDataPenerimaSnapshot(latestRecipients);
      const penerimaAktifTerbaru = cariPenerimaAktifByNim(latestRecipients, nimBersih);
      if (penerimaAktifTerbaru) {
        setManualError(formatPesanPenerimaAktif(penerimaAktifTerbaru));
        return;
      }

      await saveScholarshipApplicant({
        nim: nimBersih,
        nama: namaBersih,
        semester: semesterAngka,
        fakultas: manualForm.fakultas,
        prodi: manualForm.prodi,
        mendaftarBeasiswa: manualForm.beasiswa,
        status: 'Calon Penerima',
        periode: periodeDipilih,
        semesterPeriode: semPeriodeFinal,
      });
      await muatCalon({ force: true });
      setPeriode(periodeDipilih);
      setCurrentPage(1);
      setPesanSukses(
        `Calon penerima ${namaBersih} (${nimBersih}) berhasil ditambahkan.\nBeasiswa: ${manualForm.beasiswa} · ${formatLabelPeriode(
          periodeDipilih,
          semPeriodeFinal
        )}`
      );
      setIsTambahOpen(false);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setManualError(
        error instanceof Error ? error.message : 'Gagal menyimpan data calon penerima ke server.'
      );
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
      setUploadError(
        'Tidak ada baris data valid yang siap disimpan. Perbaiki file Excel Anda terlebih dahulu.'
      );
      return;
    }

    const periodeDipilih = normalisasiTahunPeriode(uploadPeriode || periode);
    setIsSubmittingTambah(true);
    isBatchBusyRef.current = true;
    let authExpired = false;

    try {
      const latestRecipients = await listScholarshipRecipients();
      setDataPenerimaSnapshot(latestRecipients);
      const barisSiapUpload = barisValidSiapSimpan.filter(
        (row) => !cariPenerimaAktifByNim(latestRecipients, row.nim)
      );
      const jumlahDiblokirAktif = barisValidSiapSimpan.length - barisSiapUpload.length;

      if (barisSiapUpload.length === 0) {
        setUploadError(
          'Seluruh baris valid tidak dapat disimpan karena mahasiswa masih berstatus Penerima beasiswa aktif.'
        );
        return;
      }

      let berhasil = 0;
      const gagalList: PromiseRejectedResult[] = [];

      for (let i = 0; i < barisSiapUpload.length; i += UPLOAD_CHUNK_SIZE) {
        const chunk = barisSiapUpload.slice(i, i + UPLOAD_CHUNK_SIZE);
        const hasilChunk = await Promise.allSettled(
          chunk.map((row) =>
            saveScholarshipApplicant({
              nim: row.nim,
              nama: row.nama,
              semester: row.semester as number,
              fakultas: row.fakultas as string,
              prodi: row.prodi as string,
              mendaftarBeasiswa: uploadBeasiswa,
              status: 'Calon Penerima',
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
        const alasanPertama =
          gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        setUploadError(
          alasanPertama ||
            'Seluruh data gagal disimpan ke server. Silakan periksa koneksi atau coba lagi.'
        );
        return;
      }

      setPeriode(periodeDipilih);
      setCurrentPage(1);

      const rincianSkip: string[] = [];
      if (jumlahDuplikatUpload > 0) rincianSkip.push(`${jumlahDuplikatUpload} duplikat dilewati`);
      if (jumlahDiblokirAktif > 0) {
        rincianSkip.push(`${jumlahDiblokirAktif} masih penerima aktif dilewati`);
      }
      if (jumlahInvalidUpload > 0) {
        rincianSkip.push(`${jumlahInvalidUpload} baris tidak valid dilewati`);
      }
      if (gagal > 0) {
        const alasanPertama =
          gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        rincianSkip.push(
          alasanPertama ? `${gagal} gagal disimpan (${alasanPertama})` : `${gagal} gagal disimpan`
        );
      }

      setPesanSukses(
        `${berhasil} mahasiswa berhasil diimpor sebagai Calon Penerima ${uploadBeasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}${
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
      setUploadError(
        error instanceof Error ? error.message : 'Gagal menyimpan data Excel ke server.'
      );
    } finally {
      isBatchBusyRef.current = false;
      if (!authExpired) {
        await muatCalon({ force: true });
      }
      setIsSubmittingTambah(false);
    }
  };

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  const handleChangeBeasiswaForm = (
    beasiswaBaru: string,
    preferensiGenBI?: Exclude<SemesterPeriode, 'Tahunan'>
  ) => {
    setFormData((prev) => ({
      ...prev,
      mendaftarBeasiswa: beasiswaBaru,
      semesterPeriode: isKebanksentralan(beasiswaBaru)
        ? prev.semesterPeriode === 'Tahunan'
          ? preferensiGenBI || defaultSemesterGenBI()
          : prev.semesterPeriode
        : 'Tahunan',
    }));
  };

  const handleOpenDetail = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (mhs: MahasiswaCalon) => {
    if (mhs.status === 'Tidak Lulus') return;
    const beasiswaNorm =
      normalisasiFilterBeasiswa(mhs.mendaftarBeasiswa) || mhs.mendaftarBeasiswa;
    setSelectedMhs(mhs);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      mendaftarBeasiswa: beasiswaNorm,
      status: mhs.status,
      periode: normalisasiTahunPeriode(mhs.periode || periode),
      semesterPeriode: normalisasiSemesterPeriode(beasiswaNorm, mhs.semesterPeriode),
    });
    setActiveModal('edit');
  };

  const handleOpenKonfirmasiDaftarUlang = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    setActiveModal('konfirmasi-ulang');
  };

  const handleOpenDaftarUlang = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    const semesterBerikutnya = Math.min(8, (Number(mhs.semester) || 1) + 1);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(semesterBerikutnya),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      mendaftarBeasiswa: 'KIP Kuliah',
      status: 'Calon Penerima',
      periode: normalisasiTahunPeriode(periode),
      semesterPeriode: 'Tahunan',
    });
    setActiveModal('daftar-ulang');
  };

  const handleOpenHapus = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    setActiveModal('hapus');
  };

  const handleResetFilter = () => {
    setFilterState(filterKosong);
    setCurrentPage(1);
    setSelectedIds([]);
  };

  const ringkasanFilter = [
    filterState.beasiswa,
    filterState.semesterPeriode,
    filterState.fakultas,
    filterState.prodi,
    filterState.statusMahasiswa,
  ].filter(Boolean);

  const availableProdi = filterState.fakultas ? prodiMapping[filterState.fakultas] || [] : [];
  const availableProdiForm = prodiMapping[formData.fakultas] || ['Informatika'];
  const availableProdiManual = manualForm.fakultas ? prodiMapping[manualForm.fakultas] || [] : [];

  const dataTerfilter = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    const periodeNorm = normalisasiTahunPeriode(periode);
    const filterBeasiswaNorm = normalisasiFilterBeasiswa(filterState.beasiswa).toLowerCase();

    return dataCalonMahasiswa.filter((item) => {
      if (item.status === 'Penerima') return false;
      const cocokPeriode = normalisasiTahunPeriode(item.periode) === periodeNorm;
      const cocokSemesterPeriode =
        !filterState.semesterPeriode || item.semesterPeriode === filterState.semesterPeriode;
      const cocokCari =
        !searchTerm ||
        item.nama.toLowerCase().includes(searchTerm) ||
        item.nim.trim().toLowerCase().includes(searchTerm);
      const cocokBeasiswa =
        !filterBeasiswaNorm ||
        normalisasiFilterBeasiswa(item.mendaftarBeasiswa).toLowerCase() === filterBeasiswaNorm;
      const cocokFakultas = !filterState.fakultas || item.fakultas === filterState.fakultas;
      const cocokProdi = !filterState.prodi || item.prodi === filterState.prodi;
      const cocokStatus =
        !filterState.statusMahasiswa || item.status === filterState.statusMahasiswa;
      return (
        cocokPeriode &&
        cocokSemesterPeriode &&
        cocokCari &&
        cocokBeasiswa &&
        cocokFakultas &&
        cocokProdi &&
        cocokStatus
      );
    });
  }, [dataCalonMahasiswa, search, periode, filterState]);

  const dataAktifTerfilter = useMemo(
    () => dataTerfilter.filter((item) => item.status !== 'Tidak Lulus'),
    [dataTerfilter]
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedTargetRows = useMemo(
    () => dataAktifTerfilter.filter((item) => selectedIdSet.has(item.id)),
    [dataAktifTerfilter, selectedIdSet]
  );

  const totalCalonUnik = dataTerfilter.length;
  const totalPages = Math.max(1, Math.ceil(totalCalonUnik / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;

  const dataHalaman = useMemo(
    () =>
      dataTerfilter
        .slice(startIndex, startIndex + ITEMS_PER_PAGE)
        .map((item, idx) => ({
          no: startIndex + idx + 1,
          item,
        })),
    [dataTerfilter, startIndex]
  );

  const activeIdsOnPage = useMemo(
    () =>
      dataHalaman
        .filter(({ item }) => item.status !== 'Tidak Lulus')
        .map(({ item }) => item.id),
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

  const handleToggleSelectRow = (id: string, terkunci: boolean) => {
    if (terkunci) return;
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

  const handleOpenBulkModal = (target: BulkTargetCalonStatus) => {
    if (selectedTargetRows.length === 0) return;
    setBulkTargetStatus(target);
    setBulkError('');
    setActiveModal('bulk-status');
  };

  const handleOpenBulkDeleteModal = () => {
    if (selectedTargetRows.length === 0) return;
    setBulkError('');
    setActiveModal('bulk-delete');
  };

  const previewBulkRows = useMemo(() => selectedTargetRows.slice(0, 5), [selectedTargetRows]);

  const handleKonfirmasiBulkStatus = async () => {
    if (isSubmittingBulk || selectedTargetRows.length === 0) return;

    const targetRows = selectedTargetRows;
    setIsSubmittingBulk(true);
    setBulkError('');
    isBatchBusyRef.current = true;
    let authExpired = false;
    const berhasil: string[] = [];
    const gagal: string[] = [];

    try {
      for (const mhs of targetRows) {
        try {
          await updateScholarshipApplicant(mhs.id, { status: bulkTargetStatus });
          berhasil.push(`${mhs.nama} (${mhs.nim})`);
        } catch (err) {
          if (isAuthExpiredError(err)) {
            authExpired = true;
            handleSessionExpired();
            return;
          }
          gagal.push(`${mhs.nim}: ${err instanceof Error ? err.message : 'Gagal diperbarui'}`);
        }
      }

      if (berhasil.length > 0) {
        setSelectedIds([]);
        setActiveModal(null);
        if (gagal.length === 0) {
          setPesanSukses(
            bulkTargetStatus === 'Penerima'
              ? `${berhasil.length} mahasiswa berhasil ditetapkan sebagai Penerima dan dipindahkan ke Data Penerima.`
              : `${berhasil.length} mahasiswa berhasil ditandai sebagai Tidak Lulus.`
          );
        } else {
          setPesanSukses(
            `${berhasil.length} data diperbarui, ${gagal.length} gagal:\n${gagal.join('\n')}`
          );
        }
      } else {
        setBulkError(`Gagal memperbarui data:\n${gagal.join('\n')}`);
      }
    } finally {
      isBatchBusyRef.current = false;
      if (!authExpired) {
        await muatCalon({ force: true });
      }
      setIsSubmittingBulk(false);
    }
  };

  const handleKonfirmasiBulkDelete = async () => {
    if (isSubmittingBulk || selectedTargetRows.length === 0) return;

    const targetRows = selectedTargetRows;
    setIsSubmittingBulk(true);
    setBulkError('');
    isBatchBusyRef.current = true;
    let authExpired = false;
    let deletedCount = 0;
    const gagal: string[] = [];

    try {
      for (let i = 0; i < targetRows.length; i += UPLOAD_CHUNK_SIZE) {
        const chunk = targetRows.slice(i, i + UPLOAD_CHUNK_SIZE);
        const hasilChunk = await Promise.allSettled(
          chunk.map((mhs) => deleteScholarshipApplicant(mhs.id))
        );

        for (let idx = 0; idx < hasilChunk.length; idx += 1) {
          const r = hasilChunk[idx];
          if (r.status === 'fulfilled') {
            deletedCount += 1;
            continue;
          }
          if (isAuthExpiredError(r.reason)) {
            authExpired = true;
            handleSessionExpired();
            return;
          }
          const item = chunk[idx];
          gagal.push(
            `${item.nim}: ${r.reason instanceof Error ? r.reason.message : 'Gagal dihapus'}`
          );
        }
      }

      if (deletedCount > 0) {
        setSelectedIds([]);
        setActiveModal(null);
        setPesanSukses(
          gagal.length === 0
            ? `${deletedCount} data calon penerima berhasil dihapus.`
            : `${deletedCount} data dihapus, ${gagal.length} gagal:\n${gagal.join('\n')}`
        );
      } else {
        setBulkError(`Gagal menghapus data:\n${gagal.join('\n')}`);
      }
    } finally {
      isBatchBusyRef.current = false;
      if (!authExpired) {
        await muatCalon({ force: true });
      }
      setIsSubmittingBulk(false);
    }
  };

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
    const batchTerpilih = buatKunciBatch(
      selectedMhs.mendaftarBeasiswa,
      selectedMhs.periode,
      selectedMhs.semesterPeriode
    );
    const penerimaDenganNim = riwayatPenerima.filter(
      (p) => p.nim.trim().toLowerCase() === nimTarget
    );
    const penerimaLain = penerimaDenganNim.filter((p) => {
      if (p.applicantId && p.applicantId === selectedMhs.id) return false;
      const batchPenerima = buatKunciBatch(p.beasiswa, p.periode, p.semesterPeriode);
      return !(
        selectedMhs.status.trim().toLowerCase() === 'penerima' && batchPenerima === batchTerpilih
      );
    });
    const calonLain = dataCalonMahasiswa.filter(
      (c) => c.nim.trim().toLowerCase() === nimTarget && c.id !== selectedMhs.id
    );

    const recipientIds = new Set<string>(penerimaDenganNim.map((r) => r.id));
    const linkedApplicantIds = new Set<string>([
      selectedMhs.id,
      ...penerimaDenganNim.map((r) => r.applicantId).filter((val): val is string => Boolean(val)),
    ]);
    const recipientBatchKeys = new Set<string>(
      penerimaDenganNim.map((r) => buatKunciBatch(r.beasiswa, r.periode, r.semesterPeriode))
    );
    const applicantIds = new Set<string>([selectedMhs.id, ...calonLain.map((c) => c.id)]);

    const hasil: Array<{
      key: string;
      id: string;
      sourceType: 'recipient' | 'applicant' | 'archive';
      sumber?: string;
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
        id: r.id,
        sourceType: 'recipient',
        beasiswa: r.beasiswa,
        sumberLabel: 'Data Penerima',
        periode: normalisasiTahunPeriode(r.periode),
        semesterPeriode: normalisasiSemesterPeriode(r.beasiswa, r.semesterPeriode),
        semester: r.semester,
        status: r.status,
        sortTime: Date.parse(r.updatedAt || r.createdAt) || 0,
      });
    }

    for (const c of calonLain) {
      const periodeNorm = normalisasiTahunPeriode(c.periode);
      const semNorm = normalisasiSemesterPeriode(c.mendaftarBeasiswa, c.semesterPeriode);
      const batchKey = buatKunciBatch(c.mendaftarBeasiswa, periodeNorm, semNorm);

      if (linkedApplicantIds.has(c.id)) continue;
      if (c.status.trim().toLowerCase() === 'penerima' && recipientBatchKeys.has(batchKey)) {
        continue;
      }

      hasil.push({
        key: `app-${c.id}`,
        id: c.id,
        sourceType: 'applicant',
        beasiswa: c.mendaftarBeasiswa || 'Beasiswa',
        sumberLabel: 'Pendaftaran',
        periode: periodeNorm,
        semesterPeriode: semNorm,
        semester: Number(c.semester) || null,
        status: c.status || 'Calon Penerima',
        sortTime: 0,
      });
    }

    const arsipKeys = new Set<string>();
    for (const a of arsipRiwayat) {
      if (a.nim.trim().toLowerCase() !== nimTarget) continue;

      const periodeNorm = normalisasiTahunPeriode(a.periode);
      const semNorm = normalisasiSemesterPeriode(a.beasiswa, a.semesterPeriode);
      const batchKey = buatKunciBatch(a.beasiswa, periodeNorm, semNorm);
      const dedupeKey = a.sourceId
        ? `${a.sumber}|${a.sourceId}|${a.status.trim().toLowerCase()}`
        : `${a.sumber}|${batchKey}|${a.status.trim().toLowerCase()}`;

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
      if (
        a.sumber === 'Calon Penerima' &&
        a.status.trim().toLowerCase() === 'penerima' &&
        recipientBatchKeys.has(batchKey)
      ) {
        continue;
      }

      hasil.push({
        key: `his-${a.id}`,
        id: a.id,
        sourceType: 'archive',
        sumber: a.sumber,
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
  }, [selectedMhs, dataCalonMahasiswa, riwayatPenerima, arsipRiwayat]);

  const arsipRiwayatTerkait = riwayatTerpadu
    .filter((item) => item.sourceType === 'archive')
    .map((item) => ({
      id: item.id,
      sumber: item.sumber || '',
      beasiswa: item.beasiswa,
      periode: item.periode,
      semesterPeriode: item.semesterPeriode,
      semester: item.semester,
      status: item.status,
    }));
  const riwayatPenerimaTerkait = riwayatTerpadu
    .filter((item) => item.sourceType === 'recipient')
    .map((item) => ({
      id: item.id,
      beasiswa: item.beasiswa,
      periode: item.periode,
      semesterPeriode: item.semesterPeriode,
      semester: item.semester,
      status: item.status,
    }));
  const riwayatPendaftaranLain = riwayatTerpadu
    .filter((item) => item.sourceType === 'applicant')
    .map((item) => ({
      id: item.id,
      mendaftarBeasiswa: item.beasiswa,
      periode: item.periode,
      semesterPeriode: item.semesterPeriode,
      semester: item.semester,
      status: item.status,
    }));

  const renderFieldSemesterPeriode = () => (
    <div>
      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode Semester</label>
      {isKebanksentralan(formData.mendaftarBeasiswa) ? (
        <div className="relative">
          <select
            value={formData.semesterPeriode === 'Tahunan' ? defaultSemesterGenBI() : formData.semesterPeriode}
            onChange={(e) =>
              setFormData({
                ...formData,
                semesterPeriode: e.target.value as Exclude<SemesterPeriode, 'Tahunan'>,
              })
            }
            className={selectFieldClass}
          >
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
          <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      ) : (
        <input type="text" value="Tahunan" disabled className={disabledFieldClass} />
      )}
      <p className="text-[10px] text-gray-500 mt-1">
        {isKebanksentralan(formData.mendaftarBeasiswa)
          ? 'Kebanksentralan menggunakan siklus Ganjil / Genap.'
          : 'Otomatis Tahunan untuk KIP Kuliah dan VDMI.'}
      </p>
    </div>
  );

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
                setLapStatus(e.target.value as FilterStatusCalonPdf);
                setLapError('');
              }}
              className={selectFieldClass}
            >
              <option value="">Semua Status</option>
              <option value="Calon Penerima">Calon Penerima</option>
              <option value="Tidak Lulus">Tidak Lulus</option>
            </select>
            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-700">Jumlah data siap diunduh:</span>
          <span className="font-bold text-[#1B5299]">{dataLaporanTerfilter.length} Pendaftar</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
            Calon Penerima: {ringkasanLaporan.calonPenerima}
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
            Tidak Lulus: {ringkasanLaporan.tidakLulus}
          </span>
        </div>
      </div>

      {dataLaporanTerfilter.length === 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Tidak ada data calon penerima yang sesuai dengan kombinasi filter ini. Ubah filter terlebih dahulu untuk mengunduh laporan.
          </span>
        </div>
      )}

      {lapError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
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

      <SidebarBiro currentMenu="beasiswa-calon" onLogout={handleLogout} />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        <header
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter relative z-50 bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_4px_12px_-2px_rgba(15,23,42,0.05)] px-5 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shrink-0"
        >
          <div className="min-w-0 flex items-start gap-3">
            <span className="hidden sm:block w-1 h-11 rounded-full bg-[#0B1E36] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <span>Beasiswa</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-semibold">Data Calon</span>
              </nav>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Data Calon Penerima
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Data mahasiswa pendaftar beasiswa, riwayat seleksi, serta pengelolaan data.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-lg px-3 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <label htmlFor="filter-periode-calon" className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Periode:
              </label>
              <select
                id="filter-periode-calon"
                value={periode}
                onChange={(e) => {
                  setPeriode(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-1"
              >
                {opsiPeriodeTersedia.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-lg px-3 transition-colors">
              <label htmlFor="filter-beasiswa-calon" className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Beasiswa:
              </label>
              <select
                id="filter-beasiswa-calon"
                value={filterState.beasiswa}
                onChange={(e) => {
                  setFilterState({ ...filterState, beasiswa: e.target.value });
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-1"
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
                disabled={dataLaporanTerfilter.length === 0 || isExporting}
                aria-haspopup="menu"
                aria-expanded={isDownloadMenuOpen}
                title={dataLaporanTerfilter.length === 0 ? 'Tidak ada data untuk diunduh' : 'Pilih format laporan yang akan diunduh'}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-800 disabled:text-slate-400 border border-slate-300 hover:border-slate-400 disabled:border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Membuat file...' : 'Unduh'}</span>
                <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${isDownloadMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDownloadMenuOpen && (
                <div
                  role="menu"
                  aria-label="Pilih format unduhan"
                  className="absolute left-0 lg:left-auto lg:right-0 mt-1.5 w-52 bg-white rounded-lg border border-slate-200 shadow-lg py-1.5 z-[60]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      bukaModalLaporan('pdf');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-md bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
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
                    <span className="w-7 h-7 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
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

            <span className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => handleOpenTambahData('manual')}
              className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-lg shadow-[0_2px_6px_rgba(11,30,54,0.22)] transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data</span>
            </button>
          </div>
        </header>

        {pesanSukses && (
          <div className="mb-5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
              <p className="text-xs font-medium text-emerald-800 leading-relaxed whitespace-pre-line">
                {pesanSukses}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-600 hover:text-emerald-900 cursor-pointer shrink-0"
              aria-label="Tutup pesan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMuat && (
          <div className="mb-5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-rose-900">Gagal memuat data</p>
                <p className="text-xs font-medium text-rose-800 mt-0.5 leading-relaxed whitespace-pre-line">
                  {errorMuat}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMuat('')}
              className="text-rose-600 hover:text-rose-900 cursor-pointer shrink-0"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          style={{ animationDelay: '70ms' }}
          className="animate-card-enter bg-white p-5 rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] mb-6 shrink-0"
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
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 rounded-lg text-xs outline-none bg-slate-50/70 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-800 mb-1.5">Filter</label>
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="w-full px-4 py-2.5 border border-slate-300 hover:border-slate-400 rounded-lg text-xs flex justify-between items-center gap-2 cursor-pointer bg-slate-50/70 hover:bg-slate-100/70 text-slate-700 transition-colors"
              >
                <span className="truncate font-medium">
                  {ringkasanFilter.length > 0 ? `Filter: ${ringkasanFilter.join(' · ')}` : 'Semua kriteria'}
                </span>
                <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {selectedTargetRows.length > 0 && (
          <div
            style={{ animationDelay: '105ms' }}
            className="animate-card-enter bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] px-4 py-3 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="min-w-6.5 h-6.5 px-2 rounded-lg bg-[#0B1E36] text-white font-bold tabular-nums inline-flex items-center justify-center text-[11px] shrink-0">
                {selectedTargetRows.length}
              </span>
              <span className="font-medium text-slate-700">mahasiswa dipilih untuk pembaruan status</span>
              {dataAktifTerfilter.length > selectedTargetRows.length && (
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
                onClick={() => handleOpenBulkModal('Penerima')}
                className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tetapkan Penerima
              </button>
              <button
                type="button"
                onClick={() => handleOpenBulkModal('Tidak Lulus')}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tandai Tidak Lulus
              </button>
              <button
                type="button"
                onClick={handleOpenBulkDeleteModal}
                className="px-4 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Hapus Terpilih
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-4 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        <section
          style={{ animationDelay: '140ms' }}
          className="animate-card-enter bg-white p-6 rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] mb-20 shrink-0"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Daftar mahasiswa</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Menampilkan data mahasiswa calon penerima beasiswa</p>
            </div>
            <span className="text-xs bg-white border border-slate-300/80 text-slate-700 font-semibold px-4 py-1.5 rounded-full self-start sm:self-auto">
              Total Calon Penerima:{' '}
              <span className="font-bold text-[#1B5299]">{totalCalonUnik} Mahasiswa</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50/90 text-slate-500 font-bold uppercase text-[10px] tracking-wider border-y border-slate-200">
                <tr>
                  <th className="p-3.5 w-10 text-center">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={isAllPageSelected}
                      disabled={activeIdsOnPage.length === 0}
                      onChange={handleToggleSelectAllPage}
                      aria-label="Pilih semua calon penerima aktif di halaman ini"
                      title={
                        activeIdsOnPage.length === 0
                          ? 'Tidak ada calon penerima aktif di halaman ini'
                          : 'Pilih semua calon penerima aktif di halaman ini'
                      }
                      className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed align-middle"
                    />
                  </th>
                  <th className="p-3.5 w-12 text-center">NO</th>
                  <th className="p-3.5">NIM</th>
                  <th className="p-3.5">NAMA LENGKAP</th>
                  <th className="p-3.5 text-center">SEMESTER</th>
                  <th className="p-3.5">FAKULTAS</th>
                  <th className="p-3.5">PROGRAM STUDI</th>
                  <th className="p-3.5">MENDAFTAR BEASISWA</th>
                  <th className="p-3.5 text-center">KETERANGAN</th>
                  <th className="p-3.5 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataHalaman.length > 0 ? (
                  dataHalaman.map(({ no, item }) => {
                    const terkunci = item.status === 'Tidak Lulus';
                    const isChecked = selectedIdSet.has(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${isChecked ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'hover:bg-slate-50/80'}`}
                      >
                        <td className="p-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={terkunci}
                            onChange={() => handleToggleSelectRow(item.id, terkunci)}
                            aria-label={`Pilih ${item.nama}`}
                            title={terkunci ? `Data terkunci (${item.status})` : `Pilih ${item.nama}`}
                            className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed align-middle"
                          />
                        </td>
                        <td className="p-3.5 text-center text-slate-600 font-medium">{no}</td>
                        <td className="p-3.5 font-mono text-slate-700 font-semibold">{item.nim}</td>
                        <td className="p-3.5 font-bold text-slate-900">{item.nama}</td>
                        <td className="p-3.5 text-center text-slate-600">{item.semester}</td>
                        <td className="p-3.5 text-slate-600">{item.fakultas}</td>
                        <td className="p-3.5 text-slate-600">{item.prodi}</td>
                        <td className="p-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-3 py-1 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-700">
                              {item.mendaftarBeasiswa}
                            </span>
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-semibold border ${getBadgeSemesterPeriodeClass(item.semesterPeriode)}`}
                            >
                              {item.semesterPeriode}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`inline-flex items-center px-3.5 py-1 rounded-full text-[10px] font-semibold ${
                              item.status === 'Calon Penerima'
                                ? 'bg-amber-50 text-amber-700'
                                : item.status === 'Penerima'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex justify-center items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(item)}
                              className="px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg font-semibold text-xs transition-all duration-200 cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarUlang(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-amber-500/12 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-400/35 hover:border-amber-500 rounded-lg transition-all duration-200 cursor-pointer"
                                title="Data terkunci (Tidak Lulus) · Klik untuk mendaftarkan beasiswa baru"
                                aria-label="Data terkunci"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-[#0F294A]/10 hover:bg-[#0F294A] text-[#0F294A] hover:text-amber-300 border border-[#0F294A]/20 hover:border-[#0F294A] rounded-lg transition-all duration-200 cursor-pointer"
                                title="Edit"
                                aria-label="Edit"
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenHapus(item)}
                              className="w-8 h-8 inline-flex items-center justify-center bg-rose-500/12 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-400/30 hover:border-rose-600 rounded-lg transition-all duration-200 cursor-pointer"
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
                    <td colSpan={10} className="p-10 text-center">
                      <p className="text-xs font-semibold text-slate-600">Belum ada data calon penerima beasiswa</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Data mahasiswa calon penerima pada periode {periode}
                        {filterState.semesterPeriode ? ` (${filterState.semesterPeriode})` : ''} akan tampil di sini.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
            <span>
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              {safePage > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm transition-colors"
                >
                  ◄
                </button>
              )}
              {safePage < totalPages && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm transition-colors"
                >
                  ►
                </button>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-4 border-t border-slate-300/70 text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
          <span>© 2026 SI-BEO · Satu Akses.</span>
          <span>Biro Kemahasiswaan · Universitas Katolik De La Salle Manado</span>
        </footer>
      </main>

      {/* MODAL UNDUH LAPORAN PDF */}
      {isPdfOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0B1E36] text-white flex items-center justify-center shadow-sm shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Unduh Laporan PDF</h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih program beasiswa, periode, dan status data yang akan diunduh
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => tutupModalLaporan('pdf')}
                disabled={isExporting}
                className="w-8 h-8 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUnduhPdf} className="p-6 space-y-4 text-xs">
              {renderFormLaporan()}

              <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => tutupModalLaporan('pdf')}
                  disabled={isExporting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isExporting || dataLaporanTerfilter.length === 0}
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Unduh Laporan Excel</h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih program beasiswa, periode, dan status data yang akan diunduh
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => tutupModalLaporan('excel')}
                disabled={isExporting}
                className="w-8 h-8 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUnduhExcel} className="p-6 space-y-4 text-xs">
              {renderFormLaporan()}

              <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => tutupModalLaporan('excel')}
                  disabled={isExporting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isExporting || dataLaporanTerfilter.length === 0}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0B1E36] text-white flex items-center justify-center shadow-sm shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Tambah Data Calon Penerima</h3>
                  <p className="text-[11px] text-slate-500">
                    Input mahasiswa satuan secara manual atau impor massal dari file Excel
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleTutupTambahData}
                disabled={isSubmittingTambah}
                className="w-8 h-8 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pt-4 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  disabled={isSubmittingTambah}
                  onClick={() => {
                    setTabTambah('manual');
                    setManualError('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'manual'
                      ? 'bg-white text-[#0B1E36] shadow-sm border border-slate-200/80'
                      : 'text-slate-500 hover:text-slate-800'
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
                  className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'excel'
                      ? 'bg-white text-[#0B1E36] shadow-sm border border-slate-200/80'
                      : 'text-slate-500 hover:text-slate-800'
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
                        Periode Pendaftaran <span className="text-rose-500">*</span>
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
                      <input type="text" value="Calon Penerima" disabled className={disabledFieldClass} />
                    </div>
                  </div>

                  {manualError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{manualError}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={handleTutupTambahData}
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {isSubmittingTambah ? 'Menyimpan...' : 'Simpan Calon Penerima'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSimpanUploadExcel} className="space-y-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 text-[11px]">Format Baku Excel (5 Kolom)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Kolom lain otomatis diabaikan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUnduhTemplateExcel}
                      className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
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
                        Periode Pendaftaran <span className="text-rose-500">*</span>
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
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50/70 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                      required={parsedUploadRows.length === 0}
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Semua baris valid otomatis dicatat sebagai <span className="font-semibold text-slate-700">Calon Penerima</span>.
                    </p>
                  </div>

                  {peringatanNamaFile && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{peringatanNamaFile}</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {evaluasiUploadRows.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="inline-flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-bold text-slate-800 truncate">{uploadFileName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {barisValidSiapSimpan.length} Valid
                          </span>
                          {jumlahDuplikatUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                              {jumlahDuplikatUpload} Duplikat
                            </span>
                          )}
                          {jumlahInvalidUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                              {jumlahInvalidUpload} Perlu Diperbaiki
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto max-h-52 overflow-y-auto">
                          <table className="w-full text-left text-[11px] whitespace-nowrap">
                            <thead className="bg-slate-50 text-slate-500 font-bold sticky top-0 border-b border-slate-200">
                              <tr>
                                <th className="py-2 px-3">Baris</th>
                                <th className="py-2 px-3">NIM</th>
                                <th className="py-2 px-3">Nama</th>
                                <th className="py-2 px-3 text-center">Smt</th>
                                <th className="py-2 px-3">Fakultas / Prodi</th>
                                <th className="py-2 px-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {evaluasiUploadRows.slice(0, 20).map((row) => (
                                <tr
                                  key={`${row.barisExcel}-${row.nim}`}
                                  className={
                                    row.statusValidasi === 'invalid'
                                      ? 'bg-rose-50/40'
                                      : row.statusValidasi === 'duplikat'
                                      ? 'bg-amber-50/40'
                                      : ''
                                  }
                                >
                                  <td className="py-2 px-3 text-slate-400 font-mono">#{row.barisExcel}</td>
                                  <td className="py-2 px-3 font-mono font-semibold text-slate-700">{row.nim || '—'}</td>
                                  <td className="py-2 px-3 font-semibold text-slate-800 max-w-40 truncate">{row.nama || '—'}</td>
                                  <td className="py-2 px-3 text-center text-slate-600">{row.semester ?? (row.rawSemester || '—')}</td>
                                  <td className="py-2 px-3 text-slate-600">
                                    {row.fakultas ?? (row.rawFakultas || '—')} / {row.prodi ?? (row.rawProdi || '—')}
                                  </td>
                                  <td className="py-2 px-3">
                                    {row.statusValidasi === 'valid' ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Valid
                                      </span>
                                    ) : (
                                      <span
                                        className={`font-semibold ${
                                          row.statusValidasi === 'duplikat' ? 'text-amber-700' : 'text-rose-700'
                                        }`}
                                      >
                                        {row.pesanValidasi}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {evaluasiUploadRows.length > 20 && (
                          <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-500">
                            Menampilkan 20 dari {evaluasiUploadRows.length} baris pertama.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-between sm:items-center gap-2 pt-4 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={handleTutupTambahData}
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingTambah || !uploadSemesterPeriodeValid || barisValidSiapSimpan.length === 0}
                      className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
      {activeModal === 'bulk-status' && selectedTargetRows.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  bulkTargetStatus === 'Penerima'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                {bulkTargetStatus === 'Penerima' ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {bulkTargetStatus === 'Penerima'
                    ? `Tetapkan ${selectedTargetRows.length} Mahasiswa sebagai Penerima?`
                    : `Tandai ${selectedTargetRows.length} Mahasiswa sebagai Tidak Lulus?`}
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {bulkTargetStatus === 'Penerima'
                    ? 'Data mahasiswa yang dipilih akan dipindahkan ke halaman Data Penerima.'
                    : 'Baris yang diubah menjadi Tidak Lulus akan dikunci secara permanen.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 divide-y divide-slate-200/70 text-[11px]">
              {previewBulkRows.map((m) => (
                <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{m.nama}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {m.nim} · {m.mendaftarBeasiswa} ({m.semesterPeriode})
                    </p>
                  </div>
                </div>
              ))}
              {selectedTargetRows.length > previewBulkRows.length && (
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-500">
                  + {selectedTargetRows.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="whitespace-pre-line">{bulkError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => void handleKonfirmasiBulkStatus()}
                className={`py-2.5 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
                  bulkTargetStatus === 'Penerima' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isSubmittingBulk
                  ? 'Memproses...'
                  : bulkTargetStatus === 'Penerima'
                  ? 'Ya, Tetapkan Penerima'
                  : 'Ya, Tandai Tidak Lulus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI BULK HAPUS */}
      {activeModal === 'bulk-delete' && selectedTargetRows.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Hapus {selectedTargetRows.length} Data Calon Penerima Terpilih?
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tindakan ini permanen dan data yang dihapus tidak dapat dikembalikan.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 divide-y divide-slate-200/70 text-[11px]">
              {previewBulkRows.map((m) => (
                <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{m.nama}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {m.nim} · {m.mendaftarBeasiswa} ({m.semesterPeriode})
                    </p>
                  </div>
                </div>
              ))}
              {selectedTargetRows.length > previewBulkRows.length && (
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-500">
                  + {selectedTargetRows.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="whitespace-pre-line">{bulkError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmittingBulk}
                onClick={() => void handleKonfirmasiBulkDelete()}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmittingBulk ? 'Menghapus...' : `Ya, Hapus ${selectedTargetRows.length} Data`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL (MURNI READ-ONLY UNTUK INFORMASI & RIWAYAT) */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <p className="text-[10px] font-bold text-[#1B5299] uppercase tracking-wider">INFORMASI &amp; RIWAYAT SELEKSI</p>
                <h3 className="text-base font-bold text-[#0B2545] mt-0.5">Detail Calon Penerima Beasiswa</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 bg-[#0B2545] text-white rounded-full flex items-center justify-center font-bold text-sm shrink-0">
                  {selectedMhs.nama
                    .split(' ')
                    .slice(0, 2)
                    .map((bagian) => bagian[0])
                    .join('')
                    .toUpperCase() || 'M'}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-gray-900 truncate">{selectedMhs.nama}</h4>
                  <p className="text-[11px] text-gray-500">NIM {selectedMhs.nim}</p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                  selectedMhs.status === 'Penerima'
                    ? 'bg-emerald-100 text-emerald-800'
                    : selectedMhs.status === 'Calon Penerima'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                ● {selectedMhs.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-slate-200/70 bg-white min-w-0">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Fakultas</p>
                <p className="font-bold text-gray-800 mt-0.5 break-words">{selectedMhs.fakultas || '-'}</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200/70 bg-white min-w-0">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Program Studi</p>
                <p className="font-bold text-gray-800 mt-0.5 break-words">{selectedMhs.prodi || '-'}</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200/70 bg-white min-w-0">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Semester</p>
                <p className="font-bold text-gray-800 mt-0.5 break-words">
                  {selectedMhs.semester ? `Semester ${selectedMhs.semester}` : '-'}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">PENGAJUAN BEASISWA SAAT INI</p>
              <div className="p-3.5 border border-slate-200 bg-slate-50/70 rounded-xl flex justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-xs text-gray-900">{selectedMhs.mendaftarBeasiswa}</p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(selectedMhs.semesterPeriode)}`}
                    >
                      {selectedMhs.semesterPeriode}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)} · Semester {selectedMhs.semester} · Status:{' '}
                    <span className="font-semibold text-gray-700">{selectedMhs.status}</span>
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    selectedMhs.status === 'Penerima'
                      ? 'bg-emerald-100 text-emerald-800'
                      : selectedMhs.status === 'Calon Penerima'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {selectedMhs.status}
                </span>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">RIWAYAT BEASISWA &amp; SELEKSI LAIN</p>

              {isLoadingRiwayat ? (
                <div className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60 text-[11px] text-gray-400">
                  Memuat riwayat beasiswa...
                </div>
              ) : riwayatError ? (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-[11px] text-rose-700 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{riwayatError}</span>
                </div>
              ) : arsipRiwayatTerkait.length === 0 &&
                riwayatPenerimaTerkait.length === 0 &&
                riwayatPendaftaranLain.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-[11px] text-gray-400">
                  Belum ada catatan riwayat penerima atau pendaftaran lain untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {arsipRiwayatTerkait.map((a) => {
                    const sp = normalisasiSemesterPeriode(a.beasiswa, a.semesterPeriode);
                    return (
                      <div
                        key={a.id}
                        className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60 flex justify-between items-center gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-gray-800">{a.beasiswa}</p>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(sp)}`}>
                              {sp}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            Riwayat {a.sumber} · {formatLabelPeriode(a.periode, sp)} · Semester {a.semester ?? '-'}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            a.status === 'Penerima'
                              ? 'bg-emerald-100 text-emerald-800'
                              : a.status === 'Calon Penerima'
                              ? 'bg-amber-100 text-amber-800'
                              : a.status === 'Selesai'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </div>
                    );
                  })}

                  {riwayatPenerimaTerkait.map((p) => {
                    const sp = normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60 flex justify-between items-center gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-gray-800">{p.beasiswa}</p>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(sp)}`}>
                              {sp}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            Data Penerima · {formatLabelPeriode(p.periode, sp)} · Semester {p.semester}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            p.status === 'Penerima'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'Selesai'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    );
                  })}

                  {riwayatPendaftaranLain.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-gray-800">{c.mendaftarBeasiswa}</p>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(c.semesterPeriode)}`}>
                            {c.semesterPeriode}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          Pendaftaran Lain · {formatLabelPeriode(c.periode, c.semesterPeriode)} · Semester {c.semester}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          c.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.status === 'Calon Penerima'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="px-5 py-2 bg-[#1B5299] hover:bg-[#15427c] text-white rounded-lg font-semibold text-xs cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA (KHUSUS STATUS CALON PENERIMA AKTIF) */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Edit Data Calon Penerima</h3>
                  <p className="text-[10px] text-gray-500">Perbarui data dan status seleksi calon penerima beasiswa</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 hover:text-gray-600 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!selectedMhs || isSubmitting) return;
                const periodeDipilih = normalisasiTahunPeriode(formData.periode || periode);
                const semesterPeriodeDipilih = normalisasiSemesterPeriode(
                  formData.mendaftarBeasiswa,
                  formData.semesterPeriode
                );
                const namaBersih = formData.nama.replace(/\s+/g, ' ').trim();
                const nimBersih = formData.nim.replace(/\D/g, '').trim();

                if (!nimBersih) {
                  window.alert('NIM wajib diisi dan hanya boleh berisi angka.');
                  return;
                }
                if (!namaBersih) {
                  window.alert('Nama lengkap wajib diisi.');
                  return;
                }

                if (formData.status === 'Calon Penerima') {
                  const penerimaAktif = cariPenerimaAktifByNim(dataPenerimaSnapshot, nimBersih, selectedMhs.id);
                  if (penerimaAktif) {
                    window.alert(formatPesanPenerimaAktif(penerimaAktif));
                    return;
                  }
                }

                const sudahAda =
                  dataCalonMahasiswa.some(
                    (item) =>
                      item.id !== selectedMhs.id &&
                      item.nim.trim().toLowerCase() === nimBersih.toLowerCase() &&
                      normalisasiTahunPeriode(item.periode) === periodeDipilih &&
                      normalisasiFilterBeasiswa(item.mendaftarBeasiswa).toLowerCase() ===
                        normalisasiFilterBeasiswa(formData.mendaftarBeasiswa).toLowerCase() &&
                      item.semesterPeriode === semesterPeriodeDipilih
                  ) ||
                  dataPenerimaSnapshot.some(
                    (p) =>
                      p.applicantId !== selectedMhs.id &&
                      String(p.nim || '').trim().toLowerCase() === nimBersih.toLowerCase() &&
                      normalisasiTahunPeriode(p.periode) === periodeDipilih &&
                      normalisasiFilterBeasiswa(p.beasiswa).toLowerCase() ===
                        normalisasiFilterBeasiswa(formData.mendaftarBeasiswa).toLowerCase() &&
                      normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode) === semesterPeriodeDipilih
                  );
                if (sudahAda) {
                  window.alert(
                    `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar pada ${formData.mendaftarBeasiswa} (${semesterPeriodeDipilih}) periode ${periodeDipilih}.`
                  );
                  return;
                }

                setIsSubmitting(true);
                let authExpired = false;
                try {
                  if (formData.status === 'Calon Penerima') {
                    const latestRecipients = await listScholarshipRecipients();
                    setDataPenerimaSnapshot(latestRecipients);
                    const penerimaAktifTerbaru = cariPenerimaAktifByNim(latestRecipients, nimBersih, selectedMhs.id);
                    if (penerimaAktifTerbaru) {
                      window.alert(formatPesanPenerimaAktif(penerimaAktifTerbaru));
                      return;
                    }
                  }

                  await updateScholarshipApplicant(selectedMhs.id, {
                    ...formData,
                    nama: namaBersih,
                    nim: nimBersih,
                    semester: Number(formData.semester),
                    periode: periodeDipilih,
                    semesterPeriode: semesterPeriodeDipilih,
                  });
                  setPesanSukses(
                    formData.status === 'Penerima'
                      ? `${namaBersih} (${nimBersih}) berhasil ditetapkan sebagai Penerima (${formData.mendaftarBeasiswa} · ${formatLabelPeriode(
                          periodeDipilih,
                          semesterPeriodeDipilih
                        )}) dan dipindahkan ke Data Penerima.`
                      : `Data ${namaBersih} (${nimBersih}) berhasil diperbarui.`
                  );
                  setActiveModal(null);
                  await muatCalon({ force: true });
                } catch (error) {
                  if (isAuthExpiredError(error)) {
                    authExpired = true;
                    handleSessionExpired();
                    return;
                  }
                  window.alert(error instanceof Error ? error.message : 'Gagal memperbarui calon penerima.');
                } finally {
                  if (!authExpired) {
                    setIsSubmitting(false);
                  }
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">NIM</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]+"
                    title="NIM hanya boleh berisi angka"
                    value={formData.nim}
                    onChange={(e) => setFormData({ ...formData, nim: e.target.value.replace(/\D/g, '') })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Fakultas</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Program Studi</label>
                  <div className="relative">
                    <select
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectFieldClass}
                    >
                      {availableProdiForm.map((p: string) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Semester</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Mendaftar Beasiswa</label>
                  <div className="relative">
                    <select
                      value={formData.mendaftarBeasiswa}
                      onChange={(e) => handleChangeBeasiswaForm(e.target.value)}
                      className={selectFieldClass}
                    >
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Program Bantuan Kebanksentralan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode (Tahun Akademik)</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                {renderFieldSemesterPeriode()}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status Keterangan</label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className={selectFieldClass}
                    >
                      <option value="Calon Penerima">Calon Penerima</option>
                      <option value="Penerima">Penerima</option>
                      <option value="Tidak Lulus">Tidak Lulus</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {formData.status === 'Penerima' && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] leading-relaxed">
                  Setelah disimpan sebagai <span className="font-bold">Penerima</span>, data ini akan dipindahkan ke{' '}
                  <span className="font-bold">Data Penerima</span> pada{' '}
                  <span className="font-bold">
                    {formatLabelPeriode(
                      formData.periode || periode,
                      normalisasiSemesterPeriode(formData.mendaftarBeasiswa, formData.semesterPeriode)
                    )}
                  </span>
                  . NIM yang sudah aktif pada periode semester yang sama akan ditolak.
                </div>
              )}

              {formData.status === 'Tidak Lulus' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Perhatian: Setelah disimpan sebagai <span className="font-bold">Tidak Lulus</span>, baris ini akan terkunci.
                    Klik ikon gembok kapan saja jika mahasiswa ini mendaftar program beasiswa baru.
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-slate-200 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      bukaModalLaporan('excel');
                    }}
                    disabled={dataLaporanTerfilter.length === 0}
                    className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
                    disabled={dataLaporanTerfilter.length === 0}
                    className="px-4 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SAAT KLIK GEMBOK */}
      {activeModal === 'konfirmasi-ulang' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">Data Seleksi Terkunci ({selectedMhs.status})</h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.mendaftarBeasiswa} ·{' '}
                  {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)} (Semester {selectedMhs.semester})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-gray-700 space-y-1.5 leading-relaxed">
              <p>Data pengajuan ini sudah bersifat final dan tidak dapat diedit lagi.</p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program beasiswa baru? Pengajuan lama akan otomatis diarsipkan ke riwayat dan
                digantikan oleh pendaftaran baru.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleOpenDaftarUlang(selectedMhs)}
                className="py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DAFTAR BEASISWA BARU (DARI CALON TIDAK LULUS) */}
      {activeModal === 'daftar-ulang' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Pendaftaran Beasiswa Baru</h3>
                  <p className="text-[10px] text-gray-500">
                    Riwayat pengajuan lama diarsipkan · Pendaftaran baru menggantikan baris lama
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 hover:text-gray-600 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSubmitting) return;
                const periodeDipilih = normalisasiTahunPeriode(formData.periode || periode);
                const semesterPeriodeDipilih = normalisasiSemesterPeriode(
                  formData.mendaftarBeasiswa,
                  formData.semesterPeriode
                );

                const penerimaAktif = cariPenerimaAktifByNim(dataPenerimaSnapshot, selectedMhs.nim, selectedMhs.id);
                if (penerimaAktif) {
                  window.alert(formatPesanPenerimaAktif(penerimaAktif));
                  return;
                }

                const sudahAda =
                  dataCalonMahasiswa.some(
                    (item) =>
                      item.id !== selectedMhs.id &&
                      item.nim.trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase() &&
                      normalisasiTahunPeriode(item.periode) === periodeDipilih &&
                      normalisasiFilterBeasiswa(item.mendaftarBeasiswa).toLowerCase() ===
                        normalisasiFilterBeasiswa(formData.mendaftarBeasiswa).toLowerCase() &&
                      item.semesterPeriode === semesterPeriodeDipilih
                  ) ||
                  dataPenerimaSnapshot.some(
                    (p) =>
                      p.applicantId !== selectedMhs.id &&
                      String(p.nim || '').trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase() &&
                      normalisasiTahunPeriode(p.periode) === periodeDipilih &&
                      normalisasiFilterBeasiswa(p.beasiswa).toLowerCase() ===
                        normalisasiFilterBeasiswa(formData.mendaftarBeasiswa).toLowerCase() &&
                      normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode) === semesterPeriodeDipilih
                  );
                if (sudahAda) {
                  window.alert(
                    `Mahasiswa dengan NIM ${selectedMhs.nim} sudah terdaftar pada ${formData.mendaftarBeasiswa} (${semesterPeriodeDipilih}) periode ${periodeDipilih}.`
                  );
                  return;
                }

                setIsSubmitting(true);
                let authExpired = false;
                try {
                  const latestRecipients = await listScholarshipRecipients();
                  setDataPenerimaSnapshot(latestRecipients);
                  const penerimaAktifTerbaru = cariPenerimaAktifByNim(latestRecipients, selectedMhs.nim, selectedMhs.id);
                  if (penerimaAktifTerbaru) {
                    window.alert(formatPesanPenerimaAktif(penerimaAktifTerbaru));
                    return;
                  }

                  await reapplyFromScholarshipApplicant(selectedMhs.id, {
                    nim: selectedMhs.nim,
                    nama: selectedMhs.nama,
                    semester: Number(formData.semester),
                    fakultas: formData.fakultas,
                    prodi: formData.prodi,
                    mendaftarBeasiswa: formData.mendaftarBeasiswa,
                    status: 'Calon Penerima',
                    periode: periodeDipilih,
                    semesterPeriode: semesterPeriodeDipilih,
                  });
                  setPesanSukses(
                    `Pendaftaran baru (${formData.mendaftarBeasiswa} · ${formatLabelPeriode(
                      periodeDipilih,
                      semesterPeriodeDipilih
                    )} - Semester ${formData.semester}) untuk ${selectedMhs.nama} (${selectedMhs.nim}) berhasil diperbarui. Riwayat seleksi sebelumnya tersimpan di arsip.`
                  );
                  setActiveModal(null);
                  await muatCalon({ force: true });
                } catch (error) {
                  if (isAuthExpiredError(error)) {
                    authExpired = true;
                    handleSessionExpired();
                    return;
                  }
                  window.alert(error instanceof Error ? error.message : 'Gagal memproses pendaftaran ulang.');
                } finally {
                  if (!authExpired) {
                    setIsSubmitting(false);
                  }
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Lengkap</label>
                  <input type="text" value={selectedMhs.nama} disabled className={disabledFieldClass} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">NIM</label>
                  <input type="text" value={selectedMhs.nim} disabled className={disabledFieldClass} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Semester</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Fakultas</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Program Studi</label>
                  <div className="relative">
                    <select
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectFieldClass}
                    >
                      {availableProdiForm.map((p: string) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Mendaftar Beasiswa Baru</label>
                  <div className="relative">
                    <select
                      value={formData.mendaftarBeasiswa}
                      onChange={(e) => {
                        const saranGenBI: Exclude<SemesterPeriode, 'Tahunan'> =
                          isKebanksentralan(selectedMhs.mendaftarBeasiswa) && selectedMhs.semesterPeriode === 'Ganjil'
                            ? 'Genap'
                            : isKebanksentralan(selectedMhs.mendaftarBeasiswa) && selectedMhs.semesterPeriode === 'Genap'
                            ? 'Ganjil'
                            : defaultSemesterGenBI();
                        handleChangeBeasiswaForm(e.target.value, saranGenBI);
                      }}
                      className={selectFieldClass}
                    >
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Program Bantuan Kebanksentralan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode (Tahun Akademik)</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                {renderFieldSemesterPeriode()}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status Keterangan</label>
                  <input type="text" value="Calon Penerima" disabled className={disabledFieldClass} />
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-200 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Pendaftaran Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-slate-200">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data calon penerima ini?</h4>
            <p className="text-[11px] text-gray-500 mb-5">
              {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.mendaftarBeasiswa} ·{' '}
              {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-slate-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  if (isSubmitting) return;
                  setIsSubmitting(true);
                  let authExpired = false;
                  try {
                    await deleteScholarshipApplicant(selectedMhs.id);
                    setSelectedIds((prev) => prev.filter((id) => id !== selectedMhs.id));
                    setActiveModal(null);
                    await muatCalon({ force: true });
                  } catch (error) {
                    if (isAuthExpiredError(error)) {
                      authExpired = true;
                      handleSessionExpired();
                      return;
                    }
                    window.alert(error instanceof Error ? error.message : 'Gagal menghapus calon penerima.');
                  } finally {
                    if (!authExpired) {
                      setIsSubmitting(false);
                    }
                  }
                }}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FILTER */}
      {isFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Data Calon Penerima</h3>
                <p className="text-[11px] text-gray-400">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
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
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode Semester</label>
                <div className="relative">
                  <select
                    value={filterState.semesterPeriode}
                    onChange={(e) => {
                      setFilterState({ ...filterState, semesterPeriode: e.target.value as '' | SemesterPeriode });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Periode Semester</option>
                    <option value="Tahunan">Tahunan</option>
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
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
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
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
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keterangan</label>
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
                    <option value="Calon Penerima">Calon Penerima</option>
                    <option value="Tidak Lulus">Tidak Lulus</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleResetFilter}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="px-5 py-2 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataCalonPenerima;