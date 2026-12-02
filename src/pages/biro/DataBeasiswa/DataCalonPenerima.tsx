import React, { useEffect, useState } from 'react';
import {
  ambilSemuaPenerimaBeasiswa,
  upsertPenerimaBeasiswa,
  hapusPenerimaBeasiswaBerdasarkanIdentitas,
  EVENT_PENERIMA_UPDATED,
  type PenerimaBeasiswaItem,
} from '../../../utils/penerimaBeasiswaStorage';

interface MahasiswaCalon {
  id: string;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: string; // 'Calon Penerima' | 'Penerima' | 'Dikeluarkan' | 'Tidak Lulus'
  periode: string;
}

const STORAGE_KEY_CALON = 'sibeo_calon_penerima_beasiswa';
const EVENT_CALON_UPDATED = 'sibeo_calon_penerima_updated';
const NIM_DUMMY_CALON = new Set(['22031012', '24011009']);
const PERIODE_DEFAULT = '2026/2027';
const OPSI_PERIODE = ['2026/2027', '2025/2026', '2024/2025', '2023/2024'];

const DATA_AWAL_CALON: MahasiswaCalon[] = [];

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

const bersihkanCalonDummy = (items: MahasiswaCalon[]): MahasiswaCalon[] => {
  return items
    .filter((item) => item && !NIM_DUMMY_CALON.has(String(item.nim || '').trim()))
    .map((item) => ({
      ...item,
      periode: normalisasiPeriode(item.periode),
    }));
};

const ambilSemuaCalonPenerima = (): MahasiswaCalon[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CALON);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_CALON, JSON.stringify(DATA_AWAL_CALON));
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const bersih = bersihkanCalonDummy(parsed);
    if (bersih.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY_CALON, JSON.stringify(bersih));
    }
    return bersih;
  } catch (error) {
    console.error('Gagal membaca data calon penerima:', error);
    return [];
  }
};

const simpanSemuaCalonPenerima = (items: MahasiswaCalon[]) => {
  try {
    const bersih = bersihkanCalonDummy(items);
    localStorage.setItem(STORAGE_KEY_CALON, JSON.stringify(bersih));
    window.dispatchEvent(new Event(EVENT_CALON_UPDATED));
  } catch (error) {
    console.error('Gagal menyimpan data calon penerima:', error);
  }
};

const mapBeasiswaKePenerima = (beasiswa: string): string => {
  if (beasiswa === 'VDMI') return 'VDMI';
  if (beasiswa === 'Kebanksentralan' || beasiswa === 'BI') {
    return 'Kebanksentralan';
  }
  return 'KIP Kuliah';
};

