import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Network,
  RefreshCw,
  RotateCcw,
  Search,
  SquarePen,
  Trash2,
  Upload,
  UserPen,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import {
  EVENT_ANGGOTA_UPDATED,
  type AnggotaOrmawaItem,
} from '../../utils/anggotaStorage';
import {
  createMember,
  deleteMember,
  listMembers,
  updateMember,
  type MemberRecord,
} from '../../services/backend/memberService';
import {
  ambilDaftarTahunPeriode,
  ambilPeriodeAktif,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  normalisasiTahunPeriode,
} from '../../utils/periodeStorage';

const ORMAWA_OPTIONS = ['BEM', 'BPM', 'MPM', 'UKM'] as const;
const JABATAN_OPTIONS = [
  'Ketua',
  'Wakil Ketua',
  'Sekretaris',
  'Bendahara',
  'Koordinator',
  'Anggota',
] as const;
type OrmawaType = (typeof ORMAWA_OPTIONS)[number];
type TabTambahAnggota = 'manual' | 'excel';

interface AnggotaOrmawa extends Omit<AnggotaOrmawaItem, 'ormawa'> {
  nim: string;
  nama: string;
  statusKeanggotaan: string;
  semester: number;
  fakultas: string;
  prodi: string;
  jabatan: string;
  ormawa: OrmawaType;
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

interface ExportFilterState {
  ormawa: OrmawaType | '';
  periode: string;
  fakultas: string;
  prodi: string;
  statusKeanggotaan: '' | 'AKTIF' | 'TIDAK AKTIF';
}

const ITEMS_PER_PAGE = 10;
const UPLOAD_CHUNK_SIZE = 5;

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
  faperta: 'PERTANIAN',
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

const semuaProdiTersedia = Array.from(new Set(Object.values(prodiMapping).flat()));

const ambilStatePeriodeBiro = (): { daftar: string[]; aktif: string } => {
  const daftar = ambilDaftarTahunPeriode('biro');
  const aktifServer = ambilPeriodeAktif('biro');
  const aktif = daftar.includes(aktifServer)
    ? aktifServer
    : daftar[0] ?? aktifServer ?? '';
  return { daftar, aktif };
};

const buatDaftarNomorHalaman = (
  totalHalaman: number,
  halamanAman: number
): (number | '...')[] => {
  if (totalHalaman <= 5) {
    return Array.from({ length: totalHalaman }, (_, idx) => idx + 1);
  }
  if (halamanAman <= 3) {
    return [1, 2, 3, 4, '...', totalHalaman];
  }
  if (halamanAman >= totalHalaman - 2) {
    return [1, '...', totalHalaman - 3, totalHalaman - 2, totalHalaman - 1, totalHalaman];
  }
  return [1, '...', halamanAman - 1, halamanAman, halamanAman + 1, '...', totalHalaman];
};

const normalisasiOrmawa = (ormawa?: string): OrmawaType => {
  const bersih = String(ormawa || '').trim().toUpperCase();
  if (bersih === 'BPM' || bersih === 'MPM' || bersih === 'UKM') {
    return bersih;
  }
  return 'BEM';
};

const deteksiOrmawaDariNamaFile = (fileName: string): OrmawaType | '' => {
  const rapi = fileName.toLowerCase().replace(/[_.-]/g, ' ');
  if (!rapi) return '';
  if (/\bukm\b/.test(rapi)) return 'UKM';
  if (/\bbpm\b/.test(rapi)) return 'BPM';
  if (/\bmpm\b/.test(rapi)) return 'MPM';
  if (/\bbem\b/.test(rapi)) return 'BEM';
  return '';
};

const mapMemberToBiroItem = (row: MemberRecord): AnggotaOrmawa => {
  const statusBersih: 'AKTIF' | 'TIDAK AKTIF' =
    row.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF';
  return {
    id: row.id,
    nim: row.nim,
    nama: row.nama,
    semester: Number(row.semester) || 1,
    status: statusBersih,
    statusKeanggotaan: statusBersih,
    fakultas: row.fakultas || '',
    prodi: row.prodi || '',
    jabatan: row.jabatan || 'Anggota',
    ormawa: normalisasiOrmawa(row.ormawa),
    periode: row.periode
      ? normalisasiTahunPeriode(row.periode)
      : ambilPeriodeAktif('biro'),
  };
};

const normalisasiFakultas = (fakultas?: string): string => {
  const bersih = String(fakultas || '').trim().toUpperCase();
  if (!bersih) return 'TEKNIK';

  if (prodiMapping[bersih]) return bersih;

  const tanpaPrefix = bersih
    .replace(/^FAKULTAS\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (ALIAS_FAKULTAS[tanpaPrefix]) return ALIAS_FAKULTAS[tanpaPrefix];

  const cocokKey = Object.keys(prodiMapping).find(
    (key) => key.includes(bersih) || bersih.includes(key)
  );
  return cocokKey || 'TEKNIK';
};

const normalisasiNamaFakultasStrict = (raw: string): string | null => {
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

const normalisasiNamaProdiStrict = (raw: string, fakultas: string | null): string | null => {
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

const normalisasiSemesterExcel = (raw: string): number | null => {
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

const daftarProdiUntukFakultas = (fakultas?: string, prodiSaatIni?: string): string[] => {
  const fakNormal = normalisasiFakultas(fakultas);
  const daftarDasar = prodiMapping[fakNormal] || semuaProdiTersedia;
  const prodiBersih = String(prodiSaatIni || '').trim();

  if (prodiBersih && !daftarDasar.includes(prodiBersih)) {
    return [prodiBersih, ...daftarDasar];
  }
  return daftarDasar;
};

const filterKosong = {
  ormawa: '',
  fakultas: '',
  prodi: '',
  statusKeanggotaan: '',
};

const badgeOrmawaClass = (ormawa: string): string =>
  ormawa === 'UKM'
    ? 'border-[#0B1E36]/30 bg-[#0B1E36]/[0.06] text-[#0B1E36]'
    : 'border-slate-300 bg-slate-50 text-[#0B1E36]';

const filterLabelClass =
  'mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500';

const selectFilterClass =
  'w-full h-10 appearance-none rounded-[2px] border border-slate-300 bg-white pl-3.5 pr-9 text-xs font-medium text-slate-800 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:shadow-none disabled:cursor-not-allowed';

const inputModalClass =
  'w-full h-10 px-3.5 bg-white border border-slate-300 rounded-[2px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-[#0B1E36] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15';

const selectModalClass =
  'w-full h-10 appearance-none pl-3.5 pr-9 bg-white border border-slate-300 rounded-[2px] text-xs font-medium text-slate-900 outline-none transition-all duration-150 hover:border-[#0B1E36] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

interface LogoAsset {
  dataUrl: string;
  width: number;
  height: number;
}

const muatLogoDataUrl = (src: string): Promise<LogoAsset | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width,
          height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

const potongTeksPdf = (teks: string, maks = 46): string =>
  teks.length > maks ? `${teks.slice(0, maks - 1).trimEnd()}…` : teks;

export const DataAnggotaOrmawa: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const isBatchBusyRef = useRef(false);
  const userPickedPeriodeRef = useRef(false);

  const periodeAwal = useMemo(() => ambilStatePeriodeBiro(), []);

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(
    periodeAwal.daftar
  );
  const [periode, setPeriode] = useState<string>(periodeAwal.aktif);
  const [selectedOrmawaTab, setSelectedOrmawaTab] = useState<string>('Semua');
  const [currentPage, setCurrentPage] = useState(1);

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'edit' | 'hapus' | 'exportPdf' | 'exportExcel' | null
  >(null);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [tabTambah, setTabTambah] = useState<TabTambahAnggota>('manual');
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaOrmawa | null>(null);

  const [pesanSukses, setPesanSukses] = useState('');
  const [errorMuat, setErrorMuat] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [manualError, setManualError] = useState('');
  const [editError, setEditError] = useState('');

  // State tab Unggah Excel
  const [uploadOrmawa, setUploadOrmawa] = useState<OrmawaType | ''>('');
  const [uploadPeriode, setUploadPeriode] = useState<string>(periodeAwal.aktif);
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedUploadRows, setParsedUploadRows] = useState<ParsedExcelRow[]>([]);
  const [uploadError, setUploadError] = useState('');

  // State modal pilihan Unduh PDF & Unduh Excel
  const [exportFilter, setExportFilter] = useState<ExportFilterState>({
    ormawa: '',
    periode: periodeAwal.aktif,
    fakultas: '',
    prodi: '',
    statusKeanggotaan: '',
  });

  const [formData, setFormData] = useState({
    nama: '',
    nim: '',
    semester: '1',
    fakultas: 'TEKNIK',
    prodi: 'Informatika',
    ormawa: 'BEM',
    statusKeanggotaan: 'AKTIF',
    jabatan: 'Anggota',
    periode: periodeAwal.aktif,
  });

  const [filterState, setFilterState] = useState(filterKosong);
  const [dataAnggota, setDataAnggota] = useState<AnggotaOrmawa[]>([]);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeBiro();
    setDaftarPeriodeMaster(daftar);
    setPeriode((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
    setUploadPeriode((prev) => (prev && daftar.includes(prev) ? prev : aktif));
    setFormData((prev) =>
      prev.periode && daftar.includes(prev.periode)
        ? prev
        : { ...prev, periode: aktif }
    );
  }, []);

  const muatAnggota = useCallback(
    async (mode: 'initial' | 'refresh' = 'refresh') => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const [hasilPeriode, hasilAnggota] = await Promise.allSettled([
          fetchPeriodeDariServer('biro'),
          listMembers(),
        ]);

        if (hasilPeriode.status === 'rejected') {
          console.error(
            'Gagal memuat daftar periode akademik:',
            hasilPeriode.reason
          );
        }
        terapkanPeriodeDariCache();

        if (hasilAnggota.status === 'fulfilled') {
          setErrorMuat('');
          setDataAnggota(hasilAnggota.value.map(mapMemberToBiroItem));
        } else {
          throw hasilAnggota.reason;
        }
      } catch (error) {
        console.error('Gagal memuat data anggota ormawa:', error);
        setErrorMuat(
          error instanceof Error
            ? error.message
            : 'Gagal memuat data anggota ormawa.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [terapkanPeriodeDariCache]
  );

  useEffect(() => {
    void muatAnggota('initial');

    const refreshAnggota = () => {
      if (isBatchBusyRef.current) return;
      void muatAnggota('refresh');
    };

    const berhentiUpdatePeriode = berlanggananUpdatePeriode(() => {
      terapkanPeriodeDariCache();
    });

    window.addEventListener(EVENT_ANGGOTA_UPDATED, refreshAnggota);
    window.addEventListener('focus', refreshAnggota);
    window.addEventListener('storage', terapkanPeriodeDariCache);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, refreshAnggota);
      window.removeEventListener('focus', refreshAnggota);
      window.removeEventListener('storage', terapkanPeriodeDariCache);
    };
  }, [muatAnggota, terapkanPeriodeDariCache]);

  useEffect(() => {
    if (!isDownloadMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        downloadMenuRef.current &&
        !downloadMenuRef.current.contains(event.target as Node)
      ) {
        setIsDownloadMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDownloadMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDownloadMenuOpen]);

  useEffect(() => {
    if (!activeModal) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting && !isExportingPdf) {
        setActiveModal(null);
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [activeModal, isSubmitting, isExportingPdf]);

  const opsiPeriodeTersedia = useMemo(
    () =>
      Array.from(
        new Set(
          daftarPeriodeMaster
            .map((p) => normalisasiTahunPeriode(p))
            .filter(Boolean)
        )
      ),
    [daftarPeriodeMaster]
  );

  const opsiPeriodeEdit = useMemo(() => {
    const nilaiSaatIni = formData.periode
      ? normalisasiTahunPeriode(formData.periode)
      : '';
    if (nilaiSaatIni && !opsiPeriodeTersedia.includes(nilaiSaatIni)) {
      return [nilaiSaatIni, ...opsiPeriodeTersedia];
    }
    return opsiPeriodeTersedia;
  }, [formData.periode, opsiPeriodeTersedia]);

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const pilihOrmawaTab = (tab: string) => {
    setSelectedOrmawaTab(tab);
    setFilterState((prev) => ({
      ...prev,
      ormawa: tab === 'Semua' ? '' : tab,
    }));
    setCurrentPage(1);
  };

  const toggleStatusFilter = (status: 'AKTIF' | 'TIDAK AKTIF') => {
    setFilterState((prev) => ({
      ...prev,
      statusKeanggotaan: prev.statusKeanggotaan === status ? '' : status,
    }));
    setCurrentPage(1);
  };

  const handleOpenEdit = (item: AnggotaOrmawa) => {
    setSelectedAnggota(item);
    setEditError('');
    const fakNormal = normalisasiFakultas(item.fakultas);
    const opsiProdi = daftarProdiUntukFakultas(fakNormal, item.prodi);
    const prodiTerpilih =
      item.prodi && String(item.prodi).trim()
        ? String(item.prodi).trim()
        : opsiProdi[0] || '';

    setFormData({
      nama: item.nama,
      nim: item.nim,
      semester: String(item.semester),
      fakultas: fakNormal,
      prodi: prodiTerpilih,
      ormawa: item.ormawa,
      statusKeanggotaan: item.statusKeanggotaan,
      jabatan: item.jabatan,
      periode: item.periode
        ? normalisasiTahunPeriode(item.periode)
        : periode
        ? normalisasiTahunPeriode(periode)
        : '',
    });
    setActiveModal('edit');
  };

  const handleOpenHapus = (item: AnggotaOrmawa) => {
    setSelectedAnggota(item);
    setActiveModal('hapus');
  };

  const handleOpenTambah = (tabAwal: TabTambahAnggota = 'manual') => {
    setSelectedAnggota(null);
    setTabTambah(tabAwal);
    setManualError('');
    setUploadOrmawa('');
    setUploadPeriode(periode);
    setUploadFileName('');
    setParsedUploadRows([]);
    setUploadError('');
    resetFileInput();
    setFormData({
      nama: '',
      nim: '',
      semester: '1',
      fakultas: 'TEKNIK',
      prodi: 'Informatika',
      ormawa: selectedOrmawaTab !== 'Semua' ? selectedOrmawaTab : 'BEM',
      statusKeanggotaan: 'AKTIF',
      jabatan: 'Anggota',
      periode,
    });
    setActiveModal('tambah');
  };

  const handleOpenExportModal = (mode: 'exportPdf' | 'exportExcel') => {
    const ormawaAwal: OrmawaType | '' =
      selectedOrmawaTab !== 'Semua'
        ? normalisasiOrmawa(selectedOrmawaTab)
        : filterState.ormawa
        ? normalisasiOrmawa(filterState.ormawa)
        : '';

    const statusAwal: '' | 'AKTIF' | 'TIDAK AKTIF' =
      filterState.statusKeanggotaan === 'AKTIF' ||
      filterState.statusKeanggotaan === 'TIDAK AKTIF'
        ? filterState.statusKeanggotaan
        : '';

    setExportFilter({
      ormawa: ormawaAwal,
      periode: periode ? normalisasiTahunPeriode(periode) : '',
      fakultas: filterState.fakultas,
      prodi: filterState.prodi,
      statusKeanggotaan: statusAwal,
    });
    setActiveModal(mode);
  };

  const handleTutupTambahModal = () => {
    if (isSubmitting) return;
    setActiveModal(null);
  };

  const handleResetFilter = () => {
    setSearch('');
    setFilterState(filterKosong);
    setSelectedOrmawaTab('Semua');
    setCurrentPage(1);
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
      ['PANDUAN PENGISIAN TEMPLATE DATA ANGGOTA ORMAWA SI-BEO'],
      ['1. Jangan ubah nama header pada sheet "Data Anggota" (baris 1).'],
      ['2. Hapus baris contoh (baris 2) sebelum menyimpan dan mengunggah file.'],
      ['3. Format kolom NIM sebagai teks agar tidak berubah menjadi notasi ilmiah.'],
      ['4. Pilihan Ormawa tujuan (BEM, BPM, MPM, atau UKM) dan Periode dipilih di aplikasi.'],
      ['5. Baris valid otomatis diisi Jabatan "Anggota" dan Status "AKTIF" (dapat diubah lewat Edit).'],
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
    XLSX.utils.book_append_sheet(wb, wsData, 'Data Anggota');
    XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan');
    XLSX.writeFile(wb, 'Template_Data_Anggota_Ormawa_SIBEO.xlsx');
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
        if (!nim) {
          masalahDasar.push('NIM kosong');
        } else if (!/^\d+$/.test(nim)) {
          masalahDasar.push('NIM harus berupa angka murni (format kolom sebagai teks di Excel)');
        }

        if (!nama) {
          masalahDasar.push('Nama kosong');
        } else if (nama.toLowerCase().includes('contoh mahasiswa')) {
          masalahDasar.push('Baris contoh template — hapus sebelum impor');
        }

        const semester = normalisasiSemesterExcel(rawSemester);
        if (semester === null) {
          masalahDasar.push(
            rawSemester ? `Semester "${rawSemester}" tidak valid (1–8)` : 'Semester kosong'
          );
        }

        const fakultas = normalisasiNamaFakultasStrict(rawFakultas);
        if (!fakultas) {
          masalahDasar.push(
            rawFakultas ? `Fakultas "${rawFakultas}" tidak dikenali` : 'Fakultas kosong'
          );
        }

        const prodi = normalisasiNamaProdiStrict(rawProdi, fakultas);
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
        setUploadError('File tidak berisi baris data anggota. Pastikan data diisi mulai baris ke-2.');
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

  const evaluasiUploadRows: EvaluatedExcelRow[] = useMemo(() => {
    const periodeRaw = uploadPeriode || periode;
    const periodeKey = periodeRaw ? normalisasiTahunPeriode(periodeRaw) : '';
    const ormawaKey = uploadOrmawa;

    // Mengikuti constraint database: UNIQUE (nim, ormawa, periode)
    const kunciTersimpan = new Set(
      dataAnggota.map(
        (m) =>
          `${m.nim.trim().toLowerCase()}|${m.ormawa}|${normalisasiTahunPeriode(m.periode)}`
      )
    );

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

      if (ormawaKey && kunciTersimpan.has(`${nimKey}|${ormawaKey}|${periodeKey}`)) {
        return {
          ...row,
          statusValidasi: 'duplikat',
          pesanValidasi: `Sudah terdaftar di ${ormawaKey} (${periodeKey})`,
        };
      }

      return {
        ...row,
        statusValidasi: 'valid',
        pesanValidasi: 'Siap disimpan',
      };
    });
  }, [parsedUploadRows, uploadOrmawa, uploadPeriode, periode, dataAnggota]);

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
    const terdeteksi = deteksiOrmawaDariNamaFile(uploadFileName);
    if (!terdeteksi || !uploadOrmawa || terdeteksi === uploadOrmawa) return '';
    return `Nama file mengarah ke "${terdeteksi}", sedangkan ormawa yang dipilih "${uploadOrmawa}". Pastikan pilihan ormawa sudah benar sebelum menyimpan.`;
  }, [uploadFileName, uploadOrmawa]);

  const handleSimpanUploadExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError('');

    if (!uploadOrmawa) {
      setUploadError('Pilih ormawa tujuan (BEM, BPM, MPM, atau UKM) terlebih dahulu.');
      return;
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

    const periodeDipilih = uploadPeriode
      ? normalisasiTahunPeriode(uploadPeriode)
      : periode
      ? normalisasiTahunPeriode(periode)
      : '';
    if (!periodeDipilih) {
      setUploadError('Pilih periode kepengurusan terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    isBatchBusyRef.current = true;

    try {
      let berhasil = 0;
      const gagalList: PromiseRejectedResult[] = [];

      for (let i = 0; i < barisValidSiapSimpan.length; i += UPLOAD_CHUNK_SIZE) {
        const chunk = barisValidSiapSimpan.slice(i, i + UPLOAD_CHUNK_SIZE);
        const hasilChunk = await Promise.allSettled(
          chunk.map((row) =>
            createMember({
              nim: row.nim,
              nama: row.nama,
              semester: row.semester as number,
              status: 'AKTIF',
              fakultas: row.fakultas as string,
              prodi: row.prodi as string,
              ormawa: uploadOrmawa,
              jabatan: 'Anggota',
              periode: periodeDipilih,
            })
          )
        );

        for (const r of hasilChunk) {
          if (r.status === 'fulfilled') {
            berhasil += 1;
          } else {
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

      const rincianSkip: string[] = [];
      if (jumlahDuplikatUpload > 0) rincianSkip.push(`${jumlahDuplikatUpload} duplikat dilewati`);
      if (jumlahInvalidUpload > 0) rincianSkip.push(`${jumlahInvalidUpload} baris tidak valid dilewati`);
      if (gagal > 0) {
        const alasanPertama =
          gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        rincianSkip.push(
          alasanPertama ? `${gagal} gagal disimpan (${alasanPertama})` : `${gagal} gagal disimpan`
        );
      }

      userPickedPeriodeRef.current = true;
      setPeriode(periodeDipilih);
      setSelectedOrmawaTab(uploadOrmawa);
      setFilterState((prev) => ({ ...prev, ormawa: uploadOrmawa }));
      setCurrentPage(1);
      setPesanSukses(
        `${berhasil} anggota berhasil diimpor ke ${uploadOrmawa} periode ${periodeDipilih}${
          rincianSkip.length > 0 ? ` (${rincianSkip.join(', ')}).` : '.'
        }`
      );
      setActiveModal(null);
      setUploadFileName('');
      setParsedUploadRows([]);
      resetFileInput();
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Gagal menyimpan data Excel ke server.'
      );
    } finally {
      isBatchBusyRef.current = false;
      await muatAnggota('refresh');
      setIsSubmitting(false);
    }
  };

  const simpanAnggotaBaru = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    const nimBersih = formData.nim.trim().replace(/\s+/g, '');
    const namaBersih = formData.nama.trim().replace(/\s+/g, ' ');
    if (!nimBersih || !namaBersih) {
      setManualError('Nama mahasiswa dan NIM wajib diisi.');
      return;
    }

    const ormawaFinal = normalisasiOrmawa(formData.ormawa);
    const periodeRaw = formData.periode || periode;
    const periodeFinal = periodeRaw ? normalisasiTahunPeriode(periodeRaw) : '';
    if (!periodeFinal) {
      setManualError('Pilih periode akademik terlebih dahulu.');
      return;
    }

    const sudahAda = dataAnggota.some(
      (item) =>
        item.nim.trim().toLowerCase() === nimBersih.toLowerCase() &&
        item.ormawa === ormawaFinal &&
        normalisasiTahunPeriode(item.periode) === periodeFinal
    );
    if (sudahAda) {
      setManualError(
        `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar di ${ormawaFinal} periode ${periodeFinal}.`
      );
      return;
    }

    const statusBersih: 'AKTIF' | 'TIDAK AKTIF' =
      formData.statusKeanggotaan === 'AKTIF' ? 'AKTIF' : 'TIDAK AKTIF';
    const fakBersih = normalisasiFakultas(formData.fakultas);
    const opsiProdi = daftarProdiUntukFakultas(fakBersih, formData.prodi);

    setIsSubmitting(true);
    try {
      await createMember({
        nim: nimBersih,
        nama: namaBersih,
        semester: Number(formData.semester) || 1,
        status: statusBersih,
        fakultas: fakBersih,
        prodi: formData.prodi || opsiProdi[0] || '',
        ormawa: ormawaFinal,
        jabatan: formData.jabatan,
        periode: periodeFinal,
      });
      await muatAnggota('refresh');
      setPesanSukses(
        `Anggota ${namaBersih} (${nimBersih}) berhasil ditambahkan ke ${ormawaFinal} periode ${periodeFinal}.`
      );
      setActiveModal(null);
    } catch (error) {
      setManualError(error instanceof Error ? error.message : 'Gagal menambahkan anggota.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const simpanPerubahanAnggota = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    const target = selectedAnggota;
    if (!target) return;

    const nimBersih = formData.nim.trim().replace(/\s+/g, '');
    const namaBersih = formData.nama.trim().replace(/\s+/g, ' ');
    if (!nimBersih || !namaBersih) {
      setEditError('Nama mahasiswa dan NIM wajib diisi.');
      return;
    }

    const ormawaFinal = normalisasiOrmawa(formData.ormawa);
    const periodeRaw = formData.periode || periode;
    const periodeFinal = periodeRaw ? normalisasiTahunPeriode(periodeRaw) : '';
    if (!periodeFinal) {
      setEditError('Pilih periode akademik terlebih dahulu.');
      return;
    }

    const sudahAda = dataAnggota.some(
      (item) =>
        item.id !== target.id &&
        item.nim.trim().toLowerCase() === nimBersih.toLowerCase() &&
        item.ormawa === ormawaFinal &&
        normalisasiTahunPeriode(item.periode) === periodeFinal
    );
    if (sudahAda) {
      setEditError(
        `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar di ${ormawaFinal} periode ${periodeFinal}.`
      );
      return;
    }

    const statusBersih: 'AKTIF' | 'TIDAK AKTIF' =
      formData.statusKeanggotaan === 'AKTIF' ? 'AKTIF' : 'TIDAK AKTIF';
    const fakBersih = normalisasiFakultas(formData.fakultas);
    const opsiProdi = daftarProdiUntukFakultas(fakBersih, formData.prodi);

    setIsSubmitting(true);
    try {
      await updateMember(String(target.id), {
        nim: nimBersih,
        nama: namaBersih,
        semester: Number(formData.semester) || 1,
        status: statusBersih,
        fakultas: fakBersih,
        prodi: formData.prodi || opsiProdi[0] || '',
        ormawa: ormawaFinal,
        jabatan: formData.jabatan,
        periode: periodeFinal,
      });
      await muatAnggota('refresh');
      setPesanSukses(`Data anggota ${namaBersih} (${nimBersih}) berhasil diperbarui.`);
      setActiveModal(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Gagal memperbarui anggota.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHapusAnggota = async () => {
    if (!selectedAnggota) return;
    setIsSubmitting(true);
    try {
      await deleteMember(String(selectedAnggota.id));
      await muatAnggota('refresh');
      setPesanSukses(
        `Data anggota ${selectedAnggota.nama} (${selectedAnggota.nim}) berhasil dihapus.`
      );
      setActiveModal(null);
    } catch (error) {
      setErrorMuat(error instanceof Error ? error.message : 'Gagal menghapus anggota.');
      setActiveModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const availableProdiForm = daftarProdiUntukFakultas(
    formData.fakultas,
    formData.prodi
  );
  const availableProdiFilter = filterState.fakultas
    ? daftarProdiUntukFakultas(filterState.fakultas)
    : [];
  const availableProdiExport = exportFilter.fakultas
    ? daftarProdiUntukFakultas(exportFilter.fakultas)
    : [];

  const anggotaPeriodeIni = useMemo(
    () =>
      periode
        ? dataAnggota.filter(
            (item) =>
              normalisasiTahunPeriode(item.periode) ===
              normalisasiTahunPeriode(periode)
          )
        : [],
    [dataAnggota, periode]
  );

  const statistikPeriode = useMemo(() => {
    const total = anggotaPeriodeIni.length;
    const aktif = anggotaPeriodeIni.filter(
      (item) => item.statusKeanggotaan === 'AKTIF'
    ).length;
    const tidakAktif = total - aktif;
    const perOrmawa = ORMAWA_OPTIONS.reduce<Record<OrmawaType, number>>(
      (acc, orm) => {
        acc[orm] = anggotaPeriodeIni.filter((item) => item.ormawa === orm).length;
        return acc;
      },
      { BEM: 0, BPM: 0, MPM: 0, UKM: 0 }
    );
    const ormawaTerdata = ORMAWA_OPTIONS.filter((orm) => perOrmawa[orm] > 0);
    return { total, aktif, tidakAktif, perOrmawa, ormawaTerdata };
  }, [anggotaPeriodeIni]);

  const filteredAnggota = useMemo(() => {
    const q = search.trim().toLowerCase();
    return anggotaPeriodeIni.filter((item) => {
      const matchSearch =
        !q ||
        item.nama.toLowerCase().includes(q) ||
        item.nim.toLowerCase().includes(q);
      const matchOrmawa =
        selectedOrmawaTab === 'Semua' || item.ormawa === selectedOrmawaTab;
      const matchFakultasFilter =
        !filterState.fakultas ||
        normalisasiFakultas(item.fakultas) ===
          normalisasiFakultas(filterState.fakultas);
      const matchProdiFilter =
        !filterState.prodi || item.prodi === filterState.prodi;
      const matchStatusFilter =
        !filterState.statusKeanggotaan ||
        item.statusKeanggotaan === filterState.statusKeanggotaan;

      return (
        matchSearch &&
        matchOrmawa &&
        matchFakultasFilter &&
        matchProdiFilter &&
        matchStatusFilter
      );
    });
  }, [anggotaPeriodeIni, search, selectedOrmawaTab, filterState]);

  const dataSiapUnduh = useMemo(
    () =>
      dataAnggota.filter((item) => {
        const matchOrmawa =
          !exportFilter.ormawa || item.ormawa === exportFilter.ormawa;
        const matchPeriode =
          !exportFilter.periode ||
          normalisasiTahunPeriode(item.periode) ===
            normalisasiTahunPeriode(exportFilter.periode);
        const matchFakultas =
          !exportFilter.fakultas ||
          normalisasiFakultas(item.fakultas) ===
            normalisasiFakultas(exportFilter.fakultas);
        const matchProdi =
          !exportFilter.prodi || item.prodi === exportFilter.prodi;
        const matchStatus =
          !exportFilter.statusKeanggotaan ||
          item.statusKeanggotaan === exportFilter.statusKeanggotaan;

        return (
          matchOrmawa &&
          matchPeriode &&
          matchFakultas &&
          matchProdi &&
          matchStatus
        );
      }),
    [dataAnggota, exportFilter]
  );

  const ringkasanExport = useMemo(() => {
    const aktif = dataSiapUnduh.filter(
      (item) => item.statusKeanggotaan === 'AKTIF'
    ).length;
    const tidakAktif = dataSiapUnduh.length - aktif;
    const perOrmawa = ORMAWA_OPTIONS.map((orm) => ({
      ormawa: orm,
      jumlah: dataSiapUnduh.filter((item) => item.ormawa === orm).length,
    })).filter((entry) => entry.jumlah > 0);
    return { aktif, tidakAktif, perOrmawa };
  }, [dataSiapUnduh]);

  const handleExportExcel = () => {
    if (dataSiapUnduh.length === 0) return;

    const rows = dataSiapUnduh.map((item, idx) => ({
      No: idx + 1,
      NIM: String(item.nim),
      'Nama Lengkap': item.nama,
      Semester: item.semester,
      Fakultas: item.fakultas,
      'Program Studi': item.prodi,
      Ormawa: item.ormawa,
      Jabatan: item.jabatan,
      'Status Keanggotaan': item.statusKeanggotaan,
      Periode: normalisasiTahunPeriode(item.periode),
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 5 },
      { wch: 15 },
      { wch: 28 },
      { wch: 10 },
      { wch: 22 },
      { wch: 24 },
      { wch: 10 },
      { wch: 16 },
      { wch: 20 },
      { wch: 14 },
    ];

    // Pastikan kolom NIM (kolom B) tetap disimpan sebagai teks agar tidak menjadi notasi ilmiah
    for (let r = 2; r <= rows.length + 1; r += 1) {
      const cell = worksheet[`B${r}`];
      if (cell) {
        cell.t = 's';
        cell.z = '@';
      }
    }

    const workbook = XLSX.utils.book_new();
    const labelSheet = exportFilter.ormawa
      ? `Anggota ${exportFilter.ormawa}`
      : 'Semua Ormawa';
    XLSX.utils.book_append_sheet(workbook, worksheet, labelSheet);

    const periodeAman = exportFilter.periode
      ? normalisasiTahunPeriode(exportFilter.periode).replace(/\//g, '-')
      : 'Semua_Periode';
    const ormawaAman = exportFilter.ormawa || 'Semua';
    XLSX.writeFile(
      workbook,
      `Data_Anggota_Ormawa_${ormawaAman}_${periodeAman}.xlsx`
    );
    setActiveModal(null);
  };

  const handleUnduhPdf = async () => {
    if (dataSiapUnduh.length === 0 || isExportingPdf) return;

    setIsExportingPdf(true);
    try {
      const doc: JsPdfWithAutoTable = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 14;

      const tampilkanKolomPeriode = !exportFilter.periode;
      const periodeLabel = exportFilter.periode
        ? normalisasiTahunPeriode(exportFilter.periode)
        : 'Semua Periode';
      const ormawaAktif = exportFilter.ormawa || 'Semua Ormawa';
      const fakultasProdiLabel = exportFilter.fakultas
        ? `${exportFilter.fakultas}${exportFilter.prodi ? ` / ${exportFilter.prodi}` : ''}`
        : 'Semua Fakultas & Prodi';
      const statusLabel = exportFilter.statusKeanggotaan || 'Semua Status';

      const sekarang = new Date();
      const tanggalCetak = sekarang.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const waktuCetak = sekarang.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });

      // 1. Kop Surat Resmi
      const logo = await muatLogoDataUrl('/logo sibeo.jpeg');
      if (logo) {
        const maxBox = 16;
        const ratio = logo.width / (logo.height || 1);
        const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
        const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
        const drawX = marginX + (maxBox - drawW) / 2;
        const drawY = 10.5 + (maxBox - drawH) / 2;
        doc.addImage(logo.dataUrl, 'PNG', drawX, drawY, drawW, drawH);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(11, 30, 54);
      doc.text('UNIVERSITAS KATOLIK DE LA SALLE MANADO', pageWidth / 2, 15.5, {
        align: 'center',
      });

      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text('BIRO KEMAHASISWAAN', pageWidth / 2, 20.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'SI-BEO — Sistem Informasi Beasiswa dan Ormawa  |  Jln. Kairagi 1, Mapanget, Manado',
        pageWidth / 2,
        25,
        { align: 'center' }
      );

      // Garis ganda kop surat
      doc.setDrawColor(11, 30, 54);
      doc.setLineWidth(0.8);
      doc.line(marginX, 28.5, pageWidth - marginX, 28.5);
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.25);
      doc.line(marginX, 29.7, pageWidth - marginX, 29.7);

      // 2. Judul Laporan
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(11, 30, 54);
      doc.text('LAPORAN REKAPITULASI DATA ANGGOTA ORMAWA', pageWidth / 2, 36.5, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        exportFilter.periode
          ? `Periode Kepengurusan ${periodeLabel}`
          : 'Semua Periode Kepengurusan',
        pageWidth / 2,
        41,
        { align: 'center' }
      );

      // 3. Metadata Filter Terpilih
      const boxTop = 44.5;
      const boxHeight = 20;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, boxTop, pageWidth - marginX * 2, boxHeight, 1.5, 1.5, 'FD');

      const cetakBarisMeta = (
        label: string,
        nilai: string,
        xLabel: number,
        xTitikDua: number,
        y: number
      ) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(label, xLabel, y);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(15, 23, 42);
        doc.text(`: ${potongTeksPdf(nilai)}`, xTitikDua, y);
      };

      cetakBarisMeta('Ormawa', ormawaAktif, marginX + 4, marginX + 35, boxTop + 5.5);
      cetakBarisMeta(
        'Fakultas / Prodi',
        fakultasProdiLabel,
        marginX + 4,
        marginX + 35,
        boxTop + 10.5
      );
      cetakBarisMeta(
        'Status Anggota',
        statusLabel,
        marginX + 4,
        marginX + 35,
        boxTop + 15.5
      );

      const kolomKanan = pageWidth / 2 + 12;
      cetakBarisMeta(
        'Tanggal Cetak',
        `${tanggalCetak}, ${waktuCetak} WITA`,
        kolomKanan,
        kolomKanan + 28,
        boxTop + 5.5
      );
      cetakBarisMeta(
        'Periode',
        periodeLabel,
        kolomKanan,
        kolomKanan + 28,
        boxTop + 10.5
      );
      cetakBarisMeta(
        'Total Data',
        `${dataSiapUnduh.length} Mahasiswa (${ringkasanExport.aktif} Aktif · ${ringkasanExport.tidakAktif} Tidak Aktif)`,
        kolomKanan,
        kolomKanan + 28,
        boxTop + 15.5
      );

      // 4. Tabel Data Anggota
      const headRow = tampilkanKolomPeriode
        ? [
            'NO',
            'NIM',
            'NAMA LENGKAP',
            'SMT',
            'FAKULTAS',
            'PROGRAM STUDI',
            'ORMAWA',
            'JABATAN',
            'PERIODE',
            'STATUS',
          ]
        : [
            'NO',
            'NIM',
            'NAMA LENGKAP',
            'SMT',
            'FAKULTAS',
            'PROGRAM STUDI',
            'ORMAWA',
            'JABATAN',
            'STATUS',
          ];

      const bodyRows = dataSiapUnduh.map((item, idx) =>
        tampilkanKolomPeriode
          ? [
              idx + 1,
              String(item.nim),
              item.nama,
              item.semester,
              item.fakultas,
              item.prodi,
              item.ormawa,
              item.jabatan,
              normalisasiTahunPeriode(item.periode),
              item.statusKeanggotaan,
            ]
          : [
              idx + 1,
              String(item.nim),
              item.nama,
              item.semester,
              item.fakultas,
              item.prodi,
              item.ormawa,
              item.jabatan,
              item.statusKeanggotaan,
            ]
      );

      const statusColIndex = tampilkanKolomPeriode ? 9 : 8;
      const columnStyles: NonNullable<
        Parameters<typeof autoTable>[1]['columnStyles']
      > = tampilkanKolomPeriode
        ? {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center', cellWidth: 23 },
            2: { halign: 'left', cellWidth: 'auto', fontStyle: 'bold' },
            3: { halign: 'center', cellWidth: 11 },
            4: { halign: 'left', cellWidth: 34 },
            5: { halign: 'left', cellWidth: 38 },
            6: { halign: 'center', cellWidth: 17 },
            7: { halign: 'left', cellWidth: 28 },
            8: { halign: 'center', cellWidth: 22 },
            9: { halign: 'center', cellWidth: 24 },
          }
        : {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center', cellWidth: 25 },
            2: { halign: 'left', cellWidth: 'auto', fontStyle: 'bold' },
            3: { halign: 'center', cellWidth: 12 },
            4: { halign: 'left', cellWidth: 38 },
            5: { halign: 'left', cellWidth: 42 },
            6: { halign: 'center', cellWidth: 18 },
            7: { halign: 'left', cellWidth: 32 },
            8: { halign: 'center', cellWidth: 28 },
          };

      autoTable(doc, {
        startY: boxTop + boxHeight + 5,
        margin: { left: marginX, right: marginX, top: 14, bottom: 18 },
        theme: 'grid',
        showHead: 'everyPage',
        head: [headRow],
        body: bodyRows,
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: { top: 2.4, right: 2.2, bottom: 2.4, left: 2.2 },
          textColor: [30, 41, 59],
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          valign: 'middle',
        },
        headStyles: {
          fillColor: [11, 30, 54],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
          lineColor: [11, 30, 54],
          lineWidth: 0.2,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles,
        didParseCell: (data) => {
          if (data.section === 'head' && [2, 4, 5, 7].includes(data.column.index)) {
            data.cell.styles.halign = 'left';
          }
          if (data.section === 'body' && data.column.index === 6) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [11, 30, 54];
          }
          if (data.section === 'body' && data.column.index === statusColIndex) {
            const isAktif = String(data.cell.raw).toUpperCase() === 'AKTIF';
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = isAktif ? [6, 95, 70] : [190, 18, 60];
            data.cell.styles.fillColor = isAktif ? [236, 253, 245] : [255, 241, 242];
          }
        },
      });

      // 5. Blok Tanda Tangan Proporsional
      const finalY = doc.lastAutoTable?.finalY ?? boxTop + boxHeight + 16;
      const tinggiBlokTtd = 35;
      let sigY = finalY + 10;

      if (sigY + tinggiBlokTtd > pageHeight - 16) {
        doc.addPage();
        sigY = 24;
      }

      const sigWidth = 72;
      const sigX = pageWidth - marginX - sigWidth;
      const sigCenterX = sigX + sigWidth / 2;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Manado, ${tanggalCetak}`, sigCenterX, sigY, { align: 'center' });
      doc.text('Mengetahui,', sigCenterX, sigY + 4.8, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(11, 30, 54);
      doc.text('Kepala Biro Kemahasiswaan', sigCenterX, sigY + 9.5, {
        align: 'center',
      });

      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.3);
      doc.line(sigX + 6, sigY + 26.5, sigX + sigWidth - 6, sigY + 26.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Universitas Katolik De La Salle Manado', sigCenterX, sigY + 31, {
        align: 'center',
      });

      // 6. Footer & Nomor Halaman pada Setiap Halaman
      const totalPdfPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPdfPages; i += 1) {
        doc.setPage(i);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          'Dicetak dari SI-BEO · Universitas Katolik De La Salle Manado',
          marginX,
          pageHeight - 7.5
        );
        doc.text(
          `Halaman ${i} dari ${totalPdfPages}`,
          pageWidth - marginX,
          pageHeight - 7.5,
          { align: 'right' }
        );
      }

      const periodeAman = exportFilter.periode
        ? periodeLabel.replace(/\//g, '-')
        : 'Semua_Periode';
      const ormawaAman = exportFilter.ormawa || 'Semua';
      doc.save(`Laporan_Data_Anggota_Ormawa_${ormawaAman}_${periodeAman}.pdf`);
      setActiveModal(null);
    } catch (error) {
      console.error('Gagal membuat PDF data anggota ormawa:', error);
      setErrorMuat(
        error instanceof Error ? error.message : 'Gagal membuat file PDF.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const totalAnggotaUnik = filteredAnggota.length;
  const totalPages = Math.max(1, Math.ceil(totalAnggotaUnik / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const indeksMulai = (safePage - 1) * ITEMS_PER_PAGE;

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const dataHalaman = useMemo(
    () => filteredAnggota.slice(indeksMulai, indeksMulai + ITEMS_PER_PAGE),
    [filteredAnggota, indeksMulai]
  );

  const daftarNomorHalaman = useMemo(
    () => buatDaftarNomorHalaman(totalPages, safePage),
    [totalPages, safePage]
  );

  const adaFilterAktif =
    search.trim() !== '' ||
    selectedOrmawaTab !== 'Semua' ||
    filterState.fakultas !== '' ||
    filterState.prodi !== '' ||
    filterState.statusKeanggotaan !== '';

  const labelPeriode = periode ? `TA ${normalisasiTahunPeriode(periode)}` : '—';

  return (
    <div className="h-screen bg-[#EEF2F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoFadeUp {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoModalIn {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-fade-up {
          opacity: 0;
          animation: sibeoFadeUp 0.26s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-modal-in {
          animation: sibeoModalIn 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="ormawa" />

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-5 sm:p-6 lg:p-8 flex flex-col">
        <div className="w-full max-w-[1440px] mx-auto flex flex-col flex-1">
          {/* Hero Header Midnight Navy (Tajam & Monokrom) */}
          <header
            style={{
              animationDelay: '0ms',
              background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 65%, #132D50 100%)',
            }}
            className="animate-fade-up relative z-30 rounded-[2px] border border-[#0B1E36] px-6 py-6 sm:px-7 sm:py-6 mb-5 shadow-[0_12px_28px_-14px_rgba(7,22,42,0.55)] shrink-0"
          >
            {/* Aksen Garis Geometris Halus (Terisolasi agar dropdown tidak terpotong) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2px]"
            >
              <div className="absolute inset-y-0 right-0 w-72 border-l border-white/[0.06] bg-white/[0.015]" />
              <div className="absolute top-0 bottom-0 right-24 w-px bg-white/[0.05]" />
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/15" />
            </div>

            <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-300">
                  Ormawa · Anggota
                </p>
                <h1 className="text-xl sm:text-[26px] font-bold text-white tracking-[-0.02em] mt-1.5 leading-tight">
                  Data Anggota Ormawa
                </h1>
                <p className="text-xs sm:text-[13px] text-slate-300/90 mt-1 max-w-2xl leading-relaxed">
                  Kelola anggota, jabatan, struktur, dan riwayat kepengurusan tiap ormawa.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start xl:self-auto">
                {/* Filter Periode */}
                <div className="relative">
                  <label htmlFor="filter-periode-ormawa" className="sr-only">
                    Periode Kepengurusan
                  </label>
                  <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="filter-periode-ormawa"
                    value={periode}
                    disabled={opsiPeriodeTersedia.length === 0}
                    onChange={(event) => {
                      userPickedPeriodeRef.current = true;
                      setPeriode(event.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-10 min-w-[154px] appearance-none rounded-[2px] border border-white bg-white pl-10 pr-9 text-xs font-semibold text-[#0B1E36] outline-none transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] focus:ring-2 focus:ring-white/40 cursor-pointer disabled:cursor-not-allowed disabled:text-slate-400 tabular-nums"
                  >
                    {opsiPeriodeTersedia.length > 0 ? (
                      opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>
                          TA {tahun}
                        </option>
                      ))
                    ) : (
                      <option value="">Memuat...</option>
                    )}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#0B1E36] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Dropdown Unduh (PDF & Excel) */}
                <div ref={downloadMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                    disabled={dataAnggota.length === 0 || isExportingPdf}
                    aria-haspopup="menu"
                    aria-expanded={isDownloadMenuOpen}
                    title={
                      dataAnggota.length === 0
                        ? 'Tidak ada data untuk diunduh'
                        : 'Pilih format laporan yang akan diunduh'
                    }
                    className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[2px] border border-white/30 bg-white/10 text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isExportingPdf ? 'Membuat PDF...' : 'Unduh'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 opacity-80 transition-transform duration-150 ${
                        isDownloadMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isDownloadMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Pilih format unduhan"
                      className="animate-modal-in absolute left-0 xl:left-auto xl:right-0 mt-2 w-56 bg-white rounded-[2px] border border-slate-300 shadow-[0_18px_36px_-10px_rgba(7,22,42,0.35)] py-1.5 z-50"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsDownloadMenuOpen(false);
                          handleOpenExportModal('exportPdf');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-[#0B1E36]/[0.05] transition-colors cursor-pointer flex items-center gap-3"
                      >
                        <span className="w-8 h-8 rounded-[2px] bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold text-[#0B1E36]">Unduh PDF</span>
                          <span className="block text-[10.5px] text-slate-500">
                            Dokumen siap cetak
                          </span>
                        </span>
                      </button>

                      <div className="my-1 border-t border-slate-200" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsDownloadMenuOpen(false);
                          handleOpenExportModal('exportExcel');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-[#0B1E36]/[0.05] transition-colors cursor-pointer flex items-center gap-3"
                      >
                        <span className="w-8 h-8 rounded-[2px] bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold text-[#0B1E36]">Unduh Excel</span>
                          <span className="block text-[10.5px] text-slate-500">
                            Spreadsheet (.xlsx)
                          </span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Tombol Tambah Anggota */}
                <button
                  type="button"
                  onClick={() => handleOpenTambah('manual')}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-[2px] border border-white bg-white text-[#0B1E36] text-xs font-bold cursor-pointer transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Anggota</span>
                </button>

                {/* Tombol Muat Ulang */}
                <button
                  type="button"
                  onClick={() => void muatAnggota('refresh')}
                  disabled={isRefreshing || isLoading}
                  className="w-10 h-10 rounded-[2px] border border-white/25 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-all duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 shrink-0"
                  title="Muat ulang data"
                  aria-label="Muat ulang data"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </header>

          {/* 4 Kartu Ringkasan Statistik */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFilterState((prev) => ({ ...prev, statusKeanggotaan: '' }));
                setCurrentPage(1);
              }}
              aria-pressed={filterState.statusKeanggotaan === ''}
              style={{ animationDelay: '45ms' }}
              className={`animate-fade-up group text-left bg-white rounded-[2px] border border-t-[3px] p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between ${
                filterState.statusKeanggotaan === ''
                  ? 'border-[#0B1E36] border-t-[#0B1E36] shadow-[0_10px_22px_-12px_rgba(11,30,54,0.22)]'
                  : 'border-slate-300 border-t-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="min-w-0">
                  <p
                    className={`text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 ${
                      filterState.statusKeanggotaan === ''
                        ? 'text-[#0B1E36]'
                        : 'text-slate-500 group-hover:text-[#0B1E36]'
                    }`}
                  >
                    Total Anggota
                  </p>
                  <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                    {isLoading ? '—' : statistikPeriode.total}
                  </p>
                </div>
                <div
                  className={`w-10 h-10 rounded-[2px] border flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105 ${
                    filterState.statusKeanggotaan === ''
                      ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                      : 'bg-slate-50 border-slate-300 text-[#0B1E36]'
                  }`}
                >
                  <Users className="w-[18px] h-[18px]" />
                </div>
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 w-full truncate">
                Tercatat pada {labelPeriode}
              </p>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter('AKTIF')}
              aria-pressed={filterState.statusKeanggotaan === 'AKTIF'}
              style={{ animationDelay: '80ms' }}
              className={`animate-fade-up group text-left bg-white rounded-[2px] border border-t-[3px] p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between ${
                filterState.statusKeanggotaan === 'AKTIF'
                  ? 'border-[#0B1E36] border-t-[#0B1E36] shadow-[0_10px_22px_-12px_rgba(11,30,54,0.22)]'
                  : 'border-slate-300 border-t-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="min-w-0">
                  <p
                    className={`text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 ${
                      filterState.statusKeanggotaan === 'AKTIF'
                        ? 'text-[#0B1E36]'
                        : 'text-slate-500 group-hover:text-[#0B1E36]'
                    }`}
                  >
                    Anggota Aktif
                  </p>
                  <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                    {isLoading ? '—' : statistikPeriode.aktif}
                  </p>
                </div>
                <div
                  className={`w-10 h-10 rounded-[2px] border flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105 ${
                    filterState.statusKeanggotaan === 'AKTIF'
                      ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                      : 'bg-slate-50 border-slate-300 text-[#0B1E36]'
                  }`}
                >
                  <CheckCircle2 className="w-[18px] h-[18px]" />
                </div>
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 w-full truncate">
                {statistikPeriode.aktif === 0
                  ? 'Belum ada anggota aktif'
                  : 'Status keanggotaan aktif'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter('TIDAK AKTIF')}
              aria-pressed={filterState.statusKeanggotaan === 'TIDAK AKTIF'}
              style={{ animationDelay: '115ms' }}
              className={`animate-fade-up group text-left bg-white rounded-[2px] border border-t-[3px] p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between ${
                filterState.statusKeanggotaan === 'TIDAK AKTIF'
                  ? 'border-[#0B1E36] border-t-[#0B1E36] shadow-[0_10px_22px_-12px_rgba(11,30,54,0.22)]'
                  : 'border-slate-300 border-t-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="min-w-0">
                  <p
                    className={`text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 ${
                      filterState.statusKeanggotaan === 'TIDAK AKTIF'
                        ? 'text-[#0B1E36]'
                        : 'text-slate-500 group-hover:text-[#0B1E36]'
                    }`}
                  >
                    Tidak Aktif
                  </p>
                  <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                    {isLoading ? '—' : statistikPeriode.tidakAktif}
                  </p>
                </div>
                <div
                  className={`w-10 h-10 rounded-[2px] border flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105 ${
                    filterState.statusKeanggotaan === 'TIDAK AKTIF'
                      ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                      : 'bg-slate-50 border-slate-300 text-[#0B1E36]'
                  }`}
                >
                  <UserX className="w-[18px] h-[18px]" />
                </div>
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 w-full truncate">
                {statistikPeriode.tidakAktif === 0
                  ? 'Seluruh anggota aktif'
                  : 'Status tidak aktif'}
              </p>
            </button>

            <div
              style={{ animationDelay: '150ms' }}
              className="animate-fade-up group bg-white rounded-[2px] border border-slate-300 border-t-[3px] border-t-slate-300 p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 transition-colors duration-200 group-hover:text-[#0B1E36]">
                    Ormawa Terdata
                  </p>
                  <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                    {isLoading ? '—' : statistikPeriode.ormawaTerdata.length}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105">
                  <Building2 className="w-[18px] h-[18px]" />
                </div>
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 truncate">
                {statistikPeriode.ormawaTerdata.length > 0
                  ? `${statistikPeriode.ormawaTerdata.join(' · ')} (dari ${ORMAWA_OPTIONS.length} ormawa)`
                  : `Belum ada data dari ${ORMAWA_OPTIONS.length} ormawa`}
              </p>
            </div>
          </section>

          {/* Pesan Sukses */}
          {pesanSukses && (
            <div
              role="status"
              className="animate-fade-up mb-5 px-4 py-3 rounded-[2px] bg-emerald-50 border border-emerald-200 border-l-[3px] border-l-emerald-600 text-emerald-800 text-xs flex items-start justify-between gap-3 shrink-0"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed whitespace-pre-line">
                  {pesanSukses}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPesanSukses('')}
                className="w-6 h-6 rounded-[2px] text-emerald-600 hover:text-white hover:bg-emerald-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup pesan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Error Banner */}
          {errorMuat && (
            <div
              role="alert"
              className="animate-fade-up mb-5 px-4 py-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-bold text-rose-900">Terjadi kesalahan</p>
                  <p className="font-medium mt-0.5 leading-relaxed whitespace-pre-line">
                    {errorMuat}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMuat('')}
                className="self-start sm:self-auto px-3 py-1.5 rounded-[2px] bg-white border border-rose-300 hover:bg-rose-600 hover:border-rose-600 hover:text-white text-xs font-semibold text-rose-700 cursor-pointer transition-colors shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Panel Utama Daftar Anggota Ormawa */}
          <section
            style={{ animationDelay: '185ms' }}
            className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden mb-5 shrink-0"
          >
            {/* Header Panel */}
            <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                  Daftar Anggota Ormawa
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Menampilkan data mahasiswa pengurus dan anggota ormawa pada {labelPeriode}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {adaFilterAktif && (
                  <button
                    type="button"
                    onClick={handleResetFilter}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-300 bg-white text-[11px] font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-4px_rgba(11,30,54,0.28)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Filter</span>
                  </button>
                )}

                <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums">
                  {totalAnggotaUnik} Mahasiswa
                </span>
              </div>
            </div>

            {/* Tab Cepat Ormawa */}
            <div
              role="tablist"
              aria-label="Filter Organisasi Mahasiswa"
              className="px-5 sm:px-6 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center gap-1.5"
            >
              {(['Semua', ...ORMAWA_OPTIONS] as const).map((tab) => {
                const aktif = selectedOrmawaTab === tab;
                const jumlah =
                  tab === 'Semua'
                    ? statistikPeriode.total
                    : statistikPeriode.perOrmawa[tab];
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={aktif}
                    onClick={() => pilihOrmawaTab(tab)}
                    className={`inline-flex items-center gap-2 h-8 px-3 rounded-[2px] border text-[11px] font-bold tracking-[0.02em] cursor-pointer transition-all duration-150 ${
                      aktif
                        ? 'bg-[#0B1E36] border-[#0B1E36] text-white shadow-[0_2px_6px_rgba(11,30,54,0.2)]'
                        : 'bg-white border-slate-300 text-slate-600 hover:border-[#0B1E36] hover:text-[#0B1E36]'
                    }`}
                  >
                    <span>{tab === 'Semua' ? 'Semua Ormawa' : tab}</span>
                    <span
                      className={`inline-flex items-center justify-center min-w-[20px] h-4 px-1 rounded-[2px] text-[10px] font-bold tabular-nums ${
                        aktif
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isLoading ? '—' : jumlah}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Strip Filter */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50 border-y border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
              <div className="sm:col-span-2 lg:col-span-4">
                <label htmlFor="cari-anggota-ormawa" className={filterLabelClass}>
                  Cari Anggota
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cari-anggota-ormawa"
                    type="text"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Nama lengkap atau NIM..."
                    className="w-full h-10 rounded-[2px] border border-slate-300 bg-white pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setCurrentPage(1);
                      }}
                      className="w-6 h-6 rounded-[2px] text-slate-500 hover:text-white hover:bg-[#0B1E36] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-fakultas-ormawa" className={filterLabelClass}>
                  Fakultas
                </label>
                <div className="relative">
                  <select
                    id="filter-fakultas-ormawa"
                    value={filterState.fakultas}
                    onChange={(event) => {
                      setFilterState((prev) => ({
                        ...prev,
                        fakultas: event.target.value,
                        prodi: '',
                      }));
                      setCurrentPage(1);
                    }}
                    className={selectFilterClass}
                  >
                    <option value="">Semua Fakultas</option>
                    {Object.keys(prodiMapping).map((fak) => (
                      <option key={fak} value={fak}>
                        {fak}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-prodi-ormawa" className={filterLabelClass}>
                  Program Studi
                </label>
                <div className="relative">
                  <select
                    id="filter-prodi-ormawa"
                    value={filterState.prodi}
                    disabled={!filterState.fakultas}
                    onChange={(event) => {
                      setFilterState((prev) => ({
                        ...prev,
                        prodi: event.target.value,
                      }));
                      setCurrentPage(1);
                    }}
                    className={selectFilterClass}
                  >
                    <option value="">
                      {filterState.fakultas
                        ? 'Semua Program Studi'
                        : 'Pilih fakultas dulu'}
                    </option>
                    {availableProdiFilter.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="filter-status-ormawa" className={filterLabelClass}>
                  Status
                </label>
                <div className="relative">
                  <select
                    id="filter-status-ormawa"
                    value={filterState.statusKeanggotaan}
                    onChange={(event) => {
                      setFilterState((prev) => ({
                        ...prev,
                        statusKeanggotaan: event.target.value,
                      }));
                      setCurrentPage(1);
                    }}
                    className={selectFilterClass}
                  >
                    <option value="">Semua Status</option>
                    <option value="AKTIF">AKTIF</option>
                    <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Konten: Loading / Empty / Tabel */}
            {isLoading ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-14 rounded-[2px] bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : dataHalaman.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="w-12 h-12 rounded-[2px] bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center mx-auto mb-3.5">
                  <Users className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#0B1E36]">
                  {anggotaPeriodeIni.length === 0
                    ? 'Belum ada data anggota ormawa'
                    : 'Tidak ada anggota yang sesuai filter'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  {anggotaPeriodeIni.length === 0
                    ? `Belum ada data anggota ormawa pada periode ${periode || '—'}. Tambahkan secara manual atau impor massal dari Excel.`
                    : 'Ubah kata kunci pencarian, tab organisasi, fakultas, program studi, atau status keanggotaan.'}
                </p>
                {adaFilterAktif ? (
                  <button
                    type="button"
                    onClick={handleResetFilter}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tampilkan Semua Anggota</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenTambah('manual')}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)]"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tambah Anggota</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] text-left text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-300 text-slate-500 font-bold uppercase text-[10px] tracking-[0.08em]">
                      <tr>
                        <th className="px-5 py-3.5">NIM</th>
                        <th className="px-5 py-3.5">Nama Lengkap</th>
                        <th className="px-4 py-3.5 text-center">Semester</th>
                        <th className="px-5 py-3.5">Fakultas</th>
                        <th className="px-5 py-3.5">Program Studi</th>
                        <th className="px-4 py-3.5 text-center">Ormawa</th>
                        <th className="px-5 py-3.5">Jabatan</th>
                        <th className="px-4 py-3.5 text-center">Status</th>
                        <th className="px-5 py-3.5 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dataHalaman.map((item) => {
                        const isAktif = item.statusKeanggotaan === 'AKTIF';
                        return (
                          <tr
                            key={item.id}
                            className="bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.04] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                          >
                            <td className="px-5 py-3.5 font-mono text-[11.5px] font-bold text-[#0B1E36] tabular-nums whitespace-nowrap">
                              {item.nim}
                            </td>
                            <td className="px-5 py-3.5 font-bold text-[13px] text-[#0B1E36]">
                              {item.nama}
                            </td>
                            <td className="px-4 py-3.5 text-center font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                              {item.semester}
                            </td>
                            <td className="px-5 py-3.5 text-slate-700 font-medium whitespace-nowrap">
                              {item.fakultas}
                            </td>
                            <td className="px-5 py-3.5 text-slate-700 font-medium whitespace-nowrap">
                              {item.prodi}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border text-[10.5px] font-bold tracking-[0.04em] ${badgeOrmawaClass(
                                  item.ormawa
                                )}`}
                              >
                                {item.ormawa}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-slate-800 font-semibold whitespace-nowrap">
                              {item.jabatan}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[10.5px] font-bold tracking-[0.02em] ${
                                  isAktif
                                    ? 'border-emerald-300/80 bg-emerald-50 text-emerald-800'
                                    : 'border-rose-300/80 bg-rose-50 text-rose-800'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isAktif ? 'bg-emerald-600' : 'bg-rose-600'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span>{item.statusKeanggotaan}</span>
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item)}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-[2px] border border-slate-300 bg-white text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white"
                                  title="Edit"
                                  aria-label={`Edit ${item.nama}`}
                                >
                                  <SquarePen className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenHapus(item)}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-[2px] border border-rose-200 bg-rose-50 text-rose-600 cursor-pointer transition-all duration-150 hover:bg-rose-600 hover:border-rose-600 hover:text-white"
                                  title="Hapus"
                                  aria-label={`Hapus ${item.nama}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Footer & Navigasi Halaman Tabel (10 Baris per Halaman) */}
                <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 tabular-nums">
                    Menampilkan{' '}
                    <span className="font-bold text-[#0B1E36]">
                      {indeksMulai + 1}–
                      {Math.min(indeksMulai + ITEMS_PER_PAGE, totalAnggotaUnik)}
                    </span>{' '}
                    dari <span className="font-bold text-[#0B1E36]">{totalAnggotaUnik}</span>{' '}
                    mahasiswa
                    <span className="text-slate-500"> · {labelPeriode}</span>
                  </p>

                  {totalPages > 1 && (
                    <nav
                      className="flex items-center gap-1.5 self-start sm:self-auto"
                      aria-label="Navigasi halaman tabel"
                    >
                      <button
                        type="button"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={safePage === 1}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] border border-slate-300 bg-white text-xs font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Sebelumnya</span>
                      </button>

                      <div className="flex items-center gap-1">
                        {daftarNomorHalaman.map((nomor, idx) =>
                          nomor === '...' ? (
                            <span
                              key={`ellipsis-${idx}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-xs font-semibold text-slate-400 select-none"
                            >
                              ...
                            </span>
                          ) : (
                            <button
                              key={nomor}
                              type="button"
                              onClick={() => setCurrentPage(nomor)}
                              aria-current={safePage === nomor ? 'page' : undefined}
                              className={`w-8 h-8 rounded-[2px] border text-xs font-bold tabular-nums cursor-pointer transition-all duration-150 ${
                                safePage === nomor
                                  ? 'bg-[#0B1E36] border-[#0B1E36] text-white shadow-[0_2px_6px_rgba(11,30,54,0.25)]'
                                  : 'bg-white border-slate-300 text-[#0B1E36] hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white'
                              }`}
                            >
                              {nomor}
                            </button>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                        }
                        disabled={safePage === totalPages}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] border border-slate-300 bg-white text-xs font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </nav>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Kartu Riwayat Kepengurusan */}
          <div
            style={{ animationDelay: '225ms' }}
            className="animate-fade-up bg-white rounded-[2px] border border-slate-300 border-l-[3px] border-l-[#0B1E36] shadow-[0_1px_2px_rgba(11,30,54,0.06)] px-5 sm:px-6 py-4 flex flex-col md:flex-row justify-between md:items-center gap-4 mb-8 shrink-0"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0">
                <Network className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-bold text-[#0B1E36]">
                  Riwayat Kepengurusan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.
                </p>
              </div>
            </div>
            <a
              href="/biro/struktur"
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] text-white text-xs font-semibold transition-all duration-150 cursor-pointer self-start md:self-auto whitespace-nowrap hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)] active:translate-y-0"
            >
              <Network className="w-3.5 h-3.5" />
              <span>Lihat Struktur</span>
            </a>
          </div>

          {/* Footer */}
          <footer className="mt-auto pt-5 pb-1 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-8 h-8 object-contain rounded-[2px] bg-white p-0.5 border border-slate-300"
              />
              <div>
                <span className="font-bold text-xs text-[#0B1E36] tracking-tight block">
                  SI-BEO
                </span>
                <span className="text-[10.5px] text-slate-500">
                  Sistem Informasi Beasiswa &amp; Ormawa
                </span>
              </div>
            </div>
            <p className="text-center sm:text-right text-xs text-slate-500">
              © 2026 SI-BEO · Satu Akses, Beragam Peluang.
            </p>
          </footer>
        </div>
      </main>

      {/* MODAL PILIHAN UNDUH PDF & UNDUH EXCEL */}
      {(activeModal === 'exportPdf' || activeModal === 'exportExcel') && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07162A]/60 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isExportingPdf) setActiveModal(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-export-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-xl rounded-[2px] shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)] overflow-hidden border border-slate-300"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header Modal Midnight Navy */}
            <div
              style={{
                background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 100%)',
              }}
              className="relative overflow-hidden px-6 py-5 flex items-start justify-between gap-4 border-b border-white/10"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 right-16 w-px bg-white/[0.06]"
              />
              <div className="relative z-10 flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[2px] bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 mt-0.5">
                  {activeModal === 'exportPdf' ? (
                    <Download className="w-5 h-5" />
                  ) : (
                    <FileSpreadsheet className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">
                    Ekspor Data · {activeModal === 'exportPdf' ? 'PDF' : 'Excel'}
                  </p>
                  <h3
                    id="modal-export-judul"
                    className="text-base sm:text-lg font-bold text-white leading-snug mt-0.5"
                  >
                    {activeModal === 'exportPdf'
                      ? 'Unduh Laporan PDF'
                      : 'Unduh Laporan Excel'}
                  </h3>
                  <p className="text-xs text-slate-300/90 mt-0.5">
                    Pilih ormawa, periode, fakultas, dan status data yang akan diunduh.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => setActiveModal(null)}
                className="relative z-10 w-8 h-8 rounded-[2px] border border-white/20 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white disabled:opacity-50 shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={filterLabelClass}>Ormawa</label>
                  <div className="relative">
                    <select
                      value={exportFilter.ormawa}
                      onChange={(e) =>
                        setExportFilter({
                          ...exportFilter,
                          ormawa: e.target.value as OrmawaType | '',
                        })
                      }
                      className={selectModalClass}
                    >
                      <option value="">Semua Ormawa</option>
                      {ORMAWA_OPTIONS.map((orm) => (
                        <option key={orm} value={orm}>
                          {orm}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className={filterLabelClass}>Periode (Tahun Akademik)</label>
                  <div className="relative">
                    <select
                      value={exportFilter.periode}
                      onChange={(e) =>
                        setExportFilter({ ...exportFilter, periode: e.target.value })
                      }
                      className={selectModalClass}
                    >
                      <option value="">Semua Periode</option>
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
                  <label className={filterLabelClass}>Fakultas</label>
                  <div className="relative">
                    <select
                      value={exportFilter.fakultas}
                      onChange={(e) =>
                        setExportFilter({
                          ...exportFilter,
                          fakultas: e.target.value,
                          prodi: '',
                        })
                      }
                      className={selectModalClass}
                    >
                      <option value="">Semua Fakultas</option>
                      {Object.keys(prodiMapping).map((fak) => (
                        <option key={fak} value={fak}>
                          {fak}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className={filterLabelClass}>Program Studi</label>
                  <div className="relative">
                    <select
                      value={exportFilter.prodi}
                      disabled={!exportFilter.fakultas}
                      onChange={(e) =>
                        setExportFilter({ ...exportFilter, prodi: e.target.value })
                      }
                      className={selectModalClass}
                    >
                      <option value="">
                        {exportFilter.fakultas
                          ? 'Semua Program Studi'
                          : 'Pilih fakultas dulu'}
                      </option>
                      {availableProdiExport.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={filterLabelClass}>Status Keanggotaan</label>
                  <div className="relative">
                    <select
                      value={exportFilter.statusKeanggotaan}
                      onChange={(e) =>
                        setExportFilter({
                          ...exportFilter,
                          statusKeanggotaan: e.target.value as
                            | ''
                            | 'AKTIF'
                            | 'TIDAK AKTIF',
                        })
                      }
                      className={selectModalClass}
                    >
                      <option value="">Semua Status</option>
                      <option value="AKTIF">AKTIF</option>
                      <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Ringkasan Data Siap Diunduh */}
              <div className="mt-5 p-4 rounded-[2px] bg-slate-50 border border-slate-300 border-l-[3px] border-l-[#0B1E36] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    Jumlah data siap diunduh:
                  </span>
                  <span className="text-xs font-bold text-[#0B1E36] tabular-nums">
                    {dataSiapUnduh.length} Anggota
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300/80 tabular-nums">
                    Aktif: {ringkasanExport.aktif}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold bg-rose-50 text-rose-800 border border-rose-300/80 tabular-nums">
                    Tidak Aktif: {ringkasanExport.tidakAktif}
                  </span>
                  {!exportFilter.ormawa &&
                    ringkasanExport.perOrmawa.map((entry) => (
                      <span
                        key={entry.ormawa}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold bg-white text-[#0B1E36] border border-slate-300 tabular-nums"
                      >
                        {entry.ormawa}: {entry.jumlah}
                      </span>
                    ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E36] text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                {activeModal === 'exportPdf' ? (
                  <button
                    type="button"
                    disabled={dataSiapUnduh.length === 0 || isExportingPdf}
                    onClick={() => void handleUnduhPdf()}
                    className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#173A68] disabled:bg-slate-300 text-white text-xs font-semibold rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isExportingPdf
                        ? 'Membuat PDF...'
                        : `Unduh PDF (${dataSiapUnduh.length})`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={dataSiapUnduh.length === 0}
                    onClick={handleExportExcel}
                    className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#173A68] disabled:bg-slate-300 text-white text-xs font-semibold rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Unduh Excel ({dataSiapUnduh.length})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH ANGGOTA (INPUT MANUAL & UNGGAH EXCEL) */}
      {activeModal === 'tambah' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07162A]/60 backdrop-blur-[2px] p-4"
          onClick={handleTutupTambahModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tambah-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-2xl rounded-[2px] shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)] overflow-hidden border border-slate-300 max-h-[90vh] flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header Modal Midnight Navy */}
            <div
              style={{
                background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 100%)',
              }}
              className="relative overflow-hidden px-6 py-5 flex items-start justify-between gap-4 shrink-0 border-b border-white/10"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 right-16 w-px bg-white/[0.06]"
              />
              <div className="relative z-10 flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[2px] bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">
                    Ormawa · Tambah Anggota
                  </p>
                  <h3
                    id="modal-tambah-judul"
                    className="text-base sm:text-lg font-bold text-white leading-snug mt-0.5"
                  >
                    Tambah Data Anggota Ormawa
                  </h3>
                  <p className="text-xs text-slate-300/90 mt-0.5">
                    Input anggota satuan secara manual atau impor massal dari file Excel.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleTutupTambahModal}
                disabled={isSubmitting}
                className="relative z-10 w-8 h-8 rounded-[2px] border border-white/20 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white disabled:opacity-50 shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Switcher */}
            <div className="px-6 pt-4 pb-3 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-[2px] border border-slate-300">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setTabTambah('manual');
                    setManualError('');
                  }}
                  className={`py-2 px-3 rounded-[2px] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'manual'
                      ? 'bg-[#0B1E36] text-white'
                      : 'text-slate-600 hover:text-[#0B1E36] hover:bg-slate-50'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Input Manual</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setTabTambah('excel');
                    setUploadError('');
                  }}
                  className={`py-2 px-3 rounded-[2px] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'excel'
                      ? 'bg-[#0B1E36] text-white'
                      : 'text-slate-600 hover:text-[#0B1E36] hover:bg-slate-50'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Excel</span>
                </button>
              </div>
            </div>

            {/* Isi Modal */}
            <div className="p-6 overflow-y-auto flex-1">
              {tabTambah === 'manual' ? (
                <form onSubmit={simpanAnggotaBaru} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={filterLabelClass}>
                        Nama Mahasiswa <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Masukkan Nama Lengkap"
                        value={formData.nama}
                        onChange={(e) => {
                          setFormData({ ...formData, nama: e.target.value });
                          setManualError('');
                        }}
                        className={inputModalClass}
                        required
                      />
                    </div>
                    <div>
                      <label className={filterLabelClass}>
                        NIM <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Masukkan NIM"
                        value={formData.nim}
                        onChange={(e) => {
                          setFormData({
                            ...formData,
                            nim: e.target.value.replace(/\D/g, ''),
                          });
                          setManualError('');
                        }}
                        className={inputModalClass}
                        required
                      />
                    </div>
                    <div>
                      <label className={filterLabelClass}>Semester (1–8)</label>
                      <div className="relative">
                        <select
                          value={formData.semester}
                          onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                          className={selectModalClass}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                            <option key={sem} value={sem}>
                              Semester {sem}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className={filterLabelClass}>Ormawa</label>
                      <div className="relative">
                        <select
                          value={formData.ormawa}
                          onChange={(e) => {
                            setFormData({ ...formData, ormawa: e.target.value });
                            setManualError('');
                          }}
                          className={selectModalClass}
                        >
                          {ORMAWA_OPTIONS.map((orm) => (
                            <option key={orm} value={orm}>
                              {orm}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className={filterLabelClass}>Fakultas</label>
                      <div className="relative">
                        <select
                          value={formData.fakultas}
                          onChange={(e) => {
                            const selectedFak = normalisasiFakultas(e.target.value);
                            const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                            setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                          }}
                          className={selectModalClass}
                        >
                          {Object.keys(prodiMapping).map((fak) => (
                            <option key={fak} value={fak}>
                              {fak}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className={filterLabelClass}>Program Studi</label>
                      <div className="relative">
                        <select
                          value={formData.prodi}
                          onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                          className={selectModalClass}
                        >
                          {availableProdiForm.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className={filterLabelClass}>Jabatan</label>
                      <div className="relative">
                        <select
                          value={formData.jabatan}
                          onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                          className={selectModalClass}
                        >
                          {JABATAN_OPTIONS.map((jbt) => (
                            <option key={jbt} value={jbt}>
                              {jbt}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className={filterLabelClass}>Status Keanggotaan</label>
                      <div className="relative">
                        <select
                          value={formData.statusKeanggotaan}
                          onChange={(e) =>
                            setFormData({ ...formData, statusKeanggotaan: e.target.value })
                          }
                          className={selectModalClass}
                        >
                          {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <label className={filterLabelClass}>Periode</label>
                      <div className="relative">
                        <select
                          value={formData.periode}
                          onChange={(e) => {
                            setFormData({ ...formData, periode: e.target.value });
                            setManualError('');
                          }}
                          className={selectModalClass}
                        >
                          {opsiPeriodeTersedia.length > 0 ? (
                            opsiPeriodeTersedia.map((prd) => (
                              <option key={prd} value={prd}>
                                {prd}
                              </option>
                            ))
                          ) : (
                            <option value="">Memuat...</option>
                          )}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {manualError && (
                    <div className="p-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{manualError}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 mt-6">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleTutupTambahModal}
                      className="px-5 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E36] text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSimpanUploadExcel} className="space-y-4 text-xs">
                  {/* Unduh Template Bar */}
                  <div className="p-3.5 rounded-[2px] bg-slate-50 border border-slate-300 border-l-[3px] border-l-[#0B1E36] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0B1E36] text-[11.5px]">
                        Format Baku Excel (5 Kolom)
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Kolom lain otomatis diabaikan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUnduhTemplateExcel}
                      className="px-3 py-2 bg-white hover:bg-[#0B1E36] hover:text-white hover:border-[#0B1E36] border border-slate-300 text-[#0B1E36] rounded-[2px] text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Template</span>
                    </button>
                  </div>

                  {/* Pilihan Ormawa Tujuan & Periode */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={filterLabelClass}>
                        Ormawa Tujuan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadOrmawa}
                          onChange={(e) => {
                            setUploadOrmawa(e.target.value as OrmawaType | '');
                            setUploadError('');
                          }}
                          className={selectModalClass}
                          required
                        >
                          <option value="">— Pilih Ormawa —</option>
                          {ORMAWA_OPTIONS.map((orm) => (
                            <option key={orm} value={orm}>
                              {orm}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className={filterLabelClass}>
                        Periode Kepengurusan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadPeriode}
                          onChange={(e) => {
                            setUploadPeriode(e.target.value);
                            setUploadError('');
                          }}
                          className={selectModalClass}
                          required
                        >
                          {opsiPeriodeTersedia.length > 0 ? (
                            opsiPeriodeTersedia.map((tahun) => (
                              <option key={tahun} value={tahun}>
                                {tahun}
                              </option>
                            ))
                          ) : (
                            <option value="">Memuat...</option>
                          )}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Input File */}
                  <div>
                    <label className={filterLabelClass}>
                      File Excel (.xlsx, .xls, .csv) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileExcelChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-[2px] bg-slate-50 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-[2px] file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                      required={parsedUploadRows.length === 0}
                    />
                    <p className="text-[10.5px] text-slate-500 mt-1.5">
                      Semua baris valid otomatis dicatat dengan Jabatan{' '}
                      <span className="font-bold text-[#0B1E36]">Anggota</span> dan Status{' '}
                      <span className="font-bold text-[#0B1E36]">AKTIF</span> (dapat diubah melalui Edit).
                    </p>
                  </div>

                  {peringatanNamaFile && (
                    <div className="p-3 rounded-[2px] bg-amber-50 border border-amber-300 border-l-[3px] border-l-amber-500 text-amber-900 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{peringatanNamaFile}</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="p-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Ringkasan & Pratinjau Tabel Validasi */}
                  {evaluasiUploadRows.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-[2px] bg-slate-50 border border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="inline-flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="font-bold text-[#0B1E36] truncate">{uploadFileName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-bold">
                          <span className="px-2 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-800 border border-emerald-300/80 tabular-nums">
                            {barisValidSiapSimpan.length} Valid
                          </span>
                          {jumlahDuplikatUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-[2px] bg-amber-50 text-amber-800 border border-amber-300/80 tabular-nums">
                              {jumlahDuplikatUpload} Duplikat
                            </span>
                          )}
                          {jumlahInvalidUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-[2px] bg-rose-50 text-rose-800 border border-rose-300/80 tabular-nums">
                              {jumlahInvalidUpload} Perlu Diperbaiki
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border border-slate-300 rounded-[2px] overflow-hidden">
                        <div className="overflow-x-auto max-h-52 overflow-y-auto">
                          <table className="w-full text-left text-[11px] whitespace-nowrap">
                            <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-[0.06em] sticky top-0 border-b border-slate-300">
                              <tr>
                                <th className="py-2 px-3">Baris</th>
                                <th className="py-2 px-3">NIM</th>
                                <th className="py-2 px-3">Nama</th>
                                <th className="py-2 px-3 text-center">Smt</th>
                                <th className="py-2 px-3">Fakultas / Prodi</th>
                                <th className="py-2 px-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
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
                                  <td className="py-2 px-3 text-slate-500 font-mono tabular-nums">
                                    #{row.barisExcel}
                                  </td>
                                  <td className="py-2 px-3 font-mono tabular-nums font-bold text-[#0B1E36]">
                                    {row.nim || '—'}
                                  </td>
                                  <td className="py-2 px-3 font-semibold text-slate-900 max-w-40 truncate">
                                    {row.nama || '—'}
                                  </td>
                                  <td className="py-2 px-3 text-center tabular-nums text-slate-600">
                                    {row.semester ?? (row.rawSemester || '—')}
                                  </td>
                                  <td className="py-2 px-3 text-slate-600">
                                    {row.fakultas ?? (row.rawFakultas || '—')} /{' '}
                                    {row.prodi ?? (row.rawProdi || '—')}
                                  </td>
                                  <td className="py-2 px-3">
                                    {row.statusValidasi === 'valid' ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Valid
                                      </span>
                                    ) : (
                                      <span
                                        className={`font-bold ${
                                          row.statusValidasi === 'duplikat'
                                            ? 'text-amber-800'
                                            : 'text-rose-700'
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
                          <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-500 tabular-nums">
                            Menampilkan 20 dari {evaluasiUploadRows.length} baris pertama.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-between sm:items-center gap-2 pt-4 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={handleTutupTambahModal}
                      disabled={isSubmitting}
                      className="px-5 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E36] text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isSubmitting ||
                        !uploadOrmawa ||
                        barisValidSiapSimpan.length === 0
                      }
                      className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting
                        ? 'Menyimpan...'
                        : uploadOrmawa && barisValidSiapSimpan.length > 0
                        ? `Simpan ${barisValidSiapSimpan.length} Data ke ${uploadOrmawa}`
                        : 'Simpan Data Excel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT ANGGOTA */}
      {activeModal === 'edit' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07162A]/60 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isSubmitting) setActiveModal(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-xl rounded-[2px] shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)] overflow-hidden border border-slate-300 max-h-[90vh] flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header Modal Midnight Navy */}
            <div
              style={{
                background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 100%)',
              }}
              className="relative overflow-hidden px-6 py-5 flex items-start justify-between gap-4 shrink-0 border-b border-white/10"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 right-16 w-px bg-white/[0.06]"
              />
              <div className="relative z-10 flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[2px] bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <UserPen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">
                    Ormawa · Edit Data
                  </p>
                  <h3
                    id="modal-edit-judul"
                    className="text-base sm:text-lg font-bold text-white leading-snug mt-0.5"
                  >
                    Edit Data Anggota Ormawa
                  </h3>
                  <p className="text-xs text-slate-300/90 mt-0.5">
                    Perbarui data keanggotaan dan jabatan mahasiswa.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setActiveModal(null)}
                className="relative z-10 w-8 h-8 rounded-[2px] border border-white/20 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white disabled:opacity-50 shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={simpanPerubahanAnggota}
              className="p-6 space-y-4 overflow-y-auto flex-1"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={filterLabelClass}>Nama Mahasiswa</label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) => {
                      setFormData({ ...formData, nama: e.target.value });
                      setEditError('');
                    }}
                    className={inputModalClass}
                    required
                  />
                </div>
                <div>
                  <label className={filterLabelClass}>NIM</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.nim}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        nim: e.target.value.replace(/\D/g, ''),
                      });
                      setEditError('');
                    }}
                    className={inputModalClass}
                    required
                  />
                </div>
                <div>
                  <label className={filterLabelClass}>Semester (1–8)</label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectModalClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className={filterLabelClass}>Fakultas</label>
                  <div className="relative">
                    <select
                      value={formData.fakultas}
                      onChange={(e) => {
                        const selectedFak = normalisasiFakultas(e.target.value);
                        const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                        setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                      }}
                      className={selectModalClass}
                    >
                      {Object.keys(prodiMapping).map((fak) => (
                        <option key={fak} value={fak}>
                          {fak}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className={filterLabelClass}>Program Studi</label>
                  <div className="relative">
                    <select
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectModalClass}
                    >
                      {availableProdiForm.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className={filterLabelClass}>Ormawa</label>
                  <div className="relative">
                    <select
                      value={formData.ormawa}
                      onChange={(e) => {
                        setFormData({ ...formData, ormawa: e.target.value });
                        setEditError('');
                      }}
                      className={selectModalClass}
                    >
                      {ORMAWA_OPTIONS.map((orm) => (
                        <option key={orm} value={orm}>
                          {orm}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className={filterLabelClass}>Jabatan</label>
                  <div className="relative">
                    <select
                      value={formData.jabatan}
                      onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                      className={selectModalClass}
                    >
                      {JABATAN_OPTIONS.map((jbt) => (
                        <option key={jbt} value={jbt}>
                          {jbt}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className={filterLabelClass}>Status Keanggotaan</label>
                  <div className="relative">
                    <select
                      value={formData.statusKeanggotaan}
                      onChange={(e) =>
                        setFormData({ ...formData, statusKeanggotaan: e.target.value })
                      }
                      className={selectModalClass}
                    >
                      {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className={filterLabelClass}>Periode</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => {
                        setFormData({ ...formData, periode: e.target.value });
                        setEditError('');
                      }}
                      className={selectModalClass}
                    >
                      {opsiPeriodeEdit.length > 0 ? (
                        opsiPeriodeEdit.map((prd) => (
                          <option key={prd} value={prd}>
                            {prd}
                          </option>
                        ))
                      ) : (
                        <option value="">Memuat...</option>
                      )}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {editError && (
                <div className="p-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 mt-6">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E36] text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-60"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedAnggota && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07162A]/60 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isSubmitting) setActiveModal(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-hapus-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-md rounded-[2px] shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)] overflow-hidden border border-slate-300"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mb-4 flex justify-center">
                <div className="w-12 h-12 rounded-[2px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
              </div>
              <h4 id="modal-hapus-judul" className="text-sm font-bold text-[#0B1E36] mb-1.5">
                Hapus data anggota ini?
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-6">
                <strong className="text-[#0B1E36]">{selectedAnggota.nama}</strong> (
                <span className="font-mono tabular-nums">{selectedAnggota.nim}</span>) ·{' '}
                {selectedAnggota.ormawa} · {normalisasiTahunPeriode(selectedAnggota.periode)}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setActiveModal(null)}
                  className="py-2.5 border border-slate-300 bg-white text-[#0B1E36] text-xs font-semibold rounded-[2px] hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleHapusAnggota()}
                  className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-[2px] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'Menghapus...' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataAnggotaOrmawa;