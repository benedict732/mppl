import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import { ambilAnggotaOrmawa, tambahAnggota, perbaruiAnggota, EVENT_ANGGOTA_UPDATED, type AnggotaOrmawaItem } from '../../utils/anggotaStorage';
import { endSession } from '../../utils/authStorage';

type AnggotaItem = AnggotaOrmawaItem;

const daftarFakultas: Record<string, string[]> = {
  'Teknik': [
    'Elektro',
    'Sipil',
    'Industri',
    'Informatika'
  ],
  'Pertanian': [
    'Agribisnis'
  ],
  'Ekonomi dan Bisnis': [
    'Manajemen',
    'Akuntansi'
  ],
  'Hukum': [
    'Ilmu Hukum'
  ],
  'Keperawatan': [
    'Fisioterapi',
    'Ilmu Keperawatan',
    'Profesi Ners'
  ],
  'Pariwisata': [
    'Hospitality dan Pariwisata'
  ],
  'Ilmu Pendidikan': [
    'Pendidikan Guru SD'
  ],
  'Kedokteran': [
    'Kedokteran'
  ]
};

export const DataAnggotaOrmawa: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefix = location.pathname.startsWith('/mpm') ? '/mpm' : location.pathname.startsWith('/bpm') ? '/bpm' : location.pathname.startsWith('/bem') ? '/bem' : '/ormawa';
  const role =
  location.pathname.startsWith('/bem') ? 'BEM' :
  location.pathname.startsWith('/bpm') ? 'BPM' :
  location.pathname.startsWith('/mpm') ? 'MPM' :
  'ORMAWA';
  const roleStorage = role === 'BEM' || role === 'BPM' || role === 'MPM' ? role : undefined;
  const [daftarAnggota, setDaftarAnggota] = useState<AnggotaItem[]>(() => ambilAnggotaOrmawa(roleStorage));

  const [searchQuery, setSearchQuery] = useState('');

  // State Filter Pop-up di Tengah dengan Blur
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedFakultas, setSelectedFakultas] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');

  // State Modal Tambah Anggota
  const [showAddModal, setShowAddModal] = useState(false);

  const [newAnggota, setNewAnggota] = useState({
    nama: '',
    nim: '',
    semester: '',
    fakultas: '',
    prodi: '',
    jabatan: 'Anggota',
    statusKeanggotaan: 'Aktif',
    periode: '2026/2027'
  });

  // State Modal Edit Anggota
  const [showEditModal, setShowEditModal] = useState(false);
  const [editAnggota, setEditAnggota] = useState<AnggotaItem | null>(null);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const muatAnggota = () => setDaftarAnggota(ambilAnggotaOrmawa(roleStorage));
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
  }, [searchQuery, selectedFakultas, selectedStatusFilter]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handleOpenEdit = (item: AnggotaItem) => {
    setEditAnggota(item);
    setShowEditModal(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editAnggota) return;

    if (role !== 'ORMAWA' && editAnggota.ormawa !== role) {
      alert('Anda tidak memiliki akses untuk mengubah anggota organisasi lain.');
      return;
    }

    try {
      perbaruiAnggota(editAnggota);
      setDaftarAnggota(ambilAnggotaOrmawa(roleStorage));
      setShowEditModal(false);
      setEditAnggota(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal memperbarui anggota.');
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!roleStorage) {
      alert('Peran Ormawa tidak dikenali. Silakan masuk kembali.');
      return;
    }
    try {
      tambahAnggota({
        nim: newAnggota.nim.trim(),
        nama: newAnggota.nama.trim(),
        semester: parseInt(newAnggota.semester, 10) || 1,
        status: newAnggota.statusKeanggotaan.toUpperCase() === 'AKTIF' ? 'AKTIF' : 'TIDAK AKTIF',
        fakultas: newAnggota.fakultas,
        prodi: newAnggota.prodi,
        jabatan: newAnggota.jabatan,
        ormawa: roleStorage,
        periode: newAnggota.periode || '2026/2027',
      });
      setDaftarAnggota(ambilAnggotaOrmawa(roleStorage));
      setShowAddModal(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambahkan anggota.');
      return;
    }

    setNewAnggota({
      nama: '',
      nim: '',
      semester: '',
      fakultas: '',
      prodi: '',
      jabatan: 'Anggota',
      statusKeanggotaan: 'Aktif',
      periode: '2026/2027'
    });
  };

  const filteredData = daftarAnggota.filter(item => {
    // Filter berdasarkan organisasi yang sedang login
    const matchesRole = role === 'ORMAWA' || item.ormawa === role;

    // Filter berdasarkan nama
    const matchesSearch =
      item.nama.toLowerCase().includes(searchQuery.toLowerCase());

    // Filter berdasarkan fakultas
    const matchesFakultas =
      !selectedFakultas ||
      item.fakultas === selectedFakultas;

    // Filter berdasarkan status keanggotaan
    const matchesStatus =
      !selectedStatusFilter ||
      item.status === selectedStatusFilter;

    return (
      matchesRole &&
      matchesSearch &&
      matchesFakultas &&
      matchesStatus
    );
  });

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">

      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu={`data-anggota-${role.toLowerCase()}`}
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">

        <div className="flex justify-between items-center mb-6 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">ORMAWA / ANGGOTA</p>
            <h1 className="text-xl font-bold text-gray-900">
              Data Anggota {role === 'ORMAWA' ? 'Ormawa' : role}
            </h1>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white text-xs font-bold rounded-xl shadow transition flex items-center gap-2 cursor-pointer"
          >
            <span>Tambah Anggota</span>
          </button>
        </div>

        {/* Card Box Utama Pencarian & Filter (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6 space-y-4 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Data Anggota Ormawa</h3>
            <p className="text-xs text-gray-500 mt-0.5">Kelola anggota, jabatan, struktur, dan riwayat kepengurusan tiap ormawa.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-7">
              <label className="block text-[11px] font-bold text-gray-700 mb-1">Cari nama anggota</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Masukkan nama anggota..."
                className="w-full px-4 py-2 bg-white/90 border border-gray-200/80 rounded-xl text-xs font-medium text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-gray-700 mb-1">Filter</label>
              <button
                onClick={() => setShowFilterModal(true)}
                className="w-full px-4 py-2 bg-white/90 border border-gray-200/80 rounded-xl text-xs font-medium text-gray-600 text-left flex justify-between items-center hover:bg-white cursor-pointer"
              >
                <span>Organisasi: {role}</span>
                <span>⚙️</span>
              </button>
            </div>

            <div className="md:col-span-2">
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedStatusFilter('');
                  setSelectedFakultas('');
                }}
                className="w-full px-4 py-2 bg-white/90 border border-gray-200/80 hover:bg-white text-gray-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Tabel Daftar Anggota (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6 shrink-0">
          <div className="flex justify-between items-center mb-1">
            <h3 className="text-sm font-bold text-gray-900">
              Daftar Anggota
            </h3>

            <span className="text-xs font-semibold text-[#1B437C] bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-lg">
              Total Anggota: {filteredData.length} Mahasiswa
            </span>
          </div>

          <p className="text-[11px] text-gray-500 mb-4">
            Data dibagi berdasarkan ormawa
          </p>

          <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white/50">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-gray-50/80 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-4">NIM</th>
                  <th className="py-3 px-4">NAMA LENGKAP</th>
                  <th className="py-3 px-4">SEMESTER</th>
                  <th className="py-3 px-4">STATUS KEANGGOTAAN</th>
                  <th className="py-3 px-4">FAKULTAS / PRODI</th>
                  <th className="py-3 px-4">JABATAN</th>
                  <th className="py-3 px-4 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-gray-100">
                {paginatedData.map((item) => (
                  <tr key={item.id} className="hover:bg-white/60 transition">
                    <td className="py-3.5 px-4 font-medium text-gray-800">{item.nim}</td>
                    <td className="py-3.5 px-4 font-bold text-gray-900">{item.nama}</td>
                    <td className="py-3.5 px-4 text-gray-600">{item.semester}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${item.status === 'AKTIF' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">{item.fakultas} / {item.prodi}</td>
                    <td className="py-3.5 px-4 text-blue-600 font-semibold">{item.jabatan}</td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow transition cursor-pointer inline-flex items-center justify-center"
                      >
                        ✏️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PAGINATION HANYA PANAH KIRI KANAN */}
          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
            <span>
              Halaman {currentPage} dari {totalPages || 1}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={`w-8 h-8 bg-[#1B437C] text-white rounded-lg flex items-center justify-center shadow-sm transition ${
                  currentPage === 1
                    ? 'opacity-40 cursor-not-allowed'
                    : 'hover:bg-blue-900 cursor-pointer'
                }`}
              >
                ◄
              </button>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || totalPages === 0}
                className={`w-8 h-8 bg-[#1B437C] text-white rounded-lg flex items-center justify-center shadow-sm transition ${
                  currentPage >= totalPages || totalPages === 0
                    ? 'opacity-40 cursor-not-allowed'
                    : 'hover:bg-blue-900 cursor-pointer'
                }`}
              >
                ►
              </button>
            </div>
          </div>
        </div>

        {/* Riwayat Kepengurusan Box (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-20 flex flex-col sm:flex-row justify-between sm:items-center gap-4 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Riwayat kepengurusan</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.</p>
          </div>
          <button
            onClick={() => navigate(`${prefix}/struktur`)}
            className="px-5 py-2.5 bg-[#1B437C] hover:bg-[#15345F] text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer shrink-0"
          >
            Lihat struktur
          </button>
        </div>

        {/* FOOTER BAWAH (TANPA BLOK KONTAK KAMPUS) */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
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

      {/* ================= MODAL FILTER DI TENGAH DENGAN BLUR ================= */}
      {showFilterModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <span className="text-xs font-bold text-gray-900">Filter Data</span>
              <button onClick={() => setShowFilterModal(false)} className="text-gray-400 font-bold hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div>
              <p className="text-[11px] font-bold text-gray-700 mb-2">Fakultas</p>
              <div className="flex flex-wrap gap-1.5">
              {[
                'SEMUA',
                'Teknik',
                'Pertanian',
                'Ekonomi dan Bisnis',
                'Hukum',
                'Keperawatan',
                'Pariwisata',
                'Ilmu Pendidikan',
                'Kedokteran'
              ].map((fak) => {
                  const isSelected =
                  fak === 'SEMUA'
                    ? selectedFakultas === ''
                    : selectedFakultas === fak;
                  return (
                    <button
                      key={fak}
                      type="button"
                      onClick={() => setSelectedFakultas(fak === 'SEMUA' ? '' : fak)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${isSelected ? 'bg-blue-600 text-white shadow' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {fak}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold text-gray-700 mb-2">Status Keanggotaan</p>
              <div className="flex gap-2">
                {['SEMUA', 'AKTIF', 'TIDAK AKTIF'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedStatusFilter(st === 'SEMUA' ? '' : st)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                      (st === 'SEMUA' ? selectedStatusFilter === '' : selectedStatusFilter === st)
                        ? 'bg-blue-600 text-white shadow'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <button
                onClick={() => {
                  setSelectedStatusFilter('');
                  setSelectedFakultas('');
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                RESET
              </button>

              <button
                onClick={() => setShowFilterModal(false)}
                className="px-5 py-2 bg-[#1B437C] text-white rounded-xl text-xs font-bold hover:bg-blue-900 cursor-pointer"
              >
                TERAPKAN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH ANGGOTA ================= */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-blue-100 text-blue-600 rounded-xl">➕</span>
                <h3 className="text-sm font-bold text-gray-900">Tambah Anggota</h3>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Nama Mahasiswa *</label>
                  <input
                    type="text" required
                    value={newAnggota.nama}
                    onChange={(e) => setNewAnggota({ ...newAnggota, nama: e.target.value })}
                    placeholder="Masukkan Nama Lengkap"
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">NIM *</label>
                  <input
                    type="text" required
                    value={newAnggota.nim}
                    onChange={(e) => setNewAnggota({ ...newAnggota, nim: e.target.value })}
                    placeholder="Masukkan NIM"
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min="1"
                    max="14"
                    value={newAnggota.semester}
                    onChange={(e) => setNewAnggota({ ...newAnggota, semester: e.target.value })}
                    placeholder="Masukkan Semester"
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Fakultas
                  </label>

                  <select
                    value={newAnggota.fakultas}
                    onChange={(e) =>
                      setNewAnggota({
                        ...newAnggota,
                        fakultas: e.target.value,
                        prodi: ''
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                    required
                  >
                    <option value="">Pilih Fakultas</option>

                    {Object.keys(daftarFakultas).map((fakultas) => (
                      <option key={fakultas} value={fakultas}>
                        {fakultas}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Program Studi
                </label>

                <select
                  value={newAnggota.prodi}
                  onChange={(e) =>
                    setNewAnggota({
                      ...newAnggota,
                      prodi: e.target.value
                    })
                  }
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer disabled:opacity-50"
                  disabled={!newAnggota.fakultas}
                  required
                >
                  <option value="">Pilih Program Studi</option>

                  {(daftarFakultas[newAnggota.fakultas] || []).map((prodi) => (
                    <option key={prodi} value={prodi}>
                      {prodi}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Jabatan */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Jabatan
                  </label>
                  <select
                    value={newAnggota.jabatan}
                    onChange={(e) =>
                      setNewAnggota({
                        ...newAnggota,
                        jabatan: e.target.value
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                  >
                    <option>Ketua</option>
                    <option>Sekretaris</option>
                    <option>Bendahara</option>
                    <option>Anggota</option>
                    <option>Koordinator</option>
                  </select>
                </div>

                {/* Status Keanggotaan */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Status Keanggotaan
                  </label>
                  <select
                    value={newAnggota.statusKeanggotaan}
                    onChange={(e) =>
                      setNewAnggota({
                        ...newAnggota,
                        statusKeanggotaan: e.target.value
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Periode Kepengurusan
                </label>
                <input
                  type="text"
                  value={newAnggota.periode}
                  onChange={(e) =>
                    setNewAnggota({
                      ...newAnggota,
                      periode: e.target.value
                    })
                  }
                  placeholder="Contoh: 2026/2027"
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl font-bold shadow cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL EDIT ANGGOTA ================= */}
      {showEditModal && editAnggota && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-blue-600 text-white rounded-xl">✏️</span>
                <h3 className="text-sm font-bold text-gray-900">Edit Data Anggota Ormawa</h3>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Nama Mahasiswa</label>
                  <input
                    type="text" required
                    value={editAnggota.nama}
                    onChange={(e) => setEditAnggota({ ...editAnggota, nama: e.target.value })}
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">NIM</label>
                  <input
                    type="text" required
                    value={editAnggota.nim}
                    onChange={(e) => setEditAnggota({ ...editAnggota, nim: e.target.value })}
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Semester</label>
                  <input
                    type="number" required
                    value={editAnggota.semester}
                    onChange={(e) => setEditAnggota({ ...editAnggota, semester: parseInt(e.target.value) || 1 })}
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Fakultas
                  </label>

                  <select
                    value={editAnggota.fakultas}
                    onChange={(e) =>
                      setEditAnggota({
                        ...editAnggota,
                        fakultas: e.target.value,
                        prodi: ''
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                    required
                  >
                    <option value="">Pilih Fakultas</option>

                    {Object.keys(daftarFakultas).map((fakultas) => (
                      <option key={fakultas} value={fakultas}>
                        {fakultas}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Program Studi
                  </label>

                  <select
                    value={editAnggota.prodi}
                    onChange={(e) =>
                      setEditAnggota({
                        ...editAnggota,
                        prodi: e.target.value
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer disabled:opacity-50"
                    disabled={!editAnggota.fakultas}
                    required
                  >
                    <option value="">Pilih Program Studi</option>

                    {(daftarFakultas[editAnggota.fakultas] || []).map((prodi) => (
                      <option key={prodi} value={prodi}>
                        {prodi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Status Keanggotaan</label>
                  <select
                    value={editAnggota.status}
                    onChange={(e) => setEditAnggota({ ...editAnggota, status: e.target.value as 'AKTIF' | 'TIDAK AKTIF' })}
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                  >
                    <option value="AKTIF">Aktif</option>
                    <option value="TIDAK AKTIF">Tidak Aktif</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Jabatan
                  </label>
                  <select
                    value={editAnggota.jabatan}
                    onChange={(e) =>
                      setEditAnggota({
                        ...editAnggota,
                        jabatan: e.target.value
                      })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none cursor-pointer"
                  >
                    <option value="Ketua">Ketua</option>
                    <option value="Sekretaris">Sekretaris</option>
                    <option value="Bendahara">Bendahara</option>
                    <option value="Anggota">Anggota</option>
                    <option value="Koordinator">Koordinator</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Periode Kepengurusan
                </label>
                <input
                  type="text"
                  value={editAnggota.periode}
                  onChange={(e) =>
                    setEditAnggota({
                      ...editAnggota,
                      periode: e.target.value
                    })
                  }
                  placeholder="Contoh: 2026/2027"
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl font-bold shadow cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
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