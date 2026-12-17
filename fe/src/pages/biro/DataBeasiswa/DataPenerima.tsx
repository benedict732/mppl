import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Search,
  SlidersHorizontal,
  Upload,
  Download,
  Plus,
  FileSpreadsheet,
  CheckCircle2,
  X,
  UserPlus,
  UserPen,
  AlertTriangle,
  ChevronDown,
  Lock,
  SquarePen,
  Trash2,
  Calendar,
} from 'lucide-react';
import { SidebarBiro } from '../components/SidebarBiro';
import {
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
  type ScholarshipHistoryItem,
  type ScholarshipRecipient,
  type SemesterPeriode,
} from '../../../services/backend/scholarshipService';
import {
  ambilPeriodeAktif,
  normalisasiTahunPeriode,
} from '../../../utils/periodeStorage';

import { endSession } from '../../../utils/authStorage';

type StatusPenerimaBaru = 'Penerima' | 'Selesai' | 'Diberhentikan';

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

const NIM_DUMMY = new Set(['22041001', '23021005', '23051007', '21011012']);
const ITEMS_PER_PAGE = 10;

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

const normalisasiSemesterPeriode = (
  beasiswa?: string,
  nilai?: string,
): SemesterPeriode => {
  const s = String(nilai || '').trim().toLowerCase();
  if (isKebanksentralan(beasiswa)) {
    return s === 'genap' ? 'Genap' : 'Ganjil';
  }
  return 'Tahunan';
};