const sinkronkanKeDataPenerima = (calon: MahasiswaCalon) => {
  const nimBersih = calon.nim.trim();
  const periodeBersih = normalisasiPeriode(calon.periode);
  const beasiswaMapped = mapBeasiswaKePenerima(calon.mendaftarBeasiswa);
  const semesterNum = Number(calon.semester) || 1;

  if (calon.status === 'Penerima') {
    upsertPenerimaBeasiswa({
      nim: nimBersih,
      nama: calon.nama.trim(),
      semester: semesterNum,
      fakultas: calon.fakultas,
      prodi: calon.prodi,
      beasiswa: beasiswaMapped,
      status: 'Penerima',
      periode: periodeBersih,
    });
  } else {
    hapusPenerimaBeasiswaBerdasarkanIdentitas(
      nimBersih,
      beasiswaMapped,
      periodeBersih
    );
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

const filterKosong = {
  beasiswa: '',
  fakultas: '',
  prodi: '',
  statusMahasiswa: '',
};

export const DataCalonPenerima: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [periode, setPeriode] = useState(PERIODE_DEFAULT);
  const [currentPage, setCurrentPage] = useState(1);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaCalon | null>(null);

  const [activeModal, setActiveModal] = useState<'tambah' | 'edit' | 'hapus' | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    nim: '',
    nama: '',
    semester: '2',
    fakultas: 'KEPERAWATAN',
    prodi: 'Ilmu Keperawatan',
    mendaftarBeasiswa: 'KIP Kuliah',
    status: 'Calon Penerima',
    periode: PERIODE_DEFAULT,
  });

  const [filterState, setFilterState] = useState(filterKosong);

  const [dataCalonMahasiswa, setDataCalonMahasiswa] = useState<MahasiswaCalon[]>(() =>
    ambilSemuaCalonPenerima()
  );

  useEffect(() => {
    const muatCalon = () => setDataCalonMahasiswa(ambilSemuaCalonPenerima());
    muatCalon();
    window.addEventListener(EVENT_CALON_UPDATED, muatCalon);
    window.addEventListener(EVENT_PENERIMA_UPDATED, muatCalon);
    window.addEventListener('storage', muatCalon);
    return () => {
      window.removeEventListener(EVENT_CALON_UPDATED, muatCalon);
      window.removeEventListener(EVENT_PENERIMA_UPDATED, muatCalon);
      window.removeEventListener('storage', muatCalon);
    };
  }, []);

  const opsiPeriodeTersedia = Array.from(
    new Set([
      ...OPSI_PERIODE,
      periode,
      formData.periode,
      ...dataCalonMahasiswa.map((item) => normalisasiPeriode(item.periode)),
    ].filter(Boolean))
  );

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const handleOpenDetail = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (mhs: MahasiswaCalon) => {
    setSelectedMhs(mhs);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      mendaftarBeasiswa: mhs.mendaftarBeasiswa,
      status: mhs.status,
      periode: normalisasiPeriode(mhs.periode || periode),
    });
    setActiveModal('edit');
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
    filterState.fakultas,
    filterState.prodi,
    filterState.statusMahasiswa,
  ].filter(Boolean);

  const availableProdi = filterState.fakultas
    ? prodiMapping[filterState.fakultas] || ['Umum']
    : Array.from(new Set(Object.values(prodiMapping).flat()));
  const availableProdiForm = prodiMapping[formData.fakultas] || ['Informatika'];

  const dataTerfilter = bersihkanCalonDummy(dataCalonMahasiswa).filter((item) => {
    const cocokPeriode = normalisasiPeriode(item.periode) === normalisasiPeriode(periode);
    const cocokCari =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.nim.includes(search);
    const cocokBeasiswa =
      !filterState.beasiswa || item.mendaftarBeasiswa === filterState.beasiswa;
    const cocokFakultas =
      !filterState.fakultas || item.fakultas === filterState.fakultas;
    const cocokProdi = !filterState.prodi || item.prodi === filterState.prodi;
    const cocokStatus =
      !filterState.statusMahasiswa || item.status === filterState.statusMahasiswa;
    return (
      cocokPeriode &&
      cocokCari &&
      cocokBeasiswa &&
      cocokFakultas &&
      cocokProdi &&
      cocokStatus
    );
  });

  const riwayatPenerimaTerkait: PenerimaBeasiswaItem[] = selectedMhs
    ? ambilSemuaPenerimaBeasiswa().filter(
        (p) => p.nim.trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase()
      )
    : [];

  const riwayatPendaftaranLain: MahasiswaCalon[] = selectedMhs
    ? bersihkanCalonDummy(dataCalonMahasiswa).filter(
        (c) =>
          c.id !== selectedMhs.id &&
          c.nim.trim().toLowerCase() === selectedMhs.nim.trim().toLowerCase()
      )
    : [];

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 relative">
      <div className="flex flex-1">
        {/* SIDEBAR KIRI */}
        <aside className="sticky top-0 h-screen w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-6 px-2 pt-2">
              <img
                src="/logo.jpg"
                alt="Logo Kampus"
                className="w-9 h-9 object-contain rounded-lg shrink-0 bg-white p-0.5 shadow"
              />
              <div>
                <span className="text-[10px] font-bold text-blue-300 tracking-wider uppercase block">
                  KEMAHASISWAAN
                </span>
                <span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span>
              </div>
            </div>

            <nav className="space-y-1 text-xs">
              <a href="/biro/dashboard" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Dashboard
              </a>

              <div>
                <button
                  type="button"
                  onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                  className="w-full flex items-center justify-between px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg text-left cursor-pointer"
                >
                  <span>Data Beasiswa</span>
                  <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
                </button>

                {isBeasiswaOpen && (
                  <div className="ml-5 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                    <a href="/biro/beasiswa/penerima" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                      Data Penerima
                    </a>
                    <a href="/biro/beasiswa/calon" className="block py-1.5 px-3 text-xs text-blue-300 font-semibold bg-white/10 rounded-lg">
                      Data Calon Penerima
                    </a>
                  </div>
                )}
              </div>

              <a href="/biro/ormawa" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Data Ormawa
              </a>
              <a href="/biro/pengumuman" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Pengumuman
              </a>

              <a href="/biro/agenda-kegiatan" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Kegiatan
              </a>

              <a href="/biro/proposal" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Proposal &amp; Laporan
              </a>
              <a href="/biro/rekapitulasi" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Rekapitulasi
              </a>
              <a href="/biro/kelola-profil" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Kelola Profil
              </a>
              <a href="/biro/struktur" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Struktur Kepengurusan
              </a>
            </nav>
          </div>

          <div className="pt-4 border-t border-gray-700/50">
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* AREA KONTEN UTAMA */}
        <main className="flex-1 p-8">
          <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">BEASISWA / BASIS DATA</p>
              <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Data Calon Penerima</h1>
              <p className="text-xs text-gray-500 mt-0.5">Data mahasiswa pendaftar beasiswa, riwayat seleksi, serta pengelolaan data.</p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-white/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/40 shadow-sm">
                <span className="text-xs font-bold text-gray-500">Periode:</span>
                <select
                  value={periode}
                  onChange={(e) => setPeriode(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-gray-800 outline-none cursor-pointer"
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
                  });
                  setActiveModal('tambah');
                }}
                className="px-4 py-2 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
              >
                Tambah Data
              </button>
            </div>
          </div>

          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Cari Nama atau NIM Mahasiswa</label>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nama atau NIM..."
                  className="w-full px-4 py-2 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white/90"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Filter</label>
                <div
                  onClick={() => setIsFilterOpen(true)}
                  className="w-full px-4 py-2 border border-gray-200/80 rounded-xl text-xs flex justify-between items-center cursor-pointer bg-white/90 text-gray-600 hover:border-blue-400 transition"
                >
                  <span className="truncate">
                    {ringkasanFilter.length > 0
                      ? `Filter: ${ringkasanFilter.join(' · ')}`
                      : 'Filter berdasarkan kriteria...'}
                  </span>
                  <span>🔍</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-8">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Daftar mahasiswa</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">Menampilkan data mahasiswa calon penerima beasiswa</p>
              </div>
              <span className="text-xs bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-xl border border-blue-100">
                Total Calon Penerima: {dataTerfilter.length} Mahasiswa
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-gray-50/80 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-3">NIM</th>
                    <th className="p-3">NAMA LENGKAP</th>
                    <th className="p-3 text-center">SEMESTER</th>
                    <th className="p-3">FAKULTAS</th>
                    <th className="p-3">PROGRAM STUDI</th>
                    <th className="p-3">MENDAFTAR BEASISWA</th>
                    <th className="p-3 text-center">KETERANGAN</th>
                    <th className="p-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dataTerfilter.map((item: MahasiswaCalon) => (
                    <tr key={item.id} className="hover:bg-white/60 transition">
                      <td className="p-3 text-gray-600 font-medium">{item.nim}</td>
                      <td className="p-3 font-bold text-gray-900">{item.nama}</td>
                      <td className="p-3 text-center text-gray-600">{item.semester}</td>
                      <td className="p-3 text-gray-600">{item.fakultas}</td>
                      <td className="p-3 text-gray-600">{item.prodi}</td>
                      <td className="p-3 text-gray-600 font-medium">{item.mendaftarBeasiswa}</td>
                      <td className="p-3 text-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-semibold ${
                          item.status === 'Calon Penerima' ? 'bg-amber-100 text-amber-700' :
                          item.status === 'Penerima' ? 'bg-emerald-100 text-emerald-700' :
                          'bg-red-100 text-red-600'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex justify-center items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(item)}
                            className="px-2.5 py-1 text-blue-600 hover:underline font-semibold text-xs cursor-pointer"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs transition cursor-pointer shadow-sm"
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHapus(item)}
                            className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs transition cursor-pointer shadow-sm"
                            title="Hapus"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
              <span>Halaman {currentPage} dari total data</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#133763] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm transition"
                >
                  ◄
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => p + 1)}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#133763] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm transition"
                >
                  ►
                </button>
              </div>
            </div>
          </div>

          <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
              />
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
      </div>

      {/* MODAL DETAIL */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">INFORMASI &amp; RIWAYAT SELEKSI</p>
                <h3 className="text-base font-bold text-[#0B2545] mt-0.5">Detail Calon Penerima Beasiswa</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer"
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
                    : selectedMhs.status === 'Calon Penerima'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                ● {selectedMhs.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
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
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-[10px] font-semibold text-gray-400 uppercase">Periode Pendaftaran</p>
                <p className="font-bold text-gray-800 mt-0.5">{normalisasiPeriode(selectedMhs.periode)}</p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                PENGAJUAN BEASISWA SAAT INI
              </p>
              <div className="p-3.5 border border-blue-100/80 bg-blue-50/40 rounded-xl flex justify-between items-center gap-3">
                <div>
                  <p className="font-bold text-xs text-gray-900">{selectedMhs.mendaftarBeasiswa}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    Periode {normalisasiPeriode(selectedMhs.periode)} · Status:{' '}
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

              {riwayatPenerimaTerkait.length === 0 && riwayatPendaftaranLain.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-[11px] text-gray-400">
                  Belum ada catatan riwayat penerima atau pendaftaran lain untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {riwayatPenerimaTerkait.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{p.beasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Data Penerima · Periode {normalisasiPeriode(p.periode)} · Semester {p.semester}
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 shrink-0">
                        {p.status}
                      </span>
                    </div>
                  ))}

                  {riwayatPendaftaranLain.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{c.mendaftarBeasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Pendaftaran Lain · Periode {normalisasiPeriode(c.periode)} · Semester {c.semester}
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
                className="px-5 py-2 bg-[#1B5299] hover:bg-[#15417a] text-white rounded-lg font-semibold text-xs cursor-pointer transition"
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
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">Tambah Data Calon Penerima</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const periodeDipilih = normalisasiPeriode(formData.periode || periode);
                const itemBaru: MahasiswaCalon = {
                  id: `calon-${Date.now()}`,
                  ...formData,
                  status: 'Calon Penerima',
                  periode: periodeDipilih,
                };
                const updated = [...dataCalonMahasiswa, itemBaru];
                setDataCalonMahasiswa(updated);
                simpanSemuaCalonPenerima(updated);
                sinkronkanKeDataPenerima(itemBaru);
                setActiveModal(null);
              }}
              className="space-y-4 pt-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Lengkap</label>
                  <input type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester</label>
                  <select value={formData.semester} onChange={(e) => setFormData({ ...formData, semester: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => <option key={s} value={s}>Semester {s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                  <select value={formData.fakultas} onChange={(e) => {
                    const fak = e.target.value;
                    setFormData({ ...formData, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' });
                  }} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {Object.keys(prodiMapping).map((f: string) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                  <select value={formData.prodi} onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {availableProdiForm.map((p: string) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Mendaftar Beasiswa</label>
                  <select value={formData.mendaftarBeasiswa} onChange={(e) => setFormData({ ...formData, mendaftarBeasiswa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    <option value="KIP Kuliah">KIP Kuliah</option>
                    <option value="VDMI">VDMI</option>
                    <option value="Kebanksentralan">Kebanksentralan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keterangan</label>
                  <select
                    value="Calon Penerima"
                    disabled
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-gray-100 text-gray-600 cursor-not-allowed"
                  >
                    <option value="Calon Penerima">Calon Penerima</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode</label>
                  <select value={formData.periode} onChange={(e) => setFormData({ ...formData, periode: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {opsiPeriodeTersedia.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        {tahun}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button type="button" onClick={() => setActiveModal(null)} className="px-6 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
                <button type="submit" className="px-6 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">Edit Data Calon Penerima</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const periodeDipilih = normalisasiPeriode(formData.periode || periode);
                const itemDiperbarui: MahasiswaCalon = {
                  ...selectedMhs,
                  ...formData,
                  periode: periodeDipilih,
                };
                const updated = dataCalonMahasiswa.map((m: MahasiswaCalon) =>
                  m.id === selectedMhs.id ? itemDiperbarui : m
                );
                setDataCalonMahasiswa(updated);
                simpanSemuaCalonPenerima(updated);
                sinkronkanKeDataPenerima(itemDiperbarui);
                setActiveModal(null);
              }}
              className="space-y-4 pt-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Lengkap</label>
                  <input type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester</label>
                  <select value={formData.semester} onChange={(e) => setFormData({ ...formData, semester: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => <option key={s} value={s}>Semester {s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                  <select value={formData.fakultas} onChange={(e) => {
                    const fak = e.target.value;
                    setFormData({ ...formData, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' });
                  }} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {Object.keys(prodiMapping).map((f: string) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                  <select value={formData.prodi} onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {availableProdiForm.map((p: string) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Mendaftar Beasiswa</label>
                  <select value={formData.mendaftarBeasiswa} onChange={(e) => setFormData({ ...formData, mendaftarBeasiswa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    <option value="KIP Kuliah">KIP Kuliah</option>
                    <option value="VDMI">VDMI</option>
                    <option value="Kebanksentralan">Kebanksentralan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keterangan</label>
                  <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    <option value="Calon Penerima">Calon Penerima</option>
                    <option value="Penerima">Penerima</option>
                    <option value="Dikeluarkan">Dikeluarkan</option>
                    <option value="Tidak Lulus">Tidak Lulus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode</label>
                  <select value={formData.periode} onChange={(e) => setFormData({ ...formData, periode: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none bg-white cursor-pointer">
                    {opsiPeriodeTersedia.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        {tahun}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button type="button" onClick={() => setActiveModal(null)} className="px-6 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
                <button type="submit" className="px-6 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center">
            <div className="my-4 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center text-red-500 text-3xl font-extrabold border-4 border-red-200">!</div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data calon penerima ini?</h4>
            <p className="text-[11px] text-gray-400 mb-4">{selectedMhs.nama} ({selectedMhs.nim})</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setActiveModal(null)} className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
              <button
                type="button"
                onClick={() => {
                  const updated = dataCalonMahasiswa.filter((m: MahasiswaCalon) => m.id !== selectedMhs.id);
                  setDataCalonMahasiswa(updated);
                  simpanSemuaCalonPenerima(updated);
                  setActiveModal(null);
                }}
                className="py-2.5 bg-red-600 text-white text-xs font-semibold rounded-xl cursor-pointer"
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
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Data Calon Penerima</h3>
                <p className="text-[11px] text-gray-400">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer"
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Beasiswa</option>
                  <option value="KIP Kuliah">KIP Kuliah</option>
                  <option value="VDMI">VDMI</option>
                  <option value="Kebanksentralan">Kebanksentralan</option>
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Fakultas</option>
                  {Object.keys(prodiMapping).map((f: string) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                <select
                  value={filterState.prodi}
                  onChange={(e) => {
                    setFilterState({ ...filterState, prodi: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Program Studi</option>
                  {availableProdi.map((p: string) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keterangan</label>
                <select
                  value={filterState.statusMahasiswa}
                  onChange={(e) => {
                    setFilterState({ ...filterState, statusMahasiswa: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="Calon Penerima">Calon Penerima</option>
                  <option value="Penerima">Penerima</option>
                  <option value="Dikeluarkan">Dikeluarkan</option>
                  <option value="Tidak Lulus">Tidak Lulus</option>
                </select>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleResetFilter}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer transition"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="px-5 py-2 bg-[#1B5299] hover:bg-[#15417a] text-white text-xs font-semibold rounded-xl cursor-pointer transition"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">Biro Kemahasiswaan SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow cursor-pointer transition"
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

export default DataCalonPenerima;