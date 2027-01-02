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
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
  normalisasiTahunPeriode,
} from '../../../utils/periodeStorage';
import { endSession } from '../../../utils/authStorage';

type StatusCalon = 'Calon Penerima' | 'Tidak Lulus';
type FilterStatusCalonPdf = '' | StatusCalon;
type BulkTargetCalonStatus = 'Penerima' | 'Tidak Lulus';
type TabTambahData = 'manual' | 'excel';
type ModalAktif =
  | 'edit'
  | 'konfirmasi-ulang'
  | 'daftar-ulang'
  | 'hapus'
  | 'bulk-status'
  | 'bulk-delete'
  | null;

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
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8,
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

const filterKosong: FilterState = {
  beasiswa: '',
  fakultas: '',
  prodi: '',
  statusMahasiswa: '',
  semesterPeriode: '',
};

const INPUT_CLS =
  'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 disabled:bg-slate-100 disabled:text-slate-500';
const SELECT_CLS = `${INPUT_CLS} appearance-none pr-9 cursor-pointer`;
const BTN_OUTLINE =
  'px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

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

const statusBadgeClass = (status: string): string => {
  if (status === 'Calon Penerima') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (status === 'Penerima') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'Selesai') return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
};

const getBadgeSemesterPeriodeClass = (semesterPeriode: SemesterPeriode): string => {
  if (semesterPeriode === 'Ganjil') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (semesterPeriode === 'Genap') return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  return 'bg-slate-50 text-slate-600 border-slate-200';
};

/* ============ KOMPONEN KECIL (didefinisikan di luar agar fokus input tetap stabil) ============ */

const Badge = ({ className = '', children }: { className?: string; children: React.ReactNode }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${className}`}
  >
    {children}
  </span>
);

const IconBox = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <div className={`w-9 h-9 rounded-md text-white flex items-center justify-center shrink-0 ${className}`}>
    {children}
  </div>
);

const Field = ({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <div>
    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
      {label}
      {required && <span className="text-rose-500"> *</span>}
    </label>
    {children}
  </div>
);

const Select = ({
  children,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <div className="relative">
    <select {...props} className={`${SELECT_CLS} ${className}`}>
      {children}
    </select>
    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
  </div>
);

const LockedInput = ({ value, title }: { value: string; title?: string }) => (
  <div className="relative">
    <input
      type="text"
      value={value}
      disabled
      title={title}
      className={`${INPUT_CLS} pr-9 font-semibold`}
    />
    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
  </div>
);

const Modal = ({
  title,
  desc,
  icon,
  onClose,
  size = 'max-w-lg',
  children,
}: {
  title: string;
  desc?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  size?: string;
  children: React.ReactNode;
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
    <div
      className={`bg-white w-full ${size} rounded-lg shadow-xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden`}
    >
      <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {icon}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {desc && <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="overflow-y-auto">{children}</div>
    </div>
  </div>
);

const Alert = ({ tone, children }: { tone: 'warn' | 'error'; children: React.ReactNode }) => (
  <div
    className={`p-3 rounded-md border text-[11px] font-medium flex items-start gap-2 ${
      tone === 'warn'
        ? 'bg-amber-50 border-amber-300 text-amber-900'
        : 'bg-rose-50 border-rose-200 text-rose-700'
    }`}
  >
    <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${tone === 'warn' ? 'text-amber-600' : ''}`} />
    <span className="whitespace-pre-line">{children}</span>
  </div>
);

