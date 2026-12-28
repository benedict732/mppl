import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Plus,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import {
  EVENT_STRUKTUR_UPDATED,
  getOrganizationStructure,
  saveOrganizationStructure,
  type StructureItem,
} from '../../services/backend/structureService';

type OrmawaStruktur = 'BEM' | 'BPM' | 'MPM' | 'UKM';
type BaganStrukturItem = StructureItem;

type TargetHapusKonfirmasi =
  | { kind: 'item'; item: BaganStrukturItem }
  | { kind: 'anggota'; divisi: BaganStrukturItem; namaAnggota: string; indexAnggota: number };

const buatOpsiPeriodeStruktur = (sekarang: Date = new Date()): string[] => {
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

const OPSI_JABATAN_INTI_ORMAWA: Record<OrmawaStruktur, string[]> = {
  BEM: ['Ketua Umum', 'Wakil Ketua', 'Sekretaris', 'Bendahara'],
  BPM: ['Ketua BPM', 'Wakil Ketua BPM', 'Sekretaris BPM', 'Bendahara BPM'],
  MPM: ['Ketua MPM', 'Wakil Ketua MPM', 'Sekretaris MPM', 'Bendahara MPM'],
  UKM: [],
};

const isJabatanTetapPermanen = (item: BaganStrukturItem, ormawa: OrmawaStruktur): boolean => {
  if (ormawa === 'UKM') return false;
  if (item.bisaDihapus === false) return true;
  const idTetap = ['ketua', 'wakil', 'sekretaris', 'bendahara'];
  const jabatanTetap = OPSI_JABATAN_INTI_ORMAWA[ormawa].map((j) => j.toLowerCase());
  return (
    idTetap.includes(item.id.toLowerCase()) ||
    jabatanTetap.includes(item.jabatan.trim().toLowerCase())
  );
};

const templateBawaanOrmawa = (ormawa: OrmawaStruktur): BaganStrukturItem[] => {
  if (ormawa === 'UKM') {
    return [
      {
        id: 'div-ukm-contoh',
        jabatan: 'Unit Kegiatan Mahasiswa',
        nama: 'Unit Kegiatan Mahasiswa',
        isInti: false,
        deskripsi: 'Klik Edit untuk menyesuaikan nama unit, koordinator, dan deskripsi.',
        koordinator: 'Nama Koordinator',
        anggota: [],
        bisaDihapus: true,
      },
    ];
  }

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
        anggota: [],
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
        anggota: [],
        bisaDihapus: true,
      },
      {
        id: 'div-komisi-b',
        jabatan: 'Komisi B (Pengawasan)',
        nama: 'Komisi B (Pengawasan)',
        isInti: false,
        deskripsi: 'Pengawasan pelaksanaan program kerja dan anggaran',
        koordinator: 'Nama Koordinator Komisi B',
        anggota: [],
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
      anggota: [],
      bisaDihapus: true,
    },
    {
      id: 'div-kominfo',
      jabatan: 'Divisi Kominfo',
      nama: 'Divisi Kominfo',
      isInti: false,
      deskripsi: 'Komunikasi, informasi, dan media',
      koordinator: 'Nama Koordinator',
      anggota: [],
      bisaDihapus: true,
    },
    {
      id: 'div-minat-bakat',
      jabatan: 'Divisi Minat & Bakat',
      nama: 'Divisi Minat & Bakat',
      isInti: false,
      deskripsi: 'Wadah kreativitas dan potensi mahasiswa',
      koordinator: 'Nama Koordinator',
      anggota: [],
      bisaDihapus: true,
    },
    {
      id: 'div-advokasi',
      jabatan: 'Divisi Advokasi',
      nama: 'Divisi Advokasi',
      isInti: false,
      deskripsi: 'Aspirasi dan kesejahteraan mahasiswa',
      koordinator: 'Nama Koordinator',
      anggota: [],
      bisaDihapus: true,
    },
  ];
};

const ambilStrukturOrmawa = async (ormawa: OrmawaStruktur, periode: string): Promise<BaganStrukturItem[]> => {
  const list = await getOrganizationStructure(
    ormawa as Parameters<typeof getOrganizationStructure>[0],
    periode
  );
  if (Array.isArray(list) && list.length > 0) {
    if (ormawa === 'UKM') {
      const idIntiLama = ['ketua', 'wakil', 'sekretaris', 'bendahara'];
      return list
        .filter((item) => item.isInti !== true && !idIntiLama.includes(item.id.toLowerCase()))
        .map((item) => ({ ...item, isInti: false, bisaDihapus: true }));
    }
    return list.map((item) =>
      isJabatanTetapPermanen(item, ormawa) ? { ...item, bisaDihapus: false } : item
    );
  }
  return templateBawaanOrmawa(ormawa);
};

const simpanStrukturOrmawa = async (
  ormawa: OrmawaStruktur,
  periode: string,
  items: BaganStrukturItem[]
): Promise<void> => {
  await saveOrganizationStructure(
    ormawa as Parameters<typeof saveOrganizationStructure>[0],
    periode,
    items
  );
};

const getNamaLengkapOrmawa = (ormawa: OrmawaStruktur): string => {
  if (ormawa === 'BEM') return 'Badan Eksekutif Mahasiswa';
  if (ormawa === 'BPM') return 'Badan Perwakilan Mahasiswa';
  if (ormawa === 'MPM') return 'Majelis Permusyawaratan Mahasiswa';
  return 'Unit Kegiatan Mahasiswa';
};

const isItemPengurusInti = (item: BaganStrukturItem, index: number): boolean => {
  if (typeof item.isInti === 'boolean') return item.isInti;
  return index < 4;
};

const isNamaPlaceholderInti = (nama: string): boolean =>
  /^nama\s+(ketua|wakil|sekretaris|bendahara)/i.test(nama.trim());

const isNamaKoordinatorPlaceholder = (koord?: string): boolean => {
  const bersih = (koord || '').trim();
  return bersih === '' || /^nama\s+koordinator/i.test(bersih);
};

const hitungTotalPengurusAktif = (items: BaganStrukturItem[]): number => {
  return items.reduce((total, item, index) => {
    if (isItemPengurusInti(item, index)) {
      const terisi = item.nama.trim() !== '' && !isNamaPlaceholderInti(item.nama);
      return total + (terisi ? 1 : 0);
    }

    const punyaKoordinator = !isNamaKoordinatorPlaceholder(item.koordinator) ? 1 : 0;
    const jumlahAnggota = Array.isArray(item.anggota)
      ? item.anggota.filter((a) => a.trim() !== '').length
      : 0;

    return total + punyaKoordinator + jumlahAnggota;
  }, 0);
};

const getPrioritasJabatanInti = (jabatan: string, ormawa: OrmawaStruktur): number => {
  const opsi = OPSI_JABATAN_INTI_ORMAWA[ormawa];
  const idx = opsi.findIndex((item) => item.toLowerCase() === jabatan.trim().toLowerCase());
  return idx === -1 ? opsi.length : idx;
};

