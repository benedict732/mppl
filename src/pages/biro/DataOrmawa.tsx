import React, { useEffect, useState } from 'react';
import {
  EVENT_ANGGOTA_UPDATED,
  type AnggotaOrmawaItem,
} from '../../utils/anggotaStorage';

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

export const DataAnggotaOrmawa: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [periode, setPeriode] = useState('2026/2027');
  const [selectedOrmawaTab, setSelectedOrmawaTab] = useState<string>('Semua');

  const [activeModal, setActiveModal] = useState<'tambah' | 'edit' | 'filter' | 'hapus' | null>(null);
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaOrmawa | null>(null);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    nama: '',
    nim: '',
    semester: '1',
    fakultas: 'TEKNIK',
    prodi: 'Informatika',
    ormawa: 'BEM',
    statusKeanggotaan: 'AKTIF',
    jabatan: 'Anggota',
    periode: '2026/2027',
  });

  const [filterState, setFilterState] = useState(filterKosong);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const [dataAnggota, setDataAnggota] = useState<AnggotaOrmawa[]>(() =>
    muatDataAnggotaAsli()
  );

  useEffect(() => {
    const muatAnggota = () => setDataAnggota(muatDataAnggotaAsli());
    muatAnggota();
    window.addEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
    window.addEventListener('storage', muatAnggota);
    return () => {
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, muatAnggota);
      window.removeEventListener('storage', muatAnggota);
    };
  }, []);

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
      periode: item.periode || periode,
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
      periode: formData.periode || periode,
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
      periode: formData.periode || periode,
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
    : semuaProdiTersedia;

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
    const matchPeriode = (item.periode || '2026/2027') === periode;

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

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">

      {/* SIDEBAR KIRI (TETAP / STILL) */}
      <aside className="w-64 h-full bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 overflow-hidden">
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
                className="w-full flex items-center justify-between px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg text-left transition cursor-pointer"
              >
                <span>Data Beasiswa</span>
                <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
              </button>

              {isBeasiswaOpen && (
                <div className="ml-5 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                  <a href="/biro/beasiswa/penerima" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                    Data Penerima
                  </a>
                  <a href="/biro/beasiswa/calon" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                    Data Calon Penerima
                  </a>
                </div>
              )}
            </div>

            <a href="/biro/ormawa" className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition">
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
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">ORMAWA / ANGGOTA</p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Data Anggota Ormawa</h1>
            <p className="text-xs text-gray-500 mt-0.5">Kelola anggota, jabatan, struktur, dan riwayat kepengurusan tiap ormawa.</p>
          </div>

          <div>
            <button
              type="button"
              onClick={handleOpenTambah}
              className="px-4 py-2.5 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
            >
              Tambah Anggota
            </button>
          </div>
        </div>

        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Cari Anggota</label>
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

        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6 bg-white/50 backdrop-blur-sm p-4 rounded-xl border border-gray-200/60 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600">Periode:</span>
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              className="bg-white px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 outline-none cursor-pointer shadow-sm"
            >
              <option value="2026/2027">2026/2027</option>
              <option value="2025/2026">2025/2026</option>
              <option value="2024/2025">2024/2025</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600">Ormawa:</span>
            <select
              value={selectedOrmawaTab}
              onChange={(e) => setSelectedOrmawaTab(e.target.value)}
              className="bg-white px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-blue-700 outline-none cursor-pointer shadow-sm"
            >
              <option value="Semua">Semua Ormawa</option>
              <option value="MPM">MPM</option>
              <option value="BPM">BPM</option>
              <option value="BEM">BEM</option>
            </select>
          </div>
        </div>

        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Anggota</h3>
            </div>
            <span className="text-xs bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-xl border border-blue-100">
              Total Anggota: {filteredAnggota.length} Mahasiswa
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
                  <th className="p-3">ORMAWA</th>
                  <th className="p-3">JABATAN</th>
                  <th className="p-3">STATUS KEANGGOTAAN</th>
                  <th className="p-3 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAnggota.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-xs text-gray-400">
                      Belum ada data anggota ormawa pada periode ini. Klik <strong>Tambah Anggota</strong> untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  filteredAnggota.map((item) => (
                    <tr key={item.id} className="hover:bg-white/60 transition">
                      <td className="p-3 text-gray-600 font-medium">{item.nim}</td>
                      <td className="p-3 font-bold text-gray-900">{item.nama}</td>
                      <td className="p-3 text-center text-gray-600">{item.semester}</td>
                      <td className="p-3 text-gray-600">{item.fakultas}</td>
                      <td className="p-3 text-gray-600">{item.prodi}</td>
                      <td className="p-3 font-semibold text-gray-800">{item.ormawa}</td>
                      <td className="p-3 text-gray-600 font-medium">{item.jabatan}</td>
                      <td className="p-3">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
                          item.statusKeanggotaan === 'AKTIF' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                        }`}>
                          {item.statusKeanggotaan}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs transition inline-flex items-center justify-center cursor-pointer shadow-sm"
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHapus(item)}
                            className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs transition inline-flex items-center justify-center cursor-pointer shadow-sm"
                            title="Hapus"
                          >
                            🗑️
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
            <span>Menampilkan {filteredAnggota.length} data</span>
            <div className="flex items-center gap-2">
              <button type="button" className="w-10 h-10 bg-[#0B1E36] hover:bg-[#133763] text-white rounded-xl flex items-center justify-center cursor-pointer shadow-sm transition" title="Sebelumnya">◄</button>
              <button type="button" className="w-10 h-10 bg-[#0B1E36] hover:bg-[#133763] text-white rounded-xl flex items-center justify-center cursor-pointer shadow-sm transition" title="Selanjutnya">►</button>
            </div>
          </div>
        </div>

        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 mb-24">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Riwayat kepengurusan</h3>
            <p className="text-[11px] text-gray-500">Simpan daftar pengurus dan jabatan per tahun; anggota lama tetap tercatat.</p>
          </div>
          <a href="/biro/struktur" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition cursor-pointer shadow-sm inline-flex items-center gap-2">
            <span>🌿</span>
            <span>Lihat struktur</span>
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

      {activeModal === 'filter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Anggota Ormawa</h3>
                <p className="text-[11px] text-gray-400">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-xs cursor-pointer">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Ormawa</label>
                <select
                  value={filterState.ormawa}
                  onChange={(e) => setFilterState({ ...filterState, ormawa: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Ormawa</option>
                  {['BEM', 'BPM', 'MPM'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                <select
                  value={filterState.fakultas}
                  onChange={(e) => setFilterState({ ...filterState, fakultas: e.target.value, prodi: '' })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Fakultas</option>
                  {Object.keys(prodiMapping).map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                <select
                  value={filterState.prodi}
                  onChange={(e) => setFilterState({ ...filterState, prodi: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Program Studi</option>
                  {availableProdiFilter.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keanggotaan</label>
                <select
                  value={filterState.statusKeanggotaan}
                  onChange={(e) => setFilterState({ ...filterState, statusKeanggotaan: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="AKTIF">AKTIF</option>
                  <option value="TIDAK AKTIF">TIDAK AKTIF</option>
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

      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-blue-600 text-white text-xs rounded-xl font-bold">+</span>
                <h3 className="text-sm font-bold text-gray-900">Tambah Anggota</h3>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={simpanAnggotaBaru} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Mahasiswa</label>
                  <input type="text" placeholder="Masukkan Nama Lengkap" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" placeholder="Masukkan NIM" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester (1-8)</label>
                  <select value={formData.semester} onChange={(e) => setFormData({ ...formData, semester: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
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
                      const selectedFak = normalisasiFakultas(e.target.value);
                      const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                      setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {Object.keys(prodiMapping).map((fak) => (
                      <option key={fak} value={fak}>{fak}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                  <select value={formData.prodi} onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {availableProdiForm.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Ormawa</label>
                  <select value={formData.ormawa} onChange={(e) => setFormData({ ...formData, ormawa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['BEM', 'BPM', 'MPM'].map((orm) => (
                      <option key={orm} value={orm}>{orm}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Jabatan</label>
                  <select value={formData.jabatan} onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator', 'Anggota'].map((jbt) => (
                      <option key={jbt} value={jbt}>{jbt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keanggotaan</label>
                  <select value={formData.statusKeanggotaan} onChange={(e) => setFormData({ ...formData, statusKeanggotaan: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode</label>
                  <select value={formData.periode} onChange={(e) => setFormData({ ...formData, periode: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['2026/2027', '2025/2026', '2024/2025'].map((prd) => (
                      <option key={prd} value={prd}>{prd}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-100 mt-6">
                <button type="submit" className="px-6 py-2 bg-[#1B5299] hover:bg-[#143E75] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'edit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-blue-600 text-white text-xs rounded-xl font-bold">✏️</span>
                <h3 className="text-sm font-bold text-gray-900">Edit Data Anggota Ormawa</h3>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={simpanPerubahanAnggota} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Mahasiswa</label>
                  <input type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input type="text" value={formData.nim} onChange={(e) => setFormData({ ...formData, nim: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white" required />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester (1-8)</label>
                  <select value={formData.semester} onChange={(e) => setFormData({ ...formData, semester: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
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
                      const selectedFak = normalisasiFakultas(e.target.value);
                      const firstProdi = daftarProdiUntukFakultas(selectedFak)[0] || '';
                      setFormData({ ...formData, fakultas: selectedFak, prodi: firstProdi });
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                  >
                    {Object.keys(prodiMapping).map((fak) => (
                      <option key={fak} value={fak}>{fak}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Program Studi</label>
                  <select value={formData.prodi} onChange={(e) => setFormData({ ...formData, prodi: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {availableProdiForm.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Ormawa</label>
                  <select value={formData.ormawa} onChange={(e) => setFormData({ ...formData, ormawa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['BEM', 'BPM', 'MPM'].map((orm) => (
                      <option key={orm} value={orm}>{orm}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Jabatan</label>
                  <select value={formData.jabatan} onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator', 'Anggota'].map((jbt) => (
                      <option key={jbt} value={jbt}>{jbt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keanggotaan</label>
                  <select value={formData.statusKeanggotaan} onChange={(e) => setFormData({ ...formData, statusKeanggotaan: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['AKTIF', 'TIDAK AKTIF'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode</label>
                  <select value={formData.periode} onChange={(e) => setFormData({ ...formData, periode: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                    {['2026/2027', '2025/2026', '2024/2025'].map((prd) => (
                      <option key={prd} value={prd}>{prd}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-100 mt-6">
                <button type="submit" className="px-6 py-2 bg-[#1B5299] hover:bg-[#143E75] text-white text-xs font-semibold rounded-xl cursor-pointer">Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'hapus' && selectedAnggota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center">
            <div className="my-4 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center text-red-500 text-3xl font-extrabold border-4 border-red-200">!</div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data anggota ini?</h4>
            <p className="text-[11px] text-gray-400 mb-4">{selectedAnggota.nama} ({selectedAnggota.nim})</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setActiveModal(null)} className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer">Batal</button>
              <button type="button" onClick={handleHapusAnggota} className="py-2.5 bg-red-600 text-white text-xs font-semibold rounded-xl cursor-pointer">Hapus</button>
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

export default DataAnggotaOrmawa;