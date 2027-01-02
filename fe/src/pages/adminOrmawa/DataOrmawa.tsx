import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Search,
  SlidersHorizontal,
  UserPlus,
  UserPen,
  UserCheck,
  UserX,
  Users,
  Building2,
  GraduationCap,
  Calendar,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  SquarePen,
  Trash2,
  Network,
  ArrowRight,
  RotateCcw,
  Check,
  LogOut,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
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
import { endSession } from '../../utils/authStorage';
import {
  ambilPeriodeAktif,
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

type AnggotaItem = AnggotaOrmawaItem;

interface ImportRawRow {
  excelRow: number;
  rawNim: string;
  rawNama: string;
  rawSemester: string;
  rawFakultas: string;
  rawProdi: string;
  rawJabatan: string;
  rawStatus: string;
  rawPeriode: string;
}

type ImportStatusRow = 'valid' | 'duplikat' | 'error';

interface ImportEvaluatedRow {
  excelRow: number;
  nim: string;
  nama: string;
  semester: number | null;
  fakultas: string;
  prodi: string;
  jabatan: string;
  status: 'AKTIF' | 'TIDAK AKTIF';
  periode: string;
  statusValidasi: ImportStatusRow;
  pesan: string[];
}

interface ImportSummaryResult {
  berhasil: number;
  gagal: number;
  pesanGagal: string[];
}

const ITEMS_PER_PAGE = 10;

const mapMemberToItem = (row: MemberRecord): AnggotaItem => ({
  id: row.id,
  nim: row.nim,
  nama: row.nama,
  semester: Number(row.semester) || 1,
  status: row.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF',
  fakultas: row.fakultas || '',
  prodi: row.prodi || '',
  jabatan: row.jabatan || 'Anggota',
  ormawa: row.ormawa === 'BPM' || row.ormawa === 'MPM' || row.ormawa === 'UKM' ? row.ormawa : 'BEM',
  periode: row.periode || ambilPeriodeAktif('ormawa'),
});

const daftarFakultas: Record<string, string[]> = {
  Teknik: ['Elektro', 'Sipil', 'Industri', 'Informatika'],
  Pertanian: ['Agribisnis'],
  'Ekonomi dan Bisnis': ['Manajemen', 'Akuntansi'],
  Hukum: ['Ilmu Hukum'],
  Keperawatan: ['Fisioterapi', 'Ilmu Keperawatan', 'Profesi Ners'],
  Pariwisata: ['Hospitality dan Pariwisata'],
  'Ilmu Pendidikan': ['Pendidikan Guru SD'],
  Kedokteran: ['Kedokteran'],
};

const daftarJabatanResmi = [
  'Ketua',
  'Wakil Ketua',
  'Sekretaris',
  'Bendahara',
  'Koordinator',
  'Anggota',
] as const;

const ALIAS_HEADER = {
  nim: ['nim', 'nomor induk mahasiswa', 'no induk', 'id mahasiswa'],
  nama: ['nama lengkap', 'nama mahasiswa', 'nama'],
  semester: ['semester', 'sem', 'smt'],
  fakultas: ['fakultas', 'fak'],
  prodi: ['program studi', 'prodi', 'jurusan'],
  jabatan: ['jabatan', 'posisi', 'peran'],
  status: ['status keanggotaan', 'status', 'keaktifan'],
  periode: ['periode kepengurusan', 'periode', 'tahun akademik', 'tahun kepengurusan'],
};

const normalisasiTeksHeader = (key: string): string =>
  key.toLowerCase().replace(/[^a-z0-9]/g, '');

const ambilNilaiKolom = (row: Record<string, unknown>, aliases: string[]): string => {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const target = normalisasiTeksHeader(alias);
    const found = entries.find(([k]) => normalisasiTeksHeader(k) === target);
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
};

const normalisasiNamaFakultas = (raw: string): string | null => {
  const bersih = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^fakultas\s+/, '');
  if (!bersih) return null;
  const cocok = Object.keys(daftarFakultas).find((fak) => fak.toLowerCase() === bersih);
  return cocok || null;
};

const normalisasiNamaProdi = (fakultas: string, raw: string): string | null => {
  const daftarProdi = daftarFakultas[fakultas];
  if (!daftarProdi) return null;
  const bersih = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^(program\s+studi|prodi|jurusan)\s+/, '');
  if (!bersih) return null;

  const cocokLangsung = daftarProdi.find((prodi) => prodi.toLowerCase() === bersih);
  if (cocokLangsung) return cocokLangsung;

  if (fakultas === 'Teknik') {
    const tanpaPrefixTeknik = bersih.replace(/^teknik\s+/, '');
    const cocokTeknik = daftarProdi.find(
      (prodi) => prodi.toLowerCase() === tanpaPrefixTeknik
    );
    if (cocokTeknik) return cocokTeknik;
  }

  return null;
};

const normalisasiSemester = (raw: string): number | null => {
  const bersih = raw
    .trim()
    .toLowerCase()
    .replace(/^(semester|sem|smt)\s*/, '');
  if (!/^\d+$/.test(bersih)) return null;
  const angka = parseInt(bersih, 10);
  if (angka < 1 || angka > 8) return null;
  return angka;
};

const normalisasiJabatan = (raw: string): string | null => {
  const bersih = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!bersih) return 'Anggota';
  const cocok = daftarJabatanResmi.find((jbt) => jbt.toLowerCase() === bersih);
  return cocok || null;
};

const normalisasiStatus = (raw: string): 'AKTIF' | 'TIDAK AKTIF' | null => {
  const bersih = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!bersih || bersih === 'aktif') return 'AKTIF';
  if (
    bersih === 'tidak aktif' ||
    bersih === 'nonaktif' ||
    bersih === 'non-aktif' ||
    bersih === 'non aktif' ||
    bersih === 'pasif' ||
    bersih === 'demisioner'
  ) {
    return 'TIDAK AKTIF';
  }
  return null;
};

const normalisasiPeriode = (raw: string, fallback: string): string | null => {
  const bersih = raw.trim().replace(/\s*\/\s*/g, '/');
  if (!bersih) return fallback;
  const match = /^(20\d{2})\/(20\d{2})$/.exec(bersih);
  if (!match) return null;
  const awal = parseInt(match[1], 10);
  const akhir = parseInt(match[2], 10);
  if (akhir !== awal + 1) return null;
  return `${awal}/${akhir}`;
};

const filterKosong = {
  fakultas: '',
  prodi: '',
  statusKeanggotaan: '',
  periode: '',
};

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const inputFieldClass =
  'w-full h-9 px-3 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors';

const selectFieldClass =
  'w-full h-9 appearance-none pl-3 pr-8 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed';

const filterSelectClass =
  'w-full h-9 appearance-none pl-9 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-medium text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed';

