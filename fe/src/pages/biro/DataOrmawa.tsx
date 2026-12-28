import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Search,
  SlidersHorizontal,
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
  SquarePen,
  Trash2,
  Network,
  CheckCircle2,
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
  EVENT_PERIODE_UPDATED,
  ambilPeriodeAktif,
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

const buatPeriodeDasarTahunAkademik = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunMulaiTerakhirMinimum = 2030;
  // Tahun akademik dianggap berjalan mulai Agustus; sebelum Agustus masih di tahun akademik tahun sebelumnya
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunMulaiTerakhirMinimum, tahunAkademikBerjalan);

  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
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
    periode: normalisasiTahunPeriode(row.periode || '2026/2027'),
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

const inputFieldClass =
  'w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3 pr-8 py-2 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

const cardClass =
  'bg-white rounded-lg border border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.05)]';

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

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(() =>
    buatPeriodeDasarTahunAkademik()
  );
  const [periode, setPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [selectedOrmawaTab, setSelectedOrmawaTab] = useState<string>('Semua');
  const [currentPage, setCurrentPage] = useState(1);

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'edit' | 'filter' | 'hapus' | 'exportPdf' | 'exportExcel' | null
  >(null);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [tabTambah, setTabTambah] = useState<TabTambahAnggota>('manual');
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaOrmawa | null>(null);

  const [pesanSukses, setPesanSukses] = useState('');
  const [errorMuat, setErrorMuat] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [manualError, setManualError] = useState('');
  const [editError, setEditError] = useState('');

  // State tab Unggah Excel
  const [uploadOrmawa, setUploadOrmawa] = useState<OrmawaType | ''>('');
  const [uploadPeriode, setUploadPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedUploadRows, setParsedUploadRows] = useState<ParsedExcelRow[]>([]);
  const [uploadError, setUploadError] = useState('');

  // State modal pilihan Unduh PDF & Unduh Excel
  const [exportFilter, setExportFilter] = useState<ExportFilterState>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return {
      ormawa: '',
      periode: dasar.includes(aktif) ? aktif : dasar[0],
      fakultas: '',
      prodi: '',
      statusKeanggotaan: '',
    };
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
    periode: buatPeriodeDasarTahunAkademik()[0],
  });

  const [filterState, setFilterState] = useState(filterKosong);
  const [dataAnggota, setDataAnggota] = useState<AnggotaOrmawa[]>([]);

  const muatAnggota = useCallback(async () => {
    try {
      const rows = await listMembers();
      setErrorMuat('');
      setDataAnggota(rows.map(mapMemberToBiroItem));
    } catch (error) {
      console.error('Gagal memuat data anggota ormawa:', error);
      setErrorMuat(
        error instanceof Error ? error.message : 'Gagal memuat data anggota ormawa.'
      );
    }
  }, []);

  useEffect(() => {
    const muatPeriode = () => {
      const opsiBaru = buatPeriodeDasarTahunAkademik();
      setDaftarPeriodeMaster(opsiBaru);
      setPeriode((prev) => {
        if (opsiBaru.includes(prev)) return prev;
        const aktif = ambilPeriodeAktif();
        return opsiBaru.includes(aktif) ? aktif : opsiBaru[0];
      });
    };

    void muatAnggota();
    muatPeriode();

    const refreshAnggota = () => {
      if (isBatchBusyRef.current) return;
      void muatAnggota();
    };

    window.addEventListener(EVENT_ANGGOTA_UPDATED, refreshAnggota);
    window.addEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
    window.addEventListener('focus', refreshAnggota);
    window.addEventListener('storage', muatPeriode);
    return () => {
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, refreshAnggota);
      window.removeEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
      window.removeEventListener('focus', refreshAnggota);
      window.removeEventListener('storage', muatPeriode);
    };
  }, [muatAnggota]);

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

  const opsiPeriodeTersedia = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...buatPeriodeDasarTahunAkademik(),
            ...daftarPeriodeMaster,
            periode,
            uploadPeriode,
            exportFilter.periode,
            formData.periode,
            ...dataAnggota.map((item) => normalisasiTahunPeriode(item.periode)),
          ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026')
        )
      ),
    [
      daftarPeriodeMaster,
      periode,
      uploadPeriode,
      exportFilter.periode,
      formData.periode,
      dataAnggota,
    ]
  );

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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
      periode: normalisasiTahunPeriode(item.periode || periode),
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
      periode: normalisasiTahunPeriode(periode),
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
    const periodeKey = normalisasiTahunPeriode(uploadPeriode || periode);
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

    const periodeDipilih = normalisasiTahunPeriode(uploadPeriode || periode);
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
      await muatAnggota();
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
    const periodeFinal = normalisasiTahunPeriode(formData.periode || periode);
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
      await muatAnggota();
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
    const periodeFinal = normalisasiTahunPeriode(formData.periode || periode);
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
      await muatAnggota();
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
      await muatAnggota();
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

  const ringkasanFilter = [
    filterState.ormawa,
    filterState.fakultas,
    filterState.prodi,
    filterState.statusKeanggotaan,
  ].filter(Boolean);

  const filteredAnggota = useMemo(
    () =>
      dataAnggota.filter((item) => {
        const matchSearch =
          item.nama.toLowerCase().includes(search.toLowerCase()) ||
          item.nim.includes(search);
        const matchOrmawa =
          selectedOrmawaTab === 'Semua' || item.ormawa === selectedOrmawaTab;
        const matchFakultasFilter =
          !filterState.fakultas ||
          normalisasiFakultas(item.fakultas) === normalisasiFakultas(filterState.fakultas);
        const matchProdiFilter =
          !filterState.prodi || item.prodi === filterState.prodi;
        const matchStatusFilter =
          !filterState.statusKeanggotaan ||
          item.statusKeanggotaan === filterState.statusKeanggotaan;
        const matchPeriode =
          normalisasiTahunPeriode(item.periode) === normalisasiTahunPeriode(periode);

        return (
          matchSearch &&
          matchOrmawa &&
          matchFakultasFilter &&
          matchProdiFilter &&
          matchStatusFilter &&
          matchPeriode
        );
      }),
    [dataAnggota, search, selectedOrmawaTab, filterState, periode]
  );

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
  const dataHalaman = filteredAnggota.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI (TETAP / STILL) */}
      <SidebarBiro currentMenu="ormawa" />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Card Bar */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter relative z-30 ${cardClass} px-5 py-4 mb-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-[2px] bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
              >
                <span>Ormawa</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-semibold">Anggota</span>
              </nav>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Data Anggota Ormawa
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola anggota, jabatan, struktur, dan riwayat kepengurusan tiap ormawa.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-md px-3 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <label
                htmlFor="filter-periode-ormawa"
                className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
              >
                Periode:
              </label>
              <select
                id="filter-periode-ormawa"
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

            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-md px-3 transition-colors">
              <label
                htmlFor="filter-ormawa-tab"
                className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
              >
                Ormawa:
              </label>
              <select
                id="filter-ormawa-tab"
                value={selectedOrmawaTab}
                onChange={(e) => {
                  const nilai = e.target.value;
                  setSelectedOrmawaTab(nilai);
                  setFilterState((prev) => ({
                    ...prev,
                    ormawa: nilai === 'Semua' ? '' : nilai,
                  }));
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-1"
              >
                <option value="Semua">Semua Ormawa</option>
                {ORMAWA_OPTIONS.map((orm) => (
                  <option key={orm} value={orm}>
                    {orm}
                  </option>
                ))}
              </select>
            </div>

            <span
              className="hidden sm:block h-5 w-px bg-slate-300 mx-0.5"
              aria-hidden="true"
            />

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
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-800 disabled:text-slate-400 border border-slate-300 hover:border-slate-400 disabled:border-slate-300 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExportingPdf ? 'Membuat PDF...' : 'Unduh'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
                    isDownloadMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isDownloadMenuOpen && (
                <div
                  role="menu"
                  aria-label="Pilih format unduhan"
                  className="absolute left-0 xl:left-auto xl:right-0 mt-1.5 w-52 bg-white rounded-lg border border-slate-200 shadow-lg py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      handleOpenExportModal('exportPdf');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-md bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-900">
                        Unduh PDF
                      </span>
                      <span className="block text-[10px] text-slate-500">
                        Dokumen siap cetak
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      handleOpenExportModal('exportExcel');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-900">
                        Unduh Excel
                      </span>
                      <span className="block text-[10px] text-slate-500">
                        Spreadsheet (.xlsx)
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleOpenTambah('manual')}
              className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Anggota</span>
            </button>
          </div>
        </header>

        {pesanSukses && (
          <div className="mb-5 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-start justify-between gap-3 shrink-0">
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
          <div className="mb-5 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-rose-900">Terjadi kesalahan</p>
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

        {/* Kartu Pencarian & Filter */}
        <div
          style={{ animationDelay: '50ms' }}
          className={`animate-card-enter ${cardClass} p-5 mb-5 shrink-0`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Cari Anggota
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Masukkan nama atau NIM..."
                  className="w-full pl-9 pr-3.5 py-2 border border-slate-300 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 rounded-md text-xs text-slate-900 placeholder:text-slate-400 outline-none bg-slate-50/70 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Filter
              </label>
              <button
                type="button"
                onClick={() => setActiveModal('filter')}
                className="w-full px-3.5 py-2 border border-slate-300 hover:border-slate-400 rounded-md text-xs flex justify-between items-center gap-2 cursor-pointer bg-slate-50/70 hover:bg-slate-100/80 text-slate-700 transition-colors"
              >
                <span className="truncate font-medium">
                  {ringkasanFilter.length > 0
                    ? `Filter: ${ringkasanFilter.join(' · ')}`
                    : 'Semua kriteria'}
                </span>
                <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* Kartu Daftar Anggota */}
        <section
          style={{ animationDelay: '100ms' }}
          className={`animate-card-enter ${cardClass} p-5 mb-5 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Anggota</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan data mahasiswa pengurus &amp; anggota ormawa
              </p>
            </div>
            <span className="text-xs bg-slate-50 border border-slate-300 text-slate-700 font-semibold px-3 py-1.5 rounded-md self-start sm:self-auto">
              Total Anggota:{' '}
              <span className="font-bold text-[#0B1E36] tabular-nums">
                {totalAnggotaUnik} Mahasiswa
              </span>
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-100/90 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-300">
                <tr>
                  <th className="py-3 px-3.5">NIM</th>
                  <th className="py-3 px-3.5">NAMA LENGKAP</th>
                  <th className="py-3 px-3.5 text-center">SEMESTER</th>
                  <th className="py-3 px-3.5">FAKULTAS</th>
                  <th className="py-3 px-3.5">PROGRAM STUDI</th>
                  <th className="py-3 px-3.5">ORMAWA</th>
                  <th className="py-3 px-3.5">JABATAN</th>
                  <th className="py-3 px-3.5 text-center">STATUS KEANGGOTAAN</th>
                  <th className="py-3 px-3.5 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 bg-white">
                {dataHalaman.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-10 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        Belum ada data anggota ormawa
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Belum ada data anggota ormawa pada periode {periode}. Klik{' '}
                        <strong className="text-slate-600">Tambah Anggota</strong> untuk
                        menambahkan secara manual atau impor dari Excel.
                      </p>
                    </td>
                  </tr>
                ) : (
                  dataHalaman.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-mono tabular-nums text-slate-700 font-semibold">
                        {item.nim}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900">
                        {item.nama}
                      </td>
                      <td className="py-3 px-3.5 text-center tabular-nums text-slate-700">
                        {item.semester}
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">{item.fakultas}</td>
                      <td className="py-3 px-3.5 text-slate-700">{item.prodi}</td>
                      <td className="py-3 px-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-sm text-[10px] font-bold tracking-wide bg-slate-100 border border-slate-300 text-slate-700">
                          {item.ormawa}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700 font-medium">
                        {item.jabatan}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-sm text-[10px] font-bold tracking-wide border ${
                            item.statusKeanggotaan === 'AKTIF'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {item.statusKeanggotaan}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="w-8 h-8 inline-flex items-center justify-center bg-white hover:bg-[#0B1E36] text-slate-700 hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-md transition-colors cursor-pointer"
                            title="Edit"
                            aria-label="Edit"
                          >
                            <SquarePen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHapus(item)}
                            className="w-8 h-8 inline-flex items-center justify-center bg-rose-50/70 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-md transition-colors cursor-pointer"
                            title="Hapus"
                            aria-label="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center mt-4 pt-4 border-t border-slate-200 text-xs text-slate-500">
            <span className="tabular-nums">
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              {safePage > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md flex items-center justify-center cursor-pointer transition-colors"
                  title="Sebelumnya"
                >
                  ◄
                </button>
              )}
              {safePage < totalPages && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md flex items-center justify-center cursor-pointer transition-colors"
                  title="Selanjutnya"
                >
                  ►
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Kartu Riwayat Kepengurusan */}
        <div
          style={{ animationDelay: '140ms' }}
          className={`animate-card-enter ${cardClass} p-5 flex flex-col md:flex-row justify-between md:items-center gap-4 mb-10 shrink-0`}
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">Riwayat kepengurusan</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.
            </p>
          </div>
          <a
            href="/biro/struktur"
            className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md border border-[#0B1E36] transition-colors cursor-pointer inline-flex items-center gap-2 self-start md:self-auto whitespace-nowrap"
          >
            <Network className="w-3.5 h-3.5 text-slate-300" />
            <span>Lihat Struktur</span>
          </a>
        </div>

        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-md bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-slate-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-slate-500">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-slate-500">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL PILIHAN UNDUH PDF & UNDUH EXCEL */}
      {(activeModal === 'exportPdf' || activeModal === 'exportExcel') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden border border-slate-200 p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  {activeModal === 'exportPdf' ? (
                    <Download className="w-5 h-5" />
                  ) : (
                    <FileSpreadsheet className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 leading-tight">
                    {activeModal === 'exportPdf'
                      ? 'Unduh Laporan PDF'
                      : 'Unduh Laporan Excel'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih ormawa, periode, fakultas, dan status data yang akan diunduh
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Ormawa
                </label>
                <div className="relative">
                  <select
                    value={exportFilter.ormawa}
                    onChange={(e) =>
                      setExportFilter({
                        ...exportFilter,
                        ormawa: e.target.value as OrmawaType | '',
                      })
                    }
                    className="w-full appearance-none pl-3.5 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors"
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
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Periode (Tahun Akademik)
                </label>
                <div className="relative">
                  <select
                    value={exportFilter.periode}
                    onChange={(e) =>
                      setExportFilter({ ...exportFilter, periode: e.target.value })
                    }
                    className="w-full appearance-none pl-3.5 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors"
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
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Fakultas
                </label>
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
                    className="w-full appearance-none pl-3.5 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors"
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
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Program Studi
                </label>
                <div className="relative">
                  <select
                    value={exportFilter.prodi}
                    disabled={!exportFilter.fakultas}
                    onChange={(e) =>
                      setExportFilter({ ...exportFilter, prodi: e.target.value })
                    }
                    className="w-full appearance-none pl-3.5 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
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
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Status Keanggotaan
                </label>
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
                    className="w-full appearance-none pl-3.5 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer transition-colors"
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
            <div className="mt-5 p-4 rounded-xl bg-slate-50/80 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Jumlah data siap diunduh:
                </span>
                <span className="text-xs font-bold text-blue-700 tabular-nums">
                  {dataSiapUnduh.length} Anggota
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                  Aktif: {ringkasanExport.aktif}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                  Tidak Aktif: {ringkasanExport.tidakAktif}
                </span>
                {!exportFilter.ormawa &&
                  ringkasanExport.perOrmawa.map((entry) => (
                    <span
                      key={entry.ormawa}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 tabular-nums"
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
                className="px-5 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              {activeModal === 'exportPdf' ? (
                <button
                  type="button"
                  disabled={dataSiapUnduh.length === 0 || isExportingPdf}
                  onClick={() => void handleUnduhPdf()}
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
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
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Unduh Excel ({dataSiapUnduh.length})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL FILTER */}
      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl overflow-hidden border border-slate-300 p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Filter Anggota Ormawa</h3>
                <p className="text-[11px] text-slate-500">
                  Pilih satu atau beberapa kriteria sekaligus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Ormawa
                </label>
                <div className="relative">
                  <select
                    value={filterState.ormawa}
                    onChange={(e) => {
                      const nilai = e.target.value;
                      setFilterState((prev) => ({ ...prev, ormawa: nilai }));
                      setSelectedOrmawaTab(nilai || 'Semua');
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Ormawa</option>
                    {ORMAWA_OPTIONS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Fakultas
                </label>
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
                    {Object.keys(prodiMapping).map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Program Studi
                </label>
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
                      {filterState.fakultas
                        ? 'Semua Program Studi'
                        : 'Pilih fakultas terlebih dahulu'}
                    </option>
                    {availableProdiFilter.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Status Keanggotaan
                </label>
                <div className="relative">
                  <select
                    value={filterState.statusKeanggotaan}
                    onChange={(e) => {
                      setFilterState({ ...filterState, statusKeanggotaan: e.target.value });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Status</option>
                    <option value="AKTIF">AKTIF</option>
                    <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleResetFilter}
                className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md cursor-pointer transition-colors"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH ANGGOTA (INPUT MANUAL & UNGGAH EXCEL) */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-2xl rounded-lg shadow-xl overflow-hidden border border-slate-300 max-h-[90vh] flex flex-col">
            {/* Header Modal */}
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Tambah Data Anggota Ormawa
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Input anggota satuan secara manual atau impor massal dari file Excel
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleTutupTambahModal}
                disabled={isSubmitting}
                className="w-7 h-7 rounded-md hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Switcher */}
            <div className="px-6 pt-4 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md border border-slate-200">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setTabTambah('manual');
                    setManualError('');
                  }}
                  className={`py-2 px-3 rounded-sm text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'manual'
                      ? 'bg-white text-[#0B1E36] shadow-sm border border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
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
                  className={`py-2 px-3 rounded-sm text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    tabTambah === 'excel'
                      ? 'bg-white text-[#0B1E36] shadow-sm border border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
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
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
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
                        placeholder="Masukkan NIM"
                        value={formData.nim}
                        onChange={(e) => {
                          setFormData({
                            ...formData,
                            nim: e.target.value.replace(/\D/g, ''),
                          });
                          setManualError('');
                        }}
                        className={inputFieldClass}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Semester (1-8)
                      </label>
                      <div className="relative">
                        <select
                          value={formData.semester}
                          onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                          className={selectFieldClass}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                            <option key={sem} value={sem}>Semester {sem}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Ormawa
                      </label>
                      <div className="relative">
                        <select
                          value={formData.ormawa}
                          onChange={(e) => {
                            setFormData({ ...formData, ormawa: e.target.value });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                        >
                          {ORMAWA_OPTIONS.map((orm) => (
                            <option key={orm} value={orm}>{orm}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Fakultas
                      </label>
                      <div className="relative">
                        <select
                          value={formData.fakultas}
                          onChange={(e) => {
                            const selectedFak = normalisasiFakultas(e.target.value);
                            const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                            setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                          }}
                          className={selectFieldClass}
                        >
                          {Object.keys(prodiMapping).map((fak) => (
                            <option key={fak} value={fak}>{fak}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Program Studi
                      </label>
                      <div className="relative">
                        <select
                          value={formData.prodi}
                          onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                          className={selectFieldClass}
                        >
                          {availableProdiForm.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Jabatan
                      </label>
                      <div className="relative">
                        <select
                          value={formData.jabatan}
                          onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                          className={selectFieldClass}
                        >
                          {JABATAN_OPTIONS.map((jbt) => (
                            <option key={jbt} value={jbt}>{jbt}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Status Keanggotaan
                      </label>
                      <div className="relative">
                        <select
                          value={formData.statusKeanggotaan}
                          onChange={(e) => setFormData({ ...formData, statusKeanggotaan: e.target.value })}
                          className={selectFieldClass}
                        >
                          {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Periode
                      </label>
                      <div className="relative">
                        <select
                          value={formData.periode}
                          onChange={(e) => {
                            setFormData({ ...formData, periode: e.target.value });
                            setManualError('');
                          }}
                          className={selectFieldClass}
                        >
                          {opsiPeriodeTersedia.map((prd) => (
                            <option key={prd} value={prd}>{prd}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {manualError && (
                    <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{manualError}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 mt-6">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleTutupTambahModal}
                      className="px-5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSimpanUploadExcel} className="space-y-4 text-xs">
                  {/* Unduh Template Bar */}
                  <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 text-[11px]">
                        Format Baku Excel (5 Kolom)
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Kolom lain otomatis diabaikan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUnduhTemplateExcel}
                      className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Template</span>
                    </button>
                  </div>

                  {/* Pilihan Ormawa Tujuan & Periode */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Ormawa Tujuan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadOrmawa}
                          onChange={(e) => {
                            setUploadOrmawa(e.target.value as OrmawaType | '');
                            setUploadError('');
                          }}
                          className={selectFieldClass}
                          required
                        >
                          <option value="">— Pilih Ormawa —</option>
                          {ORMAWA_OPTIONS.map((orm) => (
                            <option key={orm} value={orm}>
                              {orm}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Periode Kepengurusan <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={uploadPeriode}
                          onChange={(e) => {
                            setUploadPeriode(e.target.value);
                            setUploadError('');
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
                        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Input File */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      File Excel (.xlsx, .xls, .csv) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileExcelChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-50/70 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                      required={parsedUploadRows.length === 0}
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Semua baris valid otomatis dicatat dengan Jabatan{' '}
                      <span className="font-semibold text-slate-700">Anggota</span> dan Status{' '}
                      <span className="font-semibold text-slate-700">AKTIF</span> (dapat diubah melalui Edit).
                    </p>
                  </div>

                  {peringatanNamaFile && (
                    <div className="p-3 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{peringatanNamaFile}</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Ringkasan & Pratinjau Tabel Validasi */}
                  {evaluasiUploadRows.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="inline-flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="font-bold text-slate-800 truncate">{uploadFileName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                          <span className="px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {barisValidSiapSimpan.length} Valid
                          </span>
                          {jumlahDuplikatUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-sm bg-amber-50 text-amber-800 border border-amber-200">
                              {jumlahDuplikatUpload} Duplikat
                            </span>
                          )}
                          {jumlahInvalidUpload > 0 && (
                            <span className="px-2 py-0.5 rounded-sm bg-rose-50 text-rose-700 border border-rose-200">
                              {jumlahInvalidUpload} Perlu Diperbaiki
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded-md overflow-hidden">
                        <div className="overflow-x-auto max-h-52 overflow-y-auto">
                          <table className="w-full text-left text-[11px] whitespace-nowrap">
                            <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0 border-b border-slate-200">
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
                                  <td className="py-2 px-3 text-slate-400 font-mono tabular-nums">
                                    #{row.barisExcel}
                                  </td>
                                  <td className="py-2 px-3 font-mono tabular-nums font-semibold text-slate-700">
                                    {row.nim || '—'}
                                  </td>
                                  <td className="py-2 px-3 font-semibold text-slate-800 max-w-40 truncate">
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
                                      <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Valid
                                      </span>
                                    ) : (
                                      <span
                                        className={`font-semibold ${
                                          row.statusValidasi === 'duplikat'
                                            ? 'text-amber-700'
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
                      onClick={handleTutupTambahModal}
                      disabled={isSubmitting}
                      className="px-5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-50"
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
                      className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-lg shadow-xl overflow-hidden border border-slate-300">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Edit Data Anggota Ormawa
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Perbarui data keanggotaan dan jabatan mahasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-md hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={simpanPerubahanAnggota} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Nama Mahasiswa
                  </label>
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
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    NIM
                  </label>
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
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Semester (1-8)
                  </label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectFieldClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>Semester {sem}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Fakultas
                  </label>
                  <div className="relative">
                    <select
                      value={formData.fakultas}
                      onChange={(e) => {
                        const selectedFak = normalisasiFakultas(e.target.value);
                        const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                        setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                      }}
                      className={selectFieldClass}
                    >
                      {Object.keys(prodiMapping).map((fak) => (
                        <option key={fak} value={fak}>{fak}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Program Studi
                  </label>
                  <div className="relative">
                    <select
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectFieldClass}
                    >
                      {availableProdiForm.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Ormawa
                  </label>
                  <div className="relative">
                    <select
                      value={formData.ormawa}
                      onChange={(e) => {
                        setFormData({ ...formData, ormawa: e.target.value });
                        setEditError('');
                      }}
                      className={selectFieldClass}
                    >
                      {ORMAWA_OPTIONS.map((orm) => (
                        <option key={orm} value={orm}>{orm}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Jabatan
                  </label>
                  <div className="relative">
                    <select
                      value={formData.jabatan}
                      onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                      className={selectFieldClass}
                    >
                      {JABATAN_OPTIONS.map((jbt) => (
                        <option key={jbt} value={jbt}>{jbt}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Status Keanggotaan
                  </label>
                  <div className="relative">
                    <select
                      value={formData.statusKeanggotaan}
                      onChange={(e) => setFormData({ ...formData, statusKeanggotaan: e.target.value })}
                      className={selectFieldClass}
                    >
                      {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Periode
                  </label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => {
                        setFormData({ ...formData, periode: e.target.value });
                        setEditError('');
                      }}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>{prd}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {editError && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 mt-6">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md cursor-pointer transition-colors disabled:opacity-60"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl p-6 text-center border border-slate-300">
            <div className="my-3 flex justify-center">
              <div className="w-12 h-12 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">
              Hapus data anggota ini?
            </h4>
            <p className="text-[11px] text-slate-500 mb-5">
              {selectedAnggota.nama} ({selectedAnggota.nim}) · {selectedAnggota.ormawa} ·{' '}
              {normalisasiTahunPeriode(selectedAnggota.periode)}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setActiveModal(null)}
                className="py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-md hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleHapusAnggota}
                className="py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataAnggotaOrmawa;