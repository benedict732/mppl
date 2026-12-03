import React, { useCallback, useEffect, useState } from 'react';
import { SidebarBiro } from './components/SidebarBiro';

type JenisStruktur = 'ormawa' | 'biro';
type OrmawaStruktur = 'BEM' | 'BPM' | 'MPM';
type TipeTambahBiro = 'inti' | 'unit';

interface BaganStrukturItem {
  id: string;
  jabatan: string;
  nama: string;
  foto?: string;
  isInti?: boolean;
  deskripsi?: string;
  koordinator?: string;
  badge?: string;
  bisaDihapus?: boolean;
}

type StrukturOrmawaMap = Record<string, Record<OrmawaStruktur, BaganStrukturItem[]>>;
type StrukturBiroMap = Record<string, BaganStrukturItem[]>;

const OPSI_PERIODE_STRUKTUR = ['2026/2027', '2025/2026', '2024/2025'];
const EVENT_STRUKTUR_UPDATED = 'sibeo:struktur-updated';
const STORAGE_KEY_STRUKTUR = 'sibeo_struktur_kepengurusan_v1';
const STORAGE_KEY_STRUKTUR_BIRO = 'sibeo_struktur_biro_v1';
const OPSI_JABATAN_INTI_BIRO = [
  'Kepala Biro Kemahasiswaan',
  'Wakil Kepala Biro',
  'Sekretaris',
  'Bendahara',
];

const templateBawaanOrmawa = (ormawa: OrmawaStruktur): BaganStrukturItem[] => {
  if (ormawa === 'BPM') {
    return [
      { id: 'ketua', jabatan: 'Ketua BPM', nama: 'Nama Ketua BPM', isInti: true, badge: 'LEADER', bisaDihapus: false },
      { id: 'wakil', jabatan: 'Wakil Ketua BPM', nama: 'Nama Wakil Ketua BPM', isInti: true, bisaDihapus: false },
      { id: 'sekretaris', jabatan: 'Sekretaris BPM', nama: 'Nama Sekretaris BPM', isInti: true, bisaDihapus: false },
      { id: 'bendahara', jabatan: 'Bendahara BPM', nama: 'Nama Bendahara BPM', isInti: true, bisaDihapus: false },
      {
        id: 'div-aspirasi',
        jabatan: 'Komisi Aspirasi',
        nama: 'Komisi Aspirasi',
        isInti: false,
        deskripsi: 'Menampung dan menyalurkan aspirasi mahasiswa',
        koordinator: 'Nama Koordinator',
        bisaDihapus: true,
      },
    ];
  }

  if (ormawa === 'MPM') {
    return [
      { id: 'ketua', jabatan: 'Ketua MPM', nama: 'Nama Ketua MPM', isInti: true, badge: 'LEADER', bisaDihapus: false },
      { id: 'wakil', jabatan: 'Wakil Ketua MPM', nama: 'Nama Wakil Ketua MPM', isInti: true, bisaDihapus: false },
      { id: 'sekretaris', jabatan: 'Sekretaris MPM', nama: 'Nama Sekretaris MPM', isInti: true, bisaDihapus: false },
      { id: 'bendahara', jabatan: 'Bendahara MPM', nama: 'Nama Bendahara MPM', isInti: true, bisaDihapus: false },
      {
        id: 'div-komisi-a',
        jabatan: 'Komisi A (Legislasi)',
        nama: 'Komisi A (Legislasi)',
        isInti: false,
        deskripsi: 'Perancangan dan peninjauan aturan organisasi mahasiswa',
        koordinator: 'Nama Koordinator Komisi A',
        bisaDihapus: true,
      },
      {
        id: 'div-komisi-b',
        jabatan: 'Komisi B (Pengawasan)',
        nama: 'Komisi B (Pengawasan)',
        isInti: false,
        deskripsi: 'Pengawasan pelaksanaan program kerja dan anggaran',
        koordinator: 'Nama Koordinator Komisi B',
        bisaDihapus: true,
      },
    ];
  }

  return [
    { id: 'ketua', jabatan: 'Ketua Umum', nama: 'Nama Ketua Umum', isInti: true, badge: 'LEADER', bisaDihapus: false },
    { id: 'wakil', jabatan: 'Wakil Ketua', nama: 'Nama Wakil Ketua', isInti: true, bisaDihapus: false },
    { id: 'sekretaris', jabatan: 'Sekretaris', nama: 'Nama Sekretaris', isInti: true, bisaDihapus: false },
    { id: 'bendahara', jabatan: 'Bendahara', nama: 'Nama Bendahara', isInti: true, bisaDihapus: false },
    {
      id: 'div-psdm',
      jabatan: 'Divisi PSDM',
      nama: 'Divisi PSDM',
      isInti: false,
      deskripsi: 'Pengembangan sumber daya mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-kominfo',
      jabatan: 'Divisi Kominfo',
      nama: 'Divisi Kominfo',
      isInti: false,
      deskripsi: 'Komunikasi, informasi, dan media',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-minat-bakat',
      jabatan: 'Divisi Minat & Bakat',
      nama: 'Divisi Minat & Bakat',
      isInti: false,
      deskripsi: 'Wadah kreativitas dan potensi mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
    {
      id: 'div-advokasi',
      jabatan: 'Divisi Advokasi',
      nama: 'Divisi Advokasi',
      isInti: false,
      deskripsi: 'Aspirasi dan kesejahteraan mahasiswa',
      koordinator: 'Nama Koordinator',
      bisaDihapus: true,
    },
  ];
};

const templateBawaanBiro = (): BaganStrukturItem[] => [
  {
    id: 'ketua',
    jabatan: 'Kepala Biro Kemahasiswaan',
    nama: 'Nama Kepala Biro',
    isInti: true,
    badge: 'LEADER',
    bisaDihapus: true,
  },
  {
    id: 'wakil',
    jabatan: 'Wakil Kepala Biro',
    nama: 'Nama Wakil Kepala Biro',
    isInti: true,
    bisaDihapus: true,
  },
  {
    id: 'sekretaris',
    jabatan: 'Sekretaris',
    nama: 'Nama Sekretaris Biro',
    isInti: true,
    bisaDihapus: true,
  },
  {
    id: 'bendahara',
    jabatan: 'Bendahara',
    nama: 'Nama Penanggung Jawab',
    isInti: true,
    bisaDihapus: true,
  },
  {
    id: 'unit-beasiswa',
    jabatan: 'Unit Layanan Beasiswa',
    nama: 'Layanan Beasiswa',
    isInti: false,
    deskripsi: 'Pengelolaan administrasi, seleksi, dan pendataan beasiswa',
    koordinator: 'Nama Staf / Koordinator',
    bisaDihapus: true,
  },
  {
    id: 'unit-ormawa',
    jabatan: 'Unit Pembinaan Ormawa',
    nama: 'Pembinaan Ormawa',
    isInti: false,
    deskripsi: 'Pendampingan kegiatan, proposal, dan laporan Ormawa',
    koordinator: 'Nama Staf / Koordinator',
    bisaDihapus: true,
  },
];

const bacaMapStrukturOrmawa = (): StrukturOrmawaMap => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STRUKTUR);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StrukturOrmawaMap) : {};
  } catch {
    return {};
  }
};

const tulisMapStrukturOrmawa = (map: StrukturOrmawaMap): void => {
  localStorage.setItem(STORAGE_KEY_STRUKTUR, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent(EVENT_STRUKTUR_UPDATED));
};

const bacaMapStrukturBiro = (): StrukturBiroMap => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STRUKTUR_BIRO);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StrukturBiroMap) : {};
  } catch {
    return {};
  }
};

const tulisMapStrukturBiro = (map: StrukturBiroMap): void => {
  localStorage.setItem(STORAGE_KEY_STRUKTUR_BIRO, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent(EVENT_STRUKTUR_UPDATED));
};

const ambilStrukturOrmawa = (ormawa: OrmawaStruktur, periode: string): BaganStrukturItem[] => {
  const map = bacaMapStrukturOrmawa();
  const list = map[periode]?.[ormawa];
  if (Array.isArray(list) && list.length > 0) {
    return list;
  }
  return templateBawaanOrmawa(ormawa);
};

const ambilStrukturBiro = (periode: string): BaganStrukturItem[] => {
  const map = bacaMapStrukturBiro();
  const list = map[periode];
  if (Array.isArray(list)) {
    return list;
  }
  return templateBawaanBiro();
};

const simpanStrukturOrmawa = (
  ormawa: OrmawaStruktur,
  periode: string,
  items: BaganStrukturItem[]
): void => {
  const map = bacaMapStrukturOrmawa();
  const periodeSaatIni: Record<OrmawaStruktur, BaganStrukturItem[]> = map[periode] ?? {
    BEM: templateBawaanOrmawa('BEM'),
    BPM: templateBawaanOrmawa('BPM'),
    MPM: templateBawaanOrmawa('MPM'),
  };

  tulisMapStrukturOrmawa({
    ...map,
    [periode]: {
      ...periodeSaatIni,
      [ormawa]: items,
    },
  });
};

const simpanStrukturBiro = (periode: string, items: BaganStrukturItem[]): void => {
  const map = bacaMapStrukturBiro();
  tulisMapStrukturBiro({
    ...map,
    [periode]: items,
  });
};

const getNamaLengkapOrmawa = (ormawa: OrmawaStruktur): string => {
  if (ormawa === 'BEM') return 'Badan Eksekutif Mahasiswa';
  if (ormawa === 'BPM') return 'Badan Perwakilan Mahasiswa';
  return 'Majelis Permusyawaratan Mahasiswa';
};

const hitungEstimasiPengurusAktif = (
  items: BaganStrukturItem[],
  jenis: JenisStruktur
): number => {
  if (jenis === 'biro') {
    return items.length;
  }
  const pengurusInti = Math.min(items.length, 4);
  const jumlahDivisi = Math.max(0, items.length - 4);
  return pengurusInti + jumlahDivisi * 4;
};

const isItemPengurusInti = (item: BaganStrukturItem, index: number): boolean => {
  if (typeof item.isInti === 'boolean') return item.isInti;
  return index < 4;
};

const normalisasiJabatanInti = (jabatan: string): string => {
  const bersih = jabatan.trim().toLowerCase();
  if (bersih === 'kepala biro kemahasiswaan' || bersih === 'kepala biro') {
    return 'Kepala Biro Kemahasiswaan';
  }
  if (bersih === 'wakil kepala biro' || bersih === 'wakil kepala') {
    return 'Wakil Kepala Biro';
  }
  if (bersih === 'sekretaris' || bersih === 'sekretaris biro' || bersih === 'sekretearis') {
    return 'Sekretaris';
  }
  if (bersih === 'bendahara' || bersih === 'koordinator administrasi & keuangan') {
    return 'Bendahara';
  }
  return jabatan.trim();
};

const getPrioritasJabatanInti = (jabatan: string): number => {
  const norm = normalisasiJabatanInti(jabatan);
  const idx = OPSI_JABATAN_INTI_BIRO.indexOf(norm);
  return idx === -1 ? OPSI_JABATAN_INTI_BIRO.length : idx;
};

const urutkanStrukturBiro = (items: BaganStrukturItem[]): BaganStrukturItem[] => {
  const inti = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => isItemPengurusInti(item, idx))
    .sort((a, b) => {
      const pa = getPrioritasJabatanInti(a.item.jabatan);
      const pb = getPrioritasJabatanInti(b.item.jabatan);
      if (pa !== pb) return pa - pb;
      return a.idx - b.idx;
    })
    .map(({ item }) => item);

  const nonInti = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => !isItemPengurusInti(item, idx))
    .map(({ item }) => item);

  return [...inti, ...nonInti];
};

const getInisialInti = (jabatan: string, index: number): string => {
  if (index === 0) return 'KT';
  if (index === 1) return 'WK';
  if (index === 2) return 'SK';
  if (index === 3) return 'BD';
  const huruf = jabatan
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((kata) => kata[0]?.toUpperCase() || '')
    .join('');
  return huruf || 'IN';
};

export const StrukturKepengurusanAdmin: React.FC = () => {
  const [jenisStruktur, setJenisStruktur] = useState<JenisStruktur>('biro');
  const [subOrmawa, setSubOrmawa] = useState<OrmawaStruktur>('BEM');
  const [periode, setPeriode] = useState('2026/2027');

  const [daftarBagan, setDaftarBagan] = useState<BaganStrukturItem[]>(() =>
    ambilStrukturBiro('2026/2027')
  );

  const [editItem, setEditItem] = useState<{ item: BaganStrukturItem; isInti: boolean } | null>(null);
  const [formEdit, setFormEdit] = useState({
    jabatan: '',
    nama: '',
    foto: '',
    deskripsi: '',
    koordinator: '',
  });

  const [bukaTambahBiro, setBukaTambahBiro] = useState(false);
  const [tipeTambahBiro, setTipeTambahBiro] = useState<TipeTambahBiro>('inti');
  const [formTambahBiro, setFormTambahBiro] = useState({
    jabatan: '',
    nama: '',
    foto: '',
    koordinator: '',
    deskripsi: '',
  });

  const muatStruktur = useCallback(() => {
    if (jenisStruktur === 'biro') {
      setDaftarBagan(ambilStrukturBiro(periode));
    } else {
      setDaftarBagan(ambilStrukturOrmawa(subOrmawa, periode));
    }
  }, [jenisStruktur, subOrmawa, periode]);

  useEffect(() => {
    muatStruktur();
    window.addEventListener('storage', muatStruktur);
    window.addEventListener(EVENT_STRUKTUR_UPDATED, muatStruktur);
    return () => {
      window.removeEventListener('storage', muatStruktur);
      window.removeEventListener(EVENT_STRUKTUR_UPDATED, muatStruktur);
    };
  }, [muatStruktur]);

  const gantiJenisStruktur = (nextJenis: JenisStruktur) => {
    setJenisStruktur(nextJenis);
    setBukaTambahBiro(false);
  };

  const toggleFormTambahBiro = () => {
    setBukaTambahBiro((prev) => {
      const next = !prev;
      if (next) {
        setTipeTambahBiro('inti');
        setFormTambahBiro((f) => ({ ...f, jabatan: '' }));
      }
      return next;
    });
  };

  const bacaFileFoto = (
    file: File | undefined,
    onLoaded: (base64: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const bukaEdit = (item: BaganStrukturItem, isInti: boolean) => {
    if (!isBiro) return;
    setEditItem({ item, isInti });
    setFormEdit({
      jabatan: item.jabatan,
      nama: isInti ? item.nama : item.koordinator || item.nama,
      foto: item.foto || '',
      deskripsi: item.deskripsi || '',
      koordinator: item.koordinator || '',
    });
  };

  const handleSimpanEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem || !isBiro) return;

    const diperbarui = daftarBagan.map((item) => {
      if (item.id !== editItem.item.id) return item;
      if (!editItem.isInti) {
        const namaKoord = formEdit.koordinator.trim() || formEdit.nama.trim();
        return {
          ...item,
          jabatan: formEdit.jabatan.trim() || item.jabatan,
          nama: formEdit.jabatan.trim() || item.nama,
          isInti: false,
          deskripsi: formEdit.deskripsi.trim(),
          koordinator: namaKoord,
        };
      }
      return {
        ...item,
        jabatan: formEdit.jabatan.trim() || item.jabatan,
        nama: formEdit.nama.trim() || item.nama,
        isInti: true,
        foto: formEdit.foto || undefined,
      };
    });

    const terurut = urutkanStrukturBiro(diperbarui);
    simpanStrukturBiro(periode, terurut);
    setDaftarBagan(terurut);
    setEditItem(null);
  };

  const jabatanIntiTerpilih = new Set(
    daftarBagan
      .filter((item, idx) => isItemPengurusInti(item, idx))
      .map((item) => normalisasiJabatanInti(item.jabatan))
  );
  const jabatanSudahDipilih =
    tipeTambahBiro === 'inti' &&
    formTambahBiro.jabatan.trim() !== '' &&
    jabatanIntiTerpilih.has(normalisasiJabatanInti(formTambahBiro.jabatan));

  const handleTambahUnitBiro = (e: React.FormEvent) => {
    e.preventDefault();
    if (jenisStruktur !== 'biro') return;

    const jabatanBersih = formTambahBiro.jabatan.trim();

    if (tipeTambahBiro === 'inti') {
      const namaPengurusBersih = formTambahBiro.nama.trim();
      if (!jabatanBersih || !namaPengurusBersih || jabatanSudahDipilih) return;

      const itemIntiBaru: BaganStrukturItem = {
        id: `inti-biro-${Date.now()}`,
        jabatan: normalisasiJabatanInti(jabatanBersih),
        nama: namaPengurusBersih,
        isInti: true,
        foto: formTambahBiro.foto || undefined,
        bisaDihapus: true,
      };

      const diperbarui = urutkanStrukturBiro([...daftarBagan, itemIntiBaru]);
      simpanStrukturBiro(periode, diperbarui);
      setDaftarBagan(diperbarui);
      setFormTambahBiro({ jabatan: '', nama: '', foto: '', koordinator: '', deskripsi: '' });
      setBukaTambahBiro(false);
      return;
    }

    const koordinatorBersih = formTambahBiro.koordinator.trim();
    const deskripsiBersih = formTambahBiro.deskripsi.trim();
    if (!jabatanBersih || !koordinatorBersih) return;

    const itemBaru: BaganStrukturItem = {
      id: `unit-biro-${Date.now()}`,
      jabatan: jabatanBersih,
      nama: jabatanBersih,
      isInti: false,
      deskripsi: deskripsiBersih || 'Unit / jajaran Biro Kemahasiswaan',
      koordinator: koordinatorBersih,
      bisaDihapus: true,
    };

    const diperbarui = urutkanStrukturBiro([...daftarBagan, itemBaru]);
    simpanStrukturBiro(periode, diperbarui);
    setDaftarBagan(diperbarui);
    setFormTambahBiro({ jabatan: '', nama: '', foto: '', koordinator: '', deskripsi: '' });
    setBukaTambahBiro(false);
  };

  const handleHapusItemBiro = (targetId: string) => {
    if (jenisStruktur !== 'biro') return;
    const diperbarui = daftarBagan.filter((item) => item.id !== targetId);
    simpanStrukturBiro(periode, diperbarui);
    setDaftarBagan(diperbarui);
    if (editItem?.item.id === targetId) {
      setEditItem(null);
    }
  };

  const judulEntitas =
    jenisStruktur === 'biro'
      ? 'Biro Kemahasiswaan'
      : getNamaLengkapOrmawa(subOrmawa);

  const labelModalEdit =
    jenisStruktur === 'biro'
      ? `Biro Kemahasiswaan · ${periode}`
      : `${subOrmawa} · ${periode}`;

  const switchKey = `${jenisStruktur}-${subOrmawa}-${periode}`;

  const isBiro = jenisStruktur === 'biro';
  const daftarInti = daftarBagan.filter((item, idx) => isItemPengurusInti(item, idx));
  const daftarDivisi = daftarBagan.filter((item, idx) => !isItemPengurusInti(item, idx));
  const ketua = daftarInti[0];
  const wakil = daftarInti[1];
  const intiTambahan = daftarInti.slice(2);
  const editIsDivisi = editItem ? !editItem.isInti : false;

  const renderCardInti = (
    item: BaganStrukturItem,
    index: number,
    extraClassName = ''
  ) => (
    <div
      key={item.id}
      className={`group bg-white border border-gray-200/80 hover:border-blue-200/90 hover:ring-4 hover:ring-blue-100/60 px-4 py-3.5 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-sm flex justify-between items-center gap-3 transition-all ${extraClassName}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {item.foto ? (
          <img
            src={item.foto}
            alt={item.nama}
            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-gray-200"
          />
        ) : (
          <div className="w-10 h-10 bg-slate-100 group-hover:bg-[#0B1E36] rounded-xl flex items-center justify-center text-slate-600 group-hover:text-white font-bold text-xs shrink-0 transition-colors">
            {getInisialInti(item.jabatan, index)}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[10px] text-gray-400 group-hover:text-[#1B5299] uppercase font-bold tracking-wide transition-colors truncate">
              {item.jabatan}
            </p>
            {index === 0 && (
              <span className="px-2 py-0.5 bg-slate-100 text-gray-500 group-hover:bg-blue-50 group-hover:text-[#1B5299] border border-transparent group-hover:border-blue-200/70 text-[9px] font-bold rounded-md transition-colors shrink-0">
                LEADER
              </span>
            )}
          </div>
          <p className="text-xs font-bold text-gray-900 truncate mt-0.5">
            {item.nama}
          </p>
        </div>
      </div>
      {isBiro && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => bukaEdit(item, true)}
            className="px-3.5 py-1.5 bg-white group-hover:bg-[#1B5299] text-gray-700 group-hover:text-white border border-gray-200 group-hover:border-[#1B5299] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            title="Edit petugas"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => handleHapusItemBiro(item.id)}
            className="px-2.5 py-1.5 bg-red-50/80 hover:bg-red-100 text-red-600 border border-red-200/80 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            title="Hapus posisi"
          >
            Hapus
          </button>
        </div>
      )}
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
        @keyframes sibeoPanelSwap {
          0% {
            opacity: 0.25;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoFormReveal {
          0% {
            opacity: 0;
            transform: translateY(-10px) scale(0.985);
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
        .animate-panel-switch {
          animation: sibeoPanelSwap 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .animate-form-reveal {
          animation: sibeoFormReveal 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      <SidebarBiro currentMenu="struktur" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              PENGELOLAAN / STRUKTUR {isBiro ? 'BIRO KEMAHASISWAAN' : 'ORMAWA'}
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Struktur Kepengurusan {isBiro ? 'Biro Kemahasiswaan' : 'Ormawa'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-white p-1 border border-gray-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <button
                type="button"
                onClick={() => gantiJenisStruktur('biro')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  isBiro
                    ? 'bg-[#1B5299] text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Biro Kemahasiswaan
              </button>
              <button
                type="button"
                onClick={() => gantiJenisStruktur('ormawa')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  !isBiro
                    ? 'bg-[#1B5299] text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Ormawa
              </button>
            </div>

            <div className="flex items-center gap-2 bg-white px-3.5 py-2 border border-gray-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <span className="text-[11px] font-bold text-gray-500">Periode:</span>
              <select
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                className="text-xs font-bold text-gray-800 outline-none bg-transparent cursor-pointer"
              >
                {OPSI_PERIODE_STRUKTUR.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter mb-7 shrink-0"
        >
          <div
            key={`banner-${switchKey}`}
            className="animate-panel-switch bg-gradient-to-r from-[#0B1E36] via-[#102E52] to-[#1B5299] text-white p-6 md:p-7 rounded-2xl shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
          >
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase tracking-wider text-blue-200 font-semibold block">
                PANTAU &amp; KELOLA STRUKTUR {isBiro ? 'BIRO KEMAHASISWAAN' : 'ORMAWA'}
              </span>
              <h2 className="text-2xl font-extrabold tracking-tight leading-snug">
                {judulEntitas}
              </h2>
              <p className="text-xs text-blue-100/85 max-w-xl">
                {isBiro
                  ? 'Kelola susunan pimpinan dan unit/jajaran Biro Kemahasiswaan pada periode terpilih.'
                  : 'Data tersinkronisasi dengan pembaruan struktur dari masing-masing Ormawa pada periode terpilih.'}
              </p>

              {!isBiro && (
                <div className="flex flex-wrap gap-2 pt-2.5">
                  {(['BEM', 'BPM', 'MPM'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSubOrmawa(tab)}
                      className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        subOrmawa === tab
                          ? 'bg-white text-[#0B1E36] shadow-sm'
                          : 'bg-white/10 text-blue-100 hover:bg-white/15'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white/10 backdrop-blur-sm px-6 py-4 rounded-2xl border border-white/15 text-center shrink-0">
              <p className="text-3xl font-extrabold leading-none">
                {hitungEstimasiPengurusAktif(daftarBagan, jenisStruktur)}
              </p>
              <p className="text-[10px] text-blue-100 uppercase tracking-wider font-semibold mt-1.5">
                {isBiro ? 'Personel aktif' : 'Pengurus aktif'}
              </p>
              <p className="text-[10px] text-blue-200/80 mt-0.5">T.A. {periode}</p>
            </div>
          </div>
        </div>

        <div
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter mb-24 shrink-0"
        >
          <div
            key={`bagan-${switchKey}`}
            className="animate-panel-switch bg-white p-6 md:p-8 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-6"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Bagan Organisasi ({judulEntitas} · {periode})
                </h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {isBiro
                    ? 'Ubah struktur, tambah jajaran/unit baru, atau hapus posisi/unit mulai dari Ketua.'
                    : 'Pantau susunan pengurus dan jajaran yang diperbarui oleh masing-masing Ormawa.'}
                </p>
              </div>

              {isBiro && !bukaTambahBiro && (
                <button
                  type="button"
                  onClick={toggleFormTambahBiro}
                  className="px-3.5 py-2 bg-[#1B5299] hover:bg-[#144078] text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  + Tambah Unit / Jajaran
                </button>
              )}
            </div>

            {isBiro && bukaTambahBiro && (
              <form
                onSubmit={handleTambahUnitBiro}
                className="animate-form-reveal bg-[#F8FAFC] border border-gray-200/80 rounded-2xl p-4 md:p-5 space-y-4 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-gray-600">Format:</span>
                  <button
                    type="button"
                    onClick={() => setTipeTambahBiro('inti')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      tipeTambahBiro === 'inti'
                        ? 'bg-[#1B5299] text-white'
                        : 'bg-white text-gray-600 border border-gray-200 hover:text-gray-900'
                    }`}
                  >
                    Pengurus Inti
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipeTambahBiro('unit')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      tipeTambahBiro === 'unit'
                        ? 'bg-[#1B5299] text-white'
                        : 'bg-white text-gray-600 border border-gray-200 hover:text-gray-900'
                    }`}
                  >
                    Unit / Jajaran
                  </button>
                </div>

                {tipeTambahBiro === 'inti' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Jabatan
                      </label>
                      <select
                        value={formTambahBiro.jabatan}
                        onChange={(e) =>
                          setFormTambahBiro({ ...formTambahBiro, jabatan: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                        required
                      >
                        <option value="">Pilih jabatan</option>
                        {OPSI_JABATAN_INTI_BIRO.map((opsi) => {
                          const sudahAda = jabatanIntiTerpilih.has(opsi);
                          return (
                            <option key={opsi} value={opsi} disabled={sudahAda}>
                              {opsi}
                            </option>
                          );
                        })}
                      </select>
                      {jabatanSudahDipilih && (
                        <p className="text-[11px] text-red-600 font-medium mt-1">
                          *jabatan sudah dipilih
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Nama Pengurus / Pejabat
                      </label>
                      <input
                        type="text"
                        value={formTambahBiro.nama}
                        onChange={(e) =>
                          setFormTambahBiro({ ...formTambahBiro, nama: e.target.value })
                        }
                        placeholder="Nama pengurus / pejabat"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Foto (Opsional)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          bacaFileFoto(e.target.files?.[0], (foto) =>
                            setFormTambahBiro((prev) => ({ ...prev, foto }))
                          )
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-[11px] font-medium text-gray-700 outline-none focus:border-[#1B5299] file:mr-2.5 file:px-2.5 file:py-1 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-100 file:text-gray-700 hover:file:bg-slate-200"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Nama Unit / Jajaran
                      </label>
                      <input
                        type="text"
                        value={formTambahBiro.jabatan}
                        onChange={(e) =>
                          setFormTambahBiro({ ...formTambahBiro, jabatan: e.target.value })
                        }
                        placeholder="Contoh: Unit Kemahasiswaan & Prestasi"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Koordinator / Penanggung Jawab
                      </label>
                      <input
                        type="text"
                        value={formTambahBiro.koordinator}
                        onChange={(e) =>
                          setFormTambahBiro({ ...formTambahBiro, koordinator: e.target.value })
                        }
                        placeholder="Nama penanggung jawab"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Deskripsi Singkat
                      </label>
                      <input
                        type="text"
                        value={formTambahBiro.deskripsi}
                        onChange={(e) =>
                          setFormTambahBiro({ ...formTambahBiro, deskripsi: e.target.value })
                        }
                        placeholder="Tugas pokok unit / jajaran"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-200/70">
                  <button
                    type="button"
                    onClick={() => setBukaTambahBiro(false)}
                    className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={jabatanSudahDipilih}
                    className="px-4 py-2 bg-[#1B5299] hover:bg-[#144078] disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    Simpan Unit
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col items-center py-6 bg-[#F8FAFC] rounded-2xl border border-gray-200/70 p-4 md:p-6">
              {ketua && renderCardInti(ketua, 0, 'w-full max-w-sm')}

              {ketua && wakil && <div className="w-px h-6 bg-slate-300" />}

              {wakil && renderCardInti(wakil, 1, 'w-full max-w-sm')}

              {wakil && intiTambahan.length > 0 && <div className="w-px h-6 bg-slate-300" />}

              {intiTambahan.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-xl">
                  {intiTambahan.map((item, idx) => renderCardInti(item, idx + 2))}
                </div>
              )}

              {daftarInti.length > 0 && daftarDivisi.length > 0 && (
                <div className="w-px h-6 bg-slate-300" />
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                {daftarDivisi.map((divisi) => (
                  <div
                    key={divisi.id}
                    className="group bg-white border border-gray-200/80 hover:border-blue-200/90 hover:ring-4 hover:ring-blue-100/60 p-4 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-sm flex flex-col justify-between space-y-3 transition-all"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900">{divisi.jabatan}</p>
                        <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                          {divisi.deskripsi || 'Bidang / divisi kepengurusan'}
                        </p>
                      </div>
                      {isBiro && (
                        <button
                          type="button"
                          onClick={() => bukaEdit(divisi, false)}
                          className="px-2.5 py-1 bg-white group-hover:bg-[#1B5299] text-gray-700 group-hover:text-white border border-gray-200 group-hover:border-[#1B5299] rounded-xl text-[10px] font-semibold transition-colors cursor-pointer shrink-0"
                          title="Edit divisi/koordinator"
                        >
                          Edit
                        </button>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-gray-100 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[9px] text-gray-400 uppercase font-bold tracking-wider">
                          KOORDINATOR
                        </p>
                        <p className="text-xs font-semibold text-[#1B5299] mt-0.5 truncate">
                          {divisi.koordinator || 'Nama Koordinator'}
                        </p>
                      </div>
                      {isBiro && (
                        <button
                          type="button"
                          onClick={() => handleHapusItemBiro(divisi.id)}
                          className="px-2.5 py-1 bg-red-50/80 hover:bg-red-100 text-red-600 border border-red-200/80 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer shrink-0"
                          title="Hapus unit/jajaran"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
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

      {isBiro && editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-200/80">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Edit Struktur ({labelModalEdit})
              </h3>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="w-7 h-7 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-slate-100 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimpanEdit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1.5">
                  Jabatan / Nama Divisi
                </label>
                <input
                  type="text"
                  value={formEdit.jabatan}
                  onChange={(e) => setFormEdit({ ...formEdit, jabatan: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                  required
                />
              </div>

              {editIsDivisi ? (
                <>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1.5">
                      Nama Koordinator
                    </label>
                    <input
                      type="text"
                      value={formEdit.koordinator}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, koordinator: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1.5">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={formEdit.deskripsi}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, deskripsi: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1.5">
                      Nama Pengurus / Pejabat
                    </label>
                    <input
                      type="text"
                      value={formEdit.nama}
                      onChange={(e) => setFormEdit({ ...formEdit, nama: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1.5">
                      Foto (Opsional)
                    </label>
                    <div className="flex items-center gap-3">
                      {formEdit.foto && (
                        <img
                          src={formEdit.foto}
                          alt="Preview"
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-gray-200"
                        />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          bacaFileFoto(e.target.files?.[0], (foto) =>
                            setFormEdit((prev) => ({ ...prev, foto }))
                          )
                        }
                        className="w-full px-3 py-2 bg-slate-50/90 border border-slate-300 rounded-xl text-[11px] font-medium text-gray-700 outline-none focus:bg-white focus:border-[#1B5299] file:mr-2.5 file:px-2.5 file:py-1 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-200/80 file:text-gray-700 hover:file:bg-slate-200"
                      />
                      {formEdit.foto && (
                        <button
                          type="button"
                          onClick={() => setFormEdit((prev) => ({ ...prev, foto: '' }))}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>
                </>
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
                  className="px-5 py-2 bg-[#1B5299] hover:bg-[#144078] text-white rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StrukturKepengurusanAdmin;