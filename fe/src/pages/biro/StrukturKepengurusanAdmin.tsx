import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  Calendar,
  ChevronDown,
  Plus,
  X,
  SquarePen,
  Trash2,
  Upload,
  CheckCircle2,
  Network,
  Users,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import {
  EVENT_STRUKTUR_UPDATED,
  getOrganizationStructure,
  saveOrganizationStructure,
  type StructureItem,
} from '../../services/backend/structureService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
} from '../../utils/periodeStorage';

type OrmawaStruktur = 'BEM' | 'BPM' | 'MPM' | 'UKM';
type BaganStrukturItem = StructureItem;

type TargetHapusKonfirmasi =
  | { kind: 'item'; item: BaganStrukturItem }
  | { kind: 'anggota'; divisi: BaganStrukturItem; namaAnggota: string; indexAnggota: number };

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

const ambilStrukturOrmawa = async (
  ormawa: OrmawaStruktur,
  periode: string
): Promise<BaganStrukturItem[]> => {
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

const hitungTotalPengurusAktif = (
  items: BaganStrukturItem[],
  ormawa: OrmawaStruktur
): number => {
  return items.reduce((total, item, index) => {
    if (ormawa !== 'UKM' && isItemPengurusInti(item, index)) {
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

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const labelClass = 'block text-[11px] font-semibold text-slate-700 mb-1.5';

const inputFieldClass =
  'w-full h-9 px-3 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

const selectPeriodeClass =
  'w-full h-9 appearance-none pl-9 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer tabular-nums transition-colors';

export const StrukturKepengurusanAdmin: React.FC = () => {
  const userPickedPeriodeRef = useRef(false);
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('biro'), []);

  const [subOrmawa, setSubOrmawa] = useState<OrmawaStruktur>('BEM');
  const [opsiPeriodeStruktur, setOpsiPeriodeStruktur] = useState<string[]>(periodeAwal.daftar);
  const [periode, setPeriode] = useState(periodeAwal.aktif);

  const [daftarBagan, setDaftarBagan] = useState<BaganStrukturItem[]>(() =>
    templateBawaanOrmawa('BEM')
  );
  const [loadError, setLoadError] = useState('');

  const [editItem, setEditItem] = useState<{ item: BaganStrukturItem; isInti: boolean } | null>(
    null
  );
  const [formEdit, setFormEdit] = useState({
    jabatan: '',
    nama: '',
    foto: '',
    deskripsi: '',
    koordinator: '',
  });
  const [fotoInputKey, setFotoInputKey] = useState(0);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [targetHapus, setTargetHapus] = useState<TargetHapusKonfirmasi | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [divisiAktifInputAnggota, setDivisiAktifInputAnggota] = useState<string | null>(null);
  const [namaAnggotaBaru, setNamaAnggotaBaru] = useState('');
  const [isSavingAnggota, setIsSavingAnggota] = useState(false);

  const [bukaTambahDivisi, setBukaTambahDivisi] = useState(false);
  const [formTambahDivisi, setFormTambahDivisi] = useState({
    jabatan: '',
    koordinator: '',
    deskripsi: '',
  });
  const [isSavingDivisi, setIsSavingDivisi] = useState(false);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('biro');
    setOpsiPeriodeStruktur(daftar);
    setPeriode((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  useEffect(() => {
    void fetchPeriodeDariServer('biro')
      .then(() => terapkanPeriodeDariCache())
      .catch((err) => console.error('Gagal memuat periode struktur Biro:', err));

    const refreshPeriode = () => {
      void fetchPeriodeDariServer('biro')
        .then(() => terapkanPeriodeDariCache())
        .catch(() => {});
    };

    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('focus', refreshPeriode);
    window.addEventListener('storage', refreshPeriode);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('focus', refreshPeriode);
      window.removeEventListener('storage', refreshPeriode);
    };
  }, [terapkanPeriodeDariCache]);

  const muatStruktur = useCallback(async () => {
    try {
      const items = await ambilStrukturOrmawa(subOrmawa, periode);
      setDaftarBagan(items);
      setLoadError('');
    } catch (error) {
      console.error('Gagal memuat struktur kepengurusan Ormawa:', error);
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Gagal memuat struktur kepengurusan dari server.'
      );
    }
  }, [subOrmawa, periode]);

  useEffect(() => {
    void muatStruktur();
    const refresh = () => {
      void muatStruktur();
    };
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

  const handleUbahPeriode = (periodeBaru: string) => {
    userPickedPeriodeRef.current = true;
    setPeriode(periodeBaru);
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

  const bacaFileFoto = (file: File | undefined, onLoaded: (base64: string) => void) => {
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
    if (!editItem || isSavingEdit) return;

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
          bisaDihapus: tetap ? false : subOrmawa === 'UKM' ? true : item.bisaDihapus,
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
    setIsSavingEdit(true);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, terurut);
      setDaftarBagan(terurut);
      setEditItem(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menyimpan perubahan struktur.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleTambahDivisi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingDivisi) return;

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
    setIsSavingDivisi(true);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setFormTambahDivisi({ jabatan: '', koordinator: '', deskripsi: '' });
      setBukaTambahDivisi(false);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : subOrmawa === 'UKM'
            ? 'Gagal menambah UKM.'
            : 'Gagal menambah divisi.'
      );
    } finally {
      setIsSavingDivisi(false);
    }
  };

  const handleTambahAnggotaDivisi = async (e: React.FormEvent, divisiId: string) => {
    e.preventDefault();
    if (isSavingAnggota) return;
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

    setIsSavingAnggota(true);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setNamaAnggotaBaru('');
      setDivisiAktifInputAnggota(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambah anggota.');
    } finally {
      setIsSavingAnggota(false);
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
    if (!targetHapus || isDeleting) return;

    if (targetHapus.kind === 'item') {
      const targetId = targetHapus.item.id;
      const target = daftarBagan.find((item) => item.id === targetId);
      if (!target || isJabatanTetapPermanen(target, subOrmawa)) {
        setTargetHapus(null);
        return;
      }

      const diperbarui = daftarBagan.filter((item) => item.id !== targetId);
      setIsDeleting(true);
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
        alert(
          error instanceof Error
            ? error.message
            : subOrmawa === 'UKM'
              ? 'Gagal menghapus UKM.'
              : 'Gagal menghapus divisi.'
        );
      } finally {
        setIsDeleting(false);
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

    setIsDeleting(true);
    try {
      await simpanStrukturOrmawa(subOrmawa, periode, diperbarui);
      setDaftarBagan(diperbarui);
      setTargetHapus(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menghapus anggota.');
    } finally {
      setIsDeleting(false);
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
  const gridDivisiClass =
    jumlahDivisi === 1
      ? 'grid-cols-1 max-w-sm mx-auto'
      : jumlahDivisi === 2
        ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
        : jumlahDivisi === 3
          ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto'
          : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';
  const showDivisiBus = !isUkm && daftarInti.length > 0 && jumlahDivisi >= 2 && jumlahDivisi <= 4;
  const divisiBusBreakpoint =
    jumlahDivisi === 2
      ? 'hidden md:block'
      : jumlahDivisi === 3
        ? 'hidden lg:block'
        : 'hidden xl:block';

  const renderFieldFotoSingle = () => (
    <div>
      <label className={labelClass}>
        Foto <span className="font-normal text-slate-400">(opsional, maks. 1 foto)</span>
      </label>
      {formEdit.foto ? (
        <div className="flex items-center justify-between gap-3 p-3 bg-emerald-50/40 border border-emerald-200 rounded-[4px]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={formEdit.foto}
              alt="Preview"
              className="w-11 h-11 rounded-[3px] object-cover shrink-0 border border-slate-300 bg-white"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-900 truncate">Foto terpasang</p>
              <p className="text-[10.5px] text-emerald-800 font-medium flex items-center gap-1 mt-0.5">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>Hapus foto untuk mengganti</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleHapusFotoEdit}
            className="w-7 h-7 inline-flex items-center justify-center rounded-[4px] border border-rose-200 bg-white hover:border-rose-600 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Hapus Foto"
            aria-label="Hapus Foto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <label className="w-full px-4 py-4 border-2 border-dashed border-slate-300 hover:border-[#0B1E36] bg-slate-50/60 hover:bg-slate-50 rounded-[4px] flex flex-col items-center justify-center text-center cursor-pointer transition-colors">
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
            className="sr-only"
          />
          <div className="w-8 h-8 rounded-[4px] bg-white border border-slate-300 flex items-center justify-center text-[#0B1E36] mb-2">
            <Upload className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-semibold text-slate-800">
            Klik untuk memilih{' '}
            <span className="text-[#0B1E36] font-bold underline underline-offset-2">
              foto pengurus
            </span>
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5">Mendukung format gambar</span>
        </label>
      )}
    </div>
  );

  const renderCardInti = (item: BaganStrukturItem, index: number, extraClassName = '') => {
    const tetap = isJabatanTetapPermanen(item, subOrmawa);
    const isPlaceholder = !item.nama.trim() || isNamaPlaceholderInti(item.nama);

    return (
      <div
        key={item.id}
        className={`group relative overflow-hidden bg-white border border-slate-300 rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.05)] px-4 py-3.5 flex justify-between items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1E36] hover:shadow-[0_6px_16px_-4px_rgba(11,30,54,0.14)] ${extraClassName}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#0B1E36] origin-left scale-x-0 transition-transform duration-200 group-hover:scale-x-100"
        />
        <div className="flex items-center gap-3 min-w-0">
          {item.foto ? (
            <img
              src={item.foto}
              alt={item.nama}
              className="w-10 h-10 rounded-[4px] object-cover shrink-0 border border-slate-300 bg-white"
            />
          ) : (
            <div className="w-10 h-10 bg-slate-100 border border-slate-200 rounded-[4px] flex items-center justify-center text-slate-700 font-bold text-xs shrink-0 transition-colors duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
              {getInisialInti(item.jabatan, index)}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-[0.05em] truncate transition-colors duration-200 group-hover:text-[#0B1E36]">
                {item.jabatan}
              </p>
              {index === 0 && (
                <span className="px-1.5 py-0.5 bg-[#0B1E36]/[0.06] text-[#0B1E36] border border-[#0B1E36]/20 text-[9px] font-bold tracking-[0.04em] rounded-[2px] shrink-0">
                  LEADER
                </span>
              )}
            </div>
            <p
              className={`text-xs truncate mt-0.5 transition-colors duration-200 ${
                isPlaceholder
                  ? 'font-medium text-slate-400 italic group-hover:text-[#0B1E36]/75'
                  : 'font-bold text-slate-900 group-hover:text-[#0B1E36]'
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
            className="inline-flex items-center gap-1 h-7 px-2.5 bg-white hover:bg-[#0B1E36] text-slate-700 hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-[4px] text-[11px] font-semibold transition-colors cursor-pointer"
            title="Edit nama & foto pengurus"
          >
            <SquarePen className="w-3 h-3" />
            <span>Edit</span>
          </button>
          {!tetap && (
            <button
              type="button"
              onClick={() => bukaKonfirmasiHapusItem(item)}
              className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-[4px] transition-colors cursor-pointer"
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
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoPanelSwap {
          0% {
            opacity: 0.35;
            transform: translateY(6px);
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
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-panel-switch {
          animation: sibeoPanelSwap 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-form-reveal {
          animation: sibeoFormReveal 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      <SidebarBiro currentMenu="struktur" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Panel */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                  PENGELOLAAN / STRUKTUR ORMAWA
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">SI-BEO Kemahasiswaan</span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Struktur Kepengurusan Ormawa
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
              <label
                htmlFor="filter-periode-struktur"
                className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 shrink-0"
              >
                Periode:
              </label>
              <div className="relative flex-1 sm:flex-initial sm:w-40">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="filter-periode-struktur"
                  value={periode}
                  onChange={(e) => handleUbahPeriode(e.target.value)}
                  className={selectPeriodeClass}
                >
                  {opsiPeriodeStruktur.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </header>

        {/* Banner Error Muat Data */}
        {loadError && (
          <div className="animate-panel-enter mb-4 px-4 py-2.5 bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-[4px] text-xs font-medium text-rose-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="truncate">{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError('')}
              className="w-6 h-6 rounded-[3px] text-rose-500 hover:bg-rose-100 hover:text-rose-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Tutup pesan error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Banner Entitas & Pengurus Aktif */}
        <section style={{ animationDelay: '45ms' }} className="animate-panel-enter mb-4 shrink-0">
          <div
            key={`banner-${switchKey}`}
            className="animate-panel-switch bg-[#0B1E36] text-white px-6 py-5 rounded-[4px] border border-[#0B1E36] shadow-[0_1px_2px_rgba(11,30,54,0.12)] flex flex-col md:flex-row justify-between items-start md:items-center gap-5"
          >
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] uppercase tracking-[0.08em] text-slate-300 font-bold block">
                KELOLA STRUKTUR {subOrmawa}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] leading-snug">
                {judulEntitas}
              </h2>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed pt-0.5">
                {isUkm
                  ? 'UKM terdiri dari beberapa unit kegiatan tanpa jabatan ketua/inti terpusat. Kelola seluruh unit, koordinator, dan anggota UKM pada periode terpilih.'
                  : `Kelola pengurus inti serta divisi, komisi, koordinator, dan anggota ${subOrmawa} pada periode terpilih.`}
              </p>
            </div>

            <div className="bg-white/[0.08] px-5 py-3.5 rounded-[4px] border border-white/15 flex items-center gap-4 shrink-0">
              <div className="w-10 h-10 rounded-[4px] bg-white/10 border border-white/15 flex items-center justify-center text-white shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-extrabold leading-none tabular-nums">
                  {hitungTotalPengurusAktif(daftarBagan, subOrmawa)}
                </p>
                <p className="text-[10px] text-slate-200 uppercase tracking-[0.06em] font-bold mt-1">
                  Pengurus aktif
                </p>
                <p className="text-[10px] text-slate-300/80 tabular-nums">T.A. {periode}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Panel Switcher Ormawa & Bagan Organisasi */}
        <section style={{ animationDelay: '90ms' }} className="animate-panel-enter mb-8 shrink-0">
          <div className={`${panelClass} overflow-hidden`}>
            {/* Tab Bar Switcher Ormawa */}
            <div className="px-5 py-3 bg-slate-50/75 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                Pilih Organisasi Mahasiswa
              </span>
              <div
                role="tablist"
                aria-label="Pilih Ormawa"
                className="inline-flex items-center p-1 bg-slate-200/60 border border-slate-300/80 rounded-[4px] gap-1 self-start sm:self-auto"
              >
                {(['BEM', 'BPM', 'MPM', 'UKM'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={subOrmawa === tab}
                    onClick={() => gantiSubOrmawa(tab)}
                    className={`px-4 py-1.5 rounded-[3px] text-xs font-bold tracking-[0.02em] transition-all cursor-pointer ${
                      subOrmawa === tab
                        ? 'bg-[#0B1E36] text-white shadow-[0_1px_2px_rgba(11,30,54,0.2)]'
                        : 'text-slate-600 hover:text-[#0B1E36] hover:bg-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div key={`bagan-${switchKey}`} className="animate-panel-switch">
              {/* Header Seksi Bagan */}
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[4px] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 text-[#0B1E36] flex items-center justify-center shrink-0 mt-0.5">
                    <Network className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-bold text-slate-900 leading-tight">
                      Bagan Organisasi ({judulEntitas} · {periode})
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isUkm
                        ? 'UKM tidak memiliki jabatan ketua/inti terpusat; seluruh unit, koordinator, dan anggota dikelola langsung oleh Biro Kemahasiswaan.'
                        : 'Jabatan inti permanen cukup diedit nama & fotonya; tombol tambah khusus untuk divisi/komisi baru.'}
                    </p>
                  </div>
                </div>

                {!bukaTambahDivisi && (
                  <button
                    type="button"
                    onClick={toggleFormTambahDivisi}
                    className="group inline-flex items-center justify-center gap-1.5 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-200 group-hover:text-white transition-colors" />
                    <span>{isUkm ? 'Tambah UKM' : 'Tambah Divisi'}</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-5">
                {/* Form Inline Tambah Divisi / UKM */}
                {bukaTambahDivisi && (
                  <form
                    onSubmit={handleTambahDivisi}
                    className="animate-form-reveal bg-slate-50/75 border border-slate-300 border-l-[3px] border-l-[#0B1E36] rounded-[4px] p-4 space-y-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#0B1E36] whitespace-nowrap">
                          {isUkm ? 'Tambah Unit Kegiatan Mahasiswa' : 'Tambah Divisi / Komisi Baru'}
                        </span>
                        <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                      </div>
                      <button
                        type="button"
                        disabled={isSavingDivisi}
                        onClick={() => setBukaTambahDivisi(false)}
                        className="w-7 h-7 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        aria-label="Tutup form"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="biro-tambah-divisi-jabatan" className={labelClass}>
                          {isUkm ? 'Nama UKM' : 'Nama Divisi / Komisi'}{' '}
                          <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="biro-tambah-divisi-jabatan"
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
                          className="w-full h-9 px-3 bg-white border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="biro-tambah-divisi-koordinator" className={labelClass}>
                          Koordinator <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="biro-tambah-divisi-koordinator"
                          type="text"
                          value={formTambahDivisi.koordinator}
                          onChange={(e) =>
                            setFormTambahDivisi({
                              ...formTambahDivisi,
                              koordinator: e.target.value,
                            })
                          }
                          placeholder="Nama koordinator"
                          className="w-full h-9 px-3 bg-white border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="biro-tambah-divisi-deskripsi" className={labelClass}>
                          Deskripsi Singkat{' '}
                          <span className="font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                          id="biro-tambah-divisi-deskripsi"
                          type="text"
                          value={formTambahDivisi.deskripsi}
                          onChange={(e) =>
                            setFormTambahDivisi({ ...formTambahDivisi, deskripsi: e.target.value })
                          }
                          placeholder={
                            isUkm ? 'Bidang kegiatan UKM' : 'Tugas pokok divisi / komisi'
                          }
                          className="w-full h-9 px-3 bg-white border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        disabled={isSavingDivisi}
                        onClick={() => setBukaTambahDivisi(false)}
                        className="h-9 px-4 bg-white border border-slate-300 hover:bg-slate-100 hover:border-slate-400 disabled:opacity-50 text-slate-700 rounded-[4px] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingDivisi}
                        className="h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] disabled:opacity-60 text-white rounded-[4px] text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.2)] cursor-pointer transition-colors"
                      >
                        {isSavingDivisi ? 'Menyimpan...' : isUkm ? 'Simpan UKM' : 'Simpan Divisi'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Kanvas Bagan Organisasi */}
                <div className="flex flex-col items-center bg-slate-50/75 rounded-[4px] border border-slate-200 p-5 md:p-7">
                  {/* Tier 1: Ketua */}
                  {ketua && renderCardInti(ketua, 0, 'w-full max-w-[380px]')}

                  {/* Konektor Ketua -> Wakil */}
                  {ketua && wakil && <div className="w-px h-6 bg-slate-300" aria-hidden="true" />}

                  {/* Tier 2: Wakil */}
                  {wakil && renderCardInti(wakil, 1, 'w-full max-w-[360px]')}

                  {/* Tier 3: Sekretaris & Bendahara */}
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
                                    idx === 0 ? 'left-1/2 -right-3' : '-left-3 right-1/2'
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
                        <span className="px-2.5 py-0.5 rounded-[2px] bg-white border border-slate-300 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                          Divisi &amp; Komisi
                        </span>
                        <div className="flex-1 h-px bg-slate-300/80" />
                      </div>
                      <div className="w-px h-5 bg-slate-300" />
                    </div>
                  )}

                  {/* Empty State */}
                  {daftarInti.length === 0 && daftarDivisi.length === 0 && (
                    <div className="py-12 px-6 text-center">
                      <div className="w-10 h-10 rounded-[4px] border border-slate-200 bg-white text-slate-400 flex items-center justify-center mx-auto mb-3">
                        <Network className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        Belum ada data {isUkm ? 'UKM' : 'struktur'} pada periode {periode}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Klik{' '}
                        <strong className="text-slate-700">
                          {isUkm ? 'Tambah UKM' : 'Tambah Divisi'}
                        </strong>{' '}
                        untuk menambahkan unit baru.
                      </p>
                    </div>
                  )}

                  {/* Grid Divisi / Komisi / Unit UKM */}
                  {daftarDivisi.length > 0 && (
                    <div className={`grid gap-4 w-full ${gridDivisiClass}`}>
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

                            <div className="group relative overflow-hidden flex-1 bg-white border border-slate-300 rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.05)] p-4 flex flex-col justify-between space-y-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1E36] hover:shadow-[0_6px_16px_-4px_rgba(11,30,54,0.14)]">
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#0B1E36] origin-left scale-x-0 transition-transform duration-200 group-hover:scale-x-100"
                              />

                              <div className="space-y-3">
                                <div className="flex justify-between items-start gap-2">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 leading-snug transition-colors duration-200 group-hover:text-[#0B1E36]">
                                      {divisi.jabatan}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                      {divisi.deskripsi ||
                                        (isUkm
                                          ? 'Unit Kegiatan Mahasiswa'
                                          : 'Bidang / divisi kepengurusan')}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => bukaEdit(divisi, false)}
                                    className="w-7 h-7 inline-flex items-center justify-center bg-white hover:bg-[#0B1E36] text-slate-600 hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-[4px] transition-colors cursor-pointer shrink-0"
                                    title={
                                      isUkm ? 'Edit UKM / koordinator' : 'Edit divisi/koordinator'
                                    }
                                    aria-label={
                                      isUkm ? 'Edit UKM / koordinator' : 'Edit divisi/koordinator'
                                    }
                                  >
                                    <SquarePen className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="pt-2.5 border-t border-slate-200">
                                  <p className="text-[9.5px] text-slate-400 uppercase font-bold tracking-[0.06em]">
                                    KOORDINATOR
                                  </p>
                                  <div className="flex items-center gap-2 mt-1 min-w-0">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                                        koordPlaceholder
                                          ? 'bg-slate-300'
                                          : 'bg-slate-500 group-hover:bg-[#0B1E36]'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <p
                                      className={`text-xs truncate transition-colors duration-200 ${
                                        koordPlaceholder
                                          ? 'font-medium text-slate-400 italic'
                                          : 'font-semibold text-slate-800 group-hover:text-[#0B1E36]'
                                      }`}
                                    >
                                      {divisi.koordinator || 'Nama Koordinator'}
                                    </p>
                                  </div>
                                </div>

                                <div className="pt-2.5 border-t border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[9.5px] text-slate-400 uppercase font-bold tracking-[0.06em] tabular-nums">
                                      ANGGOTA ({listAnggota.length})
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
                                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-[#0B1E36] text-[#0B1E36] hover:text-white border border-slate-300 hover:border-[#0B1E36] rounded-[2px] text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Anggota</span>
                                    </button>
                                  </div>

                                  {sedangInputAnggota && (
                                    <form
                                      onSubmit={(e) => handleTambahAnggotaDivisi(e, divisi.id)}
                                      className="flex items-center gap-1.5"
                                    >
                                      <input
                                        type="text"
                                        value={namaAnggotaBaru}
                                        onChange={(e) => setNamaAnggotaBaru(e.target.value)}
                                        placeholder="Nama anggota..."
                                        autoFocus
                                        className="flex-1 min-w-0 h-8 px-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#0B1E36] rounded-[4px] text-[11px] font-medium text-slate-900 placeholder:text-slate-400 outline-none"
                                        required
                                      />
                                      <button
                                        type="submit"
                                        disabled={isSavingAnggota}
                                        className="h-8 px-2.5 bg-[#0B1E36] hover:bg-[#173A68] disabled:opacity-60 text-white rounded-[4px] text-[10px] font-semibold cursor-pointer shrink-0 transition-colors"
                                      >
                                        {isSavingAnggota ? '...' : 'Simpan'}
                                      </button>
                                    </form>
                                  )}

                                  {listAnggota.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                      {listAnggota.map((anggota, idxAnggota) => (
                                        <span
                                          key={`${divisi.id}-anggota-${idxAnggota}`}
                                          className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-[2px] text-[11px] font-medium"
                                        >
                                          <span className="truncate max-w-[130px]">{anggota}</span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              bukaKonfirmasiHapusAnggota(
                                                divisi,
                                                anggota,
                                                idxAnggota
                                              )
                                            }
                                            className="p-0.5 rounded-[2px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                            title={`Hapus ${anggota}`}
                                            aria-label={`Hapus ${anggota}`}
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-[10.5px] text-slate-400 italic">
                                      Belum ada anggota ditambahkan
                                    </p>
                                  )}
                                </div>
                              </div>

                              {!tetap && (
                                <div className="pt-2.5 border-t border-slate-200 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => bukaKonfirmasiHapusItem(divisi)}
                                    className="inline-flex items-center gap-1 h-7 px-2.5 bg-white hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-[4px] text-[10px] font-semibold transition-colors cursor-pointer"
                                    title={isUkm ? 'Hapus UKM' : 'Hapus divisi'}
                                  >
                                    <Trash2 className="w-3 h-3" />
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
            </div>
          </div>
        </section>

        {/* Footer SI-BEO */}
        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-[4px] bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-[#0B1E36] tracking-tight block">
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

      {/* ================= MODAL KONFIRMASI HAPUS ================= */}
      {targetHapus && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isDeleting) setTargetHapus(null);
          }}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 border-t-[3px] border-t-rose-600 shadow-2xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>

            {targetHapus.kind === 'item' ? (
              <>
                <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
                  Hapus {targetHapus.item.jabatan} ini?
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed mb-5">
                  {targetHapus.item.koordinator
                    ? `Koordinator: ${targetHapus.item.koordinator} (${subOrmawa} · ${periode})`
                    : `${targetHapus.item.nama} (${subOrmawa} · ${periode})`}
                </p>
              </>
            ) : (
              <>
                <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
                  Hapus anggota &ldquo;{targetHapus.namaAnggota}&rdquo;?
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed mb-5">
                  Anggota akan dihapus dari {targetHapus.divisi.jabatan} ({subOrmawa} · {periode}).
                </p>
              </>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setTargetHapus(null)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleKonfirmasiHapus}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 disabled:opacity-60 text-white text-xs font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                {isDeleting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL EDIT STRUKTUR ================= */}
      {editItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isSavingEdit) setEditItem(null);
          }}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center gap-3 px-5 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <SquarePen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0B1E36] truncate">
                    Edit Struktur ({labelModalEdit})
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {editIsDivisi
                      ? isUkm
                        ? 'Perbarui data unit UKM dan koordinator'
                        : 'Perbarui data divisi / komisi dan koordinator'
                      : 'Perbarui nama dan foto pengurus'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => setEditItem(null)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSimpanEdit}>
              <div className="p-5 space-y-4 text-xs">
                <div>
                  <label htmlFor="biro-edit-struktur-jabatan" className={labelClass}>
                    {isUkm ? 'Nama UKM' : 'Jabatan / Nama Divisi'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="biro-edit-struktur-jabatan"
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
                      <label htmlFor="biro-edit-struktur-koordinator" className={labelClass}>
                        Nama Koordinator <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="biro-edit-struktur-koordinator"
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
                      <label htmlFor="biro-edit-struktur-deskripsi" className={labelClass}>
                        Deskripsi Singkat{' '}
                        <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <input
                        id="biro-edit-struktur-deskripsi"
                        type="text"
                        value={formEdit.deskripsi}
                        onChange={(e) => setFormEdit({ ...formEdit, deskripsi: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label htmlFor="biro-edit-struktur-nama" className={labelClass}>
                        Nama Pengurus <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="biro-edit-struktur-nama"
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
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setEditItem(null)}
                  className="h-9 px-4 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 disabled:opacity-50 text-slate-700 rounded-[4px] text-xs font-semibold cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] disabled:opacity-60 text-white rounded-[4px] text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.2)] cursor-pointer transition-colors"
                >
                  {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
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