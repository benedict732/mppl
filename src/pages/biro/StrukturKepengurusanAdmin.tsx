import React, { useCallback, useEffect, useState } from 'react';

type OrmawaStruktur = 'BEM' | 'BPM' | 'MPM';

interface BaganStrukturItem {
  id: string;
  jabatan: string;
  nama: string;
  deskripsi?: string;
  koordinator?: string;
  badge?: string;
  bisaDihapus?: boolean;
}

type StrukturMap = Record<string, Record<OrmawaStruktur, BaganStrukturItem[]>>;

const OPSI_PERIODE_STRUKTUR = ['2026/2027', '2025/2026', '2024/2025'];
const EVENT_STRUKTUR_UPDATED = 'sibeo:struktur-updated';
const STORAGE_KEY_STRUKTUR = 'sibeo_struktur_kepengurusan_v1';

const templateBawaan = (ormawa: OrmawaStruktur): BaganStrukturItem[] => {
  if (ormawa === 'BPM') {
    return [
      { id: 'pembina', jabatan: 'Pembina BPM', nama: 'Prof. Dr. Pembina BPM', bisaDihapus: false },
      { id: 'ketua', jabatan: 'Ketua BPM', nama: 'Nama Ketua BPM', badge: 'LEADER', bisaDihapus: false },
      { id: 'wakil', jabatan: 'Wakil Ketua BPM', nama: 'Nama Wakil Ketua BPM', bisaDihapus: false },
      { id: 'sekretaris', jabatan: 'Sekretaris BPM', nama: 'Nama Sekretaris BPM', bisaDihapus: false },
      { id: 'bendahara', jabatan: 'Bendahara BPM', nama: 'Nama Bendahara BPM', bisaDihapus: false },
      {
        id: 'div-aspirasi',
        jabatan: 'Komisi Aspirasi',
        nama: 'Komisi Aspirasi',
        deskripsi: 'Menampung dan menyalurkan aspirasi mahasiswa',
        koordinator: 'Nama Koordinator',
        bisaDihapus: true,
      },
    ];
  }

  if (ormawa === 'MPM') {
    return [
      { id: 'pembina', jabatan: 'Pembina MPM', nama: 'Dr. Pembina MPM, M.H.', bisaDihapus: false },
      { id: 'ketua', jabatan: 'Ketua MPM', nama: 'Nama Ketua MPM', badge: 'LEADER', bisaDihapus: false },
      { id: 'wakil', jabatan: 'Wakil Ketua MPM', nama: 'Nama Wakil Ketua MPM', bisaDihapus: false },
      { id: 'sekretaris', jabatan: 'Sekretaris MPM', nama: 'Nama Sekretaris MPM', bisaDihapus: false },
      { id: 'bendahara', jabatan: 'Bendahara MPM', nama: 'Nama Bendahara MPM', bisaDihapus: false },
      {
        id: 'div-komisi-a',
        jabatan: 'Komisi A (Legislasi)',
        nama: 'Komisi A (Legislasi)',
        deskripsi: 'Perancangan dan peninjauan aturan organisasi mahasiswa',
        koordinator: 'Nama Koordinator Komisi A',
        bisaDihapus: true,
      },
      {
        id: 'div-komisi-b',
        jabatan: 'Komisi B (Pengawasan)',
        nama: 'Komisi B (Pengawasan)',
        deskripsi: 'Pengawasan pelaksanaan program kerja dan anggaran',
        koordinator: 'Nama Koordinator Komisi B',
        bisaDihapus: true,
      },
    ];
  }

  return [
    { id: 'pembina', jabatan: 'Pembina Organisasi', nama: 'Dr. Nama Pembina, M.Si.', bisaDihapus: false },
    { id: 'ketua', jabatan: 'Ketua Umum', nama: 'Nama Ketua Umum', badge: 'LEADER', bisaDihapus: false },
    { id: 'wakil', jabatan: 'Wakil Ketua', nama: 'Nama Wakil Ketua', bisaDihapus: false },
    { id: 'sekretaris', jabatan: 'Sekretaris', nama: 'Nama Sekretaris', bisaDihapus: false },
    { id: 'bendahara', jabatan: 'Bendahara', nama: 'Nama Bendahara', bisaDihapus: false },
    {
      id: 'div-psdm',
      jabatan: 'Divisi PSDM',
      nama: 'Divisi PSDM',
      deskripsi: 'Pengembangan sumber daya mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-kominfo',
      jabatan: 'Divisi Kominfo',
      nama: 'Divisi Kominfo',
      deskripsi: 'Komunikasi, informasi, dan media',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-minat-bakat',
      jabatan: 'Divisi Minat & Bakat',
      nama: 'Divisi Minat & Bakat',
      deskripsi: 'Wadah kreativitas dan potensi mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-advokasi',
      jabatan: 'Divisi Advokasi',
      nama: 'Divisi Advokasi',
      deskripsi: 'Aspirasi dan kesejahteraan mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
  ];
};

const bacaMapStruktur = (): StrukturMap => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STRUKTUR);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StrukturMap) : {};
  } catch {
    return {};
  }
};

