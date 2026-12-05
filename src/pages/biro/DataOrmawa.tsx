import React, { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  UserPlus,
  UserPen,
  X,
  ChevronDown,
  AlertTriangle,
  SquarePen,
  Trash2,
  Network,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import {
  EVENT_ANGGOTA_UPDATED,
  type AnggotaOrmawaItem,
} from '../../utils/anggotaStorage';
import {
  EVENT_PERIODE_UPDATED,
  ambilPeriodeAktif,
  normalisasiTahunPeriode,
} from '../../utils/periodeStorage';

interface AnggotaOrmawa extends AnggotaOrmawaItem {
  nim: string;
  nama: string;
  statusKeanggotaan: string;
  semester: number;
  fakultas: string;
  prodi: string;
  jabatan: string;
}

const STORAGE_KEY_ANGGOTA_REAL = 'sibeo_anggota_ormawa_real';
const NIM_DUMMY_ORMAWA = new Set([
  '22041001',
  '23021005',
  '22031012',
  '22041022',
  '23021088',
  '24041015',
  '23011044',
]);
const ITEMS_PER_PAGE = 10;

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

const bersihkanAnggotaDummy = (items: AnggotaOrmawa[]): AnggotaOrmawa[] => {
  return items.filter(
    (item) => item && !NIM_DUMMY_ORMAWA.has(String(item.nim || '').trim())
  );
};

const muatDataAnggotaAsli = (): AnggotaOrmawa[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ANGGOTA_REAL);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_ANGGOTA_REAL, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const bersih = bersihkanAnggotaDummy(
      parsed.map((item, idx) => ({
        ...item,
        id: typeof item.id === 'number' ? item.id : Date.now() + idx,
        status: item.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF',
        statusKeanggotaan:
          item.statusKeanggotaan ||
          (item.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF'),
      }))
    );
    return bersih;
  } catch (error) {
    console.error('Gagal memuat data anggota ormawa:', error);
    return [];
  }
};

