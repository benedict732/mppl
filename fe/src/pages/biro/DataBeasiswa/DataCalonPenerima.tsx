import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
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

interface MahasiswaCalon {
  id: string;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: string; // 'Calon Penerima' | 'Penerima' | 'Tidak Lulus'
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

const NIM_DUMMY_CALON = new Set(['22031012', '24011009']);
const bersihkanCalonDummy = (items: MahasiswaCalon[]): MahasiswaCalon[] =>
  items.filter((item) => item && !NIM_DUMMY_CALON.has(String(item.nim || '').trim()));
const ITEMS_PER_PAGE = 10;

const isKebanksentralan = (beasiswa: string): boolean =>
  beasiswa.trim().toLowerCase().includes('kebanksentralan');

const defaultSemesterGenBI = (
  sekarang: Date = new Date()
): Exclude<SemesterPeriode, 'Tahunan'> =>
  sekarang.getMonth() >= 7 || sekarang.getMonth() === 0 ? 'Ganjil' : 'Genap';

const normalisasiSemesterPeriode = (
  beasiswa: string,
  value?: string | null
): SemesterPeriode => {
  if (!isKebanksentralan(beasiswa)) return 'Tahunan';
  if (value === 'Ganjil' || value === 'Genap') return value;
  return defaultSemesterGenBI();
};

const formatLabelPeriode = (periode: string, semesterPeriode: SemesterPeriode): string =>
  `TA ${normalisasiTahunPeriode(periode)} · ${semesterPeriode}`;

const getBadgeSemesterPeriodeClass = (semesterPeriode: SemesterPeriode): string => {
  if (semesterPeriode === 'Ganjil') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (semesterPeriode === 'Genap') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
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

  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(() =>
    buatPeriodeDasarTahunAkademik()
  );
  const [periode, setPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    if (statePeriode && dasar.includes(statePeriode)) return statePeriode;
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [currentPage, setCurrentPage] = useState(1);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaCalon | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'edit' | 'konfirmasi-ulang' | 'daftar-ulang' | 'hapus' | null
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
  const [arsipRiwayat, setArsipRiwayat] = useState<ScholarshipHistoryItem[]>([]);
  const [riwayatPenerima, setRiwayatPenerima] = useState<ScholarshipRecipient[]>([]);
  const [isLoadingRiwayat, setIsLoadingRiwayat] = useState(false);

  const muatCalon = useCallback(async () => {
    try {
      await migrateLegacyScholarshipData();
      const rows = await listScholarshipApplicants();
      setDataCalonMahasiswa(
        rows
          .map((row) => ({
            id: row.id,
            nim: row.nim,
            nama: row.nama,
            semester: row.semester,
            fakultas: row.fakultas,
            prodi: row.prodi,
            mendaftarBeasiswa: row.mendaftarBeasiswa,
            status: row.status,
            periode: normalisasiTahunPeriode(row.periode),
            semesterPeriode: normalisasiSemesterPeriode(
              row.mendaftarBeasiswa,
              row.semesterPeriode
            ),
          }))
          .filter((item) => !NIM_DUMMY_CALON.has(item.nim))
      );
    } catch (error) {
      console.error('Gagal memuat calon penerima dari Supabase:', error);
      window.alert(
        error instanceof Error ? error.message : 'Gagal memuat data calon penerima.'
      );
    }
  }, []);

  useEffect(() => {
    if (!statePeriode) return;
    const dasar = buatPeriodeDasarTahunAkademik();
    if (dasar.includes(statePeriode)) {
      setPeriode(statePeriode);
      setCurrentPage(1);
    }
  }, [statePeriode]);

  useEffect(() => {
    void muatCalon();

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
    const refresh = () => {
      void muatCalon();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, refresh);
    window.addEventListener(EVENT_PERIODE_UPDATED, handlePeriodeUpdate);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, refresh);
      window.removeEventListener(EVENT_PERIODE_UPDATED, handlePeriodeUpdate);
    };
  }, [muatCalon]);