const tulisMapStruktur = (map: StrukturMap): void => {
  localStorage.setItem(STORAGE_KEY_STRUKTUR, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent(EVENT_STRUKTUR_UPDATED));
};

const ambilStrukturOrmawa = (ormawa: OrmawaStruktur, periode: string): BaganStrukturItem[] => {
  const map = bacaMapStruktur();
  const list = map[periode]?.[ormawa];
  if (Array.isArray(list) && list.length > 0) {
    return list;
  }
  return templateBawaan(ormawa);
};

const simpanStrukturOrmawa = (
  ormawa: OrmawaStruktur,
  periode: string,
  items: BaganStrukturItem[]
): void => {
  const map = bacaMapStruktur();
  const periodeSaatIni: Record<OrmawaStruktur, BaganStrukturItem[]> = map[periode] ?? {
    BEM: templateBawaan('BEM'),
    BPM: templateBawaan('BPM'),
    MPM: templateBawaan('MPM'),
  };

  tulisMapStruktur({
    ...map,
    [periode]: {
      ...periodeSaatIni,
      [ormawa]: items,
    },
  });
};

const getNamaLengkapOrmawa = (ormawa: OrmawaStruktur): string => {
  if (ormawa === 'BEM') return 'Badan Eksekutif Mahasiswa';
  if (ormawa === 'BPM') return 'Badan Perwakilan Mahasiswa';
  return 'Majelis Permusyawaratan Mahasiswa';
};

const hitungEstimasiPengurusAktif = (items: BaganStrukturItem[]): number => {
  const pengurusInti = Math.min(items.length, 5);
  const jumlahDivisi = Math.max(0, items.length - 5);
  return pengurusInti + jumlahDivisi * 4;
};

export const StrukturKepengurusanAdmin: React.FC = () => {
  const [subOrmawa, setSubOrmawa] = useState<OrmawaStruktur>('BEM');
  const [periode, setPeriode] = useState('2026/2027');
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);

  const [daftarBagan, setDaftarBagan] = useState<BaganStrukturItem[]>(() =>
    ambilStrukturOrmawa('BEM', '2026/2027')
  );

  const [editItem, setEditItem] = useState<BaganStrukturItem | null>(null);
  const [formEdit, setFormEdit] = useState({
    jabatan: '',
    nama: '',
    deskripsi: '',
    koordinator: '',
  });

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatStruktur = useCallback(() => {
    setDaftarBagan(ambilStrukturOrmawa(subOrmawa, periode));
  }, [subOrmawa, periode]);

  useEffect(() => {
    muatStruktur();
    window.addEventListener('storage', muatStruktur);
    window.addEventListener(EVENT_STRUKTUR_UPDATED, muatStruktur);
    return () => {
      window.removeEventListener('storage', muatStruktur);
      window.removeEventListener(EVENT_STRUKTUR_UPDATED, muatStruktur);
    };
  }, [muatStruktur]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const bukaEdit = (item: BaganStrukturItem, index: number) => {
    const isDivisi = index >= 5;
    setEditItem(item);
    setFormEdit({
      jabatan: item.jabatan,
      nama: isDivisi ? item.koordinator || item.nama : item.nama,
      deskripsi: item.deskripsi || '',
      koordinator: item.koordinator || '',
    });
  };

  const handleSimpanEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;

    const index = daftarBagan.findIndex((i) => i.id === editItem.id);
    const isDivisi = index >= 5;

    const diperbarui = daftarBagan.map((item) => {
      if (item.id !== editItem.id) return item;
      if (isDivisi) {
        const namaKoord = formEdit.koordinator.trim() || formEdit.nama.trim();
        return {
          ...item,
          jabatan: formEdit.jabatan.trim() || item.jabatan,
          nama: formEdit.jabatan.trim() || item.nama,
          deskripsi: formEdit.deskripsi.trim(),
          koordinator: namaKoord,
        };
      }
      return {
        ...item,
        jabatan: formEdit.jabatan.trim() || item.jabatan,
        nama: formEdit.nama.trim() || item.nama,
      };
    });

    simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
    setDaftarBagan(diperbarui);
    setEditItem(null);
  };

  const pembina = daftarBagan[0];
  const ketua = daftarBagan[1];
  const wakil = daftarBagan[2];
  const sekretaris = daftarBagan[3];
  const bendahara = daftarBagan[4];
  const daftarDivisi = daftarBagan.slice(5);
  const editIndex = editItem ? daftarBagan.findIndex((i) => i.id === editItem.id) : -1;

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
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
            <a
              href="/biro/dashboard"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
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
                  <a
                    href="/biro/beasiswa/penerima"
                    className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition"
                  >
                    Data Penerima
                  </a>
                  <a
                    href="/biro/beasiswa/calon"
                    className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition"
                  >
                    Data Calon Penerima
                  </a>
                </div>
              )}
            </div>

            <a
              href="/biro/ormawa"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Data Ormawa
            </a>
            <a
              href="/biro/pengumuman"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Pengumuman
            </a>
            <a
              href="/biro/agenda-kegiatan"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Kegiatan
            </a>
            <a
              href="/biro/proposal"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Proposal &amp; Laporan
            </a>
            <a
              href="/biro/rekapitulasi"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Rekapitulasi
            </a>
            <a
              href="/biro/kelola-profil"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Kelola Profil
            </a>
            <a
              href="/biro/struktur"
              className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition"
            >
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

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
              PENGELOLAAN / STRUKTUR ORMAWA
            </p>
            <h1 className="text-xl font-bold text-gray-900 mt-0.5">
              STRUKTUR KEPENGURUSAN ORMAWA
            </h1>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-2 border border-gray-200 rounded-xl shadow-sm">
            <span className="text-[11px] font-bold text-gray-500 uppercase">Periode:</span>
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              className="text-xs font-bold text-gray-700 outline-none bg-transparent cursor-pointer"
            >
              {OPSI_PERIODE_STRUKTUR.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-[#1B2A57] text-white p-6 md:p-8 rounded-2xl shadow-lg mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shrink-0">
          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-widest text-blue-300 font-semibold block">
              PANTAU &amp; KELOLA STRUKTUR ORMAWA
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold leading-tight">
              {getNamaLengkapOrmawa(subOrmawa)}
            </h2>
            <p className="text-xs text-blue-100 max-w-lg">
              Data tersinkronisasi dengan pembaruan struktur dari masing-masing Ormawa pada periode terpilih.
            </p>

            <div className="flex flex-wrap gap-2 pt-3">
              {(['BEM', 'BPM', 'MPM'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSubOrmawa(tab)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    subOrmawa === tab
                      ? 'bg-blue-600 text-white shadow'
                      : 'bg-white/10 text-gray-300 hover:bg-white/20'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white/10 px-6 py-4 rounded-xl border border-white/10 text-center shrink-0">
            <p className="text-2xl font-black">
              {hitungEstimasiPengurusAktif(daftarBagan)}
            </p>
            <p className="text-[10px] text-gray-300 uppercase tracking-wider">Pengurus aktif</p>
            <p className="text-[9px] text-blue-200 mt-0.5">T.A. {periode}</p>
          </div>
        </div>

        <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm mb-24 space-y-6 shrink-0">
          <div className="flex justify-between items-center border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Bagan Organisasi ({getNamaLengkapOrmawa(subOrmawa)} · {periode})
              </h3>
              <p className="text-xs text-gray-500">
                Pantau susunan pengurus dan divisi atau lakukan penyesuaian bila diperlukan.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center py-6 bg-slate-50 rounded-xl border border-gray-100 p-6">
            {pembina && (
              <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm w-full max-w-sm flex justify-between items-center">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-500 font-bold shrink-0">
                    👤
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-400 uppercase font-bold">
                      {pembina.jabatan}
                    </p>
                    <p className="text-xs font-bold text-gray-900 truncate">{pembina.nama}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => bukaEdit(pembina, 0)}
                  className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs transition shadow cursor-pointer shrink-0"
                  title="Edit petugas"
                >
                  ✏️
                </button>
              </div>
            )}

            {pembina && ketua && <div className="w-0.5 h-6 bg-blue-300" />}

            {ketua && (
              <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl shadow-sm w-full max-w-sm flex justify-between items-center">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold shrink-0">
                    👤
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] text-gray-400 uppercase font-bold">
                        {ketua.jabatan}
                      </p>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[9px] font-bold rounded">
                        LEADER
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-900 truncate">{ketua.nama}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => bukaEdit(ketua, 1)}
                  className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs transition shadow cursor-pointer shrink-0"
                  title="Edit petugas"
                >
                  ✏️
                </button>
              </div>
            )}

            {ketua && wakil && <div className="w-0.5 h-6 bg-blue-300" />}

            {wakil && (
              <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm w-full max-w-sm flex justify-between items-center">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-500 font-bold shrink-0">
                    👤
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-400 uppercase font-bold">
                      {wakil.jabatan}
                    </p>
                    <p className="text-xs font-bold text-gray-900 truncate">{wakil.nama}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => bukaEdit(wakil, 2)}
                  className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs transition shadow cursor-pointer shrink-0"
                  title="Edit petugas"
                >
                  ✏️
                </button>
              </div>
            )}

            {wakil && (sekretaris || bendahara) && <div className="w-0.5 h-6 bg-blue-300" />}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-xl">
              {sekretaris && (
                <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm flex justify-between items-center">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-bold text-sm shrink-0">
                      📄
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-gray-400 uppercase font-bold">
                        {sekretaris.jabatan}
                      </p>
                      <p className="text-xs font-bold text-gray-900 truncate">
                        {sekretaris.nama}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => bukaEdit(sekretaris, 3)}
                    className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs cursor-pointer shrink-0"
                  >
                    ✏️
                  </button>
                </div>
              )}

              {bendahara && (
                <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm flex justify-between items-center">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 font-bold text-sm shrink-0">
                      💰
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-gray-400 uppercase font-bold">
                        {bendahara.jabatan}
                      </p>
                      <p className="text-xs font-bold text-gray-900 truncate">
                        {bendahara.nama}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => bukaEdit(bendahara, 4)}
                    className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs cursor-pointer shrink-0"
                  >
                    ✏️
                  </button>
                </div>
              )}
            </div>

            {daftarDivisi.length > 0 && <div className="w-0.5 h-6 bg-blue-300" />}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
              {daftarDivisi.map((divisi, idx) => (
                <div
                  key={divisi.id}
                  className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="text-xs font-bold text-gray-900">{divisi.jabatan}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {divisi.deskripsi || 'Bidang / divisi kepengurusan'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => bukaEdit(divisi, idx + 5)}
                      className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] cursor-pointer shrink-0"
                      title="Edit divisi/koordinator"
                    >
                      ✏️
                    </button>
                  </div>
                  <div className="pt-2 border-t border-gray-100">
                    <p className="text-[9px] text-gray-400 uppercase font-semibold">KOORDINATOR</p>
                    <p className="text-xs font-semibold text-blue-600">
                      {divisi.koordinator || 'Nama Koordinator'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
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

      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Edit Struktur ({subOrmawa} · {periode})
              </h3>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimpanEdit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Jabatan / Nama Divisi
                </label>
                <input
                  type="text"
                  value={formEdit.jabatan}
                  onChange={(e) => setFormEdit({ ...formEdit, jabatan: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  required
                />
              </div>

              {editIndex >= 5 ? (
                <>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Nama Koordinator
                    </label>
                    <input
                      type="text"
                      value={formEdit.koordinator}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, koordinator: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={formEdit.deskripsi}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, deskripsi: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Nama Pengurus / Pejabat
                  </label>
                  <input
                    type="text"
                    value={formEdit.nama}
                    onChange={(e) => setFormEdit({ ...formEdit, nama: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    required
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin{' '}
              <strong className="text-gray-800">Biro Kemahasiswaan SI-BEO</strong>?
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

export default StrukturKepengurusanAdmin;