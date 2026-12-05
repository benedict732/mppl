import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
import { SidebarAdmin } from './components/SidebarAdmin';
import {
  EVENT_ANGGOTA_UPDATED,
  type AnggotaOrmawaItem,
} from '../../utils/anggotaStorage';
import { endSession } from '../../utils/authStorage';

type AnggotaItem = AnggotaOrmawaItem;

const STORAGE_KEY_ANGGOTA_REAL = 'sibeo_anggota_ormawa_real';
const NIM_DUMMY_ORMAWA = new Set([
  '22041001',
  '23021005',
  '22031012',
  '22041022',
  '23021088',
  '24041015',
  '23011044',
  '24011009',
  '21061003',
]);
const ITEMS_PER_PAGE = 10;

const buatDaftarPeriode = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunTerakhirMinimum = 2030;
  // Tahun akademik dianggap berjalan mulai Agustus; sebelum Agustus masih di tahun akademik tahun sebelumnya
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunTerakhirMinimum, tahunAkademikBerjalan);

  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
};

const bersihkanDummy = (items: AnggotaItem[]): AnggotaItem[] => {
  return items.filter(
    (item) => item && !NIM_DUMMY_ORMAWA.has(String(item.nim || '').trim())
  );
};

const bacaAnggotaReal = (roleFilter?: 'BEM' | 'BPM' | 'MPM'): AnggotaItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ANGGOTA_REAL);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_ANGGOTA_REAL, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const bersih = bersihkanDummy(
      parsed.map((item, idx) => ({
        ...item,
        id: typeof item.id === 'number' ? item.id : Date.now() + idx,
        status: item.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF',
        ormawa: (item.ormawa === 'BPM' || item.ormawa === 'MPM'
          ? item.ormawa
          : 'BEM') as 'BEM' | 'BPM' | 'MPM',
        periode: item.periode || '2026/2027',
      }))
    );

    if (roleFilter) {
      return bersih.filter((item) => item.ormawa === roleFilter);
    }
    return bersih;
  } catch (error) {
    console.error('Gagal membaca data anggota ormawa:', error);
    return [];
  }
};

const simpanAnggotaReal = (items: AnggotaItem[]) => {
  try {
    const bersih = bersihkanDummy(items);
    localStorage.setItem(STORAGE_KEY_ANGGOTA_REAL, JSON.stringify(bersih));
    window.dispatchEvent(new Event(EVENT_ANGGOTA_UPDATED));
  } catch (error) {
    console.error('Gagal menyimpan data anggota ormawa:', error);
  }
};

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

const filterKosong = {
  fakultas: '',
  prodi: '',
  statusKeanggotaan: '',
  periode: '',
};

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