const urutkanStrukturOrmawa = (
  items: BaganStrukturItem[],
  ormawa: OrmawaStruktur
): BaganStrukturItem[] => {
  if (ormawa === 'UKM') {
    return items.map((item) => ({ ...item, isInti: false }));
  }

  const inti = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item, idx }) => isItemPengurusInti(item, idx))
    .sort((a, b) => {
      const pa = getPrioritasJabatanInti(a.item.jabatan, ormawa);
      const pb = getPrioritasJabatanInti(b.item.jabatan, ormawa);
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

const cardClass =
  'bg-white rounded-lg border border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.05)]';

const inputFieldClass =
  'w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

export const StrukturKepengurusanAdmin: React.FC = () => {
  const [subOrmawa, setSubOrmawa] = useState<OrmawaStruktur>('BEM');
  const opsiPeriodeStruktur = useMemo(() => buatOpsiPeriodeStruktur(), []);
  const [periode, setPeriode] = useState('2026/2027');

  const [daftarBagan, setDaftarBagan] = useState<BaganStrukturItem[]>(() =>
    templateBawaanOrmawa('BEM')
  );

  const [editItem, setEditItem] = useState<{ item: BaganStrukturItem; isInti: boolean } | null>(null);
  const [formEdit, setFormEdit] = useState({
    jabatan: '',
    nama: '',
    foto: '',
    deskripsi: '',
    koordinator: '',
  });
  const [fotoInputKey, setFotoInputKey] = useState(0);

  const [targetHapus, setTargetHapus] = useState<TargetHapusKonfirmasi | null>(null);

  const [divisiAktifInputAnggota, setDivisiAktifInputAnggota] = useState<string | null>(null);
  const [namaAnggotaBaru, setNamaAnggotaBaru] = useState('');

  const [bukaTambahDivisi, setBukaTambahDivisi] = useState(false);
  const [formTambahDivisi, setFormTambahDivisi] = useState({
    jabatan: '',
    koordinator: '',
    deskripsi: '',
  });

  const muatStruktur = useCallback(async () => {
    try {
      const items = await ambilStrukturOrmawa(subOrmawa, periode);
      setDaftarBagan(items);
    } catch (error) {
      console.error('Gagal memuat struktur kepengurusan Ormawa:', error);
    }
  }, [subOrmawa, periode]);

  useEffect(() => {
    void muatStruktur();
    const refresh = () => { void muatStruktur(); };
    window.addEventListener('focus', refresh);
    window.addEventListener(EVENT_STRUKTUR_UPDATED, refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener(EVENT_STRUKTUR_UPDATED, refresh);
    };
  }, [muatStruktur]);

  const gantiSubOrmawa = (nextOrmawa: OrmawaStruktur) => {
    setSubOrmawa(nextOrmawa);
    setBukaTambahDivisi(false);
    setEditItem(null);
    setTargetHapus(null);
    setDivisiAktifInputAnggota(null);
    setNamaAnggotaBaru('');
  };

  const toggleFormTambahDivisi = () => {
    setBukaTambahDivisi((prev) => {
      const next = !prev;
      if (next) {
        setFormTambahDivisi({ jabatan: '', koordinator: '', deskripsi: '' });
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

  const handleHapusFotoEdit = () => {
    setFormEdit((prev) => ({ ...prev, foto: '' }));
    setFotoInputKey((k) => k + 1);
  };

  const bukaEdit = (item: BaganStrukturItem, isInti: boolean) => {
    setEditItem({ item, isInti });
    setFormEdit({
      jabatan: item.jabatan,
      nama: isInti ? item.nama : item.koordinator || item.nama,
      foto: isInti ? item.foto || '' : '',
      deskripsi: item.deskripsi || '',
      koordinator: item.koordinator || '',
    });
    setFotoInputKey((k) => k + 1);
  };

  const handleSimpanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;

    const diperbarui = daftarBagan.map((item) => {
      if (item.id !== editItem.item.id) return item;
      const tetap = isJabatanTetapPermanen(item, subOrmawa);
      if (!editItem.isInti) {
        const namaKoord = formEdit.koordinator.trim() || formEdit.nama.trim();
        return {
          ...item,
          jabatan: tetap ? item.jabatan : formEdit.jabatan.trim() || item.jabatan,
          nama: tetap ? item.jabatan : formEdit.jabatan.trim() || item.nama,
          isInti: false,
          deskripsi: formEdit.deskripsi.trim(),
          koordinator: namaKoord,
          foto: undefined,
          bisaDihapus: tetap ? false : item.bisaDihapus,
        };
      }
      return {
        ...item,
        jabatan: tetap ? item.jabatan : formEdit.jabatan.trim() || item.jabatan,
        nama: formEdit.nama.trim() || item.nama,
        isInti: true,
        foto: formEdit.foto || undefined,
        bisaDihapus: tetap ? false : item.bisaDihapus,
      };
    });

    const terurut = urutkanStrukturOrmawa(diperbarui, subOrmawa);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, terurut);
      setDaftarBagan(terurut);
      setEditItem(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menyimpan perubahan struktur.');
    }
  };

  const handleTambahDivisi = async (e: React.FormEvent) => {
    e.preventDefault();

    const jabatanBersih = formTambahDivisi.jabatan.trim();
    const koordinatorBersih = formTambahDivisi.koordinator.trim();
    const deskripsiBersih = formTambahDivisi.deskripsi.trim();

    if (!jabatanBersih || !koordinatorBersih) return;

    const itemBaru: BaganStrukturItem = {
      id: `div-ormawa-${Date.now()}`,
      jabatan: jabatanBersih,
      nama: jabatanBersih,
      isInti: false,
      deskripsi:
        deskripsiBersih ||
        (subOrmawa === 'UKM'
          ? 'Unit Kegiatan Mahasiswa'
          : 'Bidang / divisi / komisi kepengurusan Ormawa'),
      koordinator: koordinatorBersih,
      anggota: [],
      bisaDihapus: true,
    };

    const diperbarui = urutkanStrukturOrmawa([...daftarBagan, itemBaru], subOrmawa);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setFormTambahDivisi({ jabatan: '', koordinator: '', deskripsi: '' });
      setBukaTambahDivisi(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambah divisi.');
    }
  };

  const handleTambahAnggotaDivisi = async (e: React.FormEvent, divisiId: string) => {
    e.preventDefault();
    const namaBersih = namaAnggotaBaru.trim();
    if (!namaBersih) return;

    const diperbarui = daftarBagan.map((item) => {
      if (item.id !== divisiId) return item;
      const anggotaSaatIni = Array.isArray(item.anggota) ? item.anggota : [];
      return {
        ...item,
        anggota: [...anggotaSaatIni, namaBersih],
      };
    });

    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setNamaAnggotaBaru('');
      setDivisiAktifInputAnggota(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambah anggota divisi.');
    }
  };

  const bukaKonfirmasiHapusItem = (item: BaganStrukturItem) => {
    if (isJabatanTetapPermanen(item, subOrmawa)) return;
    setTargetHapus({ kind: 'item', item });
  };

  const bukaKonfirmasiHapusAnggota = (
    divisi: BaganStrukturItem,
    namaAnggota: string,
    indexAnggota: number
  ) => {
    setTargetHapus({ kind: 'anggota', divisi, namaAnggota, indexAnggota });
  };

  const handleKonfirmasiHapus = async () => {
    if (!targetHapus) return;

    if (targetHapus.kind === 'item') {
      const targetId = targetHapus.item.id;
      const target = daftarBagan.find((item) => item.id === targetId);
      if (!target || isJabatanTetapPermanen(target, subOrmawa)) {
        setTargetHapus(null);
        return;
      }

      const diperbarui = daftarBagan.filter((item) => item.id !== targetId);
      try {
        await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
        setDaftarBagan(diperbarui);
        if (editItem?.item.id === targetId) {
          setEditItem(null);
        }
        if (divisiAktifInputAnggota === targetId) {
          setDivisiAktifInputAnggota(null);
        }
        setTargetHapus(null);
      } catch (error) {
        alert(error instanceof Error ? error.message : 'Gagal menghapus divisi.');
      }
      return;
    }

    const { divisi, indexAnggota } = targetHapus;
    const diperbarui = daftarBagan.map((item) => {
      if (item.id !== divisi.id) return item;
      const listAnggota = Array.isArray(item.anggota) ? item.anggota : [];
      return {
        ...item,
        anggota: listAnggota.filter((_, idx) => idx !== indexAnggota),
      };
    });

    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setTargetHapus(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menghapus anggota divisi.');
    }
  };

  const isUkm = subOrmawa === 'UKM';
  const judulEntitas = getNamaLengkapOrmawa(subOrmawa);
  const labelModalEdit = `${subOrmawa} · ${periode}`;
  const switchKey = `${subOrmawa}-${periode}`;

  const daftarInti = isUkm
    ? []
    : daftarBagan.filter((item, idx) => isItemPengurusInti(item, idx));
  const daftarDivisi = isUkm
    ? daftarBagan
    : daftarBagan.filter((item, idx) => !isItemPengurusInti(item, idx));
  const ketua = daftarInti[0];
  const wakil = daftarInti[1];
  const intiTambahan = daftarInti.slice(2);
  const editIsDivisi = editItem ? !editItem.isInti : false;
  const editIsTetap = editItem ? isJabatanTetapPermanen(editItem.item, subOrmawa) : false;

  const jumlahDivisi = daftarDivisi.length;
  const divisiGridClass =
    jumlahDivisi === 1
      ? 'grid-cols-1 max-w-sm mx-auto'
      : jumlahDivisi === 2
      ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
      : jumlahDivisi === 3
      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';
  const showDivisiBus = daftarInti.length > 0 && jumlahDivisi >= 2 && jumlahDivisi <= 4;
  const divisiBusBreakpoint =
    jumlahDivisi === 2
      ? 'hidden md:block'
      : jumlahDivisi === 3
      ? 'hidden lg:block'
      : 'hidden xl:block';

  const renderFieldFotoSingle = () => (
    <div>
      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
        Foto (Opsional, maks. 1 foto)
      </label>
      {formEdit.foto ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-md">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={formEdit.foto}
              alt="Preview"
              className="w-10 h-10 rounded-md object-cover shrink-0 border border-slate-200"
            />
            <span className="text-[11px] font-medium text-slate-600 truncate">
              Foto terpasang — hapus foto terlebih dahulu untuk mengganti.
            </span>
          </div>
          <button
            type="button"
            onClick={handleHapusFotoEdit}
            className="px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer shrink-0 transition-colors"
          >
            Hapus Foto
          </button>
        </div>
      ) : (
        <input
          key={fotoInputKey}
          type="file"
          accept="image/*"
          onChange={(e) =>
            bacaFileFoto(e.target.files?.[0], (foto) => {
              setFormEdit((prev) => ({ ...prev, foto }));
              setFotoInputKey((k) => k + 1);
            })
          }
          className="w-full px-3 py-2 bg-slate-50/70 border border-slate-300 rounded-md text-[11px] font-medium text-slate-700 outline-none focus:bg-white focus:border-[#0B1E36] file:mr-3 file:px-3 file:py-1 file:rounded-sm file:border-0 file:text-[11px] file:font-semibold file:bg-[#0B1E36] file:text-white cursor-pointer"
        />
      )}
    </div>
  );

  const renderCardInti = (
    item: BaganStrukturItem,
    index: number,
    extraClassName = ''
  ) => {
    const tetap = isJabatanTetapPermanen(item, subOrmawa);
    const isKetua = index === 0;
    const isWakil = index === 1;
    const isPlaceholder = !item.nama.trim() || isNamaPlaceholderInti(item.nama);

    const topAccentClass = isKetua
      ? 'border-t-[3px] border-t-[#0B1E36]'
      : isWakil
      ? 'border-t-2 border-t-slate-500'
      : 'border-t-2 border-t-slate-300';

    const avatarToneClass = isKetua
      ? 'bg-[#0B1E36] text-white border-[#0B1E36]'
      : isWakil
      ? 'bg-slate-100 text-[#0B1E36] border-slate-300'
      : 'bg-slate-50 text-slate-600 border-slate-200';

    return (
      <div
        key={item.id}
        className={`bg-white border border-slate-300/90 ${topAccentClass} hover:border-slate-400 px-4 py-3.5 rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.05),0_4px_12px_-6px_rgba(15,23,42,0.08)] hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.14)] flex justify-between items-center gap-3 transition-all duration-150 ${extraClassName}`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {item.foto ? (
            <img
              src={item.foto}
              alt={item.nama}
              className="w-11 h-11 rounded-md object-cover shrink-0 border border-slate-200"
            />
          ) : (
            <div
              className={`w-11 h-11 rounded-md border flex items-center justify-center font-bold text-xs tracking-wide shrink-0 ${avatarToneClass}`}
            >
              {getInisialInti(item.jabatan, index)}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-[0.06em] truncate">
                {item.jabatan}
              </p>
              {isKetua && (
                <span className="px-1.5 py-0.5 bg-[#0B1E36]/[0.07] text-[#0B1E36] border border-[#0B1E36]/20 text-[9px] font-bold tracking-[0.06em] rounded-[3px] shrink-0">
                  LEADER
                </span>
              )}
            </div>
            <p
              className={`text-[13px] truncate mt-0.5 ${
                isPlaceholder
                  ? 'font-medium text-slate-400 italic'
                  : 'font-bold text-slate-900'
              }`}
            >
              {item.nama}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => bukaEdit(item, true)}
            className="h-8 px-2.5 bg-white hover:bg-[#0B1E36] text-slate-600 hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Edit nama & foto pengurus"
          >
            <SquarePen className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
          {!tetap && (
            <button
              type="button"
              onClick={() => bukaKonfirmasiHapusItem(item)}
              className="w-8 h-8 inline-flex items-center justify-center bg-rose-50/70 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-md transition-colors cursor-pointer"
              title="Hapus posisi"
              aria-label="Hapus posisi"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoPanelSwap {
          0% {
            opacity: 0.35;
            transform: translateY(5px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoFormReveal {
          0% {
            opacity: 0;
            transform: translateY(-6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-panel-switch {
          animation: sibeoPanelSwap 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-form-reveal {
          animation: sibeoFormReveal 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      <SidebarBiro currentMenu="struktur" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Bar */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-4 mb-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-[2px] bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
              >
                <span>Pengelolaan</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-semibold">Struktur Ormawa</span>
              </nav>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Struktur Kepengurusan Ormawa
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola pengurus inti serta divisi, komisi, koordinator, dan anggota Ormawa pada periode terpilih.
              </p>
            </div>
          </div>

          <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-md px-3 transition-colors self-start md:self-auto shrink-0">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <label
              htmlFor="filter-periode-struktur"
              className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
            >
              Periode:
            </label>
            <div className="relative">
              <select
                id="filter-periode-struktur"
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                className="appearance-none bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-5"
              >
                {opsiPeriodeStruktur.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </header>

        {/* Bilah Entitas & Switcher Ormawa */}
        <section
          style={{ animationDelay: '50ms' }}
          className={`animate-card-enter ${cardClass} mb-5 overflow-hidden shrink-0`}
        >
          <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 bg-white">
            <div key={`title-${switchKey}`} className="animate-panel-switch min-w-0">
              <span className="text-[10px] uppercase tracking-[0.08em] text-slate-400 font-bold block">
                Kelola Struktur Ormawa
              </span>
              <h2 className="text-lg sm:text-[20px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-snug">
                {judulEntitas}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 lg:gap-6 shrink-0">
              <div
                role="tablist"
                aria-label="Pilih Ormawa"
                className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-md gap-1"
              >
                {(['BEM', 'BPM', 'MPM', 'UKM'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={subOrmawa === tab}
                    onClick={() => gantiSubOrmawa(tab)}
                    className={`px-4 py-1.5 rounded-[5px] text-xs font-semibold transition-all cursor-pointer ${
                      subOrmawa === tab
                        ? 'bg-[#0B1E36] text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <span className="hidden sm:block h-9 w-px bg-slate-200" aria-hidden="true" />

              <div
                key={`count-${switchKey}`}
                className="animate-panel-switch flex items-baseline gap-2.5"
              >
                <span className="text-[28px] font-bold text-[#0B1E36] leading-none tabular-nums tracking-[-0.03em]">
                  {hitungTotalPengurusAktif(daftarBagan)}
                </span>
                <div className="leading-tight">
                  <p className="text-[10px] text-slate-600 uppercase tracking-[0.06em] font-bold">
                    Pengurus aktif
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium tabular-nums mt-0.5">
                    T.A. {periode}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-800">
                Bagan Organisasi ({judulEntitas} · {periode})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isUkm
                  ? 'UKM tidak memiliki jabatan ketua/inti terpusat; seluruh unit, koordinator, dan anggota dikelola langsung oleh Biro Kemahasiswaan.'
                  : 'Jabatan inti permanen cukup diedit nama & fotonya; tombol tambah khusus untuk divisi/komisi baru.'}
              </p>
            </div>

            {!bukaTambahDivisi && (
              <button
                type="button"
                onClick={toggleFormTambahDivisi}
                className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isUkm ? 'Tambah UKM' : 'Tambah Divisi'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Kartu Bagan Organisasi */}
        <section
          style={{ animationDelay: '100ms' }}
          className={`animate-card-enter ${cardClass} mb-12 shrink-0 overflow-hidden`}
        >
          <div key={`bagan-${switchKey}`} className="animate-panel-switch">
            {bukaTambahDivisi && (
              <form
                onSubmit={handleTambahDivisi}
                className="animate-form-reveal bg-slate-50 border-b border-slate-200 px-5 py-5 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">
                    {isUkm ? 'Tambah Unit Kegiatan Mahasiswa' : 'Tambah Divisi / Komisi Baru'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBukaTambahDivisi(false)}
                    className="w-7 h-7 rounded-md hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                    aria-label="Tutup form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      {isUkm ? 'Nama UKM' : 'Nama Divisi / Komisi'}
                    </label>
                    <input
                      type="text"
                      value={formTambahDivisi.jabatan}
                      onChange={(e) =>
                        setFormTambahDivisi({ ...formTambahDivisi, jabatan: e.target.value })
                      }
                      placeholder={
                        isUkm
                          ? 'Contoh: UKM Olahraga / UKM Seni'
                          : 'Contoh: Divisi Humas / Komisi C'
                      }
                      className={inputFieldClass}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Koordinator
                    </label>
                    <input
                      type="text"
                      value={formTambahDivisi.koordinator}
                      onChange={(e) =>
                        setFormTambahDivisi({ ...formTambahDivisi, koordinator: e.target.value })
                      }
                      placeholder="Nama koordinator"
                      className={inputFieldClass}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={formTambahDivisi.deskripsi}
                      onChange={(e) =>
                        setFormTambahDivisi({ ...formTambahDivisi, deskripsi: e.target.value })
                      }
                      placeholder={
                        isUkm ? 'Bidang kegiatan UKM' : 'Tugas pokok divisi / komisi'
                      }
                      className={inputFieldClass}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setBukaTambahDivisi(false)}
                    className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-md text-xs font-semibold hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {isUkm ? 'Simpan UKM' : 'Simpan Divisi'}
                  </button>
                </div>
              </form>
            )}

            {/* Kanvas Bagan Dot-Grid */}
            <div
              className="flex flex-col items-center px-4 py-8 sm:px-6 lg:px-8 bg-[#F8FAFC]"
              style={{
                backgroundImage: 'radial-gradient(#cbd5e1 0.85px, transparent 0.85px)',
                backgroundSize: '18px 18px',
              }}
            >
              {/* Tier 1: Ketua */}
              {ketua && renderCardInti(ketua, 0, 'w-full max-w-[380px]')}

              {/* Konektor Ketua -> Wakil */}
              {ketua && wakil && (
                <div className="flex flex-col items-center" aria-hidden="true">
                  <div className="w-px h-6 bg-slate-300" />
                </div>
              )}

              {/* Tier 2: Wakil */}
              {wakil && renderCardInti(wakil, 1, 'w-full max-w-[360px]')}

              {/* Tier 3: Sekretaris & Bendahara (cabang T presisi di desktop) */}
              {intiTambahan.length > 0 && (
                <div className="w-full flex flex-col items-center">
                  {wakil && (
                    <div className="flex flex-col items-center" aria-hidden="true">
                      <div className="w-px h-5 bg-slate-300" />
                      {intiTambahan.length === 2 && (
                        <div className="hidden md:block w-1.5 h-1.5 rounded-full bg-slate-400 -my-[3px] relative z-10" />
                      )}
                    </div>
                  )}

                  <div
                    className={`grid gap-4 md:gap-6 w-full ${
                      intiTambahan.length === 1
                        ? 'grid-cols-1 max-w-[360px]'
                        : 'grid-cols-1 md:grid-cols-2 max-w-2xl'
                    }`}
                  >
                    {intiTambahan.map((item, idx) => (
                      <div key={item.id} className="relative flex flex-col">
                        {wakil && intiTambahan.length === 2 && (
                          <div
                            className="hidden md:block relative h-5 w-full"
                            aria-hidden="true"
                          >
                            <div
                              className={`absolute top-0 h-px bg-slate-300 ${
                                idx === 0
                                  ? 'left-1/2 -right-3'
                                  : '-left-3 right-1/2'
                              }`}
                            />
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-5 bg-slate-300" />
                          </div>
                        )}
                        {renderCardInti(item, idx + 2, 'flex-1')}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pemisah Hierarki ke Divisi / Komisi */}
              {daftarInti.length > 0 && daftarDivisi.length > 0 && (
                <div className="w-full flex flex-col items-center mt-1" aria-hidden="true">
                  <div className="w-px h-6 bg-slate-300" />
                  <div className="w-full flex items-center gap-3 max-w-5xl">
                    <div className="flex-1 h-px bg-slate-300/80" />
                    <span className="px-2.5 py-0.5 rounded-sm bg-white border border-slate-300 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Divisi &amp; Komisi
                    </span>
                    <div className="flex-1 h-px bg-slate-300/80" />
                  </div>
                  <div className="w-px h-5 bg-slate-300" />
                </div>
              )}

              {/* Empty State (misalnya seluruh UKM telah dihapus) */}
              {daftarInti.length === 0 && daftarDivisi.length === 0 && (
                <div className="py-12 px-6 text-center">
                  <p className="text-xs font-semibold text-slate-700">
                    Belum ada data {isUkm ? 'UKM' : 'struktur'} pada periode {periode}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Klik <strong className="text-slate-700">{isUkm ? 'Tambah UKM' : 'Tambah Divisi'}</strong> untuk menambahkan unit baru.
                  </p>
                </div>
              )}

              {/* Tier 4: Grid Divisi / Komisi / Unit UKM */}
              {daftarDivisi.length > 0 && (
                <div className={`grid gap-4 w-full ${divisiGridClass}`}>
                  {daftarDivisi.map((divisi, idx) => {
                    const tetap = isJabatanTetapPermanen(divisi, subOrmawa);
                    const listAnggota = Array.isArray(divisi.anggota) ? divisi.anggota : [];
                    const sedangInputAnggota = divisiAktifInputAnggota === divisi.id;
                    const koordPlaceholder = isNamaKoordinatorPlaceholder(divisi.koordinator);

                    return (
                      <div key={divisi.id} className="relative flex flex-col">
                        {showDivisiBus && (
                          <div
                            className={`${divisiBusBreakpoint} relative h-5 w-full`}
                            aria-hidden="true"
                          >
                            <div
                              className={`absolute top-0 h-px bg-slate-300 ${
                                idx === 0
                                  ? 'left-1/2 -right-2'
                                  : idx === jumlahDivisi - 1
                                  ? '-left-2 right-1/2'
                                  : '-left-2 -right-2'
                              }`}
                            />
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-5 bg-slate-300" />
                          </div>
                        )}

                        <div className="flex-1 bg-white border border-slate-300/90 border-t-2 border-t-slate-300 hover:border-slate-400 hover:border-t-[#0B1E36] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12)] flex flex-col justify-between transition-all duration-150 overflow-hidden">
                          <div className="p-4 flex flex-col gap-3">
                            {/* Header Divisi / UKM */}
                            <div className="flex justify-between items-start gap-2.5">
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold text-slate-900 leading-snug">
                                  {divisi.jabatan}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                  {divisi.deskripsi ||
                                    (isUkm
                                      ? 'Unit Kegiatan Mahasiswa'
                                      : 'Bidang / divisi kepengurusan')}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => bukaEdit(divisi, false)}
                                className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-[#0B1E36] text-slate-500 hover:text-white border border-slate-200 hover:border-[#0B1E36] rounded-md transition-colors cursor-pointer shrink-0"
                                title={isUkm ? 'Edit UKM / koordinator' : 'Edit divisi/koordinator'}
                                aria-label={isUkm ? 'Edit UKM / koordinator' : 'Edit divisi/koordinator'}
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Koordinator */}
                            <div className="pt-3 border-t border-slate-100">
                              <p className="text-[9px] text-slate-400 uppercase font-bold tracking-[0.08em]">
                                Koordinator
                              </p>
                              <div className="flex items-center gap-2 mt-1 min-w-0">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    koordPlaceholder ? 'bg-slate-300' : 'bg-[#0B1E36]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <p
                                  className={`text-xs truncate ${
                                    koordPlaceholder
                                      ? 'font-medium text-slate-400 italic'
                                      : 'font-semibold text-slate-800'
                                  }`}
                                >
                                  {divisi.koordinator || 'Nama Koordinator'}
                                </p>
                              </div>
                            </div>

                            {/* Daftar Anggota */}
                            <div className="pt-3 border-t border-slate-100 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[9px] text-slate-400 uppercase font-bold tracking-[0.08em] tabular-nums">
                                  Anggota ({listAnggota.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sedangInputAnggota) {
                                      setDivisiAktifInputAnggota(null);
                                      setNamaAnggotaBaru('');
                                    } else {
                                      setDivisiAktifInputAnggota(divisi.id);
                                      setNamaAnggotaBaru('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 hover:bg-[#0B1E36] text-slate-700 hover:text-white border border-slate-200 hover:border-[#0B1E36] rounded-md text-[10px] font-semibold transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  Anggota
                                </button>
                              </div>

                              {sedangInputAnggota && (
                                <form
                                  onSubmit={(e) => handleTambahAnggotaDivisi(e, divisi.id)}
                                  className="flex items-center gap-1.5 pt-0.5"
                                >
                                  <input
                                    type="text"
                                    value={namaAnggotaBaru}
                                    onChange={(e) => setNamaAnggotaBaru(e.target.value)}
                                    placeholder="Nama anggota..."
                                    autoFocus
                                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#0B1E36] rounded-md text-[11px] text-slate-800 outline-none transition-colors"
                                    required
                                  />
                                  <button
                                    type="submit"
                                    className="px-2.5 py-1.5 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md text-[10px] font-semibold cursor-pointer shrink-0 transition-colors"
                                  >
                                    Simpan
                                  </button>
                                </form>
                              )}

                              {listAnggota.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {listAnggota.map((anggota, idxAnggota) => (
                                    <span
                                      key={`${divisi.id}-anggota-${idxAnggota}`}
                                      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-slate-50 border border-slate-200/90 text-slate-700 rounded-md text-[11px] font-medium"
                                    >
                                      <span className="truncate max-w-[120px]">{anggota}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          bukaKonfirmasiHapusAnggota(divisi, anggota, idxAnggota)
                                        }
                                        className="p-0.5 rounded-sm text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                        title={`Hapus ${anggota}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[10px] text-slate-400 italic">
                                  Belum ada anggota ditambahkan
                                </p>
                              )}
                            </div>
                          </div>

                          {!tetap && (
                            <div className="px-4 py-2 bg-slate-50/70 border-t border-slate-200/70 flex justify-end">
                              <button
                                type="button"
                                onClick={() => bukaKonfirmasiHapusItem(divisi)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                                title={isUkm ? 'Hapus UKM' : 'Hapus divisi'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isUkm ? 'Hapus UKM' : 'Hapus Divisi'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-md bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-slate-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-slate-500">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-slate-500">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* Modal Konfirmasi Hapus */}
      {targetHapus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl p-6 text-center border border-slate-300">
            <div className="my-3 flex justify-center">
              <div className="w-12 h-12 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>

            {targetHapus.kind === 'item' ? (
              <>
                <h4 className="text-sm font-bold text-slate-900 mb-1">
                  Hapus {targetHapus.item.jabatan} ini?
                </h4>
                <p className="text-[11px] text-slate-500 mb-5">
                  {targetHapus.item.koordinator
                    ? `Koordinator: ${targetHapus.item.koordinator} (${subOrmawa} · ${periode})`
                    : `${targetHapus.item.nama} (${subOrmawa} · ${periode})`}
                </p>
              </>
            ) : (
              <>
                <h4 className="text-sm font-bold text-slate-900 mb-1">
                  Hapus anggota &ldquo;{targetHapus.namaAnggota}&rdquo;?
                </h4>
                <p className="text-[11px] text-slate-500 mb-5">
                  Anggota akan dihapus dari {targetHapus.divisi.jabatan} ({subOrmawa} · {periode}).
                </p>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetHapus(null)}
                className="py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleKonfirmasiHapus}
                className="py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Struktur */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl overflow-hidden border border-slate-300">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Struktur ({labelModalEdit})
              </h3>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSimpanEdit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  {isUkm ? 'Nama UKM' : 'Jabatan / Nama Divisi'}
                </label>
                <input
                  type="text"
                  value={formEdit.jabatan}
                  disabled={editIsTetap}
                  onChange={(e) => setFormEdit({ ...formEdit, jabatan: e.target.value })}
                  className={inputFieldClass}
                  required
                />
                {editIsTetap && (
                  <p className="text-[10px] text-slate-400 mt-1">
                    Jabatan tetap bersifat permanen dan tidak dapat diubah namanya.
                  </p>
                )}
              </div>

              {editIsDivisi ? (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Nama Koordinator
                    </label>
                    <input
                      type="text"
                      value={formEdit.koordinator}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, koordinator: e.target.value })
                      }
                      className={inputFieldClass}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={formEdit.deskripsi}
                      onChange={(e) =>
                        setFormEdit({ ...formEdit, deskripsi: e.target.value })
                      }
                      className={inputFieldClass}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Nama Pengurus
                    </label>
                    <input
                      type="text"
                      value={formEdit.nama}
                      onChange={(e) => setFormEdit({ ...formEdit, nama: e.target.value })}
                      className={inputFieldClass}
                      required
                    />
                  </div>
                  {renderFieldFotoSingle()}
                </>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-md text-xs font-semibold hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-md text-xs font-semibold cursor-pointer transition-colors"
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