  useEffect(() => {
    if (!isDetailOpen || !selectedMhs) {
      setArsipRiwayat([]);
      setRiwayatPenerima([]);
      setIsLoadingRiwayat(false);
      return;
    }

    let aktif = true;
    setArsipRiwayat([]);
    setRiwayatPenerima([]);
    setIsLoadingRiwayat(true);

    Promise.all([listScholarshipHistory(selectedMhs.nim), listScholarshipRecipients()])
      .then(([history, recipients]) => {
        if (!aktif) return;
        setArsipRiwayat(history);
        setRiwayatPenerima(
          recipients.filter(
            (item) => item.nim.trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase()
          )
        );
      })
      .catch((error) => console.error('Gagal memuat riwayat beasiswa:', error))
      .finally(() => {
        if (aktif) setIsLoadingRiwayat(false);
      });

    return () => {
      aktif = false;
    };
  }, [isDetailOpen, selectedMhs]);

  const opsiPeriodeTersedia = Array.from(
    new Set(
      [
        ...buatPeriodeDasarTahunAkademik(),
        ...daftarPeriodeMaster,
        periode,
        formData.periode,
        ...dataCalonMahasiswa.map((item) => normalisasiTahunPeriode(item.periode)),
      ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026')
    )
  );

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
    setSelectedMhs(mhs);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      mendaftarBeasiswa: mhs.mendaftarBeasiswa,
      status: mhs.status,
      periode: normalisasiTahunPeriode(mhs.periode || periode),
      semesterPeriode: normalisasiSemesterPeriode(
        mhs.mendaftarBeasiswa,
        mhs.semesterPeriode
      ),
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

  const searchTerm = search.trim().toLowerCase();
  const dataTerfilter = bersihkanCalonDummy(dataCalonMahasiswa).filter((item) => {
    if (item.status === 'Penerima') return false;
    const cocokPeriode =
      normalisasiTahunPeriode(item.periode) === normalisasiTahunPeriode(periode);
    const cocokSemesterPeriode =
      !filterState.semesterPeriode || item.semesterPeriode === filterState.semesterPeriode;
    const cocokCari =
      !searchTerm ||
      item.nama.toLowerCase().includes(searchTerm) ||
      item.nim.toLowerCase().includes(searchTerm);
    const cocokBeasiswa =
      !filterState.beasiswa || item.mendaftarBeasiswa === filterState.beasiswa;
    const cocokFakultas =
      !filterState.fakultas || item.fakultas === filterState.fakultas;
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

  const totalCalonUnik = dataTerfilter.length;
  const totalPages = Math.max(1, Math.ceil(totalCalonUnik / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const dataHalaman = dataTerfilter
    .slice(startIndex, startIndex + ITEMS_PER_PAGE)
    .map((item, idx) => ({
      no: startIndex + idx + 1,
      item,
    }));

  const arsipRiwayatTerkait = selectedMhs ? arsipRiwayat : [];
  const riwayatPenerimaTerkait = selectedMhs ? riwayatPenerima : [];
  const riwayatPendaftaranLain: MahasiswaCalon[] = selectedMhs
    ? bersihkanCalonDummy(dataCalonMahasiswa).filter(
        (c) =>
          c.id !== selectedMhs.id &&
          c.nim.trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase()
      )
    : [];

  const renderFieldSemesterPeriode = () => (
    <div>
      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
        Periode Semester
      </label>
      {isKebanksentralan(formData.mendaftarBeasiswa) ? (
        <div className="relative">
          <select
            value={
              formData.semesterPeriode === 'Tahunan'
                ? defaultSemesterGenBI()
                : formData.semesterPeriode
            }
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
      <p className="text-[10px] text-gray-400 mt-1">
        {isKebanksentralan(formData.mendaftarBeasiswa)
          ? 'Kebanksentralan menggunakan siklus Ganjil / Genap.'
          : 'Otomatis Tahunan untuk KIP Kuliah dan VDMI.'}
      </p>
    </div>
  );

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI (TETAP / STILL) */}
      <SidebarBiro currentMenu="beasiswa-calon" onLogout={handleLogout} />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb, Periode & Tombol Tambah */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              BEASISWA / BASIS DATA
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Data Calon Penerima</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Data mahasiswa pendaftar beasiswa, riwayat seleksi, serta pengelolaan data.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-2xl border border-gray-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <span className="text-xs font-bold text-gray-500">Periode:</span>
              <select
                value={periode}
                onChange={(e) => {
                  setPeriode(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
              >
                {opsiPeriodeTersedia.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormData({
                  nim: '',
                  nama: '',
                  semester: '2',
                  fakultas: 'TEKNIK',
                  prodi: 'Informatika',
                  mendaftarBeasiswa: 'KIP Kuliah',
                  status: 'Calon Penerima',
                  periode,
                  semesterPeriode: 'Tahunan',
                });
                setActiveModal('tambah');
              }}
              className="px-4 py-2.5 bg-[#0B2545] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Data</span>
            </button>
          </div>
        </div>

        {pesanSukses && (
          <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-800">Data berhasil disimpan</p>
                <p className="text-xs font-medium text-emerald-700 mt-0.5 leading-relaxed whitespace-pre-line">
                  {pesanSukses}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-600 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Kartu Pencarian & Filter */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                Cari Nama atau NIM Mahasiswa
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Masukkan nama atau NIM..."
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-xs outline-none bg-gray-50/70"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">Filter</label>
              <div
                onClick={() => setIsFilterOpen(true)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-xs flex justify-between items-center gap-2 cursor-pointer bg-gray-50/70 text-gray-600"
              >
                <span className="truncate font-medium">
                  {ringkasanFilter.length > 0
                    ? `Filter: ${ringkasanFilter.join(' · ')}`
                    : 'Semua kriteria'}
                </span>
                <SlidersHorizontal className="w-4 h-4 text-gray-500 shrink-0" />
              </div>
            </div>
          </div>
        </div>

        {/* Kartu Daftar Mahasiswa */}
        <section
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-24"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Daftar mahasiswa</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Menampilkan data mahasiswa calon penerima beasiswa
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Calon Penerima:{' '}
              <span className="text-[#1B5299]">{totalCalonUnik} Mahasiswa</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl text-center">NO</th>
                  <th className="p-3.5">NIM</th>
                  <th className="p-3.5">NAMA LENGKAP</th>
                  <th className="p-3.5 text-center">SEMESTER</th>
                  <th className="p-3.5">FAKULTAS</th>
                  <th className="p-3.5">PROGRAM STUDI</th>
                  <th className="p-3.5">MENDAFTAR BEASISWA</th>
                  <th className="p-3.5 text-center">KETERANGAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dataHalaman.length > 0 ? (
                  dataHalaman.map(({ no, item }) => {
                    const terkunci = item.status === 'Tidak Lulus';
                    return (
                      <tr key={item.id}>
                        <td className="p-3.5 text-center font-mono text-gray-600 font-semibold">
                          {no}
                        </td>
                        <td className="p-3.5 font-mono text-gray-600 font-semibold">
                          {item.nim}
                        </td>
                        <td className="p-3.5 font-bold text-gray-900">{item.nama}</td>
                        <td className="p-3.5 text-center text-gray-600">{item.semester}</td>
                        <td className="p-3.5 text-gray-600">{item.fakultas}</td>
                        <td className="p-3.5 text-gray-600">{item.prodi}</td>
                        <td className="p-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                              {item.mendaftarBeasiswa}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getBadgeSemesterPeriodeClass(
                                item.semesterPeriode
                              )}`}
                            >
                              {item.semesterPeriode}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-semibold ${
                              item.status === 'Calon Penerima'
                                ? 'bg-amber-100 text-amber-700'
                                : item.status === 'Penerima'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-600'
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
                              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-700 rounded-xl font-semibold text-xs transition-all duration-200 cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarUlang(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-amber-500/12 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-400/35 hover:border-amber-500 rounded-xl transition-all duration-200 cursor-pointer"
                                title="Data terkunci (Tidak Lulus) · Klik untuk mendaftarkan beasiswa baru"
                                aria-label="Data terkunci"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-[#0F294A]/10 hover:bg-[#0F294A] text-[#0F294A] hover:text-amber-300 border border-[#0F294A]/20 hover:border-[#0F294A] rounded-xl transition-all duration-200 cursor-pointer"
                                title="Edit"
                                aria-label="Edit"
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenHapus(item)}
                              className="w-8 h-8 inline-flex items-center justify-center bg-rose-500/12 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-400/30 hover:border-rose-600 rounded-xl transition-all duration-200 cursor-pointer"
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
                      <p className="text-xs font-semibold text-gray-500">
                        Belum ada data calon penerima beasiswa
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Data mahasiswa calon penerima pada periode {periode}
                        {filterState.semesterPeriode
                          ? ` (${filterState.semesterPeriode})`
                          : ''}{' '}
                        akan tampil di sini.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
            <span>
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              {safePage > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm"
                >
                  ◄
                </button>
              )}
              {safePage < totalPages && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 bg-[#0B1E36] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm"
                >
                  ►
                </button>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-gray-400">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL DETAIL (MURNI READ-ONLY UNTUK INFORMASI & RIWAYAT) */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                  INFORMASI &amp; RIWAYAT SELEKSI
                </p>
                <h3 className="text-base font-bold text-[#0B2545] mt-0.5">
                  Detail Calon Penerima Beasiswa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-gray-400 font-bold text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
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
                  <h4 className="font-bold text-sm text-gray-900 truncate">
                    {selectedMhs.nama}
                  </h4>
                  <p className="text-[11px] text-gray-500">NIM {selectedMhs.nim}</p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                  selectedMhs.status === 'Penerima'
                    ? 'bg-emerald-100 text-emerald-700'
                    : selectedMhs.status === 'Calon Penerima'
                    ? 'bg-amber-100 text-amber-700'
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
                <p className="text-[10px] font-semibold text-gray-400 uppercase">
                  Program Studi
                </p>
                <p className="font-bold text-gray-800 mt-0.5">{selectedMhs.prodi}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Semester</p>
                <p className="font-bold text-gray-800 mt-0.5">
                  Semester {selectedMhs.semester}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                PENGAJUAN BEASISWA SAAT INI
              </p>
              <div className="p-3.5 border border-blue-100/80 bg-blue-50/40 rounded-xl flex justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-xs text-gray-900">
                      {selectedMhs.mendaftarBeasiswa}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(
                        selectedMhs.semesterPeriode
                      )}`}
                    >
                      {selectedMhs.semesterPeriode}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)} ·
                    Semester {selectedMhs.semester} · Status:{' '}
                    <span className="font-semibold text-gray-700">{selectedMhs.status}</span>
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    selectedMhs.status === 'Penerima'
                      ? 'bg-emerald-100 text-emerald-700'
                      : selectedMhs.status === 'Calon Penerima'
                      ? 'bg-amber-100 text-amber-700'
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

              {isLoadingRiwayat ? (
                <div className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 text-[11px] text-gray-400">
                  Memuat riwayat beasiswa...
                </div>
              ) : arsipRiwayatTerkait.length === 0 &&
                riwayatPenerimaTerkait.length === 0 &&
                riwayatPendaftaranLain.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-[11px] text-gray-400">
                  Belum ada catatan riwayat penerima atau pendaftaran lain untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {arsipRiwayatTerkait.map((a) => {
                    const sp = normalisasiSemesterPeriode(a.beasiswa, a.semesterPeriode);
                    return (
                      <div
                        key={a.id}
                        className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-gray-800">{a.beasiswa}</p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(
                                sp
                              )}`}
                            >
                              {sp}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            Riwayat {a.sumber} · {formatLabelPeriode(a.periode, sp)} · Semester{' '}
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
                    );
                  })}

                  {riwayatPenerimaTerkait.map((p) => {
                    const sp = normalisasiSemesterPeriode(p.beasiswa, p.semesterPeriode);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-gray-800">{p.beasiswa}</p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(
                                sp
                              )}`}
                            >
                              {sp}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            Data Penerima · {formatLabelPeriode(p.periode, sp)} · Semester{' '}
                            {p.semester}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            p.status === 'Penerima'
                              ? 'bg-emerald-100 text-emerald-700'
                              : p.status === 'Selesai'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-red-100 text-red-600'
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
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-gray-800">{c.mendaftarBeasiswa}</p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBadgeSemesterPeriodeClass(
                              c.semesterPeriode
                            )}`}
                          >
                            {c.semesterPeriode}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          Pendaftaran Lain · {formatLabelPeriode(c.periode, c.semesterPeriode)}{' '}
                          · Semester {c.semester}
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
                        {c.status}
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

      {/* MODAL TAMBAH DATA */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Tambah Data Calon Penerima
                  </h3>
                  <p className="text-[10px] text-gray-500">
                    Lengkapi identitas mahasiswa pendaftar beasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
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
                const namaBersih = formData.nama.trim();
                const nimBersih = formData.nim.trim();

                setIsSubmitting(true);
                try {
                  await saveScholarshipApplicant({
                    ...formData,
                    nama: namaBersih,
                    nim: nimBersih,
                    semester: Number(formData.semester),
                    status: 'Calon Penerima',
                    periode: periodeDipilih,
                    semesterPeriode: semesterPeriodeDipilih,
                  });
                  await muatCalon();
                  setPesanSukses(
                    `Calon penerima ${namaBersih} (${nimBersih}) berhasil ditambahkan.\nBeasiswa: ${formData.mendaftarBeasiswa} · ${formatLabelPeriode(
                      periodeDipilih,
                      semesterPeriodeDipilih
                    )}`
                  );
                  setActiveModal(null);
                } catch (error) {
                  window.alert(
                    error instanceof Error
                      ? error.message
                      : 'Gagal menyimpan calon penerima.'
                  );
                } finally {
                  setIsSubmitting(false);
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
                    placeholder="Masukkan Nama Lengkap"
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    NIM
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]+"
                    title="NIM hanya boleh berisi angka"
                    placeholder="Masukkan NIM"
                    value={formData.nim}
                    onChange={(e) => setFormData({ ...formData, nim: e.target.value.replace(/\D/g, '') })}
                    className={inputFieldClass}
                    required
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
                    Mendaftar Beasiswa
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Periode (Tahun Akademik)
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
                {renderFieldSemesterPeriode()}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Status Keterangan
                  </label>
                  <input
                    type="text"
                    value="Calon Penerima"
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-200/80 mt-6">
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
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA (KHUSUS STATUS CALON PENERIMA AKTIF) */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Edit Data Calon Penerima
                  </h3>
                  <p className="text-[10px] text-gray-500">
                    Perbarui data dan status seleksi calon penerima beasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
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
                const namaBersih = formData.nama.trim();
                const nimBersih = formData.nim.trim();

                setIsSubmitting(true);
                try {
                  await updateScholarshipApplicant(selectedMhs.id, {
                    ...formData,
                    nama: namaBersih,
                    nim: nimBersih,
                    semester: Number(formData.semester),
                    periode: periodeDipilih,
                    semesterPeriode: semesterPeriodeDipilih,
                  });
                  await muatCalon();
                  setPesanSukses(
                    formData.status === 'Penerima'
                      ? `${namaBersih} (${nimBersih}) berhasil ditetapkan sebagai Penerima (${formData.mendaftarBeasiswa} · ${formatLabelPeriode(
                          periodeDipilih,
                          semesterPeriodeDipilih
                        )}) dan dipindahkan ke Data Penerima.`
                      : `Data ${namaBersih} (${nimBersih}) berhasil diperbarui.`
                  );
                  setActiveModal(null);
                } catch (error) {
                  window.alert(
                    error instanceof Error
                      ? error.message
                      : 'Gagal memperbarui calon penerima.'
                  );
                } finally {
                  setIsSubmitting(false);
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
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    NIM
                  </label>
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
                    Mendaftar Beasiswa
                  </label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Periode (Tahun Akademik)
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
                {renderFieldSemesterPeriode()}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Status Keterangan
                  </label>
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
                  Setelah disimpan sebagai <span className="font-bold">Penerima</span>, data
                  ini akan dipindahkan ke <span className="font-bold">Data Penerima</span>{' '}
                  pada{' '}
                  <span className="font-bold">
                    {formatLabelPeriode(
                      formData.periode || periode,
                      normalisasiSemesterPeriode(
                        formData.mendaftarBeasiswa,
                        formData.semesterPeriode
                      )
                    )}
                  </span>
                  . NIM yang sudah aktif pada periode semester yang sama akan ditolak.
                </div>
              )}

              {formData.status === 'Tidak Lulus' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Perhatian: Setelah disimpan sebagai{' '}
                    <span className="font-bold">Tidak Lulus</span>, baris ini akan terkunci.
                    Klik ikon gembok kapan saja jika mahasiswa ini mendaftar program beasiswa
                    baru.
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-200/80 mt-6">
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
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SAAT KLIK GEMBOK */}
      {activeModal === 'konfirmasi-ulang' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-gray-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">
                  Data Seleksi Terkunci ({selectedMhs.status})
                </h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.mendaftarBeasiswa} ·{' '}
                  {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)}{' '}
                  (Semester {selectedMhs.semester})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-gray-700 space-y-1.5 leading-relaxed">
              <p>
                Data pengajuan ini sudah bersifat final dan tidak dapat diedit lagi.
              </p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program beasiswa baru? Pengajuan lama akan
                otomatis diarsipkan ke riwayat dan digantikan oleh pendaftaran baru.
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
                onClick={() => handleOpenDaftarUlang(selectedMhs)}
                className="py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DAFTAR BEASISWA BARU (DARI CALON TIDAK LULUS) */}
      {activeModal === 'daftar-ulang' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Pendaftaran Beasiswa Baru
                  </h3>
                  <p className="text-[10px] text-gray-500">
                    Riwayat pengajuan lama diarsipkan · Pendaftaran baru menggantikan baris
                    lama
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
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

                setIsSubmitting(true);
                try {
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
                  await muatCalon();
                  setPesanSukses(
                    `Pendaftaran baru (${formData.mendaftarBeasiswa} · ${formatLabelPeriode(
                      periodeDipilih,
                      semesterPeriodeDipilih
                    )} - Semester ${formData.semester}) untuk ${selectedMhs.nama} (${
                      selectedMhs.nim
                    }) berhasil diperbarui. Riwayat seleksi sebelumnya tersimpan di arsip.`
                  );
                  setActiveModal(null);
                } catch (error) {
                  window.alert(
                    error instanceof Error
                      ? error.message
                      : 'Gagal memproses pendaftaran ulang.'
                  );
                } finally {
                  setIsSubmitting(false);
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    NIM
                  </label>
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
                      value={formData.mendaftarBeasiswa}
                      onChange={(e) => {
                        const saranGenBI: Exclude<SemesterPeriode, 'Tahunan'> =
                          isKebanksentralan(selectedMhs.mendaftarBeasiswa) &&
                          selectedMhs.semesterPeriode === 'Ganjil'
                            ? 'Genap'
                            : isKebanksentralan(selectedMhs.mendaftarBeasiswa) &&
                              selectedMhs.semesterPeriode === 'Genap'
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Periode (Tahun Akademik)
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
                {renderFieldSemesterPeriode()}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Status Keterangan
                  </label>
                  <input
                    type="text"
                    value="Calon Penerima"
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-200/80 mt-6">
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
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">
              Hapus data calon penerima ini?
            </h4>
            <p className="text-[11px] text-gray-500 mb-5">
              {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.mendaftarBeasiswa} ·{' '}
              {formatLabelPeriode(selectedMhs.periode, selectedMhs.semesterPeriode)}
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
                disabled={isSubmitting}
                onClick={async () => {
                  if (isSubmitting) return;
                  setIsSubmitting(true);
                  try {
                    await deleteScholarshipApplicant(selectedMhs.id);
                    await muatCalon();
                    setActiveModal(null);
                  } catch (error) {
                    window.alert(
                      error instanceof Error
                        ? error.message
                        : 'Gagal menghapus calon penerima.'
                    );
                  } finally {
                    setIsSubmitting(false);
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Filter Data Calon Penerima
                </h3>
                <p className="text-[11px] text-gray-400">
                  Pilih satu atau beberapa kriteria sekaligus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="text-gray-400 font-bold text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Beasiswa
                </label>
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
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Periode Semester
                </label>
                <div className="relative">
                  <select
                    value={filterState.semesterPeriode}
                    onChange={(e) => {
                      setFilterState({
                        ...filterState,
                        semesterPeriode: e.target.value as '' | SemesterPeriode,
                      });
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
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Fakultas
                </label>
                <div className="relative">
                  <select
                    value={filterState.fakultas}
                    onChange={(e) => {
                      setFilterState({
                        ...filterState,
                        fakultas: e.target.value,
                        prodi: '',
                      });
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
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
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
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Status Keterangan
                </label>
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

export default DataCalonPenerima;