export const DataAnggotaOrmawa: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefix = location.pathname.startsWith('/mpm')
    ? '/mpm'
    : location.pathname.startsWith('/bpm')
    ? '/bpm'
    : location.pathname.startsWith('/bem')
    ? '/bem'
    : '/ormawa';

  const role = location.pathname.startsWith('/bem')
    ? 'BEM'
    : location.pathname.startsWith('/bpm')
    ? 'BPM'
    : location.pathname.startsWith('/mpm')
    ? 'MPM'
    : 'ORMAWA';

  const roleStorage =
    role === 'BEM' || role === 'BPM' || role === 'MPM' ? role : undefined;

  const [daftarAnggota, setDaftarAnggota] = useState<AnggotaItem[]>(() =>
    bacaAnggotaReal(roleStorage)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [periodeFilter, setPeriodeFilter] = useState('Semua');

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'edit' | 'filter' | 'hapus' | null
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
    periode: '2026/2027',
  });

  const [editAnggota, setEditAnggota] = useState<AnggotaItem | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const muatAnggota = () => setDaftarAnggota(bacaAnggotaReal(roleStorage));
    muatAnggota();
    window.addEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
    window.addEventListener('storage', muatAnggota);
    return () => {
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
      window.removeEventListener('storage', muatAnggota);
    };
  }, [roleStorage]);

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
      periode: item.periode || '2026/2027',
    });
    setActiveModal('edit');
  };

  const handleOpenHapus = (item: AnggotaItem) => {
    setSelectedAnggota(item);
    setActiveModal('hapus');
  };

  const handleResetFilter = () => {
    setFilterState(filterKosong);
    setCurrentPage(1);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editAnggota) return;

    if (role !== 'ORMAWA' && editAnggota.ormawa !== role) {
      alert('Anda tidak memiliki akses untuk mengubah anggota organisasi lain.');
      return;
    }

    const semuaData = bacaAnggotaReal();
    const updated = semuaData.map((item) =>
      item.id === editAnggota.id
        ? {
            ...editAnggota,
            nim: editAnggota.nim.trim(),
            nama: editAnggota.nama.trim(),
            semester: Number(editAnggota.semester) || 1,
            periode: editAnggota.periode || '2026/2027',
          }
        : item
    );

    simpanAnggotaReal(updated);
    setDaftarAnggota(bacaAnggotaReal(roleStorage));
    setActiveModal(null);
    setEditAnggota(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const targetOrmawa: 'BEM' | 'BPM' | 'MPM' = roleStorage || 'BEM';
    const nimBersih = newAnggota.nim.trim();
    const namaBersih = newAnggota.nama.trim();
    if (!nimBersih || !namaBersih) return;

    const itemBaru: AnggotaItem = {
      id: Date.now(),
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
      periode: newAnggota.periode || '2026/2027',
    };

    const semuaData = bacaAnggotaReal();
    simpanAnggotaReal([...semuaData, itemBaru]);
    setDaftarAnggota(bacaAnggotaReal(roleStorage));
    setActiveModal(null);

    setNewAnggota({
      nama: '',
      nim: '',
      semester: '1',
      fakultas: '',
      prodi: '',
      jabatan: 'Anggota',
      statusKeanggotaan: 'Aktif',
      periode: '2026/2027',
    });
  };

  const handleHapusAnggota = () => {
    if (!selectedAnggota) return;
    const semuaData = bacaAnggotaReal();
    const updated = semuaData.filter((item) => item.id !== selectedAnggota.id);
    simpanAnggotaReal(updated);
    setDaftarAnggota(bacaAnggotaReal(roleStorage));
    setActiveModal(null);
    setSelectedAnggota(null);
  };

  const opsiPeriodeTersedia = useMemo(() => {
    const dasar = buatDaftarPeriode();
    const dariData = daftarAnggota.map((item) => item.periode).filter(Boolean);
    const dariForm = [newAnggota.periode, editAnggota?.periode].filter(Boolean) as string[];
    return Array.from(new Set([...dasar, ...dariData, ...dariForm])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [daftarAnggota, newAnggota.periode, editAnggota?.periode]);

  const availableProdiFilter = filterState.fakultas
    ? daftarFakultas[filterState.fakultas] || []
    : [];

  const ringkasanFilter = [
    filterState.fakultas,
    filterState.prodi,
    filterState.statusKeanggotaan,
    filterState.periode,
  ].filter(Boolean);

  const filteredData = bersihkanDummy(daftarAnggota).filter((item) => {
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

  const namaOrganisasi = role === 'ORMAWA' ? 'Ormawa' : role;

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

      {/* SIDEBAR KIRI */}
      <SidebarAdmin
        currentMenu={`data-anggota-${role.toLowerCase()}`}
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Tombol Tambah */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              {role} / ANGGOTA
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Data Anggota {namaOrganisasi}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Kelola anggota, jabatan, struktur, dan riwayat kepengurusan {namaOrganisasi}.
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setActiveModal('tambah')}
              className="px-4 py-2.5 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 transition"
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
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                Cari Anggota
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Masukkan nama atau NIM anggota..."
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-xs outline-none bg-gray-50/70 focus:bg-white focus:border-[#1B5299] transition"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">
                Filter
              </label>
              <div
                onClick={() => setActiveModal('filter')}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-xs flex justify-between items-center gap-2 cursor-pointer bg-gray-50/70 hover:bg-gray-100/70 text-gray-600 transition"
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

        {/* Bar Periode Kepengurusan */}
        <div
          style={{ animationDelay: '130ms' }}
          className="animate-card-enter flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-gray-600">Periode:</span>
            <div className="relative">
              <select
                value={periodeFilter}
                onChange={(e) => setPeriodeFilter(e.target.value)}
                className="appearance-none bg-gray-50/70 pl-3.5 pr-8 py-1.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 outline-none cursor-pointer focus:border-[#1B5299]"
              >
                <option value="Semua">Semua Periode</option>
                {opsiPeriodeTersedia.map((prd) => (
                  <option key={prd} value={prd}>
                    {prd}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <span className="text-[11px] text-gray-400">
            Menampilkan anggota pengurus &amp; anggota {namaOrganisasi}
          </span>
        </div>

        {/* Kartu Daftar Anggota */}
        <section
          style={{ animationDelay: '180ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Anggota</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Menampilkan data mahasiswa pengurus &amp; anggota {namaOrganisasi}
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Anggota:{' '}
              <span className="text-[#1B5299]">{filteredData.length} Mahasiswa</span>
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
                  <th className="p-3.5">JABATAN</th>
                  <th className="p-3.5 text-center">STATUS KEANGGOTAAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center">
                      <p className="text-xs font-semibold text-gray-500">
                        Belum ada data anggota
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Klik <strong>Tambah Anggota</strong> untuk menambahkan data pengurus atau anggota baru.
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item) => (
                    <tr key={item.id} className="hover:bg-blue-50/25 transition">
                      <td className="p-3.5 font-mono text-gray-600 font-semibold">
                        {item.nim}
                      </td>
                      <td className="p-3.5 font-bold text-gray-900">{item.nama}</td>
                      <td className="p-3.5 text-center text-gray-600">
                        {item.semester}
                      </td>
                      <td className="p-3.5 text-gray-600">{item.fakultas}</td>
                      <td className="p-3.5 text-gray-600">{item.prodi}</td>
                      <td className="p-3.5 text-gray-700 font-semibold">
                        {item.jabatan}
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
                            item.status === 'AKTIF'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-600'
                          }`}
                        >
                          {item.status}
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

          {/* PAGINATION */}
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
            <p className="text-[11px] text-gray-500">
              Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`${prefix}/struktur`)}
            className="px-4 py-2.5 bg-[#0F294A] hover:bg-[#12365F] text-white text-xs font-semibold rounded-xl border border-white/10 transition-all duration-200 cursor-pointer shadow-sm inline-flex items-center gap-2"
          >
            <Network className="w-3.5 h-3.5 text-amber-300" />
            <span>Lihat Struktur</span>
          </button>
        </div>

        {/* Footer */}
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

      {/* ================= MODAL FILTER (SEPERTI CONTOH BIRO) ================= */}
      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Data Anggota</h3>
                <p className="text-[11px] text-gray-400">
                  Pilih satu atau beberapa kriteria sekaligus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Fakultas
                </label>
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Fakultas</option>
                  {Object.keys(daftarFakultas).map((f) => (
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
                  {availableProdiFilter.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Status Keanggotaan
                </label>
                <select
                  value={filterState.statusKeanggotaan}
                  onChange={(e) => {
                    setFilterState({
                      ...filterState,
                      statusKeanggotaan: e.target.value,
                    });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="AKTIF">AKTIF</option>
                  <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Periode Kepengurusan
                </label>
                <select
                  value={filterState.periode}
                  onChange={(e) => {
                    setFilterState({ ...filterState, periode: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Periode</option>
                  {opsiPeriodeTersedia.map((prd) => (
                    <option key={prd} value={prd}>
                      {prd}
                    </option>
                  ))}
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
                onClick={() => setActiveModal(null)}
                className="px-5 py-2 bg-[#1B5299] hover:bg-[#15417a] text-white text-xs font-semibold rounded-xl cursor-pointer transition"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH ANGGOTA ================= */}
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
                  <p className="text-[10px] text-gray-500">
                    Lengkapi identitas dan jabatan pengurus {namaOrganisasi}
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

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Nama Mahasiswa *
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    NIM *
                  </label>
                  <input
                    type="text"
                    required
                    value={newAnggota.nim}
                    onChange={(e) =>
                      setNewAnggota({ ...newAnggota, nim: e.target.value })
                    }
                    placeholder="Masukkan NIM"
                    className={inputFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Fakultas *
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Program Studi *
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>
                          {prd}
                        </option>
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

      {/* ================= MODAL EDIT ANGGOTA ================= */}
      {activeModal === 'edit' && editAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Edit Data Anggota {namaOrganisasi}
                  </h3>
                  <p className="text-[10px] text-gray-500">
                    Perbarui data keanggotaan dan jabatan mahasiswa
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

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    NIM
                  </label>
                  <input
                    type="text"
                    required
                    value={editAnggota.nim}
                    onChange={(e) =>
                      setEditAnggota({ ...editAnggota, nim: e.target.value })
                    }
                    className={inputFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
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
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((prd) => (
                        <option key={prd} value={prd}>
                          {prd}
                        </option>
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

      {/* ================= MODAL HAPUS ANGGOTA ================= */}
      {activeModal === 'hapus' && selectedAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">
              Hapus data anggota ini?
            </h4>
            <p className="text-[11px] text-gray-500 mb-5">
              {selectedAnggota.nama} ({selectedAnggota.nim})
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
                onClick={handleHapusAnggota}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">{role} SI-BEO</span>?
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

export default DataAnggotaOrmawa;