const simpanDataAnggotaAsli = (items: AnggotaOrmawa[]) => {
  try {
    const bersih = bersihkanAnggotaDummy(items);
    localStorage.setItem(STORAGE_KEY_ANGGOTA_REAL, JSON.stringify(bersih));
    window.dispatchEvent(new Event(EVENT_ANGGOTA_UPDATED));
  } catch (error) {
    console.error('Gagal menyimpan data anggota ormawa:', error);
  }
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

const normalisasiFakultas = (fakultas?: string): string => {
  const bersih = String(fakultas || '').trim().toUpperCase();
  if (!bersih) return 'TEKNIK';

  if (prodiMapping[bersih]) return bersih;

  const alias: Record<string, string> = {
    FT: 'TEKNIK',
    'FAKULTAS TEKNIK': 'TEKNIK',
    FAPERTA: 'PERTANIAN',
    'FAKULTAS PERTANIAN': 'PERTANIAN',
    FEB: 'EKONOMI DAN BISNIS',
    'FAKULTAS EKONOMI': 'EKONOMI DAN BISNIS',
    'FAKULTAS EKONOMI DAN BISNIS': 'EKONOMI DAN BISNIS',
    FH: 'HUKUM',
    'FAKULTAS HUKUM': 'HUKUM',
    FKEP: 'KEPERAWATAN',
    'FAKULTAS KEPERAWATAN': 'KEPERAWATAN',
    FPAR: 'PARIWISATA',
    'FAKULTAS PARIWISATA': 'PARIWISATA',
    FIP: 'ILMU PENDIDIKAN',
    'FAKULTAS ILMU PENDIDIKAN': 'ILMU PENDIDIKAN',
    FK: 'KEDOKTERAN',
    'FAKULTAS KEDOKTERAN': 'KEDOKTERAN',
  };

  if (alias[bersih]) return alias[bersih];

  const cocokKey = Object.keys(prodiMapping).find(
    (key) => key.includes(bersih) || bersih.includes(key)
  );
  return cocokKey || 'TEKNIK';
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
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

export const DataAnggotaOrmawa: React.FC = () => {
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

  const [activeModal, setActiveModal] = useState<'tambah' | 'edit' | 'filter' | 'hapus' | null>(null);
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaOrmawa | null>(null);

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

  const [dataAnggota, setDataAnggota] = useState<AnggotaOrmawa[]>(() =>
    muatDataAnggotaAsli()
  );

  useEffect(() => {
    const muatAnggota = () => setDataAnggota(muatDataAnggotaAsli());
    const muatPeriode = () => {
      const opsiBaru = buatPeriodeDasarTahunAkademik();
      setDaftarPeriodeMaster(opsiBaru);
      if (!opsiBaru.includes(periode)) {
        const aktif = ambilPeriodeAktif();
        setPeriode(opsiBaru.includes(aktif) ? aktif : opsiBaru[0]);
      }
    };

    muatAnggota();
    muatPeriode();
    window.addEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
    window.addEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
    window.addEventListener('storage', muatAnggota);
    window.addEventListener('storage', muatPeriode);
    return () => {
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
      window.removeEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
      window.removeEventListener('storage', muatAnggota);
      window.removeEventListener('storage', muatPeriode);
    };
  }, [periode]);

  const opsiPeriodeTersedia = Array.from(
    new Set([
      ...buatPeriodeDasarTahunAkademik(),
      ...daftarPeriodeMaster,
      periode,
      formData.periode,
      ...dataAnggota.map((item) => normalisasiTahunPeriode(item.periode)),
    ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026'))
  );

  const handleOpenEdit = (item: AnggotaOrmawa) => {
    setSelectedAnggota(item);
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

  const handleOpenTambah = () => {
    setSelectedAnggota(null);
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

  const handleResetFilter = () => {
    setFilterState(filterKosong);
    setSelectedOrmawaTab('Semua');
    setCurrentPage(1);
  };

  const simpanAnggotaBaru = (e: React.FormEvent) => {
    e.preventDefault();
    const nimBersih = formData.nim.trim();
    const namaBersih = formData.nama.trim();
    if (!nimBersih || !namaBersih) return;

    const statusBersih: 'AKTIF' | 'TIDAK AKTIF' =
      formData.statusKeanggotaan === 'AKTIF' ? 'AKTIF' : 'TIDAK AKTIF';
    const fakBersih = normalisasiFakultas(formData.fakultas);
    const opsiProdi = daftarProdiUntukFakultas(fakBersih, formData.prodi);

    const itemBaru: AnggotaOrmawa = {
      id: Date.now(),
      nim: nimBersih,
      nama: namaBersih,
      semester: Number(formData.semester) || 1,
      status: statusBersih,
      statusKeanggotaan: statusBersih,
      fakultas: fakBersih,
      prodi: formData.prodi || opsiProdi[0] || '',
      ormawa: formData.ormawa as 'BEM' | 'BPM' | 'MPM',
      jabatan: formData.jabatan,
      periode: normalisasiTahunPeriode(formData.periode || periode),
    };

    const updated = [...dataAnggota, itemBaru];
    setDataAnggota(updated);
    simpanDataAnggotaAsli(updated);
    setActiveModal(null);
  };

  const simpanPerubahanAnggota = (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedAnggota;
    if (!target) return;

    const statusBersih: 'AKTIF' | 'TIDAK AKTIF' =
      formData.statusKeanggotaan === 'AKTIF' ? 'AKTIF' : 'TIDAK AKTIF';
    const fakBersih = normalisasiFakultas(formData.fakultas);
    const opsiProdi = daftarProdiUntukFakultas(fakBersih, formData.prodi);

    const itemDiperbarui: AnggotaOrmawa = {
      ...target,
      nim: formData.nim.trim(),
      nama: formData.nama.trim(),
      semester: Number(formData.semester) || 1,
      status: statusBersih,
      statusKeanggotaan: statusBersih,
      fakultas: fakBersih,
      prodi: formData.prodi || opsiProdi[0] || '',
      ormawa: formData.ormawa as 'BEM' | 'BPM' | 'MPM',
      jabatan: formData.jabatan,
      periode: normalisasiTahunPeriode(formData.periode || periode),
    };

    const updated = dataAnggota.map((item) =>
      item.id === target.id ? itemDiperbarui : item
    );
    setDataAnggota(updated);
    simpanDataAnggotaAsli(updated);
    setActiveModal(null);
  };

  const handleHapusAnggota = () => {
    if (!selectedAnggota) return;
    const updated = dataAnggota.filter((item) => item.id !== selectedAnggota.id);
    setDataAnggota(updated);
    simpanDataAnggotaAsli(updated);
    setActiveModal(null);
  };

  const availableProdiForm = daftarProdiUntukFakultas(
    formData.fakultas,
    formData.prodi
  );
  const availableProdiFilter = filterState.fakultas
    ? daftarProdiUntukFakultas(filterState.fakultas)
    : [];

  const ringkasanFilter = [
    filterState.ormawa,
    filterState.fakultas,
    filterState.prodi,
    filterState.statusKeanggotaan,
  ].filter(Boolean);

  const filteredAnggota = bersihkanAnggotaDummy(dataAnggota).filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.nim.includes(search);
    const matchOrmawaTab =
      selectedOrmawaTab === 'Semua' || item.ormawa === selectedOrmawaTab;
    const matchOrmawaFilter =
      !filterState.ormawa || item.ormawa === filterState.ormawa;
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
      matchOrmawaTab &&
      matchOrmawaFilter &&
      matchFakultasFilter &&
      matchProdiFilter &&
      matchStatusFilter &&
      matchPeriode
    );
  });

  const totalAnggotaUnik = filteredAnggota.length;
  const totalPages = Math.max(1, Math.ceil(totalAnggotaUnik / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const dataHalaman = filteredAnggota.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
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
      <SidebarBiro currentMenu="ormawa" />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Tombol Tambah */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">ORMAWA / ANGGOTA</p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Data Anggota Ormawa</h1>
            <p className="text-xs text-gray-500 mt-0.5">Kelola anggota, jabatan, struktur, dan riwayat kepengurusan tiap ormawa.</p>
          </div>

          <div>
            <button
              type="button"
              onClick={handleOpenTambah}
              className="px-4 py-2.5 bg-[#0B2545] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Anggota</span>
            </button>
          </div>
        </div>

        {/* Kartu Pencarian & Filter */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">Cari Anggota</label>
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
                onClick={() => setActiveModal('filter')}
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

        {/* Bar Filter Periode & Ormawa */}
        <div
          style={{ animationDelay: '130ms' }}
          className="animate-card-enter flex flex-col sm:flex-row justify-between items-center gap-4 mb-6 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600">Periode:</span>
            <select
              value={periode}
              onChange={(e) => {
                setPeriode(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-gray-50/70 px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 outline-none cursor-pointer"
            >
              {opsiPeriodeTersedia.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600">Ormawa:</span>
            <select
              value={selectedOrmawaTab}
              onChange={(e) => {
                setSelectedOrmawaTab(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-gray-50/70 px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-semibold text-blue-700 outline-none cursor-pointer"
            >
              <option value="Semua">Semua Ormawa</option>
              <option value="MPM">MPM</option>
              <option value="BPM">BPM</option>
              <option value="BEM">BEM</option>
            </select>
          </div>
        </div>

        {/* Kartu Daftar Anggota */}
        <section
          style={{ animationDelay: '180ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Anggota</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">Menampilkan data mahasiswa pengurus &amp; anggota ormawa</p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Anggota: <span className="text-[#1B5299]">{totalAnggotaUnik} Mahasiswa</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">NIM</th>
                  <th className="p-3.5">NAMA LENGKAP</th>
                  <th className="p-3.5 text-center">SEMESTER</th>
                  <th className="p-3.5">FAKULTAS</th>
                  <th className="p-3.5">PROGRAM STUDI</th>
                  <th className="p-3.5">ORMAWA</th>
                  <th className="p-3.5">JABATAN</th>
                  <th className="p-3.5 text-center">STATUS KEANGGOTAAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dataHalaman.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-10 text-center">
                      <p className="text-xs font-semibold text-gray-500">Belum ada data anggota ormawa</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Belum ada data anggota ormawa pada periode {periode}. Klik <strong>Tambah Anggota</strong> untuk menambahkan.
                      </p>
                    </td>
                  </tr>
                ) : (
                  dataHalaman.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3.5 font-mono text-gray-600 font-semibold">{item.nim}</td>
                      <td className="p-3.5 font-bold text-gray-900">{item.nama}</td>
                      <td className="p-3.5 text-center text-gray-600">{item.semester}</td>
                      <td className="p-3.5 text-gray-600">{item.fakultas}</td>
                      <td className="p-3.5 text-gray-600">{item.prodi}</td>
                      <td className="p-3.5">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                          {item.ormawa}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-600 font-medium">{item.jabatan}</td>
                      <td className="p-3.5 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
                          item.statusKeanggotaan === 'AKTIF' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                        }`}>
                          {item.statusKeanggotaan}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="w-8 h-8 inline-flex items-center justify-center bg-[#0F294A]/10 hover:bg-[#0F294A] text-[#0F294A] hover:text-amber-300 border border-[#0F294A]/20 hover:border-[#0F294A] rounded-xl transition-all duration-200 cursor-pointer"
                            title="Edit"
                            aria-label="Edit"
                          >
                            <SquarePen className="w-3.5 h-3.5" />
                          </button>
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
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
            <span>Halaman {safePage} dari {totalPages}</span>
            <div className="flex items-center gap-1.5">
              {safePage > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm"
                  title="Sebelumnya"
                >
                  ◄
                </button>
              )}
              {safePage < totalPages && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 bg-[#0B1E36] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm"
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
          style={{ animationDelay: '220ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col md:flex-row justify-between items-center gap-4 mb-24"
        >
          <div>
            <h3 className="text-sm font-bold text-gray-900">Riwayat kepengurusan</h3>
            <p className="text-[11px] text-gray-500">Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.</p>
          </div>
          <a
            href="/biro/struktur"
            className="px-4 py-2.5 bg-[#0F294A] hover:bg-[#12365F] text-white text-xs font-semibold rounded-xl border border-white/10 transition-all duration-200 cursor-pointer shadow-sm inline-flex items-center gap-2"
          >
            <Network className="w-3.5 h-3.5 text-amber-300" />
            <span>Lihat Struktur</span>
          </a>
        </div>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100" />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span>
              <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL FILTER */}
      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Anggota Ormawa</h3>
                <p className="text-[11px] text-gray-400">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 font-bold text-xs cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Ormawa</label>
                <div className="relative">
                  <select
                    value={filterState.ormawa}
                    onChange={(e) => {
                      setFilterState({ ...filterState, ormawa: e.target.value });
                      setCurrentPage(1);
                    }}
                    className={selectFieldClass}
                  >
                    <option value="">Semua Ormawa</option>
                    {['BEM', 'BPM', 'MPM'].map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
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
                    {Object.keys(prodiMapping).map((f) => (
                      <option key={f} value={f}>{f}</option>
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
                    {availableProdiFilter.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keanggotaan</label>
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
                onClick={() => setActiveModal(null)}
                className="px-5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH ANGGOTA */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Tambah Anggota</h3>
                  <p className="text-[10px] text-gray-500">Lengkapi identitas dan jabatan pengurus ormawa</p>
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

            <form onSubmit={simpanAnggotaBaru} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Mahasiswa</label>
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">NIM</label>
                  <input
                    type="text"
                    placeholder="Masukkan NIM"
                    value={formData.nim}
                    onChange={(e) => setFormData({ ...formData, nim: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Semester (1-8)</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Fakultas</label>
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
                      {availableProdiForm.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Ormawa</label>
                  <div className="relative">
                    <select
                      value={formData.ormawa}
                      onChange={(e) => setFormData({ ...formData, ormawa: e.target.value })}
                      className={selectFieldClass}
                    >
                      {['BEM', 'BPM', 'MPM'].map((orm) => (
                        <option key={orm} value={orm}>{orm}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Jabatan</label>
                  <div className="relative">
                    <select
                      value={formData.jabatan}
                      onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                      className={selectFieldClass}
                    >
                      {['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator', 'Anggota'].map((jbt) => (
                        <option key={jbt} value={jbt}>{jbt}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status Keanggotaan</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>{prd}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-200/80 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT ANGGOTA */}
      {activeModal === 'edit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Edit Data Anggota Ormawa</h3>
                  <p className="text-[10px] text-gray-500">Perbarui data keanggotaan dan jabatan mahasiswa</p>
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

            <form onSubmit={simpanPerubahanAnggota} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Mahasiswa</label>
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
                    value={formData.nim}
                    onChange={(e) => setFormData({ ...formData, nim: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Semester (1-8)</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Fakultas</label>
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
                      {availableProdiForm.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Ormawa</label>
                  <div className="relative">
                    <select
                      value={formData.ormawa}
                      onChange={(e) => setFormData({ ...formData, ormawa: e.target.value })}
                      className={selectFieldClass}
                    >
                      {['BEM', 'BPM', 'MPM'].map((orm) => (
                        <option key={orm} value={orm}>{orm}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Jabatan</label>
                  <div className="relative">
                    <select
                      value={formData.jabatan}
                      onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                      className={selectFieldClass}
                    >
                      {['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator', 'Anggota'].map((jbt) => (
                        <option key={jbt} value={jbt}>{jbt}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status Keanggotaan</label>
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>{prd}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-200/80 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data anggota ini?</h4>
            <p className="text-[11px] text-gray-500 mb-5">{selectedAnggota.nama} ({selectedAnggota.nim})</p>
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
                onClick={handleHapusAnggota}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DataAnggotaOrmawa;