export const DataAnggotaOrmawa: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const prefix = location.pathname.startsWith('/mpm')
    ? '/mpm'
    : location.pathname.startsWith('/bpm')
    ? '/bpm'
    : location.pathname.startsWith('/bem')
    ? '/bem'
    : location.pathname.startsWith('/ukm')
    ? '/ukm'
    : '/ormawa';

  const role = location.pathname.startsWith('/bem')
    ? 'BEM'
    : location.pathname.startsWith('/bpm')
    ? 'BPM'
    : location.pathname.startsWith('/mpm')
    ? 'MPM'
    : location.pathname.startsWith('/ukm')
    ? 'UKM'
    : 'ORMAWA';

  const roleStorage =
    role === 'BEM' || role === 'BPM' || role === 'MPM' || role === 'UKM' ? role : undefined;
  const targetOrmawa: 'BEM' | 'BPM' | 'MPM' | 'UKM' = roleStorage || 'BEM';

  const periodeAwal = useMemo(() => ambilStatePeriodeModul('ormawa'), []);
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);
  const [periodeAktifOrmawa, setPeriodeAktifOrmawa] = useState<string>(periodeAwal.aktif);

  const [daftarAnggota, setDaftarAnggota] = useState<AnggotaItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [periodeFilter, setPeriodeFilter] = useState('Semua');

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'edit' | 'filter' | 'hapus' | 'import' | null
  >(null);
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaItem | null>(null);
  const [filterState, setFilterState] = useState(filterKosong);

  const [newAnggota, setNewAnggota] = useState({
    nama: '',
    nim: '',
    semester: '1',
    fakultas: '',
    prodi: '',
    jabatan: 'Anggota',
    statusKeanggotaan: 'Aktif',
    periode: periodeAwal.aktif,
  });

  const [editAnggota, setEditAnggota] = useState<AnggotaItem | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  // State Impor Excel
  const [importFileName, setImportFileName] = useState('');
  const [importRawRows, setImportRawRows] = useState<ImportRawRow[]>([]);
  const [importDefaultPeriode, setImportDefaultPeriode] = useState(periodeAwal.aktif);
  const [importPreviewFilter, setImportPreviewFilter] = useState<'semua' | 'valid' | 'masalah'>(
    'semua'
  );
  const [importParseError, setImportParseError] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ selesai: 0, total: 0 });
  const [importResult, setImportResult] = useState<ImportSummaryResult | null>(null);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('ormawa');
    setDaftarPeriodeMaster(daftar);
    setPeriodeAktifOrmawa(aktif);
    setNewAnggota((prev) =>
      prev.periode && daftar.includes(prev.periode) ? prev : { ...prev, periode: aktif }
    );
    setImportDefaultPeriode((prev) => (prev && daftar.includes(prev) ? prev : aktif));
  }, []);

  const muatAnggota = useCallback(async () => {
    try {
      const [hasilPeriode, rows] = await Promise.all([
        fetchPeriodeDariServer('ormawa').catch((err) => {
          console.error('Gagal memuat periode anggota Ormawa:', err);
          return null;
        }),
        listMembers(roleStorage),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setDaftarAnggota(rows.map(mapMemberToItem));
    } catch (error) {
      console.error('Gagal memuat data anggota ormawa:', error);
    }
  }, [roleStorage, terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatAnggota();
    const refresh = () => {
      terapkanPeriodeDariCache();
      void muatAnggota();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener(EVENT_ANGGOTA_UPDATED, refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', terapkanPeriodeDariCache);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', terapkanPeriodeDariCache);
    };
  }, [muatAnggota, terapkanPeriodeDariCache]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterState, periodeFilter]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handleOpenEdit = (item: AnggotaItem) => {
    setEditAnggota({
      ...item,
      periode: item.periode || periodeAktifOrmawa,
    });
    setActiveModal('edit');
  };

  const handleOpenHapus = (item: AnggotaItem) => {
    setSelectedAnggota(item);
    setActiveModal('hapus');
  };

  const handleOpenImport = () => {
    setImportFileName('');
    setImportRawRows([]);
    setImportDefaultPeriode(periodeFilter !== 'Semua' ? periodeFilter : periodeAktifOrmawa);
    setImportPreviewFilter('semua');
    setImportParseError('');
    setImportProgress({ selesai: 0, total: 0 });
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setActiveModal('import');
  };

  const handleCloseImport = () => {
    if (isImporting) return;
    setActiveModal(null);
  };

  const handleResetImportFile = () => {
    setImportFileName('');
    setImportRawRows([]);
    setImportPreviewFilter('semua');
    setImportParseError('');
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleResetFilter = () => {
    setFilterState(filterKosong);
    setCurrentPage(1);
  };

  const handleResetSemua = () => {
    setFilterState(filterKosong);
    setPeriodeFilter('Semua');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editAnggota) return;

    if (role !== 'ORMAWA' && editAnggota.ormawa !== role) {
      alert('Anda tidak memiliki akses untuk mengubah anggota organisasi lain.');
      return;
    }

    try {
      await updateMember(String(editAnggota.id), {
        nim: editAnggota.nim.trim(),
        nama: editAnggota.nama.trim(),
        semester: Number(editAnggota.semester) || 1,
        status: editAnggota.status,
        fakultas: editAnggota.fakultas,
        prodi: editAnggota.prodi,
        jabatan: editAnggota.jabatan,
        ormawa: editAnggota.ormawa,
        periode: editAnggota.periode || periodeAktifOrmawa,
      });
      await muatAnggota();
      setActiveModal(null);
      setEditAnggota(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal memperbarui anggota.');
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nimBersih = newAnggota.nim.trim();
    const namaBersih = newAnggota.nama.trim();
    if (!nimBersih || !namaBersih) return;

    try {
      await createMember({
        nim: nimBersih,
        nama: namaBersih,
        semester: parseInt(newAnggota.semester, 10) || 1,
        status:
          newAnggota.statusKeanggotaan.toUpperCase() === 'AKTIF'
            ? 'AKTIF'
            : 'TIDAK AKTIF',
        fakultas: newAnggota.fakultas,
        prodi: newAnggota.prodi,
        jabatan: newAnggota.jabatan,
        ormawa: targetOrmawa,
        periode: newAnggota.periode || periodeAktifOrmawa,
      });
      await muatAnggota();
      setActiveModal(null);

      setNewAnggota({
        nama: '',
        nim: '',
        semester: '1',
        fakultas: '',
        prodi: '',
        jabatan: 'Anggota',
        statusKeanggotaan: 'Aktif',
        periode: periodeAktifOrmawa,
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambahkan anggota.');
    }
  };

  const handleHapusAnggota = async () => {
    if (!selectedAnggota) return;
    try {
      await deleteMember(String(selectedAnggota.id));
      await muatAnggota();
      setActiveModal(null);
      setSelectedAnggota(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menghapus anggota.');
    }
  };

  const handleDownloadTemplate = () => {
    const contohRows = [
      {
        NIM: '23013001',
        'Nama Lengkap': 'Contoh Mahasiswa (Hapus sebelum impor)',
        Semester: '5',
        Fakultas: 'Teknik',
        'Program Studi': 'Informatika',
        Jabatan: 'Anggota',
        'Status Keanggotaan': 'AKTIF',
        Periode: importDefaultPeriode,
      },
    ];

    const wsData = XLSX.utils.json_to_sheet(contohRows);
    const nimCellRef = XLSX.utils.encode_cell({ r: 1, c: 0 });
    if (wsData[nimCellRef]) {
      wsData[nimCellRef].t = 's';
      wsData[nimCellRef].z = '@';
    }
    wsData['!cols'] = [
      { wch: 16 },
      { wch: 38 },
      { wch: 11 },
      { wch: 22 },
      { wch: 26 },
      { wch: 16 },
      { wch: 20 },
      { wch: 14 },
    ];

    const petunjukRows: (string | number)[][] = [
      ['Kolom', 'Wajib', 'Keterangan / Nilai Valid'],
      ['NIM', 'Ya', 'Angka murni. Format kolom sebagai Teks agar tidak berubah menjadi notasi ilmiah.'],
      ['Nama Lengkap', 'Ya', 'Nama lengkap mahasiswa. Hapus baris contoh sebelum diimpor.'],
      ['Semester', 'Ya', 'Angka 1 sampai 8.'],
      ['Fakultas', 'Ya', Object.keys(daftarFakultas).join(', ')],
      ['Program Studi', 'Ya', 'Harus sesuai dengan fakultas yang dipilih (lihat daftar di bawah).'],
      ['Jabatan', 'Tidak', `${daftarJabatanResmi.join(', ')} (kosong = Anggota).`],
      ['Status Keanggotaan', 'Tidak', 'AKTIF atau TIDAK AKTIF (kosong = AKTIF).'],
      ['Periode', 'Tidak', `Format YYYY/YYYY, contoh ${importDefaultPeriode} (kosong = mengikuti Periode Bawaan di modal).`],
      [],
      ['Fakultas', 'Daftar Program Studi Valid', ''],
      ...Object.entries(daftarFakultas).map(([fak, prodis]) => [fak, prodis.join(', '), '']),
    ];

    const wsPetunjuk = XLSX.utils.aoa_to_sheet(petunjukRows);
    wsPetunjuk['!cols'] = [{ wch: 24 }, { wch: 52 }, { wch: 44 }];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, wsData, 'Data Anggota');
    XLSX.utils.book_append_sheet(workbook, wsPetunjuk, 'Petunjuk');

    XLSX.writeFile(workbook, `Template_Anggota_${targetOrmawa}.xlsx`);
  };

  const prosesFileExcel = async (file: File) => {
    setImportParseError('');
    setImportResult(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setImportParseError('Format file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.');
      setImportRawRows([]);
      setImportFileName('');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        setImportParseError('File Excel tidak memiliki sheet yang dapat dibaca.');
        setImportRawRows([]);
        setImportFileName('');
        return;
      }

      const worksheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
        raw: false,
      });

      const parsed: ImportRawRow[] = [];
      rows.forEach((row, index) => {
        const rawNim = ambilNilaiKolom(row, ALIAS_HEADER.nim);
        const rawNama = ambilNilaiKolom(row, ALIAS_HEADER.nama);
        const rawSemester = ambilNilaiKolom(row, ALIAS_HEADER.semester);
        const rawFakultas = ambilNilaiKolom(row, ALIAS_HEADER.fakultas);
        const rawProdi = ambilNilaiKolom(row, ALIAS_HEADER.prodi);
        const rawJabatan = ambilNilaiKolom(row, ALIAS_HEADER.jabatan);
        const rawStatus = ambilNilaiKolom(row, ALIAS_HEADER.status);
        const rawPeriode = ambilNilaiKolom(row, ALIAS_HEADER.periode);

        if (
          !rawNim &&
          !rawNama &&
          !rawSemester &&
          !rawFakultas &&
          !rawProdi &&
          !rawJabatan &&
          !rawStatus &&
          !rawPeriode
        ) {
          return;
        }

        parsed.push({
          excelRow: index + 2,
          rawNim,
          rawNama,
          rawSemester,
          rawFakultas,
          rawProdi,
          rawJabatan,
          rawStatus,
          rawPeriode,
        });
      });

      if (parsed.length === 0) {
        setImportParseError(
          'Tidak ditemukan baris data di sheet pertama. Pastikan header kolom sesuai template.'
        );
        setImportRawRows([]);
        setImportFileName('');
        return;
      }

      setImportFileName(file.name);
      setImportRawRows(parsed);
      setImportPreviewFilter('semua');
    } catch (error) {
      setImportParseError(
        error instanceof Error
          ? `Gagal membaca file: ${error.message}`
          : 'Gagal membaca file Excel. Pastikan file tidak rusak atau terkunci.'
      );
      setImportRawRows([]);
      setImportFileName('');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await prosesFileExcel(file);
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await prosesFileExcel(file);
  };

  const hasilEvaluasiImport = useMemo<ImportEvaluatedRow[]>(() => {
    const existingKeys = new Set(
      daftarAnggota
        .filter((item) => item.ormawa === targetOrmawa)
        .map((item) => `${item.nim.trim()}__${(item.periode || periodeAktifOrmawa).trim()}`)
    );
    const seenKeys = new Set<string>();

    return importRawRows.map((row) => {
      const pesan: string[] = [];
      let isDuplikat = false;

      const nimBersih = row.rawNim.replace(/^'+/, '').trim();
      const namaBersih = row.rawNama.trim();

      if (!nimBersih) {
        pesan.push('NIM kosong');
      } else if (!/^\d+$/.test(nimBersih)) {
        pesan.push('NIM harus angka murni (format kolom sebagai teks di Excel)');
      }

      if (!namaBersih) {
        pesan.push('Nama kosong');
      } else if (namaBersih.toLowerCase().includes('contoh mahasiswa')) {
        pesan.push('Baris contoh template — hapus sebelum impor');
      }

      const semester = normalisasiSemester(row.rawSemester);
      if (semester === null) {
        pesan.push(
          row.rawSemester ? `Semester "${row.rawSemester}" tidak valid (1–8)` : 'Semester kosong'
        );
      }

      const fakultas = normalisasiNamaFakultas(row.rawFakultas);
      if (!fakultas) {
        pesan.push(
          row.rawFakultas
            ? `Fakultas "${row.rawFakultas}" tidak dikenali`
            : 'Fakultas kosong'
        );
      }

      const prodi = fakultas ? normalisasiNamaProdi(fakultas, row.rawProdi) : null;
      if (fakultas && !prodi) {
        pesan.push(
          row.rawProdi
            ? `Prodi "${row.rawProdi}" tidak ada di Fakultas ${fakultas}`
            : 'Program Studi kosong'
        );
      }

      const jabatan = normalisasiJabatan(row.rawJabatan);
      if (!jabatan) {
        pesan.push(`Jabatan "${row.rawJabatan}" tidak sesuai pilihan`);
      }

      const status = normalisasiStatus(row.rawStatus);
      if (!status) {
        pesan.push(`Status "${row.rawStatus}" tidak valid (AKTIF / TIDAK AKTIF)`);
      }

      const periode = normalisasiPeriode(row.rawPeriode, importDefaultPeriode);
      if (!periode) {
        pesan.push(`Format periode "${row.rawPeriode}" tidak valid (YYYY/YYYY)`);
      }

      if (pesan.length === 0 && periode) {
        const key = `${nimBersih}__${periode}`;
        if (existingKeys.has(key)) {
          isDuplikat = true;
          pesan.push(`NIM sudah terdaftar di ${targetOrmawa} periode ${periode}`);
        } else if (seenKeys.has(key)) {
          isDuplikat = true;
          pesan.push(`NIM duplikat di dalam file Excel (periode ${periode})`);
        } else {
          seenKeys.add(key);
        }
      }

      const statusValidasi: ImportStatusRow =
        pesan.length === 0 ? 'valid' : isDuplikat ? 'duplikat' : 'error';

      return {
        excelRow: row.excelRow,
        nim: nimBersih,
        nama: namaBersih,
        semester,
        fakultas: fakultas || row.rawFakultas,
        prodi: prodi || row.rawProdi,
        jabatan: jabatan || row.rawJabatan || 'Anggota',
        status: status || 'AKTIF',
        periode: periode || row.rawPeriode || importDefaultPeriode,
        statusValidasi,
        pesan,
      };
    });
  }, [importRawRows, daftarAnggota, targetOrmawa, importDefaultPeriode]);

  const ringkasanImport = useMemo(() => {
    const valid = hasilEvaluasiImport.filter((r) => r.statusValidasi === 'valid').length;
    const duplikat = hasilEvaluasiImport.filter((r) => r.statusValidasi === 'duplikat').length;
    const error = hasilEvaluasiImport.filter((r) => r.statusValidasi === 'error').length;
    return { total: hasilEvaluasiImport.length, valid, duplikat, error };
  }, [hasilEvaluasiImport]);

  const barisPratinjauTampil = useMemo(() => {
    if (importPreviewFilter === 'valid') {
      return hasilEvaluasiImport.filter((r) => r.statusValidasi === 'valid');
    }
    if (importPreviewFilter === 'masalah') {
      return hasilEvaluasiImport.filter((r) => r.statusValidasi !== 'valid');
    }
    return hasilEvaluasiImport;
  }, [hasilEvaluasiImport, importPreviewFilter]);

  const handleSimpanImpor = async () => {
    const barisValid = hasilEvaluasiImport.filter((r) => r.statusValidasi === 'valid');
    if (barisValid.length === 0 || isImporting) return;

    setIsImporting(true);
    setImportResult(null);
    setImportProgress({ selesai: 0, total: barisValid.length });

    let berhasil = 0;
    let gagal = 0;
    const pesanGagal: string[] = [];

    for (let i = 0; i < barisValid.length; i += 1) {
      const item = barisValid[i];
      try {
        await createMember({
          nim: item.nim,
          nama: item.nama,
          semester: item.semester ?? 1,
          status: item.status,
          fakultas: item.fakultas,
          prodi: item.prodi,
          jabatan: item.jabatan,
          ormawa: targetOrmawa,
          periode: item.periode,
        });
        berhasil += 1;
      } catch (error) {
        gagal += 1;
        pesanGagal.push(
          `Baris ${item.excelRow} (${item.nim}): ${
            error instanceof Error ? error.message : 'Gagal menyimpan data'
          }`
        );
      }
      setImportProgress({ selesai: i + 1, total: barisValid.length });
    }

    if (berhasil > 0) {
      await muatAnggota();
    }

    setIsImporting(false);
    setImportResult({ berhasil, gagal, pesanGagal });
  };

  const opsiPeriodeTersedia = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(daftarPeriodeMaster, [
        ...daftarAnggota.map((item) => item.periode),
        newAnggota.periode,
        editAnggota?.periode,
        importDefaultPeriode,
      ]),
    [
      daftarPeriodeMaster,
      daftarAnggota,
      newAnggota.periode,
      editAnggota?.periode,
      importDefaultPeriode,
    ]
  );

  const availableProdiFilter = filterState.fakultas
    ? daftarFakultas[filterState.fakultas] || []
    : [];

  const ringkasanFilter = [
    filterState.fakultas,
    filterState.prodi,
    filterState.statusKeanggotaan,
    filterState.periode,
  ].filter(Boolean);

  const chipFilterAktif = [
    filterState.fakultas
      ? {
          key: 'fakultas',
          label: 'Fakultas',
          value: filterState.fakultas,
          onRemove: () =>
            setFilterState((prev) => ({ ...prev, fakultas: '', prodi: '' })),
        }
      : null,
    filterState.prodi
      ? {
          key: 'prodi',
          label: 'Prodi',
          value: filterState.prodi,
          onRemove: () => setFilterState((prev) => ({ ...prev, prodi: '' })),
        }
      : null,
    filterState.statusKeanggotaan
      ? {
          key: 'status',
          label: 'Status',
          value: filterState.statusKeanggotaan,
          onRemove: () =>
            setFilterState((prev) => ({ ...prev, statusKeanggotaan: '' })),
        }
      : null,
    filterState.periode
      ? {
          key: 'periode-modal',
          label: 'Periode (Filter)',
          value: filterState.periode,
          onRemove: () => setFilterState((prev) => ({ ...prev, periode: '' })),
        }
      : null,
    periodeFilter !== 'Semua'
      ? {
          key: 'periode-bar',
          label: 'Periode',
          value: periodeFilter,
          onRemove: () => setPeriodeFilter('Semua'),
        }
      : null,
  ].filter(Boolean) as {
    key: string;
    label: string;
    value: string;
    onRemove: () => void;
  }[];

  const adaFilterAtauCari = chipFilterAktif.length > 0 || searchQuery.trim().length > 0;

  const filteredData = daftarAnggota.filter((item) => {
    const matchesRole = role === 'ORMAWA' || item.ormawa === role;
    const matchesSearch =
      item.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nim.includes(searchQuery);
    const matchesFakultas =
      !filterState.fakultas || item.fakultas === filterState.fakultas;
    const matchesProdi =
      !filterState.prodi || item.prodi === filterState.prodi;
    const matchesStatus =
      !filterState.statusKeanggotaan ||
      item.status === filterState.statusKeanggotaan;
    const itemPeriode = item.periode || '2026/2027';
    const matchesPeriodeModal =
      !filterState.periode || itemPeriode === filterState.periode;
    const matchesPeriodeBar =
      periodeFilter === 'Semua' || itemPeriode === periodeFilter;

    return (
      matchesRole &&
      matchesSearch &&
      matchesFakultas &&
      matchesProdi &&
      matchesStatus &&
      matchesPeriodeModal &&
      matchesPeriodeBar
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredData.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );
  const startIndex = filteredData.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const endIndex = Math.min(safePage * ITEMS_PER_PAGE, filteredData.length);

  const namaOrganisasi = role === 'ORMAWA' ? 'Ormawa' : role;

  const opsiStatusFilter = [
    {
      value: '',
      label: 'Semua Status',
      deskripsi: 'Aktif & tidak aktif',
      icon: Users,
      activeClass: 'border-[#0B1E36] bg-[#0B1E36]/[0.05] text-[#0B1E36] ring-1 ring-[#0B1E36]',
      dotClass: 'bg-slate-400',
    },
    {
      value: 'AKTIF',
      label: 'AKTIF',
      deskripsi: 'Pengurus aktif',
      icon: UserCheck,
      activeClass: 'border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-700',
      dotClass: 'bg-emerald-600',
    },
    {
      value: 'TIDAK AKTIF',
      label: 'TIDAK AKTIF',
      deskripsi: 'Nonaktif / demisioner',
      icon: UserX,
      activeClass: 'border-rose-700 bg-rose-50 text-rose-900 ring-1 ring-rose-700',
      dotClass: 'bg-rose-600',
    },
  ];

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarAdmin
        currentMenu={`data-anggota-${role.toLowerCase()}`}
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Panel */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                  {role} / ANGGOTA
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">
                  SI-BEO Kemahasiswaan
                </span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Data Anggota {namaOrganisasi}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola anggota, jabatan, struktur, dan riwayat kepengurusan {namaOrganisasi}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleOpenImport}
                className="group inline-flex items-center justify-center gap-2 h-9 px-3.5 bg-white hover:bg-[#0B1E36] border border-slate-300 hover:border-[#0B1E36] text-slate-800 hover:text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.05)] hover:-translate-y-0.5 hover:shadow-[0_4px_10px_rgba(11,30,54,0.16)] active:translate-y-0 active:shadow-none transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 group-hover:text-emerald-300 transition-colors" />
                <span>Upload Excel</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('tambah')}
                className="group inline-flex items-center justify-center gap-2 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 text-slate-200 group-hover:text-white transition-colors" />
                <span>Tambah Anggota</span>
              </button>
            </div>
          </div>
        </header>

        {/* Toolbar Pencarian, Periode & Filter Terpadu */}
        <section
          style={{ animationDelay: '40ms' }}
          className={`animate-panel-enter ${panelClass} mb-4`}
        >
          <div className="p-4 flex flex-col lg:flex-row lg:items-end gap-3">
            {/* Cari Anggota */}
            <div className="flex-1 min-w-0">
              <label
                htmlFor="cari-anggota-ormawa"
                className="block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5"
              >
                Cari Anggota
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="cari-anggota-ormawa"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ketik nama lengkap atau NIM anggota..."
                  className={`w-full h-9 pl-9 ${searchQuery ? 'pr-9' : 'pr-3'} bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="w-6 h-6 rounded-[3px] text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                    aria-label="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Dropdown Periode */}
            <div className="w-full sm:w-52 shrink-0">
              <label
                htmlFor="periode-filter-bar"
                className="block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5"
              >
                Periode
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="periode-filter-bar"
                  value={periodeFilter}
                  onChange={(e) => setPeriodeFilter(e.target.value)}
                  className="w-full h-9 appearance-none pl-9 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 tabular-nums outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors"
                >
                  <option value="Semua">Semua Periode</option>
                  {opsiPeriodeTersedia.map((prd) => (
                    <option key={prd} value={prd}>
                      {prd}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Tombol Buka Modal Filter */}
            <div className="shrink-0">
              <span className="hidden lg:block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5">
                Kriteria
              </span>
              <button
                type="button"
                onClick={() => setActiveModal('filter')}
                className={`group w-full lg:w-auto inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-[4px] border text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  ringkasanFilter.length > 0
                    ? 'bg-[#0B1E36] border-[#0B1E36] text-white hover:bg-[#173A68] hover:border-[#173A68] shadow-[0_1px_2px_rgba(11,30,54,0.2)]'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-[#0B1E36] hover:bg-slate-50 hover:text-[#0B1E36]'
                }`}
              >
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 transition-colors ${
                    ringkasanFilter.length > 0
                      ? 'text-slate-200'
                      : 'text-slate-500 group-hover:text-[#0B1E36]'
                  }`}
                />
                <span>Filter</span>
                {ringkasanFilter.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-[2px] bg-white text-[#0B1E36] text-[10px] font-bold leading-none tabular-nums">
                    {ringkasanFilter.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Strip Chip Filter Aktif */}
          {chipFilterAktif.length > 0 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mr-1">
                  Aktif:
                </span>
                {chipFilterAktif.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-[2px] bg-white border border-slate-300 text-[11px] text-slate-700"
                  >
                    <span className="text-slate-400">{chip.label}:</span>
                    <strong className="font-semibold text-[#0B1E36]">{chip.value}</strong>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      className="w-4 h-4 rounded-[2px] text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                      aria-label={`Hapus filter ${chip.label}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={handleResetSemua}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:text-rose-800 hover:underline underline-offset-2 cursor-pointer transition-colors shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset semua</span>
              </button>
            </div>
          )}
        </section>

        {/* Panel Daftar Anggota */}
        <section
          style={{ animationDelay: '75ms' }}
          className={`animate-panel-enter ${panelClass} overflow-hidden mb-4`}
        >
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                Daftar Anggota
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan data mahasiswa pengurus &amp; anggota {namaOrganisasi}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-700 tabular-nums self-start sm:self-auto">
              Total: <strong className="text-[#0B1E36]">{filteredData.length}</strong> mahasiswa
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-[0.06em]">
                <tr>
                  <th className="px-5 py-3">NIM</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3 text-center">Semester</th>
                  <th className="px-4 py-3">Fakultas</th>
                  <th className="px-4 py-3">Program Studi</th>
                  <th className="px-4 py-3">Jabatan</th>
                  <th className="px-4 py-3 text-center">Status Keanggotaan</th>
                  <th className="px-5 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                        <div className="w-10 h-10 rounded-[4px] border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                          <Users className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-slate-800">
                          {adaFilterAtauCari
                            ? 'Tidak ada anggota yang sesuai'
                            : 'Belum ada data anggota'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                          {adaFilterAtauCari
                            ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh data.'
                            : 'Klik tombol Tambah Anggota atau Impor Excel untuk memasukkan data pengurus atau anggota baru.'}
                        </p>
                        {adaFilterAtauCari && (
                          <button
                            type="button"
                            onClick={handleResetSemua}
                            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:text-[#0B1E36] text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reset pencarian &amp; filter</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item) => (
                    <tr
                      key={item.id}
                      className="group transition-colors duration-150 hover:bg-slate-50/90"
                    >
                      <td className="px-5 py-3 font-mono text-slate-700 font-semibold tabular-nums border-l-2 border-l-transparent group-hover:border-l-[#0B1E36] transition-colors">
                        {item.nim}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{item.nama}</td>
                      <td className="px-4 py-3 text-center text-slate-600 tabular-nums">
                        {item.semester}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.fakultas}</td>
                      <td className="px-4 py-3 text-slate-600">{item.prodi}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {item.jabatan}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] border text-[10px] font-bold tracking-[0.03em] ${
                            item.status === 'AKTIF'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-rose-50 border-rose-200 text-rose-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-[1px] ${
                              item.status === 'AKTIF' ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{item.status}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-[#0B1E36] text-slate-700 hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-[4px] transition-colors duration-150 cursor-pointer"
                            title="Edit"
                            aria-label="Edit"
                          >
                            <SquarePen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHapus(item)}
                            className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-[4px] transition-colors duration-150 cursor-pointer"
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

          {/* Pagination Footer */}
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-slate-500">
            <span className="tabular-nums">
              {filteredData.length > 0 ? (
                <>
                  Menampilkan <strong className="text-slate-800">{startIndex}–{endIndex}</strong> dari{' '}
                  <strong className="text-slate-800">{filteredData.length}</strong> anggota
                  <span className="text-slate-300 mx-2">·</span>
                  Halaman <strong className="text-slate-800">{safePage}</strong> / {totalPages}
                </>
              ) : (
                <>
                  Halaman <strong className="text-slate-800">{safePage}</strong> dari {totalPages}
                </>
              )}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[4px] border border-slate-300 bg-white text-slate-700 font-semibold hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                title="Sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[4px] border border-slate-300 bg-white text-slate-700 font-semibold hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                title="Selanjutnya"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Panel Riwayat Kepengurusan */}
        <section
          style={{ animationDelay: '105ms' }}
          className={`animate-panel-enter ${panelClass} px-5 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-[4px] border border-slate-200 bg-slate-100 text-[#0B1E36] flex items-center justify-center shrink-0">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[13px] font-bold text-slate-900">Riwayat Kepengurusan</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`${prefix}/struktur`)}
            className="group inline-flex items-center gap-2 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Lihat Struktur</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </button>
        </section>

        {/* Footer */}
        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-[4px] bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-[#0B1E36] tracking-tight block">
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

      {/* ================= MODAL FILTER ================= */}
      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-lg rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header Modal */}
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0B1E36]">
                      Filter Data Anggota
                    </h3>
                    {ringkasanFilter.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#0B1E36]/10 text-[#0B1E36] text-[10px] font-bold tabular-nums">
                        {ringkasanFilter.length} aktif
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pilih kombinasi akademik, status, dan periode kepengurusan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-5 space-y-5 overflow-y-auto">
              {/* Grup 1: Akademik */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Akademik
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="filter-fakultas"
                      className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                    >
                      Fakultas
                    </label>
                    <div className="relative">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="filter-fakultas"
                        value={filterState.fakultas}
                        onChange={(e) => {
                          setFilterState((prev) => ({
                            ...prev,
                            fakultas: e.target.value,
                            prodi: '',
                          }));
                          setCurrentPage(1);
                        }}
                        className={filterSelectClass}
                      >
                        <option value="">Semua Fakultas</option>
                        {Object.keys(daftarFakultas).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="filter-prodi"
                      className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                    >
                      Program Studi
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="filter-prodi"
                        value={filterState.prodi}
                        disabled={!filterState.fakultas}
                        onChange={(e) => {
                          setFilterState((prev) => ({
                            ...prev,
                            prodi: e.target.value,
                          }));
                          setCurrentPage(1);
                        }}
                        className={filterSelectClass}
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
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Grup 2: Status Keanggotaan */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Status Keanggotaan
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {opsiStatusFilter.map((opsi) => {
                    const Icon = opsi.icon;
                    const isSelected = filterState.statusKeanggotaan === opsi.value;
                    return (
                      <button
                        key={opsi.label}
                        type="button"
                        onClick={() => {
                          setFilterState((prev) => ({
                            ...prev,
                            statusKeanggotaan: opsi.value,
                          }));
                          setCurrentPage(1);
                        }}
                        className={`relative p-3 rounded-[4px] border text-left transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? opsi.activeClass
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-[1px] ${opsi.dotClass}`}
                              aria-hidden="true"
                            />
                            <Icon className="w-3.5 h-3.5 opacity-80" />
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <span className="block text-[11px] font-bold leading-tight">
                          {opsi.label}
                        </span>
                        <span className="block text-[10px] opacity-75 mt-0.5 leading-tight">
                          {opsi.deskripsi}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Grup 3: Periode Kepengurusan (Dropdown) */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Periode Kepengurusan
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                  {periodeFilter !== 'Semua' && (
                    <span className="text-[10px] font-medium text-amber-800 tabular-nums">
                      Bar tabel: {periodeFilter}
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="filter-periode"
                    className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                  >
                    Periode
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="filter-periode"
                      value={filterState.periode}
                      onChange={(e) => {
                        setFilterState((prev) => ({
                          ...prev,
                          periode: e.target.value,
                        }));
                        setCurrentPage(1);
                      }}
                      className={`${filterSelectClass} tabular-nums`}
                    >
                      <option value="">Semua Periode</option>
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>
                          {prd}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Pratinjau Hasil Langsung */}
              <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[4px] flex items-center justify-between gap-3 text-[11px]">
                <span className="text-slate-600">
                  {ringkasanFilter.length > 0
                    ? `${ringkasanFilter.length} kriteria dipilih`
                    : 'Belum ada kriteria khusus dipilih'}
                </span>
                <span className="text-slate-600 tabular-nums shrink-0">
                  Cocok: <strong className="text-[#0B1E36]">{filteredData.length}</strong> /{' '}
                  {daftarAnggota.length} anggota
                </span>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                disabled={ringkasanFilter.length === 0}
                onClick={handleResetFilter}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[4px] border border-slate-300 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-45 disabled:pointer-events-none text-xs font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL IMPOR EXCEL ================= */}
      {activeModal === 'import' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-4xl rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Header Modal */}
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0B1E36]">
                    Impor Data Anggota {namaOrganisasi} (Excel)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Unggah file .xlsx, .xls, atau .csv — baris tidak valid &amp; duplikat otomatis disaring sebelum disimpan
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isImporting}
                onClick={handleCloseImport}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
              {/* Baris Template & Periode Bawaan */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[4px] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-2 h-8 px-3 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white text-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Template (.xlsx)</span>
                  </button>
                  <span className="text-[11px] text-slate-500">
                    Format NIM sebagai <strong>Teks</strong> &amp; hapus baris contoh sebelum impor.
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="import-default-periode"
                    className="text-[11px] font-semibold text-slate-600 whitespace-nowrap"
                  >
                    Periode Bawaan:
                  </label>
                  <div className="relative">
                    <select
                      id="import-default-periode"
                      disabled={isImporting}
                      value={importDefaultPeriode}
                      onChange={(e) => setImportDefaultPeriode(e.target.value)}
                      className="h-8 appearance-none pl-2.5 pr-7 bg-white border border-slate-300 rounded-[4px] text-xs font-bold text-[#0B1E36] tabular-nums outline-none focus:border-[#0B1E36] cursor-pointer disabled:opacity-50"
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>
                          {prd}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Dropzone Upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />

              {!importFileName ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => void handleDropFile(e)}
                  className={`border-2 border-dashed rounded-[4px] px-6 py-8 text-center transition-colors cursor-pointer ${
                    isDraggingFile
                      ? 'border-[#0B1E36] bg-[#0B1E36]/[0.04]'
                      : 'border-slate-300 bg-slate-50/60 hover:border-[#0B1E36] hover:bg-slate-50'
                  }`}
                >
                  <div className="w-10 h-10 rounded-[4px] border border-slate-300 bg-white text-[#0B1E36] flex items-center justify-center mx-auto mb-3">
                    <Upload className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-slate-800">
                    Klik untuk memilih file Excel atau seret file ke sini
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Mendukung format .xlsx, .xls, dan .csv · Kolom: NIM, Nama Lengkap, Semester, Fakultas, Program Studi, Jabatan, Status Keanggotaan, Periode
                  </p>
                </div>
              ) : (
                <div className="px-4 py-3 bg-white border border-slate-300 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {importFileName}
                    </span>
                    <span className="px-2 py-0.5 rounded-[2px] bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600 tabular-nums shrink-0">
                      {ringkasanImport.total} baris
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-7 px-2.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] text-[11px] font-semibold text-slate-700 hover:text-[#0B1E36] disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      Ganti File
                    </button>
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={handleResetImportFile}
                      className="h-7 px-2.5 rounded-[4px] border border-rose-200 bg-white hover:bg-rose-50 text-[11px] font-semibold text-rose-700 disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              )}

              {/* Pesan Error Parse */}
              {importParseError && (
                <div className="px-3.5 py-2.5 rounded-[4px] border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importParseError}</span>
                </div>
              )}

              {/* Hasil Setelah Simpan Impor */}
              {importResult && (
                <div
                  className={`px-4 py-3 rounded-[4px] border text-xs ${
                    importResult.gagal === 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {importResult.gagal === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    )}
                    <span className="tabular-nums">
                      Impor selesai: {importResult.berhasil} anggota berhasil ditambahkan
                      {importResult.gagal > 0 ? `, ${importResult.gagal} gagal.` : '.'}
                    </span>
                  </div>
                  {importResult.pesanGagal.length > 0 && (
                    <ul className="mt-2 list-disc list-inside space-y-0.5 text-[11px] text-amber-900/90 max-h-24 overflow-y-auto">
                      {importResult.pesanGagal.map((msg, idx) => (
                        <li key={idx}>{msg}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Ringkasan & Tabel Pratinjau */}
              {importRawRows.length > 0 && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setImportPreviewFilter('semua')}
                        className={`h-7 px-2.5 rounded-[4px] border text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                          importPreviewFilter === 'semua'
                            ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-[#0B1E36]'
                        }`}
                      >
                        Semua ({ringkasanImport.total})
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportPreviewFilter('valid')}
                        className={`h-7 px-2.5 rounded-[4px] border text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                          importPreviewFilter === 'valid'
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                        }`}
                      >
                        Siap Diimpor ({ringkasanImport.valid})
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportPreviewFilter('masalah')}
                        className={`h-7 px-2.5 rounded-[4px] border text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                          importPreviewFilter === 'masalah'
                            ? 'bg-rose-700 border-rose-700 text-white'
                            : 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        Dilewati / Error ({ringkasanImport.duplikat + ringkasanImport.error})
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                      <span>
                        Duplikat: <strong className="text-amber-700">{ringkasanImport.duplikat}</strong>
                      </span>
                      <span>
                        Error: <strong className="text-rose-700">{ringkasanImport.error}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="border border-slate-300 rounded-[4px] overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-[11px] whitespace-nowrap border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-[0.05em] sticky top-0 z-10">
                        <tr>
                          <th className="px-3 py-2.5 text-center">Baris</th>
                          <th className="px-3 py-2.5">NIM</th>
                          <th className="px-3 py-2.5">Nama</th>
                          <th className="px-3 py-2.5 text-center">Smt</th>
                          <th className="px-3 py-2.5">Fakultas / Prodi</th>
                          <th className="px-3 py-2.5">Jabatan</th>
                          <th className="px-3 py-2.5 text-center">Status</th>
                          <th className="px-3 py-2.5 text-center">Periode</th>
                          <th className="px-3 py-2.5">Validasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {barisPratinjauTampil.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                              Tidak ada baris pada kategori pratinjau ini.
                            </td>
                          </tr>
                        ) : (
                          barisPratinjauTampil.map((row) => (
                            <tr
                              key={row.excelRow}
                              className={
                                row.statusValidasi === 'valid'
                                  ? 'bg-white'
                                  : row.statusValidasi === 'duplikat'
                                  ? 'bg-amber-50/40'
                                  : 'bg-rose-50/40'
                              }
                            >
                              <td className="px-3 py-2 text-center font-mono text-slate-500 tabular-nums">
                                {row.excelRow}
                              </td>
                              <td className="px-3 py-2 font-mono font-semibold text-slate-800 tabular-nums">
                                {row.nim || '-'}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-900">
                                {row.nama || '-'}
                              </td>
                              <td className="px-3 py-2 text-center tabular-nums text-slate-700">
                                {row.semester ?? '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-700">
                                {row.fakultas || '-'} / {row.prodi || '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-700">{row.jabatan}</td>
                              <td className="px-3 py-2 text-center">
                                <span
                                  className={`px-1.5 py-0.5 rounded-[2px] border text-[10px] font-bold ${
                                    row.status === 'AKTIF'
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-rose-50 border-rose-200 text-rose-700'
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-center tabular-nums text-slate-700">
                                {row.periode}
                              </td>
                              <td className="px-3 py-2 max-w-[260px] whitespace-normal">
                                {row.statusValidasi === 'valid' ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Siap diimpor</span>
                                  </span>
                                ) : (
                                  <span
                                    className={`inline-flex items-start gap-1 font-medium ${
                                      row.statusValidasi === 'duplikat'
                                        ? 'text-amber-800'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    {row.statusValidasi === 'duplikat' ? (
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    ) : (
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    )}
                                    <span>{row.pesan.join('; ')}</span>
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Footer Modal */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
              <span className="text-[11px] text-slate-500 tabular-nums">
                {isImporting
                  ? `Menyimpan data (${importProgress.selesai} / ${importProgress.total})...`
                  : importRawRows.length > 0
                  ? `Target organisasi: ${targetOrmawa} · Hanya ${ringkasanImport.valid} baris valid yang akan disimpan.`
                  : `Target organisasi: ${targetOrmawa}`}
              </span>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={handleCloseImport}
                  className="h-9 px-4 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 text-slate-700 disabled:opacity-45 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
                >
                  {importResult && importResult.berhasil > 0 ? 'Tutup' : 'Batal'}
                </button>
                <button
                  type="button"
                  disabled={isImporting || ringkasanImport.valid === 0}
                  onClick={() => void handleSimpanImpor()}
                  className="inline-flex items-center gap-2 h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] disabled:opacity-45 disabled:pointer-events-none text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] cursor-pointer transition-colors"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Mengimpor...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Impor {ringkasanImport.valid} Anggota Valid</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH ANGGOTA ================= */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-xl rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">Tambah Anggota</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Lengkapi identitas dan jabatan pengurus {namaOrganisasi}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Nama Mahasiswa <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newAnggota.nama}
                      onChange={(e) =>
                        setNewAnggota({ ...newAnggota, nama: e.target.value })
                      }
                      placeholder="Masukkan Nama Lengkap"
                      className={inputFieldClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      NIM <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newAnggota.nim}
                      onChange={(e) =>
                        setNewAnggota({ ...newAnggota, nim: e.target.value })
                      }
                      placeholder="Masukkan NIM"
                      className={`${inputFieldClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Semester (1-8)
                    </label>
                    <div className="relative">
                      <select
                        value={newAnggota.semester}
                        onChange={(e) =>
                          setNewAnggota({ ...newAnggota, semester: e.target.value })
                        }
                        className={selectFieldClass}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Fakultas <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <select
                        required
                        value={newAnggota.fakultas}
                        onChange={(e) =>
                          setNewAnggota({
                            ...newAnggota,
                            fakultas: e.target.value,
                            prodi: '',
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="">Pilih Fakultas</option>
                        {Object.keys(daftarFakultas).map((fakultas) => (
                          <option key={fakultas} value={fakultas}>
                            {fakultas}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Program Studi <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <select
                        required
                        disabled={!newAnggota.fakultas}
                        value={newAnggota.prodi}
                        onChange={(e) =>
                          setNewAnggota({
                            ...newAnggota,
                            prodi: e.target.value,
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="">Pilih Program Studi</option>
                        {(daftarFakultas[newAnggota.fakultas] || []).map((prodi) => (
                          <option key={prodi} value={prodi}>
                            {prodi}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Jabatan
                    </label>
                    <div className="relative">
                      <select
                        value={newAnggota.jabatan}
                        onChange={(e) =>
                          setNewAnggota({
                            ...newAnggota,
                            jabatan: e.target.value,
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="Ketua">Ketua</option>
                        <option value="Wakil Ketua">Wakil Ketua</option>
                        <option value="Sekretaris">Sekretaris</option>
                        <option value="Bendahara">Bendahara</option>
                        <option value="Koordinator">Koordinator</option>
                        <option value="Anggota">Anggota</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Status Keanggotaan
                    </label>
                    <div className="relative">
                      <select
                        value={newAnggota.statusKeanggotaan}
                        onChange={(e) =>
                          setNewAnggota({
                            ...newAnggota,
                            statusKeanggotaan: e.target.value,
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Tidak Aktif">Tidak Aktif</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Periode Kepengurusan
                    </label>
                    <div className="relative">
                      <select
                        value={newAnggota.periode}
                        onChange={(e) =>
                          setNewAnggota({
                            ...newAnggota,
                            periode: e.target.value,
                          })
                        }
                        className={`${selectFieldClass} tabular-nums`}
                      >
                        {opsiPeriodeTersedia.map((prd) => (
                          <option key={prd} value={prd}>
                            {prd}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="h-9 px-4 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] cursor-pointer transition-colors"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL EDIT ANGGOTA ================= */}
      {activeModal === 'edit' && editAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-xl rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1E36]">
                    Edit Data Anggota {namaOrganisasi}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Perbarui data keanggotaan dan jabatan mahasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Nama Mahasiswa
                    </label>
                    <input
                      type="text"
                      required
                      value={editAnggota.nama}
                      onChange={(e) =>
                        setEditAnggota({ ...editAnggota, nama: e.target.value })
                      }
                      className={inputFieldClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      NIM
                    </label>
                    <input
                      type="text"
                      required
                      value={editAnggota.nim}
                      onChange={(e) =>
                        setEditAnggota({ ...editAnggota, nim: e.target.value })
                      }
                      className={`${inputFieldClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Semester (1-8)
                    </label>
                    <div className="relative">
                      <select
                        value={editAnggota.semester}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            semester: parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className={selectFieldClass}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Fakultas
                    </label>
                    <div className="relative">
                      <select
                        required
                        value={editAnggota.fakultas}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            fakultas: e.target.value,
                            prodi: '',
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="">Pilih Fakultas</option>
                        {Object.keys(daftarFakultas).map((fakultas) => (
                          <option key={fakultas} value={fakultas}>
                            {fakultas}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Program Studi
                    </label>
                    <div className="relative">
                      <select
                        required
                        disabled={!editAnggota.fakultas}
                        value={editAnggota.prodi}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            prodi: e.target.value,
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="">Pilih Program Studi</option>
                        {(daftarFakultas[editAnggota.fakultas] || []).map((prodi) => (
                          <option key={prodi} value={prodi}>
                            {prodi}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Jabatan
                    </label>
                    <div className="relative">
                      <select
                        value={editAnggota.jabatan}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            jabatan: e.target.value,
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="Ketua">Ketua</option>
                        <option value="Wakil Ketua">Wakil Ketua</option>
                        <option value="Sekretaris">Sekretaris</option>
                        <option value="Bendahara">Bendahara</option>
                        <option value="Koordinator">Koordinator</option>
                        <option value="Anggota">Anggota</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Status Keanggotaan
                    </label>
                    <div className="relative">
                      <select
                        value={editAnggota.status}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            status: e.target.value as 'AKTIF' | 'TIDAK AKTIF',
                          })
                        }
                        className={selectFieldClass}
                      >
                        <option value="AKTIF">AKTIF</option>
                        <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                      Periode Kepengurusan
                    </label>
                    <div className="relative">
                      <select
                        value={editAnggota.periode || '2026/2027'}
                        onChange={(e) =>
                          setEditAnggota({
                            ...editAnggota,
                            periode: e.target.value,
                          })
                        }
                        className={`${selectFieldClass} tabular-nums`}
                      >
                        {opsiPeriodeTersedia.map((prd) => (
                          <option key={prd} value={prd}>
                            {prd}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="h-9 px-4 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] cursor-pointer transition-colors"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL HAPUS ANGGOTA ================= */}
      {activeModal === 'hapus' && selectedAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 border-t-[3px] border-t-rose-600 shadow-2xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Hapus data anggota ini?
            </h4>
            <p className="text-xs text-slate-500 mb-5 tabular-nums">
              <strong className="text-slate-800">{selectedAnggota.nama}</strong> ({selectedAnggota.nim})
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleHapusAnggota}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 shadow-xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <LogOut className="w-5 h-5" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-slate-500 mb-5 px-2 leading-relaxed">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-slate-900">{role} SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-white text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataAnggotaOrmawa;