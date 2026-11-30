import React, { useEffect, useState } from 'react';
import { upsertPenerimaBeasiswa, hapusPenerimaBeasiswaBerdasarkanIdentitas, ambilSemuaPenerimaBeasiswa, EVENT_PENERIMA_UPDATED, type StatusPenerimaBeasiswa } from '../../../utils/penerimaBeasiswaStorage';

interface Mahasiswa {
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  keterangan: string; // Penerima, Calon Penerima, Mantan Penerima, Tidak Lulus, Dikeluarkan
  beasiswa: string;
  status: string; // Penerima, Calon Penerima, Tidak Lulus
  periode: string;
}

// Pemetaan Prodi berdasarkan Fakultas
const prodiMapping: Record<string, string[]> = {
  'TEKNIK': ['Informatika', 'Elektro', 'Sipil', 'Industri'],
  'FEB': ['Manajemen', 'Akuntansi'],
  'HUKUM': ['Ilmu Hukum'],
  'PGSD': ['Ilmu Pendidikan'],
  'KEPERAWATAN': ['Keperawatan'],
  'KEDOKTERAN': ['Kedokteran'],
  'PARIWISATA': ['Pariwisata'],
  'AGRIBISNIS': ['Agribisnis']
};

export const KelolaDataMahasiswa: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [periode, setPeriode] = useState('2026');
  const [currentPage, setCurrentPage] = useState(1);

  // State Modal Popup
  const [activeModal, setActiveModal] = useState<'tambah' | 'edit' | 'hapus' | 'filter' | null>(null);
  const [selectedMahasiswa, setSelectedMahasiswa] = useState<Mahasiswa | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    nama: 'Benedictus Siby',
    nim: '22041001',
    semester: '6',
    fakultas: 'TEKNIK',
    prodi: 'Informatika',
    beasiswaAktif: 'KIP Kuliah',
    statusMahasiswa: 'Penerima',
    keterangan: 'Penerima'
  });

  // Filter Chips State
  const [filterState, setFilterState] = useState({
    beasiswa: 'KIP Kuliah',
    fakultas: 'TEKNIK',
    statusMahasiswa: 'Aktif',
    statusPenerimaan: 'Penerima'
  });



  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const [dataMahasiswa, setDataMahasiswa] = useState<Mahasiswa[]>([
    {
      nim: '22041001',
      nama: 'Benedictus Siby',
      semester: 6,
      fakultas: 'TEKNIK',
      prodi: 'Informatika',
      keterangan: 'Penerima',
      beasiswa: 'KIP Kuliah',
      status: 'Penerima',
      periode: '2026'
    },
    {
      nim: '23021005',
      nama: 'Maria Lestari',
      semester: 4,
      fakultas: 'FEB',
      prodi: 'Manajemen',
      keterangan: 'Calon Penerima',
      beasiswa: 'Kebanksentralan',
      status: 'Calon Penerima',
      periode: '2026'
    },
    {
      nim: '23051007',
      nama: 'Daniel Rondonuwu',
      semester: 4,
      fakultas: 'AGRIBISNIS',
      prodi: 'Agroteknologi',
      keterangan: 'Penerima',
      beasiswa: 'VDMI',
      status: 'Penerima',
      periode: '2026'
    }
  ]);

  useEffect(() => {
    const muatPenerimaBersama = () => {
      const penerimaBersama = ambilSemuaPenerimaBeasiswa();
      setDataMahasiswa((sebelumnya) => {
        const dataNonPenerima = sebelumnya.filter((item) =>
          !['Penerima', 'Mantan Penerima', 'Dikeluarkan'].includes(item.keterangan) &&
          !penerimaBersama.some((penerima) => penerima.nim === item.nim && penerima.beasiswa === item.beasiswa && penerima.periode === item.periode)
        );
        const dataPenerima: Mahasiswa[] = penerimaBersama.map((item) => ({
          nim: item.nim,
          nama: item.nama,
          semester: item.semester,
          fakultas: item.fakultas,
          prodi: item.prodi,
          keterangan: item.status,
          beasiswa: item.beasiswa,
          status: item.status,
          periode: item.periode,
        }));
        return [...dataPenerima, ...dataNonPenerima];
      });
    };
    muatPenerimaBersama();
    window.addEventListener(EVENT_PENERIMA_UPDATED, muatPenerimaBersama);
    window.addEventListener('storage', muatPenerimaBersama);
    return () => {
      window.removeEventListener(EVENT_PENERIMA_UPDATED, muatPenerimaBersama);
      window.removeEventListener('storage', muatPenerimaBersama);
    };
  }, []);

  const handleOpenEdit = (mhs: Mahasiswa) => {
    setSelectedMahasiswa(mhs);
    setPeriode(mhs.periode || '2026');
    setFormData({
      nama: mhs.nama,
      nim: mhs.nim,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      beasiswaAktif: mhs.beasiswa,
      statusMahasiswa: mhs.status,
      keterangan: mhs.keterangan
    });
    setActiveModal('edit');
  };

  const handleOpenHapus = (mhs: Mahasiswa) => {
    setSelectedMahasiswa(mhs);
    setActiveModal('hapus');
  };

  const sinkronkanPenerima = (mahasiswa: Mahasiswa, periodeData: string) => {
    const statusPenerima = ['Penerima', 'Mantan Penerima', 'Dikeluarkan'];
    if (statusPenerima.includes(mahasiswa.keterangan)) {
      upsertPenerimaBeasiswa({
        nim: mahasiswa.nim.trim(),
        nama: mahasiswa.nama.trim(),
        semester: Number(mahasiswa.semester) || 1,
        fakultas: mahasiswa.fakultas,
        prodi: mahasiswa.prodi,
        beasiswa: mahasiswa.beasiswa,
        status: mahasiswa.keterangan as StatusPenerimaBeasiswa,
        periode: periodeData,
      });
    } else {
      hapusPenerimaBeasiswaBerdasarkanIdentitas(mahasiswa.nim, mahasiswa.beasiswa, periodeData);
    }
  };

  const simpanMahasiswaBaru = (e: React.FormEvent) => {
    e.preventDefault();
    const baru: Mahasiswa = {
      nim: formData.nim.trim(),
      nama: formData.nama.trim(),
      semester: Number(formData.semester) || 1,
      fakultas: formData.fakultas,
      prodi: formData.prodi,
      keterangan: formData.keterangan,
      beasiswa: formData.beasiswaAktif,
      status: formData.statusMahasiswa,
      periode,
    };
    setDataMahasiswa((sebelumnya) => [baru, ...sebelumnya]);
    sinkronkanPenerima(baru, periode);
    setActiveModal(null);
    alert('Data mahasiswa berhasil ditambahkan.');
  };

  const simpanPerubahanMahasiswa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMahasiswa) return;
    const diperbarui: Mahasiswa = {
      ...selectedMahasiswa,
      nim: formData.nim.trim(),
      nama: formData.nama.trim(),
      semester: Number(formData.semester) || 1,
      fakultas: formData.fakultas,
      prodi: formData.prodi,
      keterangan: formData.keterangan,
      beasiswa: formData.beasiswaAktif,
      status: formData.statusMahasiswa,
      periode,
    };
    setDataMahasiswa((sebelumnya) => sebelumnya.map((item) => item.nim === selectedMahasiswa.nim ? diperbarui : item));
    if (selectedMahasiswa.nim !== diperbarui.nim || selectedMahasiswa.beasiswa !== diperbarui.beasiswa || selectedMahasiswa.periode !== periode) {
      hapusPenerimaBeasiswaBerdasarkanIdentitas(selectedMahasiswa.nim, selectedMahasiswa.beasiswa, selectedMahasiswa.periode);
    }
    sinkronkanPenerima(diperbarui, periode);
    setActiveModal(null);
    alert('Perubahan data mahasiswa berhasil disimpan.');
  };

  const availableProdiForm = prodiMapping[formData.fakultas] || ['Informatika'];
  const dataTerfilter = dataMahasiswa.filter((item) =>
    item.periode === periode &&
    (item.nama.toLowerCase().includes(search.toLowerCase()) || item.nim.includes(search))
  );

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 relative">
      <div className="flex flex-1">
        
        {/* SIDEBAR KIRI */}
        <aside className="w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0">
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
              <a href="/biro/dashboard" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📊</span>
                <span>Dashboard</span>
              </a>

              <div>
                <button
                  onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span>🎓</span>
                    <span>Data Beasiswa</span>
                  </div>
                  <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
                </button>

                {isBeasiswaOpen && (
                  <div className="ml-6 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                    <a href="/biro/beasiswa/penerima" className="block py-1.5 px-2 text-xs text-gray-300 hover:text-white transition">
                      › Data Penerima
                    </a>
                    <a href="/biro/beasiswa/calon" className="block py-1.5 px-2 text-xs text-gray-300 hover:text-white transition">
                      › Data Calon Penerima
                    </a>
                    <a href="/biro/beasiswa/kelola" className="block py-1.5 px-2 text-xs text-blue-300 font-semibold bg-white/10 rounded">
                      › Kelola Data Mahasiswa
                    </a>
                  </div>
                )}
              </div>

              <a href="/biro/ormawa" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>👥</span>
                <span>Data Ormawa</span>
              </a>
              <a href="/biro/pengumuman" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📢</span>
                <span>Pengumuman</span>
              </a>
              <a href="/biro/proposal" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📄</span>
                <span>Proposal & Laporan</span>
              </a>

              <a href="/biro/manajemen-akun" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>👤</span>
                <span>Manajemen Akun</span>
              </a>
              <a href="/biro/kelola-profil" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>✏️</span>
                <span>Kelola Profil</span>
              </a>
              <a href="/biro/struktur" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>🌿</span>
                <span>Struktur Kepengurusan</span>
              </a>
            </nav>
          </div>

          <div className="pt-4 border-t border-gray-700/50">
            <button 
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <span>🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* AREA KONTEN UTAMA */}
        <main className="flex-1 p-8 overflow-y-auto">
          {/* HEADER TUNGGAL YANG RAPI (TIDAK DOUBLE) */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">BEASISWA / BASIS DATA</p>
              <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Kelola Data Mahasiswa</h1>
              <p className="text-xs text-gray-500 mt-0.5">Kelola data mahasiswa penerima, calon penerima, dan riwayat beasiswa.</p>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-white/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/50 shadow-sm">
                <span className="text-xs font-bold text-gray-500">Periode:</span>
                <select
                  value={periode}
                  onChange={(e) => setPeriode(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-gray-800 outline-none cursor-pointer"
                >
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                </select>
              </div>

              {/* TOMBOL TAMBAH DATA TANPA LOGO PLUS */}
              <button
                onClick={() => setActiveModal('tambah')}
                className="px-4 py-2 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
              >
                Tambah Data
              </button>
            </div>
          </div>

          {/* SEARCH & FILTER BAR */}
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Cari nama mahasiswa</label>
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
                  onClick={() => setActiveModal('filter')}
                  className="w-full px-4 py-2 border border-gray-200/80 rounded-xl text-xs flex justify-between items-center cursor-pointer bg-white/90 text-gray-600 hover:border-blue-400 transition"
                >
                  <span>Filter berdasarkan kriteria...</span>
                  <span>🔍</span>
                </div>
              </div>
            </div>
          </div>

          {/* TABEL DAFTAR MAHASISWA */}
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-8">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Daftar mahasiswa</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">Menampilkan seluruh data mahasiswa aktif dan riwayat beasiswa</p>
              </div>
              <span className="text-xs bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-xl border border-blue-100">
                Total Data: {dataTerfilter.length} Mahasiswa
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
                    <th className="p-3">KETERANGAN</th>
                    <th className="p-3">BEASISWA AKTIF</th>
                    <th className="p-3 text-center">STATUS</th>
                    <th className="p-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dataTerfilter.map((item, idx) => (
                    <tr key={idx} className="hover:bg-white/60 transition">
                      <td className="p-3 text-gray-600 font-medium">{item.nim}</td>
                      <td className="p-3 font-bold text-gray-900">{item.nama}</td>
                      <td className="p-3 text-center text-gray-600">{item.semester}</td>
                      <td className="p-3 text-gray-600">{item.fakultas}</td>
                      <td className="p-3 text-gray-600">{item.prodi}</td>
                      <td className="p-3 font-semibold text-blue-600">{item.keterangan}</td>
                      <td className="p-3 text-gray-600 font-medium">{item.beasiswa}</td>
                      <td className="p-3 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
                          item.status === 'Penerima' ? 'bg-emerald-100 text-emerald-700' :
                          item.status === 'Calon Penerima' ? 'bg-amber-100 text-amber-700' :
                          'bg-red-100 text-red-600'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex justify-center items-center gap-1.5">
                          <button 
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs transition cursor-pointer shadow-sm"
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button 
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

            {/* PAGINATION HANYA TOMBOL PANAH KIRI KANAN */}
            <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
              <span>Halaman {currentPage} dari total data</span>
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="w-8 h-8 bg-[#0B1E36] hover:bg-[#133763] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm transition"
                >
                  ◄
                </button>
                <button 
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

      {/* MODAL TAMBAH DATA (DROPDOWN BEASISWA) */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-blue-600 text-white text-xs rounded-lg font-bold">+</span>
                <h3 className="text-sm font-bold text-gray-900">Tambah Data Mahasiswa</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={simpanMahasiswaBaru} className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Lengkap</label>
                  <input type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester (1-8)</label>
                  <select 
                    value={formData.semester} 
                    onChange={(e) => setFormData({ ...formData, semester: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem}>Semester {sem}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                  <select 
                    value={formData.fakultas} 
                    onChange={(e) => {
                      const newFak = e.target.value;
                      const firstProdi = prodiMapping[newFak]?.[0] || '';
                      setFormData({ ...formData, fakultas: newFak, prodi: firstProdi });
                    }} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['TEKNIK', 'HUKUM', 'FEB', 'PGSD', 'KEPERAWATAN', 'KEDOKTERAN', 'PARIWISATA', 'AGRIBISNIS'].map((fak) => (
                      <option key={fak} value={fak}>{fak}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi (Prodi)</label>
                  <select 
                    value={formData.prodi} 
                    onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {availableProdiForm.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
                  <select 
                    value={formData.beasiswaAktif} 
                    onChange={(e) => setFormData({ ...formData, beasiswaAktif: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    <option value="KIP Kuliah">KIP Kuliah</option>
                    <option value="VDMI">VDMI</option>
                    <option value="Kebanksentralan">Kebanksentralan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Mahasiswa</label>
                  <select 
                    value={formData.statusMahasiswa} 
                    onChange={(e) => setFormData({ ...formData, statusMahasiswa: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['Penerima', 'Calon Penerima', 'Tidak Lulus'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Keterangan</label>
                  <select 
                    value={formData.keterangan} 
                    onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['Penerima', 'Calon Penerima', 'Mantan Penerima', 'Tidak Lulus', 'Dikeluarkan'].map((ket) => (
                      <option key={ket} value={ket}>{ket}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button type="button" onClick={() => setActiveModal(null)} className="px-6 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
                <button type="submit" className="px-6 py-2 bg-[#1B5299] hover:bg-[#143E75] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA (DROPDOWN BEASISWA) */}
      {activeModal === 'edit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-blue-600 text-white text-xs rounded-lg font-bold">✏️</span>
                <h3 className="text-sm font-bold text-gray-900">Edit Data Mahasiswa</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={simpanPerubahanMahasiswa} className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Lengkap</label>
                  <input type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester (1-8)</label>
                  <select 
                    value={formData.semester} 
                    onChange={(e) => setFormData({ ...formData, semester: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem}>Semester {sem}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                  <select 
                    value={formData.fakultas} 
                    onChange={(e) => {
                      const newFak = e.target.value;
                      const firstProdi = prodiMapping[newFak]?.[0] || '';
                      setFormData({ ...formData, fakultas: newFak, prodi: firstProdi });
                    }} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['TEKNIK', 'HUKUM', 'FEB', 'PGSD', 'KEPERAWATAN', 'KEDOKTERAN', 'PARIWISATA', 'AGRIBISNIS'].map((fak) => (
                      <option key={fak} value={fak}>{fak}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi (Prodi)</label>
                  <select 
                    value={formData.prodi} 
                    onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {availableProdiForm.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
                  <select 
                    value={formData.beasiswaAktif} 
                    onChange={(e) => setFormData({ ...formData, beasiswaAktif: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    <option value="KIP Kuliah">KIP Kuliah</option>
                    <option value="VDMI">VDMI</option>
                    <option value="Kebanksentralan">Kebanksentralan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Mahasiswa</label>
                  <select 
                    value={formData.statusMahasiswa} 
                    onChange={(e) => setFormData({ ...formData, statusMahasiswa: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['Penerima', 'Calon Penerima', 'Tidak Lulus'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Keterangan</label>
                  <select 
                    value={formData.keterangan} 
                    onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })} 
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {['Penerima', 'Calon Penerima', 'Mantan Penerima', 'Tidak Lulus', 'Dikeluarkan'].map((ket) => (
                      <option key={ket} value={ket}>{ket}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button type="button" onClick={() => setActiveModal(null)} className="px-6 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
                <button type="submit" className="px-6 py-2 bg-[#1B5299] hover:bg-[#143E75] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS DATA */}
      {activeModal === 'hapus' && selectedMahasiswa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 text-center">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <span className="text-red-500 font-bold">🗑️</span>
                <h3 className="text-xs font-bold text-gray-800">Hapus Data Mahasiswa</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer">✕</button>
            </div>

            <div className="my-4 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center text-red-500 text-3xl font-extrabold border-4 border-red-200">
                !
              </div>
            </div>

            <h4 className="text-sm font-bold text-gray-900 mb-1">Apakah Anda yakin ingin menghapus data mahasiswa ini?</h4>
            <p className="text-[11px] text-gray-400 mb-4">Data yang telah dihapus tidak dapat dikembalikan</p>

            <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-left text-xs mb-6 space-y-1">
              <div className="flex"><span className="w-20 text-gray-500 font-medium">Nama</span><span className="font-bold text-gray-800">: {selectedMahasiswa.nama}</span></div>
              <div className="flex"><span className="w-20 text-gray-500 font-medium">NIM</span><span className="font-bold text-gray-800">: {selectedMahasiswa.nim}</span></div>
              <div className="flex"><span className="w-20 text-gray-500 font-medium">Fakultas</span><span className="font-bold text-gray-800">: {selectedMahasiswa.fakultas}</span></div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setActiveModal(null)} className="py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
              <button onClick={() => {
                setDataMahasiswa(dataMahasiswa.filter(m => m.nim !== selectedMahasiswa.nim));
                hapusPenerimaBeasiswaBerdasarkanIdentitas(selectedMahasiswa.nim, selectedMahasiswa.beasiswa, selectedMahasiswa.periode);
                setActiveModal(null);
              }} className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer">Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FILTER */}
      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-gray-100 pb-2">
              <h3 className="text-xs font-bold text-gray-800">Filter Data Mahasiswa</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer">✕</button>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-2">Beasiswa</label>
              <div className="grid grid-cols-3 gap-2">
                {['KIP Kuliah', 'VDMI', 'Kebanksentralan'].map((b) => (
                  <button key={b} onClick={() => setFilterState({ ...filterState, beasiswa: b })} className={`py-2 rounded-xl text-xs font-semibold text-center cursor-pointer transition ${filterState.beasiswa === b ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>{b}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-2">Fakultas</label>
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {['TEKNIK', 'HUKUM', 'FEB', 'PGSD', 'KEPERAWATAN', 'KEDOKTERAN', 'PARIWISATA', 'AGRIBISNIS'].map((f) => (
                  <button key={f} onClick={() => setFilterState({ ...filterState, fakultas: f })} className={`py-2 px-1 rounded-xl text-[10px] font-semibold text-center cursor-pointer transition ${filterState.fakultas === f ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>{f}</button>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-4">
              <button onClick={() => setActiveModal(null)} className="px-5 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer hover:bg-gray-50">Batal</button>
              <button onClick={() => setActiveModal(null)} className="px-5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl cursor-pointer hover:bg-blue-700 shadow-sm">TERAPKAN</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default KelolaDataMahasiswa;