const ChipFilter = ({
  icon,
  label,
  htmlFor,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) => (
  <div className="h-10 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-md px-3">
    {icon}
    <label htmlFor={htmlFor} className="text-xs text-slate-500 whitespace-nowrap">
      {label}
    </label>
    {children}
  </div>
);

const ChipSelect = ({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) => (
  <div className="relative">
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="appearance-none bg-transparent text-sm font-bold text-slate-900 outline-none cursor-pointer pr-6"
    >
      {children}
    </select>
    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
  </div>
);

const RiwayatCard = ({
  title,
  sub,
  badge,
  status,
}: {
  title: string;
  sub: string;
  badge?: React.ReactNode;
  status: string;
}) => (
  <div className="p-3 rounded-md border border-slate-200 bg-slate-50/60 flex justify-between items-center gap-3 text-xs">
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap">
        <p className="font-bold text-slate-800">{title}</p>
        {badge}
      </div>
      <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>
    </div>
    <Badge className={statusBadgeClass(status)}>{status}</Badge>
  </div>
);

const ConfirmModal = ({
  icon,
  iconClass,
  title,
  desc,
  rows,
  total,
  error,
  busy,
  confirmLabel,
  confirmClass,
  onCancel,
  onConfirm,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  desc: string;
  rows: MahasiswaCalon[];
  total: number;
  error: string;
  busy: boolean;
  confirmLabel: string;
  confirmClass: string;
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <Modal
    title={title}
    desc={desc}
    onClose={onCancel}
    size="max-w-md"
    icon={<IconBox className={`${iconClass} border`}>{icon}</IconBox>}
  >
    <div className="p-6 space-y-4">
      <div className="rounded-md border border-slate-200 divide-y divide-slate-200 text-[11px]">
        {rows.map((m) => (
          <div key={m.id} className="px-3.5 py-2">
            <p className="font-bold text-slate-800 truncate">{m.nama}</p>
            <p className="text-[10px] text-slate-500 font-mono">
              {m.nim} · {m.mendaftarBeasiswa} ({m.semesterPeriode})
            </p>
          </div>
        ))}
        {total > rows.length && (
          <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-500">
            + {total - rows.length} mahasiswa lainnya
          </div>
        )}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className={BTN_OUTLINE}>
          Batal
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`py-2.5 text-white text-xs font-semibold rounded-md shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${confirmClass}`}
        >
          {busy ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </div>
  </Modal>
);

const FormFields = ({
  form,
  setForm,
  periodeOptions,
  mode,
  showStatus,
  onBeasiswaChange,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  periodeOptions: string[];
  mode: 'edit' | 'ulang';
  showStatus: boolean;
  onBeasiswaChange: (value: string) => void;
}) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <Field label="Nama Lengkap">
      <input
        type="text"
        value={form.nama}
        disabled={mode === 'ulang'}
        onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
        className={INPUT_CLS}
        required
      />
    </Field>
    <Field label="NIM">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]+"
        title="NIM hanya boleh berisi angka"
        value={form.nim}
        disabled={mode === 'ulang'}
        onChange={(e) => setForm((p) => ({ ...p, nim: e.target.value.replace(/\D/g, '') }))}
        className={INPUT_CLS}
        required
      />
    </Field>
    <Field label="Fakultas">
      <Select
        value={form.fakultas}
        onChange={(e) => {
          const fak = e.target.value;
          setForm((p) => ({ ...p, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' }));
        }}
      >
        {Object.keys(prodiMapping).map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </Select>
    </Field>
    <Field label="Program Studi">
      <Select value={form.prodi} onChange={(e) => setForm((p) => ({ ...p, prodi: e.target.value }))}>
        {(prodiMapping[form.fakultas] || ['Informatika']).map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </Select>
    </Field>
    <Field label="Semester">
      <Select value={form.semester} onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
          <option key={s} value={s}>
            Semester {s}
          </option>
        ))}
      </Select>
    </Field>
    <Field label={mode === 'ulang' ? 'Mendaftar Beasiswa Baru' : 'Mendaftar Beasiswa'}>
      <Select value={form.mendaftarBeasiswa} onChange={(e) => onBeasiswaChange(e.target.value)}>
        <option value="KIP Kuliah">KIP Kuliah</option>
        <option value="VDMI">VDMI</option>
        <option value="Kebanksentralan">Program Bantuan Kebanksentralan</option>
      </Select>
    </Field>
    <Field label="Periode (Tahun Akademik)">
      <Select value={form.periode} onChange={(e) => setForm((p) => ({ ...p, periode: e.target.value }))}>
        {periodeOptions.map((tahun) => (
          <option key={tahun} value={tahun}>
            {tahun}
          </option>
        ))}
      </Select>
    </Field>
    <Field label="Periode Semester">
      {isKebanksentralan(form.mendaftarBeasiswa) ? (
        <Select
          value={form.semesterPeriode === 'Tahunan' ? defaultSemesterGenBI() : form.semesterPeriode}
          onChange={(e) =>
            setForm((p) => ({ ...p, semesterPeriode: e.target.value as Exclude<SemesterPeriode, 'Tahunan'> }))
          }
        >
          <option value="Ganjil">Ganjil</option>
          <option value="Genap">Genap</option>
        </Select>
      ) : (
        <LockedInput value="Tahunan" title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan" />
      )}
    </Field>
    {showStatus ? (
      <div className="md:col-span-2">
        <Field label="Status Keterangan">
          <Select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
            <option value="Calon Penerima">Calon Penerima</option>
            <option value="Penerima">Penerima</option>
            <option value="Tidak Lulus">Tidak Lulus</option>
          </Select>
        </Field>
      </div>
    ) : (
      <div className="md:col-span-2">
        <Field label="Status Keterangan">
          <input type="text" value="Calon Penerima" disabled className={INPUT_CLS} />
        </Field>
      </div>
    )}
  </div>
);

/* ============================== KOMPONEN UTAMA ============================== */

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
  const userPickedPeriodeRef = useRef(Boolean(statePeriode));
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('biro'), []);

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);
  const [periode, setPeriode] = useState<string>(() => {
    const dariState = statePeriode ? normalisasiTahunPeriode(statePeriode) : '';
    if (dariState && periodeAwal.daftar.includes(dariState)) return dariState;
    return periodeAwal.aktif;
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

  const [isPdfOpen, setIsPdfOpen] = useState(false);
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [lapBeasiswa, setLapBeasiswa] = useState<string>('');
  const [lapPeriode, setLapPeriode] = useState<string>(periodeAwal.aktif);
  const [lapSemester, setLapSemester] = useState<SemesterPeriode | ''>('');
  const [lapStatus, setLapStatus] = useState<FilterStatusCalonPdf>('');
  const [lapError, setLapError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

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

  const [activeModal, setActiveModal] = useState<ModalAktif>(null);

  const [formData, setFormData] = useState<FormState>({
    nim: '',
    nama: '',
    semester: '2',
    fakultas: 'KEPERAWATAN',
    prodi: 'Ilmu Keperawatan',
    mendaftarBeasiswa: 'KIP Kuliah',
    status: 'Calon Penerima',
    periode: periodeAwal.aktif,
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

        const [hasilPeriode, rows, recipientRows] = await Promise.all([
          fetchPeriodeDariServer('biro').catch((err) => {
            console.error('Gagal memuat daftar periode akademik:', err);
            return null;
          }),
          listScholarshipApplicants(),
          listScholarshipRecipients(),
        ]);
        if (hasilPeriode) {
          terapkanPeriodeDariCache();
        }
        lastFetchAtRef.current = Date.now();
        setErrorMuat('');
        setDataPenerimaSnapshot(recipientRows);

        const normalizedRows = rows.map((row) => ({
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
          semesterPeriode: normalisasiSemesterPeriode(row.mendaftarBeasiswa, row.semesterPeriode),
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
    [handleSessionExpired, terapkanPeriodeDariCache]
  );

  useEffect(() => {
    if (!statePeriode) return;
    const dariState = normalisasiTahunPeriode(statePeriode);
    if (dariState) {
      userPickedPeriodeRef.current = true;
      setDaftarPeriodeMaster((prev) => (prev.includes(dariState) ? prev : [...prev, dariState]));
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

  useEffect(() => {
    void muatCalon({ force: true });

    const refreshFromFocus = () => {
      if (isBatchBusyRef.current) return;
      void muatCalon();
    };
    const refreshFromEvent = () => {
      if (isBatchBusyRef.current) return;
      void muatCalon({ force: true });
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
  }, [muatCalon, terapkanPeriodeDariCache]);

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
      gabungDanUrutkanTahunPeriode(daftarPeriodeMaster, [
        periode,
        lapPeriode,
        uploadPeriode,
        manualForm.periode,
        formData.periode,
        ...dataCalonMahasiswa.map((item) => item.periode),
      ]),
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
    if (fileInputRef.current) fileInputRef.current.value = '';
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

  const saranGenBIUntuk = (mhs: MahasiswaCalon): Exclude<SemesterPeriode, 'Tahunan'> => {
    if (isKebanksentralan(mhs.mendaftarBeasiswa) && mhs.semesterPeriode === 'Ganjil') return 'Genap';
    if (isKebanksentralan(mhs.mendaftarBeasiswa) && mhs.semesterPeriode === 'Genap') return 'Ganjil';
    return defaultSemesterGenBI();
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

  const handleSimpanEdit = async (e: React.FormEvent) => {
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
      if (!authExpired) setIsSubmitting(false);
    }
  };

  const handleSimpanDaftarUlang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMhs || isSubmitting) return;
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
      if (!authExpired) setIsSubmitting(false);
    }
  };

  const handleHapusSatu = async () => {
    if (!selectedMhs || isSubmitting) return;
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
      if (!authExpired) setIsSubmitting(false);
    }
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

  const arsipRiwayatTerkait = riwayatTerpadu.filter((item) => item.sourceType === 'archive');
  const riwayatPenerimaTerkait = riwayatTerpadu.filter((item) => item.sourceType === 'recipient');
  const riwayatPendaftaranLain = riwayatTerpadu.filter((item) => item.sourceType === 'applicant');

  /* ---------------------------- RENDER HELPERS ---------------------------- */

  const renderModalLaporan = (jenis: 'pdf' | 'excel') => {
    const isPdf = jenis === 'pdf';
    const { labelBeasiswa } = metaLaporan();
    void labelBeasiswa;
    return (
      <Modal
        title={isPdf ? 'Unduh Laporan PDF' : 'Unduh Laporan Excel'}
        desc="Pilih program beasiswa, periode, dan status data yang akan diunduh"
        onClose={() => tutupModalLaporan(jenis)}
        icon={
          <IconBox className={isPdf ? 'bg-[#0B1E36]' : 'bg-emerald-700'}>
            {isPdf ? <Download className="w-4 h-4" /> : <FileSpreadsheet className="w-4 h-4" />}
          </IconBox>
        }
      >
        <form onSubmit={isPdf ? handleUnduhPdf : handleUnduhExcel} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Program Beasiswa">
              <Select
                value={lapBeasiswa}
                onChange={(e) => {
                  const val = e.target.value;
                  setLapBeasiswa(val);
                  setLapSemester(!val ? '' : isKebanksentralan(val) ? '' : 'Tahunan');
                  setLapError('');
                }}
              >
                <option value="">Semua Beasiswa</option>
                <option value="KIP Kuliah">KIP Kuliah</option>
                <option value="VDMI">VDMI</option>
                <option value="Kebanksentralan">Kebanksentralan</option>
              </Select>
            </Field>

            <Field label="Periode (Tahun Akademik)">
              <Select
                value={lapPeriode}
                onChange={(e) => {
                  setLapPeriode(e.target.value);
                  setLapError('');
                }}
              >
                {opsiPeriodeTersedia.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Semester Periode">
              {lapBeasiswa && !isKebanksentralan(lapBeasiswa) ? (
                <LockedInput value="Tahunan" title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan" />
              ) : (
                <Select
                  value={lapSemester}
                  onChange={(e) => {
                    setLapSemester(e.target.value as SemesterPeriode | '');
                    setLapError('');
                  }}
                >
                  <option value="">Semua Batch</option>
                  {!lapBeasiswa && <option value="Tahunan">Tahunan</option>}
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </Select>
              )}
            </Field>

            <Field label="Status Keterangan">
              <Select
                value={lapStatus}
                onChange={(e) => {
                  setLapStatus(e.target.value as FilterStatusCalonPdf);
                  setLapError('');
                }}
              >
                <option value="">Semua Status</option>
                <option value="Calon Penerima">Calon Penerima</option>
                <option value="Tidak Lulus">Tidak Lulus</option>
              </Select>
            </Field>
          </div>

          <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Jumlah data siap diunduh:</span>
              <span className="font-bold text-[#1B5299]">{dataLaporanTerfilter.length} Mahasiswa</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge className="bg-amber-50 text-amber-700 border-amber-200">
                Calon Penerima: {ringkasanLaporan.calonPenerima}
              </Badge>
              <Badge className="bg-rose-50 text-rose-700 border-rose-200">
                Tidak Lulus: {ringkasanLaporan.tidakLulus}
              </Badge>
            </div>
          </div>

          {dataLaporanTerfilter.length === 0 && (
            <Alert tone="warn">
              Tidak ada data calon penerima yang sesuai dengan kombinasi filter ini. Ubah filter terlebih dahulu.
            </Alert>
          )}
          {lapError && <Alert tone="error">{lapError}</Alert>}

          <div className="flex justify-between items-center pt-4 border-t border-slate-200">
            <button type="button" onClick={() => tutupModalLaporan(jenis)} disabled={isExporting} className={BTN_OUTLINE}>
              Batal
            </button>
            <button
              type="submit"
              disabled={isExporting || dataLaporanTerfilter.length === 0}
              className={`${BTN_PRIMARY} ${isPdf ? '' : '!bg-emerald-700 hover:!bg-emerald-800'} inline-flex items-center gap-2`}
            >
              {isPdf ? <Download className="w-3.5 h-3.5" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              <span>
                {isExporting
                  ? isPdf ? 'Menyiapkan PDF...' : 'Menyiapkan Excel...'
                  : `Unduh ${isPdf ? 'PDF' : 'Excel'} (${dataLaporanTerfilter.length})`}
              </span>
            </button>
          </div>
        </form>
      </Modal>
    );
  };

  /* ================================ JSX ================================ */

  return (
    <div className="h-screen bg-[#EEF2F6] flex font-sans text-slate-800 overflow-hidden">
      <SidebarBiro currentMenu="beasiswa-calon" onLogout={handleLogout} />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col gap-5">
        {/* HEADER */}
        <header className="bg-white rounded-md border border-slate-200 border-l-4 border-l-[#0B1E36] shadow-sm px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>Beasiswa</span>
              <span>/</span>
              <span className="text-slate-700 font-medium">Data Calon</span>
            </nav>
            <h1 className="text-xl font-bold text-slate-900 mt-1">Data Calon Penerima</h1>
            <p className="text-xs text-slate-500 mt-1">
              Data mahasiswa pendaftar beasiswa, riwayat seleksi, serta pengelolaan data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ChipFilter icon={<Calendar className="w-3.5 h-3.5 text-slate-500" />} label="Periode:" htmlFor="filter-periode-calon">
              <ChipSelect
                id="filter-periode-calon"
                value={periode}
                onChange={(v) => {
                  userPickedPeriodeRef.current = true;
                  setPeriode(v);
                  setCurrentPage(1);
                }}
              >
                {opsiPeriodeTersedia.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </ChipSelect>
            </ChipFilter>

            <ChipFilter label="Beasiswa:" htmlFor="filter-beasiswa-calon">
              <ChipSelect
                id="filter-beasiswa-calon"
                value={filterState.beasiswa}
                onChange={(v) => {
                  setFilterState({ ...filterState, beasiswa: v });
                  setCurrentPage(1);
                }}
              >
                <option value="">Semua Beasiswa</option>
                <option value="KIP Kuliah">KIP Kuliah</option>
                <option value="VDMI">VDMI</option>
                <option value="Kebanksentralan">Kebanksentralan</option>
              </ChipSelect>
            </ChipFilter>

            <div ref={downloadMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                disabled={dataLaporanTerfilter.length === 0 || isExporting}
                aria-haspopup="menu"
                aria-expanded={isDownloadMenuOpen}
                title={dataLaporanTerfilter.length === 0 ? 'Tidak ada data untuk diunduh' : 'Pilih format laporan'}
                className="h-10 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-md text-xs font-semibold text-slate-700 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Membuat file...' : 'Unduh'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isDownloadMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDownloadMenuOpen && (
                <div role="menu" className="absolute right-0 mt-1.5 w-52 bg-white rounded-md border border-slate-200 shadow-lg py-1.5 z-[60]">
                  {[
                    { key: 'pdf' as const, label: 'Unduh PDF', sub: 'Dokumen siap cetak', icon: <FileText className="w-3.5 h-3.5" />, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                    { key: 'excel' as const, label: 'Unduh Excel', sub: 'Spreadsheet (.xlsx)', icon: <FileSpreadsheet className="w-3.5 h-3.5" />, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                  ].map((opsi) => (
                    <button
                      key={opsi.key}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        bukaModalLaporan(opsi.key);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <span className={`w-7 h-7 rounded-md border flex items-center justify-center ${opsi.cls}`}>
                        {opsi.icon}
                      </span>
                      <span>
                        <span className="block text-xs font-bold text-slate-900">{opsi.label}</span>
                        <span className="block text-[10px] text-slate-500">{opsi.sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleOpenTambahData('manual')}
              className="h-10 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md shadow-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data</span>
            </button>
          </div>
        </header>

        {/* BANNER */}
        {pesanSukses && (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="whitespace-pre-line leading-relaxed">{pesanSukses}</p>
            </div>
            <button type="button" onClick={() => setPesanSukses('')} className="cursor-pointer shrink-0" aria-label="Tutup pesan">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {errorMuat && (
          <div className="rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">Gagal memuat data</p>
                <p className="mt-0.5 whitespace-pre-line">{errorMuat}</p>
              </div>
            </div>
            <button type="button" onClick={() => setErrorMuat('')} className="cursor-pointer shrink-0" aria-label="Tutup pesan kesalahan">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* PENCARIAN & FILTER */}
        <div className="bg-white rounded-md border border-slate-200 shadow-sm p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Cari Nama atau NIM Mahasiswa</label>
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
                className={`${INPUT_CLS} pl-10`}
              />
            </div>
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-800 mb-1.5">Filter</label>
            <button
              type="button"
              onClick={() => setIsFilterOpen(true)}
              className={`${INPUT_CLS} flex justify-between items-center gap-2 text-left cursor-pointer hover:bg-slate-50`}
            >
              <span className="truncate">
                {ringkasanFilter.length > 0 ? `Filter: ${ringkasanFilter.join(' · ')}` : 'Semua kriteria'}
              </span>
              <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
            </button>
          </div>
        </div>

        {/* BAR AKSI MASSAL */}
        {selectedTargetRows.length > 0 && (
          <div className="bg-white rounded-md border border-slate-200 shadow-sm px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="min-w-7 h-7 px-2 rounded-md bg-[#0B1E36] text-white font-bold inline-flex items-center justify-center">
                {selectedTargetRows.length}
              </span>
              <span className="font-medium text-slate-700">mahasiswa dipilih untuk pembaruan status</span>
              {dataAktifTerfilter.length > selectedTargetRows.length && (
                <button type="button" onClick={handlePilihSemuaAktifTerfilter} className="underline text-[#1B5299] font-semibold cursor-pointer">
                  Pilih semua {dataAktifTerfilter.length} aktif hasil filter
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => handleOpenBulkModal('Penerima')} className="px-4 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer">
                Tetapkan Penerima
              </button>
              <button type="button" onClick={() => handleOpenBulkModal('Tidak Lulus')} className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
                Tandai Tidak Lulus
              </button>
              <button type="button" onClick={handleOpenBulkDeleteModal} className="px-4 py-2 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer">
                Hapus Terpilih
              </button>
              <button type="button" onClick={() => setSelectedIds([])} className={BTN_OUTLINE}>
                Batal
              </button>
            </div>
          </div>
        )}

        {/* TABEL */}
        <section className="bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Daftar mahasiswa</h3>
              <p className="text-xs text-slate-500 mt-0.5">Menampilkan data mahasiswa calon penerima beasiswa</p>
            </div>
            <div className="text-xs bg-white border border-slate-300 rounded-md px-4 py-2 text-slate-700">
              Total Calon Penerima: <span className="font-bold text-slate-900">{totalCalonUnik} Mahasiswa</span>
            </div>
          </div>
          <div className="border-t border-slate-200 mb-4" />

          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
              <thead className="bg-[#0B1E36] text-white font-semibold uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="p-3.5 w-12 text-center">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={isAllPageSelected}
                      disabled={activeIdsOnPage.length === 0}
                      onChange={handleToggleSelectAllPage}
                      aria-label="Pilih semua calon penerima aktif di halaman ini"
                      className="w-4 h-4 accent-white cursor-pointer disabled:opacity-40"
                    />
                  </th>
                  <th className="p-3.5 text-center">NO</th>
                  <th className="p-3.5">NIM</th>
                  <th className="p-3.5">NAMA LENGKAP</th>
                  <th className="p-3.5 text-center">SEMESTER</th>
                  <th className="p-3.5">FAKULTAS</th>
                  <th className="p-3.5">PROGRAM STUDI</th>
                  <th className="p-3.5">BEASISWA</th>
                  <th className="p-3.5 text-center">KETERANGAN</th>
                  <th className="p-3.5 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataHalaman.length > 0 ? (
                  dataHalaman.map(({ no, item }) => {
                    const terkunci = item.status === 'Tidak Lulus';
                    const isChecked = selectedIdSet.has(item.id);
                    return (
                      <tr key={item.id} className={isChecked ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'}>
                        <td className="p-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={terkunci}
                            onChange={() => handleToggleSelectRow(item.id, terkunci)}
                            aria-label={`Pilih ${item.nama}`}
                            className="w-4 h-4 accent-[#0B1E36] cursor-pointer disabled:opacity-30"
                          />
                        </td>
                        <td className="p-3.5 text-center text-slate-600">{no}</td>
                        <td className="p-3.5 font-mono font-bold text-slate-800">{item.nim}</td>
                        <td className="p-3.5 font-bold text-slate-900">{item.nama}</td>
                        <td className="p-3.5 text-center text-slate-700">{item.semester}</td>
                        <td className="p-3.5 text-slate-700">{item.fakultas}</td>
                        <td className="p-3.5 text-slate-700">{item.prodi}</td>
                        <td className="p-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <Badge className="bg-white border-slate-300 text-slate-800">{item.mendaftarBeasiswa}</Badge>
                            <Badge className={getBadgeSemesterPeriodeClass(item.semesterPeriode)}>
                              {item.semesterPeriode}
                            </Badge>
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          <Badge className={statusBadgeClass(item.status)}>{item.status}</Badge>
                        </td>
                        <td className="p-3.5">
                          <div className="flex justify-center items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(item)}
                              className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-md text-xs font-semibold text-slate-800 cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarUlang(item)}
                                title="Data terkunci (Tidak Lulus) · Klik untuk mendaftarkan beasiswa baru"
                                aria-label="Data terkunci"
                                className="w-8 h-8 inline-flex items-center justify-center bg-white hover:bg-amber-50 text-amber-700 border border-amber-300 rounded-md cursor-pointer"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                title="Edit"
                                aria-label="Edit"
                                className="w-8 h-8 inline-flex items-center justify-center bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-md cursor-pointer"
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenHapus(item)}
                              title="Hapus"
                              aria-label="Hapus"
                              className="w-8 h-8 inline-flex items-center justify-center bg-white hover:bg-rose-50 text-rose-600 border border-rose-300 rounded-md cursor-pointer"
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

          {/* PAGINATION */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-5 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <span>
              {totalCalonUnik > 0 ? (
                <>
                  Menampilkan{' '}
                  <b className="text-slate-900">
                    {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, totalCalonUnik)}
                  </b>{' '}
                  dari <b className="text-slate-900">{totalCalonUnik}</b> data · TA {periode}
                </>
              ) : (
                <>Menampilkan 0 data · TA {periode}</>
              )}
            </span>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-md font-semibold text-slate-700 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  aria-current={pageNum === safePage ? 'page' : undefined}
                  className={`w-9 h-9 rounded-md text-xs font-bold cursor-pointer border ${
                    pageNum === safePage
                      ? 'bg-[#0B1E36] text-white border-[#0B1E36]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-md font-semibold text-slate-700 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-4 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <span>© 2026 SI-BEO · Satu Akses.</span>
          <span>Biro Kemahasiswaan · Universitas Katolik De La Salle Manado</span>
        </footer>
      </main>

      {/* MODAL LAPORAN */}
      {isPdfOpen && renderModalLaporan('pdf')}
      {isExcelOpen && renderModalLaporan('excel')}

      {/* MODAL TAMBAH DATA */}
      {isTambahOpen && (
        <Modal
          title="Tambah Data Calon Penerima"
          desc="Input mahasiswa satuan secara manual atau impor massal dari file Excel"
          onClose={handleTutupTambahData}
          size="max-w-2xl"
          icon={<IconBox className="bg-[#0B1E36]"><UserPlus className="w-4 h-4" /></IconBox>}
        >
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md border border-slate-200">
              {(
                [
                  { key: 'manual' as const, label: 'Input Manual', icon: <UserPlus className="w-3.5 h-3.5" /> },
                  { key: 'excel' as const, label: 'Unggah Excel', icon: <Upload className="w-3.5 h-3.5" /> },
                ]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  disabled={isSubmittingTambah}
                  onClick={() => {
                    setTabTambah(tab.key);
                    if (tab.key === 'manual') setManualError('');
                    else setUploadError('');
                  }}
                  className={`py-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    tabTambah === tab.key ? 'bg-white text-[#0B1E36] shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {tabTambah === 'manual' ? (
              <form onSubmit={handleSimpanManual} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Program Beasiswa" required>
                    <Select
                      value={manualForm.beasiswa}
                      required
                      onChange={(e) => {
                        const val = e.target.value;
                        setManualForm({
                          ...manualForm,
                          beasiswa: val,
                          semesterPeriode: !val ? '' : isKebanksentralan(val) ? '' : 'Tahunan',
                        });
                        setManualError('');
                      }}
                    >
                      <option value="">— Pilih Program —</option>
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Kebanksentralan</option>
                    </Select>
                  </Field>
                  <Field label="Periode Pendaftaran" required>
                    <Select
                      value={manualForm.periode}
                      required
                      onChange={(e) => {
                        setManualForm({ ...manualForm, periode: e.target.value });
                        setManualError('');
                      }}
                    >
                      {opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>
                          {tahun}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Semester Periode" required>
                    {isKebanksentralan(manualForm.beasiswa) ? (
                      <Select
                        value={manualForm.semesterPeriode}
                        required
                        onChange={(e) => {
                          setManualForm({ ...manualForm, semesterPeriode: e.target.value as SemesterPeriode | '' });
                          setManualError('');
                        }}
                      >
                        <option value="">— Pilih Batch —</option>
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </Select>
                    ) : (
                      <LockedInput value={manualForm.beasiswa ? 'Tahunan' : '—'} title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan" />
                    )}
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Nama Lengkap" required>
                    <input
                      type="text"
                      value={manualForm.nama}
                      onChange={(e) => {
                        setManualForm({ ...manualForm, nama: e.target.value });
                        setManualError('');
                      }}
                      placeholder="Masukkan nama lengkap mahasiswa"
                      className={INPUT_CLS}
                      required
                    />
                  </Field>
                  <Field label="NIM" required>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={manualForm.nim}
                      onChange={(e) => {
                        setManualForm({ ...manualForm, nim: e.target.value.replace(/\D/g, '') });
                        setManualError('');
                      }}
                      placeholder="Contoh: 24013011"
                      className={INPUT_CLS}
                      required
                    />
                  </Field>
                  <Field label="Fakultas" required>
                    <Select
                      value={manualForm.fakultas}
                      required
                      onChange={(e) => {
                        setManualForm({ ...manualForm, fakultas: e.target.value, prodi: '' });
                        setManualError('');
                      }}
                    >
                      <option value="">— Pilih Fakultas —</option>
                      {Object.keys(prodiMapping).map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Program Studi" required>
                    <Select
                      value={manualForm.prodi}
                      required
                      disabled={!manualForm.fakultas}
                      onChange={(e) => {
                        setManualForm({ ...manualForm, prodi: e.target.value });
                        setManualError('');
                      }}
                    >
                      <option value="">
                        {manualForm.fakultas ? '— Pilih Program Studi —' : 'Pilih fakultas terlebih dahulu'}
                      </option>
                      {availableProdiManual.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Semester" required>
                    <Select
                      value={manualForm.semester}
                      required
                      onChange={(e) => {
                        setManualForm({ ...manualForm, semester: e.target.value });
                        setManualError('');
                      }}
                    >
                      <option value="">— Pilih Semester —</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Keterangan Awal">
                    <input type="text" value="Calon Penerima" disabled className={INPUT_CLS} />
                  </Field>
                </div>

                {manualError && <Alert tone="error">{manualError}</Alert>}

                <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                  <button type="button" onClick={handleTutupTambahData} disabled={isSubmittingTambah} className={BTN_OUTLINE}>
                    Batal
                  </button>
                  <button type="submit" disabled={isSubmittingTambah} className={BTN_PRIMARY}>
                    {isSubmittingTambah ? 'Menyimpan...' : 'Simpan Calon Penerima'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSimpanUploadExcel} className="space-y-4">
                <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-800 text-xs">Format Baku Excel (5 Kolom)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Kolom lain otomatis diabaikan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleUnduhTemplateExcel}
                    className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-md text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Template</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Program Beasiswa" required>
                    <Select
                      value={uploadBeasiswa}
                      required
                      onChange={(e) => {
                        const val = e.target.value;
                        setUploadBeasiswa(val);
                        setUploadSemesterPeriode(!val ? '' : isKebanksentralan(val) ? '' : 'Tahunan');
                        setUploadError('');
                      }}
                    >
                      <option value="">— Pilih Program —</option>
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Kebanksentralan</option>
                    </Select>
                  </Field>
                  <Field label="Periode Pendaftaran" required>
                    <Select value={uploadPeriode} required onChange={(e) => setUploadPeriode(e.target.value)}>
                      {opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>
                          {tahun}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Semester Periode" required>
                    {isKebanksentralan(uploadBeasiswa) ? (
                      <Select
                        value={uploadSemesterPeriode}
                        required
                        onChange={(e) => {
                          setUploadSemesterPeriode(e.target.value as SemesterPeriode | '');
                          setUploadError('');
                        }}
                      >
                        <option value="">— Pilih Batch —</option>
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </Select>
                    ) : (
                      <LockedInput value={uploadBeasiswa ? 'Tahunan' : '—'} title="KIP Kuliah dan VDMI selalu menggunakan periode Tahunan" />
                    )}
                  </Field>
                </div>

                <Field label="File Excel (.xlsx, .xls, .csv)" required>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileExcelChange}
                    required={parsedUploadRows.length === 0}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Semua baris valid otomatis dicatat sebagai <b className="text-slate-700">Calon Penerima</b>.
                  </p>
                </Field>

                {peringatanNamaFile && <Alert tone="warn">{peringatanNamaFile}</Alert>}
                {uploadError && <Alert tone="error">{uploadError}</Alert>}

                {evaluasiUploadRows.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="inline-flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-bold text-slate-800 truncate">{uploadFileName}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">{barisValidSiapSimpan.length} Valid</Badge>
                        {jumlahDuplikatUpload > 0 && (
                          <Badge className="bg-amber-50 text-amber-700 border-amber-200">{jumlahDuplikatUpload} Duplikat</Badge>
                        )}
                        {jumlahInvalidUpload > 0 && (
                          <Badge className="bg-rose-50 text-rose-700 border-rose-200">{jumlahInvalidUpload} Perlu Diperbaiki</Badge>
                        )}
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-md overflow-hidden">
                      <div className="overflow-auto max-h-52">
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
                                    <span className={`font-semibold ${row.statusValidasi === 'duplikat' ? 'text-amber-700' : 'text-rose-700'}`}>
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
                  <button type="button" onClick={handleTutupTambahData} disabled={isSubmittingTambah} className={BTN_OUTLINE}>
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTambah || !uploadSemesterPeriodeValid || barisValidSiapSimpan.length === 0}
                    className={BTN_PRIMARY}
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
        </Modal>
      )}

      {/* MODAL BULK STATUS */}
      {activeModal === 'bulk-status' && selectedTargetRows.length > 0 && (
        <ConfirmModal
          icon={bulkTargetStatus === 'Penerima' ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          iconClass={bulkTargetStatus === 'Penerima' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-600'}
          title={
            bulkTargetStatus === 'Penerima'
              ? `Tetapkan ${selectedTargetRows.length} Mahasiswa sebagai Penerima?`
              : `Tandai ${selectedTargetRows.length} Mahasiswa sebagai Tidak Lulus?`
          }
          desc={
            bulkTargetStatus === 'Penerima'
              ? 'Data mahasiswa yang dipilih akan dipindahkan ke halaman Data Penerima.'
              : 'Baris yang diubah menjadi Tidak Lulus akan dikunci secara permanen.'
          }
          rows={previewBulkRows}
          total={selectedTargetRows.length}
          error={bulkError}
          busy={isSubmittingBulk}
          confirmLabel={bulkTargetStatus === 'Penerima' ? 'Ya, Tetapkan Penerima' : 'Ya, Tandai Tidak Lulus'}
          confirmClass={bulkTargetStatus === 'Penerima' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-600 hover:bg-rose-700'}
          onCancel={() => setActiveModal(null)}
          onConfirm={() => void handleKonfirmasiBulkStatus()}
        />
      )}

      {/* MODAL BULK HAPUS */}
      {activeModal === 'bulk-delete' && selectedTargetRows.length > 0 && (
        <ConfirmModal
          icon={<Trash2 className="w-5 h-5" />}
          iconClass="bg-rose-50 border-rose-200 text-rose-600"
          title={`Hapus ${selectedTargetRows.length} Data Calon Penerima Terpilih?`}
          desc="Tindakan ini permanen dan data yang dihapus tidak dapat dikembalikan."
          rows={previewBulkRows}
          total={selectedTargetRows.length}
          error={bulkError}
          busy={isSubmittingBulk}
          confirmLabel={`Ya, Hapus ${selectedTargetRows.length} Data`}
          confirmClass="bg-rose-600 hover:bg-rose-700"
          onCancel={() => setActiveModal(null)}
          onConfirm={() => void handleKonfirmasiBulkDelete()}
        />
      )}

      {/* MODAL HAPUS SATU */}
      {activeModal === 'hapus' && selectedMhs && (
        <ConfirmModal
          icon={<Trash2 className="w-5 h-5" />}
          iconClass="bg-rose-50 border-rose-200 text-rose-600"
          title="Hapus data calon penerima ini?"
          desc={`${selectedMhs.nama} (${selectedMhs.nim}) · ${selectedMhs.mendaftarBeasiswa} · ${formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)}`}
          rows={[]}
          total={0}
          error=""
          busy={isSubmitting}
          confirmLabel="Hapus"
          confirmClass="bg-rose-600 hover:bg-rose-700"
          onCancel={() => setActiveModal(null)}
          onConfirm={() => void handleHapusSatu()}
        />
      )}

      {/* MODAL DETAIL */}
      {isDetailOpen && selectedMhs && (
        <Modal
          title="Detail Calon Penerima Beasiswa"
          desc="Informasi & riwayat seleksi"
          onClose={() => setIsDetailOpen(false)}
          size="max-w-lg"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-md border border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 bg-[#0B1E36] text-white rounded-md flex items-center justify-center font-bold text-sm shrink-0">
                  {selectedMhs.nama
                    .split(' ')
                    .slice(0, 2)
                    .map((bagian) => bagian[0])
                    .join('')
                    .toUpperCase() || 'M'}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 truncate">{selectedMhs.nama}</h4>
                  <p className="text-[11px] text-slate-500">NIM {selectedMhs.nim}</p>
                </div>
              </div>
              <Badge className={statusBadgeClass(selectedMhs.status)}>● {selectedMhs.status}</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { label: 'Fakultas', value: selectedMhs.fakultas || '-' },
                { label: 'Program Studi', value: selectedMhs.prodi || '-' },
                { label: 'Semester', value: selectedMhs.semester ? `Semester ${selectedMhs.semester}` : '-' },
              ].map((info) => (
                <div key={info.label} className="p-3 rounded-md border border-slate-200 bg-white min-w-0">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase">{info.label}</p>
                  <p className="font-bold text-slate-800 mt-0.5 break-words">{info.value}</p>
                </div>
              ))}
            </div>

            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Pengajuan beasiswa saat ini</p>
              <div className="p-3.5 border border-slate-200 bg-slate-50/70 rounded-md flex justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-xs text-slate-900">{selectedMhs.mendaftarBeasiswa}</p>
                    <Badge className={`${getBadgeSemesterPeriodeClass(selectedMhs.semesterPeriode)} text-[9px]`}>
                      {selectedMhs.semesterPeriode}
                    </Badge>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)} · Semester {selectedMhs.semester}
                  </p>
                </div>
                <Badge className={statusBadgeClass(selectedMhs.status)}>{selectedMhs.status}</Badge>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Riwayat beasiswa & seleksi lain</p>

              {isLoadingRiwayat ? (
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50/60 text-[11px] text-slate-400">
                  Memuat riwayat beasiswa...
                </div>
              ) : riwayatError ? (
                <Alert tone="error">{riwayatError}</Alert>
              ) : arsipRiwayatTerkait.length === 0 &&
                riwayatPenerimaTerkait.length === 0 &&
                riwayatPendaftaranLain.length === 0 ? (
                <div className="p-3 rounded-md border border-dashed border-slate-300 bg-slate-50/60 text-[11px] text-slate-400">
                  Belum ada catatan riwayat penerima atau pendaftaran lain untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {arsipRiwayatTerkait.map((a) => {
                    const sp = normalisasiSemesterPeriode(a.beasiswa, a.semesterPeriode);
                    return (
                      <RiwayatCard
                        key={a.id}
                        title={a.beasiswa}
                        badge={<Badge className={`${getBadgeSemesterPeriodeClass(sp)} text-[9px]`}>{sp}</Badge>}
                        sub={`Riwayat ${a.sumber} · ${formatLabelPeriode(a.periode, sp)} · Semester ${a.semester ?? '-'}`}
                        status={a.status}
                      />
                    );
                  })}
                  {riwayatPenerimaTerkait.map((p) => {
                    const sp = normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode);
                    return (
                      <RiwayatCard
                        key={p.id}
                        title={p.beasiswa}
                        badge={<Badge className={`${getBadgeSemesterPeriodeClass(sp)} text-[9px]`}>{sp}</Badge>}
                        sub={`Data Penerima · ${formatLabelPeriode(p.periode, sp)} · Semester ${p.semester}`}
                        status={p.status}
                      />
                    );
                  })}
                  {riwayatPendaftaranLain.map((c) => (
                    <RiwayatCard
                      key={c.id}
                      title={c.beasiswa}
                      badge={<Badge className={`${getBadgeSemesterPeriodeClass(c.semesterPeriode)} text-[9px]`}>{c.semesterPeriode}</Badge>}
                      sub={`Pendaftaran Lain · ${formatLabelPeriode(c.periode, c.semesterPeriode)} · Semester ${c.semester}`}
                      status={c.status}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t border-slate-200">
              <button type="button" onClick={() => setIsDetailOpen(false)} className={BTN_PRIMARY}>
                Tutup
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL EDIT */}
      {activeModal === 'edit' && selectedMhs && (
        <Modal
          title="Edit Data Calon Penerima"
          desc="Perbarui data dan status seleksi calon penerima beasiswa"
          onClose={() => setActiveModal(null)}
          size="max-w-xl"
          icon={<IconBox className="bg-[#1B5299]"><UserPen className="w-4 h-4" /></IconBox>}
        >
          <form onSubmit={handleSimpanEdit} className="p-6 space-y-4">
            <FormFields
              form={formData}
              setForm={setFormData}
              periodeOptions={opsiPeriodeTersedia}
              mode="edit"
              showStatus
              onBeasiswaChange={(v) => handleChangeBeasiswaForm(v)}
            />

            {formData.status === 'Penerima' && (
              <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] leading-relaxed">
                Setelah disimpan sebagai <b>Penerima</b>, data ini akan dipindahkan ke <b>Data Penerima</b> pada{' '}
                <b>
                  {formatLabelPeriode(
                    formData.periode || periode,
                    normalisasiSemesterPeriode(formData.mendaftarBeasiswa, formData.semesterPeriode)
                  )}
                </b>
                . NIM yang sudah aktif pada periode semester yang sama akan ditolak.
              </div>
            )}

            {formData.status === 'Tidak Lulus' && (
              <Alert tone="warn">
                Perhatian: Setelah disimpan sebagai <b>Tidak Lulus</b>, baris ini akan terkunci. Klik ikon gembok kapan saja jika
                mahasiswa ini mendaftar program beasiswa baru.
              </Alert>
            )}

            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setActiveModal(null)} className={BTN_OUTLINE}>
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
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    bukaModalLaporan('pdf');
                  }}
                  disabled={dataLaporanTerfilter.length === 0}
                  className="px-4 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-md cursor-pointer disabled:opacity-60">
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL KONFIRMASI GEMBOK */}
      {activeModal === 'konfirmasi-ulang' && selectedMhs && (
        <Modal
          title={`Data Seleksi Terkunci (${selectedMhs.status})`}
          desc={`${selectedMhs.nama} (${selectedMhs.nim}) · ${selectedMhs.mendaftarBeasiswa} · ${formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)}`}
          onClose={() => setActiveModal(null)}
          size="max-w-md"
          icon={<IconBox className="bg-amber-500 border border-amber-400"><Lock className="w-4 h-4" /></IconBox>}
        >
          <div className="p-6 space-y-4">
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1.5 leading-relaxed">
              <p>Data pengajuan ini sudah bersifat final dan tidak dapat diedit lagi.</p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program beasiswa baru? Pengajuan lama akan otomatis diarsipkan ke riwayat dan
                digantikan oleh pendaftaran baru.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setActiveModal(null)} className={BTN_OUTLINE}>
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleOpenDaftarUlang(selectedMhs)}
                className="py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL DAFTAR ULANG */}
      {activeModal === 'daftar-ulang' && selectedMhs && (
        <Modal
          title="Pendaftaran Beasiswa Baru"
          desc="Riwayat pengajuan lama diarsipkan · Pendaftaran baru menggantikan baris lama"
          onClose={() => setActiveModal(null)}
          size="max-w-xl"
          icon={<IconBox className="bg-[#1B5299]"><UserPlus className="w-4 h-4" /></IconBox>}
        >
          <form onSubmit={handleSimpanDaftarUlang} className="p-6 space-y-4">
            <FormFields
              form={formData}
              setForm={setFormData}
              periodeOptions={opsiPeriodeTersedia}
              mode="ulang"
              showStatus={false}
              onBeasiswaChange={(v) => handleChangeBeasiswaForm(v, saranGenBIUntuk(selectedMhs))}
            />
            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setActiveModal(null)} className={BTN_OUTLINE}>
                Batal
              </button>
              <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-md cursor-pointer disabled:opacity-60">
                {isSubmitting ? 'Menyimpan...' : 'Simpan Pendaftaran Baru'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL FILTER */}
      {isFilterOpen && (
        <Modal
          title="Filter Data Calon Penerima"
          desc="Pilih satu atau beberapa kriteria sekaligus"
          onClose={() => setIsFilterOpen(false)}
          size="max-w-md"
        >
          <div className="p-6 space-y-4">
            <Field label="Beasiswa">
              <Select
                value={filterState.beasiswa}
                onChange={(e) => {
                  setFilterState({ ...filterState, beasiswa: e.target.value });
                  setCurrentPage(1);
                }}
              >
                <option value="">Semua Beasiswa</option>
                <option value="KIP Kuliah">KIP Kuliah</option>
                <option value="VDMI">VDMI</option>
                <option value="Kebanksentralan">Kebanksentralan</option>
              </Select>
            </Field>

            <Field label="Periode Semester">
              <Select
                value={filterState.semesterPeriode}
                onChange={(e) => {
                  setFilterState({ ...filterState, semesterPeriode: e.target.value as '' | SemesterPeriode });
                  setCurrentPage(1);
                }}
              >
                <option value="">Semua Periode Semester</option>
                <option value="Tahunan">Tahunan</option>
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </Select>
            </Field>

            <Field label="Fakultas">
              <Select
                value={filterState.fakultas}
                onChange={(e) => {
                  setFilterState({ ...filterState, fakultas: e.target.value, prodi: '' });
                  setCurrentPage(1);
                }}
              >
                <option value="">Semua Fakultas</option>
                {Object.keys(prodiMapping).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Program Studi">
              <Select
                value={filterState.prodi}
                disabled={!filterState.fakultas}
                onChange={(e) => {
                  setFilterState({ ...filterState, prodi: e.target.value });
                  setCurrentPage(1);
                }}
              >
                <option value="">
                  {filterState.fakultas ? 'Semua Program Studi' : 'Pilih fakultas terlebih dahulu'}
                </option>
                {availableProdi.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Status Keterangan">
              <Select
                value={filterState.statusMahasiswa}
                onChange={(e) => {
                  setFilterState({ ...filterState, statusMahasiswa: e.target.value });
                  setCurrentPage(1);
                }}
              >
                <option value="">Semua Status</option>
                <option value="Calon Penerima">Calon Penerima</option>
                <option value="Tidak Lulus">Tidak Lulus</option>
              </Select>
            </Field>

            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <button type="button" onClick={handleResetFilter} className={BTN_OUTLINE}>
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="px-5 py-2.5 bg-[#1B5299] hover:bg-[#15427c] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default DataCalonPenerima;