const classBadgeSemesterPeriode = (semPeriode: SemesterPeriode): string => {
  if (semPeriode === 'Ganjil') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (semPeriode === 'Genap') return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  return 'bg-slate-50 text-slate-500 border-slate-200';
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
    const periodeKey = normalisasiTahunPeriode(item.periode);
    const beasiswaNorm = normalisasiFilterBeasiswa(item.beasiswa);
    const semPeriode = normalisasiSemesterPeriode(item.beasiswa, item.semesterPeriode);
    if (!nimBersih || NIM_DUMMY.has(nimBersih)) continue;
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

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors disabled:bg-slate-100/90 disabled:text-slate-600 disabled:font-semibold disabled:cursor-not-allowed';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

const disabledFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-100/90 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none cursor-not-allowed';

export const DataPenerima: React.FC = () => {
  const location = useLocation();
  const stateNavigasi = (location.state as NavigasiBeasiswaState | null) ?? null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(() =>
    buatPeriodeDasarTahunAkademik(),
  );
  const [periode, setPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const dariState = stateNavigasi?.periode ? normalisasiTahunPeriode(stateNavigasi.periode) : '';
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
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [isSubmittingDaftarBaru, setIsSubmittingDaftarBaru] = useState(false);
  const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaPenerima | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');

  // Multi-select & bulk action state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] = useState<BulkTargetStatus>('Selesai');
  const [bulkError, setBulkError] = useState('');

  // State tab Input Manual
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

  // State tab Unggah Excel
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
    periode: buatPeriodeDasarTahunAkademik()[0],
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
      setDaftarPeriodeMaster((prev) =>
        prev.includes(periodeTerpilih) ? prev : [...prev, periodeTerpilih],
      );
      setPeriode(periodeTerpilih);
    }

    setCurrentPage(1);
  }, [stateNavigasi]);

  // Bersihkan pilihan saat konteks filter/periode/pencarian berubah agar tidak mengubah baris tersembunyi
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
  const [riwayatSeleksiCalon, setRiwayatSeleksiCalon] = useState<
    Array<{
      id: string;
      nim: string;
      nama: string;
      semester: number;
      mendaftarBeasiswa: string;
      status: string;
      periode: string;
      semesterPeriode: SemesterPeriode;
    }>
  >([]);

  const muatPenerima = async () => {
    try {
      await migrateLegacyScholarshipData();
      const rows = await listScholarshipRecipients();
      const cleaned = bersihkanDummyDanDuplikat(rows);
      setDataMahasiswa(cleaned);
      const activeSet = new Set(
        cleaned.filter((m) => m.status === 'Penerima').map((m) => m.id),
      );
      setSelectedIds((prev) => prev.filter((id) => activeSet.has(id)));
    } catch (error) {
      console.error('Gagal memuat penerima beasiswa dari Supabase:', error);
      window.alert(
        error instanceof Error ? error.message : 'Gagal memuat data penerima beasiswa.',
      );
    }
  };

  useEffect(() => {
    void muatPenerima();
    const muatPeriode = () => {
      const opsiBaru = buatPeriodeDasarTahunAkademik();
      setDaftarPeriodeMaster((prev) => Array.from(new Set([...opsiBaru, ...prev])));
    };
    muatPeriode();
    const refresh = () => {
      void muatPenerima();
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  useEffect(() => {
    if (!selectedMhs) {
      setArsipRiwayat([]);
      setRiwayatSeleksiCalon([]);
      return;
    }
    let aktif = true;
    Promise.all([listScholarshipHistory(selectedMhs.nim), listScholarshipApplicants()])
      .then(([history, applicants]) => {
        if (!aktif) return;
        setArsipRiwayat(history);
        setRiwayatSeleksiCalon(
          applicants
            .filter((item) => item.nim.toLowerCase() === selectedMhs.nim.toLowerCase())
            .map((item) => ({
              id: item.id,
              nim: item.nim,
              nama: item.nama,
              semester: item.semester,
              mendaftarBeasiswa: item.mendaftarBeasiswa,
              status: item.status,
              periode: normalisasiTahunPeriode(item.periode),
              semesterPeriode: normalisasiSemesterPeriode(
                item.mendaftarBeasiswa,
                item.semesterPeriode,
              ),
            })),
        );
      })
      .catch((error) => console.error('Gagal memuat riwayat penerima beasiswa:', error));
    return () => {
      aktif = false;
    };
  }, [selectedMhs]);

  const opsiPeriodeTersedia = Array.from(
    new Set(
      [
        ...buatPeriodeDasarTahunAkademik(),
        ...daftarPeriodeMaster,
        periode,
        uploadPeriode,
        manualForm.periode,
        formData.periode,
        ...dataMahasiswa.map((item) => normalisasiTahunPeriode(item.periode)),
      ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026'),
    ),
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
          `Kolom wajib tidak ditemukan: ${headerHilang.join(', ')}. Gunakan tombol "Unduh Template" untuk menyesuaikan format.`,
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
        else if (NIM_DUMMY.has(nim)) masalahDasar.push('NIM termasuk data contoh/dummy');

        if (!nama) masalahDasar.push('Nama kosong');
        else if (nama.toLowerCase().includes('contoh mahasiswa')) {
          masalahDasar.push('Baris contoh template — hapus sebelum impor');
        }

        const semester = normalisasiSemester(rawSemester);
        if (semester === null) {
          masalahDasar.push(
            rawSemester ? `Semester "${rawSemester}" tidak valid (1–8)` : 'Semester kosong',
          );
        }

        const fakultas = normalisasiNamaFakultas(rawFakultas);
        if (!fakultas) {
          masalahDasar.push(
            rawFakultas ? `Fakultas "${rawFakultas}" tidak dikenali` : 'Fakultas kosong',
          );
        }

        const prodi = normalisasiNamaProdi(rawProdi, fakultas);
        if (!prodi) {
          masalahDasar.push(
            rawProdi
              ? fakultas
                ? `Prodi "${rawProdi}" tidak sesuai fakultas ${fakultas}`
                : `Prodi "${rawProdi}" tidak dikenali`
              : 'Program Studi kosong',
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
        uploadSemesterPeriode === 'Genap'),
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
          `${m.nim.toLowerCase()}|${normalisasiTahunPeriode(m.periode)}|${normalisasiFilterBeasiswa(m.beasiswa).toLowerCase()}|${m.semesterPeriode.toLowerCase()}`,
      ),
    );

    const aktifPerPeriodeMap = new Map<string, MahasiswaPenerima>();
    for (const m of dataMahasiswa) {
      if (m.status === 'Penerima') {
        aktifPerPeriodeMap.set(
          `${m.nim.toLowerCase()}|${normalisasiTahunPeriode(m.periode)}`,
          m,
        );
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

      const nimKey = row.nim.toLowerCase();
      if (nimDiDalamFile.has(nimKey)) {
        return {
          ...row,
          statusValidasi: 'duplikat',
          pesanValidasi: 'NIM ganda di dalam file Excel',
        };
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

      const aktifLain = aktifPerPeriodeMap.get(`${nimKey}|${periodeKey}`);
      if (aktifLain) {
        return {
          ...row,
          statusValidasi: 'invalid',
          pesanValidasi: `Aktif menerima ${aktifLain.beasiswa} (${aktifLain.semesterPeriode}) di ${periodeKey}`,
        };
      }

      return {
        ...row,
        statusValidasi: 'valid',
        pesanValidasi: 'Siap disimpan',
      };
    });
  }, [parsedUploadRows, uploadBeasiswa, uploadPeriode, uploadSemesterPeriode, periode, dataMahasiswa]);

  const barisValidSiapSimpan = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'valid'),
    [evaluasiUploadRows],
  );

  const jumlahDuplikatUpload = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'duplikat').length,
    [evaluasiUploadRows],
  );

  const jumlahInvalidUpload = useMemo(
    () => evaluasiUploadRows.filter((r) => r.statusValidasi === 'invalid').length,
    [evaluasiUploadRows],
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
    if (NIM_DUMMY.has(nimBersih)) {
      setManualError('NIM ini termasuk data contoh/dummy dan tidak dapat disimpan.');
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
        item.semesterPeriode === semPeriodeFinal,
    );
    if (sudahAda) {
      setManualError(
        `Mahasiswa dengan NIM ${nimBersih} sudah terdaftar pada ${manualForm.beasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}.`,
      );
      return;
    }

    const konflikAktif = dataMahasiswa.find(
      (item) =>
        item.status === 'Penerima' &&
        item.nim.toLowerCase() === nimBersih.toLowerCase() &&
        normalisasiTahunPeriode(item.periode) === periodeDipilih,
    );
    if (konflikAktif) {
      setManualError(
        `Mahasiswa dengan NIM ${nimBersih} sudah aktif menerima ${konflikAktif.beasiswa} (${konflikAktif.semesterPeriode}) pada periode ${periodeDipilih}. Tandai Selesai/Diberhentikan terlebih dahulu sebelum menambahkan beasiswa baru di periode yang sama.`,
      );
      return;
    }

    setIsSubmittingTambah(true);
    try {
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
      await muatPenerima();
      setPeriode(periodeDipilih);
      setCurrentPage(1);
      setPesanSukses(
        `${namaBersih} (${nimBersih}) berhasil ditambahkan sebagai Penerima ${manualForm.beasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}.`,
      );
      setIsTambahOpen(false);
    } catch (error) {
      setManualError(
        error instanceof Error ? error.message : 'Gagal menyimpan data mahasiswa ke server.',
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
        'Tidak ada baris data valid yang siap disimpan. Perbaiki file Excel Anda terlebih dahulu.',
      );
      return;
    }

    const periodeDipilih = normalisasiTahunPeriode(uploadPeriode || periode);
    setIsSubmittingTambah(true);
    try {
      const hasil = await Promise.allSettled(
        barisValidSiapSimpan.map((row) =>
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
          }),
        ),
      );

      const berhasil = hasil.filter((r) => r.status === 'fulfilled').length;
      const gagalList = hasil.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      const gagal = gagalList.length;

      await muatPenerima();
      setPeriode(periodeDipilih);
      setCurrentPage(1);

      if (gagal > 0 && berhasil === 0) {
        const alasanPertama =
          gagalList[0]?.reason instanceof Error ? gagalList[0].reason.message : '';
        setUploadError(
          alasanPertama ||
            'Seluruh data gagal disimpan ke server. Silakan periksa koneksi atau coba lagi.',
        );
        return;
      }

      const rincianSkip: string[] = [];
      if (jumlahDuplikatUpload > 0) rincianSkip.push(`${jumlahDuplikatUpload} duplikat dilewati`);
      if (jumlahInvalidUpload > 0) {
        rincianSkip.push(`${jumlahInvalidUpload} baris tidak valid/konflik dilewati`);
      }
      if (gagal > 0) rincianSkip.push(`${gagal} gagal disimpan`);

      setPesanSukses(
        `${berhasil} mahasiswa berhasil diimpor sebagai Penerima ${uploadBeasiswa} (${semPeriodeFinal}) periode ${periodeDipilih}${
          rincianSkip.length > 0 ? ` (${rincianSkip.join(', ')}).` : '.'
        }`,
      );
      setIsTambahOpen(false);
      setUploadFileName('');
      setParsedUploadRows([]);
      setUploadSemesterPeriode('');
      resetFileInput();
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Gagal menyimpan data Excel ke server.',
      );
    } finally {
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
    const defaultBeasiswa =
      isKebanksentralan(mhs.beasiswa) ? 'Kebanksentralan' : 'KIP Kuliah';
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
    try {
      const hasil = await bulkUpdateRecipientStatus(selectedIds, bulkTargetStatus);
      await muatPenerima();
      setSelectedIds([]);
      setActiveModal(null);
      setPesanSukses(
        `${hasil.updatedCount} mahasiswa berhasil ditandai ${bulkTargetStatus}${
          hasil.skippedCount > 0 ? ` (${hasil.skippedCount} dilewati karena sudah terkunci).` : '.'
        }`,
      );
    } catch (error) {
      setBulkError(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui status penerima secara massal.',
      );
    } finally {
      setIsSubmittingBulk(false);
    }
  };

  const handleKonfirmasiBulkDelete = async () => {
    if (selectedIds.length === 0 || isSubmittingBulk) return;
    setIsSubmittingBulk(true);
    setBulkError('');
    try {
      const hasil = await bulkDeleteScholarshipRecipients(selectedIds);
      await muatPenerima();
      setSelectedIds([]);
      setActiveModal(null);
      setPesanSukses(`${hasil.deletedCount} data penerima berhasil dihapus.`);
    } catch (error) {
      setBulkError(
        error instanceof Error
          ? error.message
          : 'Gagal menghapus data penerima secara massal.',
      );
    } finally {
      setIsSubmittingBulk(false);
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

  const availableProdi = filterState.fakultas
    ? prodiMapping[filterState.fakultas] || []
    : [];
  const availableProdiForm = prodiMapping[formData.fakultas] || ['Informatika'];
  const availableProdiManual = manualForm.fakultas
    ? prodiMapping[manualForm.fakultas] || []
    : [];

  const dataTerfilter = useMemo(
    () =>
      bersihkanDummyDanDuplikat(
        dataMahasiswa.filter((item) => {
          const statusNorm = normalisasiStatusPenerima(item.status);
          const cocokPeriode =
            normalisasiTahunPeriode(item.periode) === normalisasiTahunPeriode(periode);
          const cocokCari =
            item.nama.toLowerCase().includes(search.toLowerCase()) ||
            item.nim.toLowerCase().includes(search.toLowerCase());
          const cocokBeasiswa =
            !filterState.beasiswa ||
            normalisasiFilterBeasiswa(item.beasiswa) ===
              normalisasiFilterBeasiswa(filterState.beasiswa);
          const cocokSemPeriode =
            !filterState.semesterPeriode ||
            item.semesterPeriode === filterState.semesterPeriode;
          const cocokFakultas =
            !filterState.fakultas || item.fakultas === filterState.fakultas;
          const cocokProdi = !filterState.prodi || item.prodi === filterState.prodi;
          const cocokStatus =
            !filterState.statusMahasiswa || statusNorm === filterState.statusMahasiswa;
          return (
            cocokPeriode &&
            cocokCari &&
            cocokBeasiswa &&
            cocokSemPeriode &&
            cocokFakultas &&
            cocokProdi &&
            cocokStatus
          );
        }),
      ),
    [dataMahasiswa, periode, search, filterState],
  );

  const dataAktifTerfilter = useMemo(
    () => dataTerfilter.filter((m) => m.status === 'Penerima'),
    [dataTerfilter],
  );

  const totalBarisTerfilter = dataTerfilter.length;
  const totalPages = Math.max(1, Math.ceil(totalBarisTerfilter / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const dataHalaman = useMemo(
    () =>
      dataTerfilter.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE),
    [dataTerfilter, safePage],
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const activeIdsOnPage = useMemo(
    () => dataHalaman.filter((m) => m.status === 'Penerima').map((m) => m.id),
    [dataHalaman],
  );
  const selectedCountOnPage = useMemo(
    () => activeIdsOnPage.filter((id) => selectedIdSet.has(id)).length,
    [activeIdsOnPage, selectedIdSet],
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
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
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
    [dataMahasiswa, selectedIdSet],
  );

  const arsipRiwayatTerkait = selectedMhs ? arsipRiwayat : [];

  const riwayatPenerimaLain = selectedMhs
    ? bersihkanDummyDanDuplikat(dataMahasiswa).filter(
        (m) =>
          m.nim.toLowerCase() === selectedMhs.nim.toLowerCase() &&
          m.id !== selectedMhs.id,
      )
    : [];

  const riwayatSeleksiCalonTerkait = selectedMhs ? riwayatSeleksiCalon : [];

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
        {/* Header Card Bar */}
        <header
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_4px_12px_-2px_rgba(15,23,42,0.05)] px-5 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shrink-0"
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-full bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
              >
                <span>Beasiswa</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-semibold">Basis Data</span>
              </nav>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Data Penerima
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Data mahasiswa penerima beasiswa, riwayat penerimaan, serta pengelolaan data.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-lg px-3 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <label
                htmlFor="filter-periode-penerima"
                className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
              >
                Periode:
              </label>
              <select
                id="filter-periode-penerima"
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

            <span
              className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5"
              aria-hidden="true"
            />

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
          <div className="mb-5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3 shrink-0">
            <span>{pesanSukses}</span>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-600 cursor-pointer"
              aria-label="Tutup pesan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Kartu Pencarian & Filter */}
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
                  {ringkasanFilter.length > 0
                    ? `Filter: ${ringkasanFilter.join(' · ')}`
                    : 'Semua kriteria'}
                </span>
                <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* Kartu Daftar Mahasiswa */}
        <section
          style={{ animationDelay: '140ms' }}
          className="animate-card-enter bg-white p-6 rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] mb-20 shrink-0"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Daftar mahasiswa</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Centang penerima aktif untuk memperbarui status atau menghapus data secara massal
              </p>
            </div>
            <span className="text-xs bg-slate-50 border border-slate-300 text-slate-800 font-bold px-3.5 py-1.5 rounded-lg self-start sm:self-auto">
              Total Data: <span className="text-[#1B5299]">{totalBarisTerfilter} Penerimaan</span>
            </span>
          </div>

          {/* Bulk Action Bar */}
          {selectedIds.length > 0 && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-[#0B1E36] text-white flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="px-2 py-0.5 rounded-md bg-white/15 font-bold tabular-nums">
                  {selectedIds.length} dipilih
                </span>
                <span className="text-slate-200">
                  Penerima aktif siap diperbarui statusnya atau dihapus
                </span>
                {dataAktifTerfilter.length > selectedIds.length && (
                  <button
                    type="button"
                    onClick={handlePilihSemuaAktifTerfilter}
                    className="underline text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                  >
                    Pilih semua {dataAktifTerfilter.length} aktif hasil filter
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenBulkModal('Selesai')}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Tandai Selesai</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenBulkModal('Diberhentikan')}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Tandai Diberhentikan</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenBulkDeleteModal}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Terpilih</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          )}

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
                      aria-label="Pilih semua penerima aktif di halaman ini"
                      title={
                        activeIdsOnPage.length === 0
                          ? 'Tidak ada penerima aktif di halaman ini'
                          : 'Pilih semua penerima aktif di halaman ini'
                      }
                      className="w-4 h-4 rounded border-slate-300 accent-[#0B1E36] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed align-middle"
                    />
                  </th>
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
              <tbody className="divide-y divide-slate-100">
                {dataHalaman.length > 0 ? (
                  dataHalaman.map((item: MahasiswaPenerima) => {
                    const terkunci =
                      item.status === 'Diberhentikan' || item.status === 'Selesai';
                    const isSelected = selectedIdSet.has(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-blue-50/50 hover:bg-blue-50/75' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="p-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={terkunci}
                            onChange={() => handleToggleSelectRow(item.id)}
                            aria-label={`Pilih ${item.nama}`}
                            title={
                              terkunci
                                ? `Data terkunci (${item.status})`
                                : `Pilih ${item.nama}`
                            }
                            className="w-4 h-4 rounded border-slate-300 accent-[#0B1E36] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed align-middle"
                          />
                        </td>
                        <td className="p-3.5 font-mono text-slate-600 font-semibold">{item.nim}</td>
                        <td className="p-3.5 font-bold text-slate-900">{item.nama}</td>
                        <td className="p-3.5 text-center text-slate-600">{item.semester}</td>
                        <td className="p-3.5 text-slate-600">{item.fakultas}</td>
                        <td className="p-3.5 text-slate-600">{item.prodi}</td>
                        <td className="p-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-slate-100 border border-slate-200/90 text-slate-700">
                              {item.beasiswa}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${classBadgeSemesterPeriode(
                                item.semesterPeriode,
                              )}`}
                            >
                              {item.semesterPeriode}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-semibold border ${
                              item.status === 'Penerima'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : item.status === 'Selesai'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-red-50 text-red-600 border-red-200'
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
                              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg font-semibold text-xs transition-all duration-200 cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarBaru(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-amber-500/12 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-400/35 hover:border-amber-500 rounded-lg transition-all duration-200 cursor-pointer"
                                title={`Data terkunci (${item.status}) · Klik untuk mendaftarkan beasiswa baru`}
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
                    <td colSpan={9} className="p-10 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        Belum ada data penerima beasiswa
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Data mahasiswa penerima pada periode {periode} akan tampil di sini.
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

      {/* MODAL TAMBAH DATA (INPUT MANUAL & UNGGAH EXCEL) */}
      {isTambahOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            {/* Header Modal */}
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0B1E36] text-white flex items-center justify-center shadow-sm shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Tambah Data Penerima</h3>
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

            {/* Tab Switcher */}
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

            {/* Isi Modal */}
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
                              semesterPeriode: !val
                                ? ''
                                : isKebanksentralan(val)
                                ? ''
                                : 'Tahunan',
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
                        value={manualForm.nim}
                        onChange={(e) => {
                          setManualForm({ ...manualForm, nim: e.target.value });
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
                            setManualForm({
                              ...manualForm,
                              fakultas: fak,
                              prodi: '',
                            });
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
                            {manualForm.fakultas
                              ? '— Pilih Program Studi —'
                              : 'Pilih fakultas terlebih dahulu'}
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
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        Keterangan Awal
                      </label>
                      <input type="text" value="Penerima" disabled className={disabledFieldClass} />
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
                      {isSubmittingTambah ? 'Menyimpan...' : 'Simpan Penerima'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSimpanUploadExcel} className="space-y-4 text-xs">
                  {/* Unduh Template Bar */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                      className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Template</span>
                    </button>
                  </div>

                  {/* Pilihan Program, Periode, & Semester Periode */}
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
                            setUploadSemesterPeriode(
                              !val ? '' : isKebanksentralan(val) ? '' : 'Tahunan',
                            );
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
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50/70 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
                      required={parsedUploadRows.length === 0}
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Semua baris valid otomatis dicatat sebagai <span className="font-semibold text-slate-700">Penerima</span>. Mahasiswa yang masih aktif di beasiswa lain pada periode yang sama akan ditandai tidak valid.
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

                  {/* Ringkasan & Pratinjau Tabel Validasi */}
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
                                  <td className="py-2 px-3 text-slate-400 font-mono">
                                    #{row.barisExcel}
                                  </td>
                                  <td className="py-2 px-3 font-mono font-semibold text-slate-700">
                                    {row.nim || '—'}
                                  </td>
                                  <td className="py-2 px-3 font-semibold text-slate-800 max-w-[160px] truncate">
                                    {row.nama || '—'}
                                  </td>
                                  <td className="py-2 px-3 text-center text-slate-600">
                                    {row.semester ?? (row.rawSemester || '—')}
                                  </td>
                                  <td className="py-2 px-3 text-slate-600">
                                    {row.fakultas ?? (row.rawFakultas || '—')} /{' '}
                                    {row.prodi ?? (row.rawProdi || '—')}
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
                      onClick={handleTutupTambahData}
                      disabled={isSubmittingTambah}
                      className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isSubmittingTambah ||
                        !uploadSemesterPeriodeValid ||
                        barisValidSiapSimpan.length === 0
                      }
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
      {activeModal === 'bulk-status' && selectedIds.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  bulkTargetStatus === 'Selesai'
                    ? 'bg-blue-50 border-blue-200 text-blue-600'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                {bulkTargetStatus === 'Selesai' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Tandai {selectedIds.length} Mahasiswa sebagai {bulkTargetStatus}?
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Baris yang diubah menjadi <span className="font-semibold">{bulkTargetStatus}</span> akan dikunci secara permanen.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 divide-y divide-slate-200/70 text-[11px]">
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
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-500">
                  + {selectedIds.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkTargetStatus === 'Selesai' && (
              <p className="text-[11px] text-slate-600 bg-blue-50/70 border border-blue-100 rounded-xl p-3 leading-relaxed">
                Setelah ditandai <span className="font-bold">Selesai</span>, mahasiswa ini otomatis bisa didaftarkan lagi pada batch berikutnya (misalnya Kebanksentralan <span className="font-semibold">Genap</span> di periode yang sama).
              </p>
            )}

            {bulkError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bulkError}</span>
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
                onClick={handleKonfirmasiBulkStatus}
                className={`py-2.5 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
                  bulkTargetStatus === 'Selesai'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-rose-600 hover:bg-rose-700'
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Hapus {selectedIds.length} Data Penerima Terpilih?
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
                      {m.nim} · {m.beasiswa} ({m.semesterPeriode})
                    </p>
                  </div>
                </div>
              ))}
              {selectedIds.length > previewBulkRows.length && (
                <div className="px-3.5 py-2 text-[10px] font-semibold text-slate-500">
                  + {selectedIds.length - previewBulkRows.length} mahasiswa lainnya
                </div>
              )}
            </div>

            {bulkError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bulkError}</span>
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
                onClick={handleKonfirmasiBulkDelete}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmittingBulk ? 'Menghapus...' : `Ya, Hapus ${selectedIds.length} Data`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                  INFORMASI &amp; RIWAYAT
                </p>
                <h3 className="text-base font-bold text-[#0B2545] mt-0.5">
                  Detail Penerima Beasiswa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-gray-400 font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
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
                    ? 'bg-emerald-100 text-emerald-700'
                    : selectedMhs.status === 'Selesai'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                ● {selectedMhs.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Fakultas</p>
                <p className="font-bold text-gray-800 mt-0.5">{selectedMhs.fakultas}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Program Studi</p>
                <p className="font-bold text-gray-800 mt-0.5">{selectedMhs.prodi}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Semester</p>
                <p className="font-bold text-gray-800 mt-0.5">Semester {selectedMhs.semester}</p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                DATA PENERIMAAN SAAT INI
              </p>
              <div className="p-3.5 border border-blue-100/80 bg-blue-50/40 rounded-xl flex justify-between items-center gap-3">
                <div>
                  <p className="font-bold text-xs text-gray-900">{selectedMhs.beasiswa}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    Periode {selectedMhs.periode} · {selectedMhs.semesterPeriode} · Semester{' '}
                    {selectedMhs.semester}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    selectedMhs.status === 'Penerima'
                      ? 'bg-emerald-100 text-emerald-700'
                      : selectedMhs.status === 'Selesai'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-red-100 text-red-600'
                  }`}
                >
                  {selectedMhs.status}
                </span>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                RIWAYAT BEASISWA &amp; SELEKSI LAIN
              </p>

              {arsipRiwayatTerkait.length === 0 &&
              riwayatPenerimaLain.length === 0 &&
              riwayatSeleksiCalonTerkait.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-[11px] text-gray-400">
                  Belum ada catatan riwayat beasiswa lain atau seleksi tambahan untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {arsipRiwayatTerkait.map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{a.beasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Arsip {a.sumber} · {a.periode} ({a.semesterPeriode || 'Tahunan'}) · Smt{' '}
                          {a.semester ?? '-'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          a.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'Selesai'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                  ))}

                  {riwayatPenerimaLain.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{r.beasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Data Penerima · {r.periode} ({r.semesterPeriode}) · Semester {r.semester}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          r.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'Selesai'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}

                  {riwayatSeleksiCalonTerkait.map((c, idx) => (
                    <div
                      key={c.id || `${c.nim}-${c.semester}-${idx}`}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">
                          {c.mendaftarBeasiswa || 'Beasiswa'}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          Pendaftaran · {c.periode} ({c.semesterPeriode}) · Semester{' '}
                          {c.semester || '-'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          c.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-700'
                            : c.status === 'Calon Penerima'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {c.status || 'Terdaftar'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="px-5 py-2 bg-[#1B5299] text-white rounded-lg font-semibold text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Edit Data Penerima</h3>
                  <p className="text-[10px] text-gray-500">
                    Perbarui data dan status keterangan penerima beasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmittingEdit}
                onClick={() => setActiveModal(null)}
                className="text-gray-400 font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                ✕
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
                try {
                  await updateScholarshipRecipient(selectedMhs.id, {
                    nim: nimBersih,
                    nama: namaBersih,
                    semester: Number(formData.semester) || selectedMhs.semester,
                    status: statusBaru,
                  });
                  await muatPenerima();
                  setActiveModal(null);
                } catch (error) {
                  setEditError(
                    error instanceof Error ? error.message : 'Gagal memperbarui data penerima.',
                  );
                } finally {
                  setIsSubmittingEdit(false);
                }
              }}
              className="space-y-4 pt-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Nama Lengkap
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Program Studi
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester</label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Periode Penerimaan
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Semester Periode
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Status Keterangan
                  </label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          status: e.target.value as StatusPenerimaBaru,
                        })
                      }
                      className={selectFieldClass}
                    >
                      <option value="Penerima">Penerima</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Diberhentikan">Diberhentikan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {(formData.status === 'Selesai' || formData.status === 'Diberhentikan') && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Perhatian: Setelah disimpan sebagai{' '}
                    <span className="font-bold">{formData.status}</span>, baris ini akan terkunci.
                    Klik ikon gembok kapan saja jika mahasiswa ini mendaftar program/batch baru.
                  </span>
                </div>
              )}

              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button
                  type="button"
                  disabled={isSubmittingEdit}
                  onClick={() => setActiveModal(null)}
                  className="px-6 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEdit}
                  className="px-6 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SAAT KLIK GEMBOK */}
      {activeModal === 'konfirmasi-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-gray-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">
                  Data Beasiswa Terkunci ({selectedMhs.status})
                </h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.beasiswa} (
                  {selectedMhs.periode} · {selectedMhs.semesterPeriode})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-gray-700 space-y-1.5 leading-relaxed">
              <p>Data penerimaan ini sudah bersifat final dan tidak dapat diedit lagi.</p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program atau batch baru? Rekaman lama akan
                otomatis diarsipkan ke riwayat dan mahasiswa dipindahkan ke{' '}
                <span className="font-bold text-[#1B5299]">Data Calon Penerima</span>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleOpenFormDaftarBaru(selectedMhs)}
                className="py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM DAFTAR BEASISWA BARU */}
      {activeModal === 'daftar-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Pendaftaran Beasiswa Baru</h3>
                  <p className="text-[10px] text-gray-500">
                    Riwayat lama diarsipkan · Mahasiswa berpindah ke Data Calon Penerima
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmittingDaftarBaru}
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer disabled:opacity-50"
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
                  if (
                    formData.semesterPeriode !== 'Ganjil' &&
                    formData.semesterPeriode !== 'Genap'
                  ) {
                    setDaftarBaruError(
                      'Pilih semester periode Ganjil atau Genap untuk Kebanksentralan.',
                    );
                    return;
                  }
                  semPeriodeFinal = formData.semesterPeriode;
                } else {
                  semPeriodeFinal = 'Tahunan';
                }

                setIsSubmittingDaftarBaru(true);
                try {
                  await reapplyFromScholarshipRecipient(selectedMhs.id, {
                    nim: selectedMhs.nim,
                    nama: selectedMhs.nama,
                    semester: formData.semester,
                    fakultas: formData.fakultas,
                    prodi: formData.prodi,
                    mendaftarBeasiswa: formData.beasiswa,
                    status: 'Calon Penerima',
                    periode: periodeDipilih,
                    semesterPeriode: semPeriodeFinal,
                  });
                  await muatPenerima();
                  setPesanSukses(
                    `${selectedMhs.nama} (${selectedMhs.nim}) telah dipindahkan ke Data Calon Penerima untuk pengajuan ${formData.beasiswa} (${semPeriodeFinal} · ${periodeDipilih}). Riwayat lama tersimpan di arsip.`,
                  );
                  setActiveModal(null);
                } catch (error) {
                  setDaftarBaruError(
                    error instanceof Error
                      ? error.message
                      : 'Gagal mendaftarkan ulang penerima beasiswa.',
                  );
                } finally {
                  setIsSubmittingDaftarBaru(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={selectedMhs.nama}
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">NIM</label>
                  <input
                    type="text"
                    value={selectedMhs.nim}
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Semester
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Fakultas
                  </label>
                  <div className="relative">
                    <select
                      value={formData.fakultas}
                      onChange={(e) => {
                        const fak = e.target.value;
                        setFormData({
                          ...formData,
                          fakultas: fak,
                          prodi: prodiMapping[fak]?.[0] || '',
                        });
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Program Studi
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Mendaftar Beasiswa Baru
                  </label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Periode
                  </label>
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
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Semester Periode
                  </label>
                  {isKebanksentralan(formData.beasiswa) ? (
                    <div className="relative">
                      <select
                        value={formData.semesterPeriode}
                        onChange={(e) => {
                          setFormData({
                            ...formData,
                            semesterPeriode: e.target.value as SemesterPeriode | '',
                          });
                          setDaftarBaruError('');
                        }}
                        className={selectFieldClass}
                        required
                      >
                        <option value="">— Pilih Batch —</option>
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        value="Tahunan"
                        disabled
                        className={`${disabledFieldClass} pr-9`}
                      />
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Status Pengajuan
                  </label>
                  <input
                    type="text"
                    value="Calon Penerima"
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
              </div>

              {daftarBaruError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{daftarBaruError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-200/80 mt-6">
                <button
                  type="button"
                  disabled={isSubmittingDaftarBaru}
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDaftarBaru}
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingDaftarBaru ? 'Memproses...' : 'Simpan & Pindahkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data penerima ini?</h4>
            <p className="text-[11px] text-gray-500 mb-5">
              {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.beasiswa} (
              {selectedMhs.periode} · {selectedMhs.semesterPeriode})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteScholarshipRecipient(selectedMhs.id);
                    await muatPenerima();
                    setActiveModal(null);
                  } catch (error) {
                    window.alert(
                      error instanceof Error ? error.message : 'Gagal menghapus data penerima.',
                    );
                  }
                }}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FILTER */}
      {isFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Data Penerima</h3>
                <p className="text-[11px] text-gray-400">
                  Pilih satu atau beberapa kriteria sekaligus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="text-gray-400 font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
                <select
                  value={filterState.beasiswa}
                  onChange={(e) => {
                    setFilterState({ ...filterState, beasiswa: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Beasiswa</option>
                  <option value="KIP Kuliah">KIP Kuliah</option>
                  <option value="VDMI">VDMI</option>
                  <option value="Kebanksentralan">Kebanksentralan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Semester Periode
                </label>
                <select
                  value={filterState.semesterPeriode}
                  onChange={(e) => {
                    setFilterState({
                      ...filterState,
                      semesterPeriode: e.target.value as SemesterPeriode | '',
                    });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Batch</option>
                  <option value="Tahunan">Tahunan</option>
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                <select
                  value={filterState.fakultas}
                  onChange={(e) => {
                    setFilterState({ ...filterState, fakultas: e.target.value, prodi: '' });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Fakultas</option>
                  {Object.keys(prodiMapping).map((f: string) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Program Studi
                </label>
                <select
                  value={filterState.prodi}
                  disabled={!filterState.fakultas}
                  onChange={(e) => {
                    setFilterState({ ...filterState, prodi: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {filterState.fakultas
                      ? 'Semua Program Studi'
                      : 'Pilih fakultas terlebih dahulu'}
                  </option>
                  {availableProdi.map((p: string) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Status Keterangan
                </label>
                <select
                  value={filterState.statusMahasiswa}
                  onChange={(e) => {
                    setFilterState({ ...filterState, statusMahasiswa: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="Penerima">Penerima</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Diberhentikan">Diberhentikan</option>
                </select>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleResetFilter}
                className="px-4 py-2 bg-gray-100 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="px-5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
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

export default DataPenerima;