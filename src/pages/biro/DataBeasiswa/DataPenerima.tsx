import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  SlidersHorizontal,
  Upload,
  X,
  UserPlus,
  UserPen,
  AlertTriangle,
  ChevronDown,
  Lock,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { SidebarBiro } from '../components/SidebarBiro';
import {
  ambilSemuaPenerimaBeasiswa,
  simpanSemuaPenerimaBeasiswa,
  perbaruiPenerimaBeasiswa,
  upsertPenerimaBeasiswa,
  hapusPenerimaBeasiswa,
  EVENT_PENERIMA_UPDATED,
  type PenerimaBeasiswaItem,
} from '../../../utils/penerimaBeasiswaStorage';
import {
  EVENT_PERIODE_UPDATED,
  ambilPeriodeAktif,
  normalisasiTahunPeriode,
} from '../../../utils/periodeStorage';

import { endSession } from '../../../utils/authStorage';
type StatusPenerimaBaru = 'Penerima' | 'Selesai' | 'Diberhentikan';

type MahasiswaPenerima = Omit<PenerimaBeasiswaItem, 'status'> & {
  status: StatusPenerimaBaru;
};

interface ArsipRiwayatBeasiswa {
  id: string;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: string;
  periode: string;
  sumber: 'Penerima' | 'Calon Penerima';
  diarsipkanPada: string;
}

const STORAGE_KEY_CALON = 'sibeo_calon_penerima_beasiswa';
const STORAGE_KEY_RIWAYAT = 'sibeo_riwayat_beasiswa';
const EVENT_CALON_UPDATED = 'sibeo_calon_penerima_updated';
const EVENT_RIWAYAT_UPDATED = 'sibeo_riwayat_beasiswa_updated';
const NIM_DUMMY = new Set(['22041001', '23021005', '23051007', '21011012']);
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

interface CalonBeasiswaMasuk {
  id: string;
  nim: string;
  nama: string;
  semester: number | string;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: string;
  periode: string;
}

const normalisasiStatusPenerima = (status?: string): StatusPenerimaBaru => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'selesai' || s === 'mantan penerima') return 'Selesai';
  if (s === 'diberhentikan' || s === 'dikeluarkan') return 'Diberhentikan';
  return 'Penerima';
};

const mapBeasiswaCalon = (beasiswa?: string): string => {
  if (beasiswa === 'VDMI') return 'VDMI';
  if (beasiswa === 'Kebanksentralan' || beasiswa === 'BI' || beasiswa === 'Prestasi') {
    return 'Kebanksentralan';
  }
  return 'KIP Kuliah';
};

const ambilArsipRiwayatByNim = (nim?: string): ArsipRiwayatBeasiswa[] => {
  const nimTarget = String(nim || '').trim().toLowerCase();
  if (!nimTarget) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RIWAYAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: ArsipRiwayatBeasiswa) =>
        String(item?.nim || '').trim().toLowerCase() === nimTarget
    );
  } catch {
    return [];
  }
};

const simpanArsipRiwayat = (arsipBaru: ArsipRiwayatBeasiswa): void => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RIWAYAT);
    const existing: ArsipRiwayatBeasiswa[] = raw ? JSON.parse(raw) : [];
    const daftar = Array.isArray(existing) ? existing : [];
    const sudahAda = daftar.some((item) => item.id === arsipBaru.id);
    const updated = sudahAda
      ? daftar.map((item) => (item.id === arsipBaru.id ? arsipBaru : item))
      : [...daftar, arsipBaru];
    localStorage.setItem(STORAGE_KEY_RIWAYAT, JSON.stringify(updated));
    window.dispatchEvent(new Event(EVENT_RIWAYAT_UPDATED));
  } catch (error) {
    console.error('Gagal menyimpan arsip riwayat beasiswa:', error);
  }
};

const bersihkanDummyDanDuplikat = (
  items: Array<PenerimaBeasiswaItem | MahasiswaPenerima>
): MahasiswaPenerima[] => {
  const seen = new Set<string>();
  const hasil: MahasiswaPenerima[] = [];

  for (const item of items) {
    const nimBersih = String(item.nim || '').trim();
    const nimKey = nimBersih.toLowerCase();
    const periodeKey = normalisasiTahunPeriode(item.periode);

    if (!nimBersih || NIM_DUMMY.has(nimBersih)) continue;

    const kunci = `${nimKey}|${periodeKey}`;
    if (!seen.has(kunci)) {
      seen.add(kunci);
      hasil.push({
        ...item,
        nim: nimBersih,
        periode: periodeKey,
        status: normalisasiStatusPenerima(item.status),
      });
    }
  }

  return hasil;
};

const sinkronkanCalonPenerimaAktif = (): MahasiswaPenerima[] => {
  try {
    const rawCalon = localStorage.getItem(STORAGE_KEY_CALON);
    if (rawCalon) {
      const daftarCalon: Partial<CalonBeasiswaMasuk>[] = JSON.parse(rawCalon);
      if (Array.isArray(daftarCalon)) {
        const semuaSaatIni = ambilSemuaPenerimaBeasiswa();
        daftarCalon
          .filter((c) => c.status === 'Penerima' && c.nim && c.nama)
          .forEach((c) => {
            const nimBersih = String(c.nim).trim();
            if (NIM_DUMMY.has(nimBersih)) return;

            const periodeNorm = normalisasiTahunPeriode(c.periode);
            const sudahAda = semuaSaatIni.find(
              (p) =>
                p.nim.trim().toLowerCase() === nimBersih.toLowerCase() &&
                normalisasiTahunPeriode(p.periode) === periodeNorm
            );

            if (sudahAda) return;

            upsertPenerimaBeasiswa({
              nim: nimBersih,
              nama: String(c.nama).trim(),
              semester: Number(c.semester) || 1,
              fakultas: c.fakultas || 'TEKNIK',
              prodi: c.prodi || 'Informatika',
              beasiswa: mapBeasiswaCalon(c.mendaftarBeasiswa),
              status: 'Penerima',
              periode: periodeNorm,
            });
          });
      }
    }
  } catch (error) {
    console.error('Gagal menyinkronkan calon penerima ke data penerima:', error);
  }

  const semua = ambilSemuaPenerimaBeasiswa();
  const bersih = bersihkanDummyDanDuplikat(semua);
  const berbeda =
    bersih.length !== semua.length ||
    bersih.some(
      (item, i) =>
        item.id !== semua[i]?.id ||
        item.nim !== semua[i]?.nim ||
        item.status !== semua[i]?.status
    );

  if (berbeda) {
    simpanSemuaPenerimaBeasiswa(bersih as unknown as PenerimaBeasiswaItem[]);
  }
  return bersih;
};

const ambilRiwayatCalonByNim = (nim?: string): Partial<CalonBeasiswaMasuk>[] => {
  const nimTarget = String(nim || '').trim().toLowerCase();
  if (!nimTarget) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CALON);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: Partial<CalonBeasiswaMasuk>) =>
        String(item?.nim || '').trim().toLowerCase() === nimTarget
    );
  } catch {
    return [];
  }
};

const daftarkanUlangKeCalonPenerima = (
  lama: MahasiswaPenerima,
  calonBaru: CalonBeasiswaMasuk
): void => {
  // 1. Arsipkan rekaman lama yang Selesai / Diberhentikan ke riwayat permanen
  simpanArsipRiwayat({
    id: `arsip-${lama.id}`,
    nim: lama.nim,
    nama: lama.nama,
    semester: lama.semester,
    fakultas: lama.fakultas,
    prodi: lama.prodi,
    beasiswa: lama.beasiswa,
    status: lama.status,
    periode: lama.periode,
    sumber: 'Penerima',
    diarsipkanPada: new Date().toISOString(),
  });

  // 2. Hapus rekaman lama dari daftar aktif Data Penerima
  hapusPenerimaBeasiswa(lama.id);

  // 3. Masukkan pengajuan baru ke Data Calon Penerima
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CALON);
    const existing: CalonBeasiswaMasuk[] = raw ? JSON.parse(raw) : [];
    const daftarBaru = Array.isArray(existing) ? [...existing, calonBaru] : [calonBaru];
    localStorage.setItem(STORAGE_KEY_CALON, JSON.stringify(daftarBaru));
    window.dispatchEvent(new Event(EVENT_CALON_UPDATED));
  } catch (error) {
    console.error('Gagal menambahkan pendaftaran calon penerima baru:', error);
  }
};

const prodiMapping: Record<string, string[]> = {
  'TEKNIK': ['Informatika', 'Elektro', 'Sipil', 'Industri'],
  'PERTANIAN': ['Agribisnis'],
  'EKONOMI DAN BISNIS': ['Manajemen', 'Akuntansi'],
  'HUKUM': ['Ilmu Hukum'],
  'KEPERAWATAN': ['Fisioterapi', 'Ilmu Keperawatan', 'Profesi Ners'],
  'PARIWISATA': ['Hospitality dan Pariwisata'],
  'ILMU PENDIDIKAN': ['Pendidikan Guru SD'],
  'KEDOKTERAN': ['Kedokteran']
};

const filterKosong = {
  beasiswa: '',
  fakultas: '',
  prodi: '',
  statusMahasiswa: ''
};

const ambilNilaiKolom = (row: Record<string, unknown>, keys: string[]): string => {
  const normalizedEntries = Object.entries(row).map(([k, v]) => [
    k.toLowerCase().replace(/[^a-z0-9]/g, ''),
    v,
  ]);

  for (const target of keys) {
    const cleanTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '');
    const found = normalizedEntries.find(([k]) => k === cleanTarget);
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
};

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors disabled:bg-slate-100/90 disabled:text-slate-600 disabled:font-semibold disabled:cursor-not-allowed';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

const disabledFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-100/90 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none cursor-not-allowed';

export const DataPenerima: React.FC = () => {
  const [search, setSearch] = useState('');
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(() =>
    buatPeriodeDasarTahunAkademik()
  );
  const [periode, setPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [currentPage, setCurrentPage] = useState(1);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedMhs, setSelectedMhs] = useState<MahasiswaPenerima | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');

  const [uploadBeasiswa, setUploadBeasiswa] = useState<string>('KIP Kuliah');
  const [uploadPeriode, setUploadPeriode] = useState<string>(() => {
    const dasar = buatPeriodeDasarTahunAkademik();
    const aktif = ambilPeriodeAktif();
    return dasar.includes(aktif) ? aktif : dasar[0];
  });
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [uploadRows, setUploadRows] = useState<
    Array<{
      nim: string;
      nama: string;
      semester: number;
      fakultas: string;
      prodi: string;
    }>
  >([]);
  const [uploadError, setUploadError] = useState<string>('');

  const [activeModal, setActiveModal] = useState<
    'edit' | 'konfirmasi-baru' | 'daftar-baru' | 'hapus' | null
  >(null);

  const [formData, setFormData] = useState<{
    nim: string;
    nama: string;
    semester: string;
    fakultas: string;
    prodi: string;
    beasiswa: string;
    status: StatusPenerimaBaru;
    periode: string;
  }>({
    nim: '',
    nama: '',
    semester: '6',
    fakultas: 'TEKNIK',
    prodi: 'Informatika',
    beasiswa: 'KIP Kuliah',
    status: 'Penerima',
    periode: buatPeriodeDasarTahunAkademik()[0]
  });

  const [filterState, setFilterState] = useState(filterKosong);

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  const [dataMahasiswa, setDataMahasiswa] = useState<MahasiswaPenerima[]>(() =>
    sinkronkanCalonPenerimaAktif()
  );

  useEffect(() => {
    const muatPenerima = () => setDataMahasiswa(sinkronkanCalonPenerimaAktif());
    const muatPeriode = () => {
      const opsiBaru = buatPeriodeDasarTahunAkademik();
      setDaftarPeriodeMaster(opsiBaru);
      if (!opsiBaru.includes(periode)) {
        const aktif = ambilPeriodeAktif();
        setPeriode(opsiBaru.includes(aktif) ? aktif : opsiBaru[0]);
      }
    };

    muatPenerima();
    muatPeriode();
    window.addEventListener(EVENT_PENERIMA_UPDATED, muatPenerima);
    window.addEventListener(EVENT_CALON_UPDATED, muatPenerima);
    window.addEventListener(EVENT_RIWAYAT_UPDATED, muatPenerima);
    window.addEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
    window.addEventListener('storage', muatPenerima);
    window.addEventListener('storage', muatPeriode);
    return () => {
      window.removeEventListener(EVENT_PENERIMA_UPDATED, muatPenerima);
      window.removeEventListener(EVENT_CALON_UPDATED, muatPenerima);
      window.removeEventListener(EVENT_RIWAYAT_UPDATED, muatPenerima);
      window.removeEventListener(EVENT_PERIODE_UPDATED, muatPeriode);
      window.removeEventListener('storage', muatPenerima);
      window.removeEventListener('storage', muatPeriode);
    };
  }, [periode]);

  const opsiPeriodeTersedia = Array.from(
    new Set([
      ...buatPeriodeDasarTahunAkademik(),
      ...daftarPeriodeMaster,
      periode,
      uploadPeriode,
      formData.periode,
      ...dataMahasiswa.map((item) => normalisasiTahunPeriode(item.periode)),
    ].filter((p) => p && p !== '2024/2025' && p !== '2025/2026'))
  );

  const handleFileExcelChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    setUploadRows([]);
    setUploadFileName('');

    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
      });

      const parsedRows = rawRows
        .map((row) => {
          const nim = ambilNilaiKolom(row, ['nim']);
          const nama = ambilNilaiKolom(row, ['namalengkap', 'nama', 'namamahasiswa']);
          const semesterRaw = ambilNilaiKolom(row, ['semester', 'smt']);
          const fakultasRaw = ambilNilaiKolom(row, ['fakultas', 'fak']).toUpperCase();
          const prodiRaw = ambilNilaiKolom(row, ['programstudi', 'prodi', 'jurusan']);

          const fakultas = prodiMapping[fakultasRaw] ? fakultasRaw : fakultasRaw || 'TEKNIK';
          const prodi = prodiRaw || prodiMapping[fakultas]?.[0] || 'Informatika';
          const semester = Number(String(semesterRaw).replace(/[^0-9]/g, '')) || 1;

          return {
            nim,
            nama,
            semester,
            fakultas,
            prodi,
          };
        })
        .filter((r) => r.nim && r.nama);

      if (parsedRows.length === 0) {
        setUploadError('Tidak ada data valid (pastikan terdapat kolom NIM dan Nama Lengkap).');
        return;
      }

      setUploadFileName(file.name);
      setUploadRows(parsedRows);
    } catch {
      setUploadError('Gagal membaca file Excel. Pastikan format file .xlsx, .xls, atau .csv valid.');
    }
  };

  const handleSimpanUploadExcel = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadRows.length === 0) {
      setUploadError('Pilih file Excel terlebih dahulu.');
      return;
    }

    const periodeDipilih = normalisasiTahunPeriode(uploadPeriode || periode);

    uploadRows.forEach((row) => {
      if (NIM_DUMMY.has(row.nim)) return;
      upsertPenerimaBeasiswa({
        nim: row.nim,
        nama: row.nama,
        semester: row.semester,
        fakultas: row.fakultas,
        prodi: row.prodi,
        beasiswa: uploadBeasiswa,
        status: 'Penerima',
        periode: periodeDipilih,
      });
    });

    setDataMahasiswa(sinkronkanCalonPenerimaAktif());
    setPeriode(periodeDipilih);
    setCurrentPage(1);
    setIsUploadOpen(false);
    setUploadFileName('');
    setUploadRows([]);
    setUploadError('');
  };

  const handleOpenDetail = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (mhs: MahasiswaPenerima) => {
    if (mhs.status === 'Diberhentikan' || mhs.status === 'Selesai') return;
    setSelectedMhs(mhs);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(mhs.semester),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      beasiswa: mhs.beasiswa,
      status: normalisasiStatusPenerima(mhs.status),
      periode: normalisasiTahunPeriode(mhs.periode || periode)
    });
    setActiveModal('edit');
  };

  const handleOpenKonfirmasiDaftarBaru = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    setActiveModal('konfirmasi-baru');
  };

  const handleOpenFormDaftarBaru = (mhs: MahasiswaPenerima) => {
    setSelectedMhs(mhs);
    const semesterBerikutnya = Math.min(8, (Number(mhs.semester) || 1) + 1);
    setFormData({
      nim: mhs.nim,
      nama: mhs.nama,
      semester: String(semesterBerikutnya),
      fakultas: mhs.fakultas,
      prodi: mhs.prodi,
      beasiswa: 'KIP Kuliah',
      status: 'Penerima',
      periode: normalisasiTahunPeriode(periode),
    });
    setActiveModal('daftar-baru');
  };

  const handleOpenHapus = (mhs: MahasiswaPenerima) => {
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
    ? prodiMapping[filterState.fakultas] || []
    : [];
  const availableProdiForm = prodiMapping[formData.fakultas] || ['Informatika'];

  const dataTerfilter = bersihkanDummyDanDuplikat(
    dataMahasiswa.filter((item) => {
      const statusNorm = normalisasiStatusPenerima(item.status);
      const cocokPeriode = normalisasiTahunPeriode(item.periode) === normalisasiTahunPeriode(periode);
      const cocokCari =
        item.nama.toLowerCase().includes(search.toLowerCase()) ||
        item.nim.includes(search);
      const cocokBeasiswa =
        !filterState.beasiswa || item.beasiswa === filterState.beasiswa;
      const cocokFakultas =
        !filterState.fakultas || item.fakultas === filterState.fakultas;
      const cocokProdi = !filterState.prodi || item.prodi === filterState.prodi;
      const cocokStatus =
        !filterState.statusMahasiswa || statusNorm === filterState.statusMahasiswa;
      return (
        cocokPeriode &&
        cocokCari &&
        cocokBeasiswa &&
        cocokFakultas &&
        cocokProdi &&
        cocokStatus
      );
    })
  );

  const totalNimUnik = dataTerfilter.length;
  const totalPages = Math.max(1, Math.ceil(totalNimUnik / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const dataHalaman = dataTerfilter.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const arsipRiwayatTerkait = selectedMhs
    ? ambilArsipRiwayatByNim(selectedMhs.nim)
    : [];

  const riwayatPenerimaLain = selectedMhs
    ? bersihkanDummyDanDuplikat(dataMahasiswa).filter(
        (m) =>
          m.nim.toLowerCase() === selectedMhs.nim.toLowerCase() &&
          m.id !== selectedMhs.id
      )
    : [];

  const riwayatSeleksiCalon = selectedMhs ? ambilRiwayatCalonByNim(selectedMhs.nim) : [];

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
      <SidebarBiro currentMenu="beasiswa-penerima" onLogout={handleLogout} />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb, Periode & Tombol Unggah Excel */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">BEASISWA / BASIS DATA</p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Data Penerima</h1>
            <p className="text-xs text-gray-500 mt-0.5">Data mahasiswa penerima beasiswa, riwayat penerimaan, serta pengelolaan data.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-2xl border border-gray-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <span className="text-xs font-bold text-gray-500">Periode:</span>
              <select
                value={periode}
                onChange={(e) => {
                  setPeriode(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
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
                setUploadPeriode(periode);
                setUploadError('');
                setUploadFileName('');
                setUploadRows([]);
                setIsUploadOpen(true);
              }}
              className="px-4 py-2.5 bg-[#0B2545] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah Excel</span>
            </button>
          </div>
        </div>

        {pesanSukses && (
          <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
            <span>{pesanSukses}</span>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Kartu Pencarian & Filter */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">Cari Nama atau NIM Mahasiswa</label>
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
                onClick={() => setIsFilterOpen(true)}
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

        {/* Kartu Daftar Mahasiswa */}
        <section
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-24"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Daftar mahasiswa</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">Menampilkan data mahasiswa penerima beasiswa</p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Penerima: <span className="text-[#1B5299]">{totalNimUnik} Mahasiswa</span>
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
                  <th className="p-3.5">BEASISWA AKTIF</th>
                  <th className="p-3.5 text-center">KETERANGAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dataHalaman.length > 0 ? (
                  dataHalaman.map((item: MahasiswaPenerima) => {
                    const terkunci =
                      item.status === 'Diberhentikan' || item.status === 'Selesai';
                    return (
                      <tr key={item.id}>
                        <td className="p-3.5 font-mono text-gray-600 font-semibold">{item.nim}</td>
                        <td className="p-3.5 font-bold text-gray-900">{item.nama}</td>
                        <td className="p-3.5 text-center text-gray-600">{item.semester}</td>
                        <td className="p-3.5 text-gray-600">{item.fakultas}</td>
                        <td className="p-3.5 text-gray-600">{item.prodi}</td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                            {item.beasiswa}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-semibold ${
                            item.status === 'Penerima' ? 'bg-emerald-100 text-emerald-700' :
                            item.status === 'Selesai' ? 'bg-blue-100 text-blue-700' :
                            'bg-red-100 text-red-600'
                          }`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex justify-center items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(item)}
                              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-700 rounded-xl font-semibold text-xs transition-all duration-200 cursor-pointer"
                            >
                              Detail
                            </button>
                            {terkunci ? (
                              <button
                                type="button"
                                onClick={() => handleOpenKonfirmasiDaftarBaru(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-amber-500/12 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-400/35 hover:border-amber-500 rounded-xl transition-all duration-200 cursor-pointer"
                                title={`Data terkunci (${item.status}) · Klik untuk mendaftarkan beasiswa baru`}
                                aria-label="Data terkunci"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="w-8 h-8 inline-flex items-center justify-center bg-[#0F294A]/10 hover:bg-[#0F294A] text-[#0F294A] hover:text-amber-300 border border-[#0F294A]/20 hover:border-[#0F294A] rounded-xl transition-all duration-200 cursor-pointer"
                                title="Edit"
                                aria-label="Edit"
                              >
                                <SquarePen className="w-3.5 h-3.5" />
                              </button>
                            )}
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
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="p-10 text-center">
                      <p className="text-xs font-semibold text-gray-500">Belum ada data penerima beasiswa</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Data mahasiswa penerima pada periode {periode} akan tampil di sini.
                      </p>
                    </td>
                  </tr>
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
                >
                  ◄
                </button>
              )}
              {safePage < totalPages && (
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 bg-[#0B1E36] text-white rounded-lg flex items-center justify-center cursor-pointer shadow-sm"
                >
                  ►
                </button>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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

      {/* MODAL UNGGAH EXCEL */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Unggah Data Penerima (Excel)</h3>
                <p className="text-[10px] text-gray-500">Semua baris akan dicatat otomatis dengan keterangan Penerima</p>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSimpanUploadExcel} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa Aktif</label>
                <select
                  value={uploadBeasiswa}
                  onChange={(e) => setUploadBeasiswa(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="KIP Kuliah">KIP Kuliah</option>
                  <option value="VDMI">VDMI</option>
                  <option value="Kebanksentralan">Kebanksentralan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode Penerimaan</label>
                <select
                  value={uploadPeriode}
                  onChange={(e) => setUploadPeriode(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  {opsiPeriodeTersedia.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">File Excel (.xlsx, .xls, .csv)</label>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileExcelChange}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-gray-50/70 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B2545] file:text-white cursor-pointer"
                  required
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Kolom yang dibaca: NIM, Nama Lengkap, Semester, Fakultas, Program Studi. Keterangan otomatis diisi <span className="font-semibold text-gray-600">Penerima</span>.
                </p>
              </div>

              {uploadError && (
                <p className="text-[11px] text-red-600 font-medium">{uploadError}</p>
              )}

              {uploadRows.length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
                  File <span className="font-bold">{uploadFileName}</span> terbaca: <span className="font-bold">{uploadRows.length}</span> nama mahasiswa siap dicatat sebagai <span className="font-bold">Penerima</span> ({uploadBeasiswa}).
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-5 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Simpan Data Excel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL (MURNI READ-ONLY UNTUK INFORMASI & RIWAYAT) */}
      {isDetailOpen && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">INFORMASI &amp; RIWAYAT</p>
                <h3 className="text-base font-bold text-[#0B2545] mt-0.5">Detail Penerima Beasiswa</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-gray-400 font-bold text-xs cursor-pointer"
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
                    : selectedMhs.status === 'Selesai'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                ● {selectedMhs.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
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
            </div>

            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                DATA PENERIMAAN SAAT INI
              </p>
              <div className="p-3.5 border border-blue-100/80 bg-blue-50/40 rounded-xl flex justify-between items-center gap-3">
                <div>
                  <p className="font-bold text-xs text-gray-900">{selectedMhs.beasiswa}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    Semester {selectedMhs.semester} · Status:{' '}
                    <span className="font-semibold text-gray-700">{selectedMhs.status}</span>
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    selectedMhs.status === 'Penerima'
                      ? 'bg-emerald-100 text-emerald-700'
                      : selectedMhs.status === 'Selesai'
                      ? 'bg-blue-100 text-blue-700'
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

              {arsipRiwayatTerkait.length === 0 &&
              riwayatPenerimaLain.length === 0 &&
              riwayatSeleksiCalon.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-[11px] text-gray-400">
                  Belum ada catatan riwayat beasiswa lain atau seleksi tambahan untuk NIM ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {arsipRiwayatTerkait.map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{a.beasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Riwayat {a.sumber} · Semester {a.semester}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          a.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'Selesai'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                  ))}

                  {riwayatPenerimaLain.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">{r.beasiswa}</p>
                        <p className="text-[10px] text-gray-500">
                          Data Penerima · Semester {r.semester}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          r.status === 'Penerima'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'Selesai'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}

                  {riwayatSeleksiCalon.map((c, idx) => (
                    <div
                      key={c.id || `${c.nim}-${c.semester}-${idx}`}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex justify-between items-center gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-800">
                          {c.mendaftarBeasiswa || 'Beasiswa'}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          Riwayat Pendaftaran · Semester {c.semester || '-'}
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
                        {c.status || 'Terdaftar'}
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
                className="px-5 py-2 bg-[#1B5299] text-white rounded-lg font-semibold text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA (KHUSUS STATUS AKTIF PENERIMA) */}
      {activeModal === 'edit' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 p-6">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Edit Data Penerima</h3>
                  <p className="text-[10px] text-gray-500">
                    Perbarui data dan status keterangan penerima beasiswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-gray-400 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const itemDiperbarui: MahasiswaPenerima = {
                  ...selectedMhs,
                  ...formData,
                  semester: Number(formData.semester) || selectedMhs.semester,
                  status: normalisasiStatusPenerima(formData.status),
                  periode: normalisasiTahunPeriode(formData.periode || periode),
                };

                perbaruiPenerimaBeasiswa(
                  itemDiperbarui as unknown as PenerimaBeasiswaItem
                );

                const semuaSekarang = ambilSemuaPenerimaBeasiswa();
                const daftarUpdated = semuaSekarang.map((item) =>
                  item.id === selectedMhs.id
                    ? { ...item, ...itemDiperbarui }
                    : item
                );
                simpanSemuaPenerimaBeasiswa(
                  daftarUpdated as unknown as PenerimaBeasiswaItem[]
                );

                setDataMahasiswa(bersihkanDummyDanDuplikat(daftarUpdated));
                setActiveModal(null);
              }}
              className="space-y-4 pt-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">NIM</label>
                  <input
                    type="text"
                    value={formData.nim}
                    onChange={(e) => setFormData({ ...formData, nim: e.target.value })}
                    className={inputFieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Semester</label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectFieldClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => (
                        <option key={s} value={s}>Semester {s}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Fakultas</label>
                  <div className="relative">
                    <select
                      value={formData.fakultas}
                      onChange={(e) => {
                        const fak = e.target.value;
                        setFormData({ ...formData, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' });
                      }}
                      className={selectFieldClass}
                    >
                      {Object.keys(prodiMapping).map((f: string) => (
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
                      value={formData.prodi}
                      onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                      className={selectFieldClass}
                    >
                      {availableProdiForm.map((p: string) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Beasiswa</label>
                  <div className="relative">
                    <select
                      value={formData.beasiswa}
                      onChange={(e) => setFormData({ ...formData, beasiswa: e.target.value })}
                      className={selectFieldClass}
                    >
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Kebanksentralan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Keterangan</label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          status: e.target.value as StatusPenerimaBaru,
                        })
                      }
                      className={selectFieldClass}
                    >
                      <option value="Penerima">Penerima</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Diberhentikan">Diberhentikan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Periode Penerimaan</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>{tahun}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {(formData.status === 'Selesai' || formData.status === 'Diberhentikan') && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Perhatian: Setelah disimpan sebagai <span className="font-bold">{formData.status}</span>, baris ini akan terkunci. Klik ikon gembok kapan saja jika mahasiswa ini mendaftar program beasiswa baru.
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-100 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-6 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SAAT KLIK GEMBOK */}
      {activeModal === 'konfirmasi-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 border border-gray-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-900">
                  Data Beasiswa Terkunci ({selectedMhs.status})
                </h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {selectedMhs.nama} ({selectedMhs.nim}) · {selectedMhs.beasiswa} (Semester {selectedMhs.semester})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-gray-700 space-y-1.5 leading-relaxed">
              <p>
                Data penerimaan ini sudah bersifat final dan tidak dapat diedit lagi.
              </p>
              <p>
                Ingin mendaftarkan mahasiswa ini ke program beasiswa baru? Rekaman lama akan otomatis diarsipkan ke riwayat dan mahasiswa dipindahkan ke <span className="font-bold text-[#1B5299]">Data Calon Penerima</span>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleOpenFormDaftarBaru(selectedMhs)}
                className="py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ya, Daftarkan Baru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM DAFTAR BEASISWA BARU */}
      {activeModal === 'daftar-baru' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Pendaftaran Beasiswa Baru</h3>
                  <p className="text-[10px] text-gray-500">
                    Riwayat lama diarsipkan · Mahasiswa berpindah ke Data Calon Penerima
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const periodeDipilih = normalisasiTahunPeriode(formData.periode || periode);
                daftarkanUlangKeCalonPenerima(selectedMhs, {
                  id: `calon-${Date.now()}`,
                  nim: selectedMhs.nim,
                  nama: selectedMhs.nama,
                  semester: formData.semester,
                  fakultas: formData.fakultas,
                  prodi: formData.prodi,
                  mendaftarBeasiswa: formData.beasiswa,
                  status: 'Calon Penerima',
                  periode: periodeDipilih,
                });
                setDataMahasiswa(sinkronkanCalonPenerimaAktif());
                setPesanSukses(
                  `${selectedMhs.nama} (${selectedMhs.nim}) telah dipindahkan ke Data Calon Penerima untuk pengajuan ${formData.beasiswa} (Semester ${formData.semester}). Riwayat lama tersimpan di arsip.`
                );
                setActiveModal(null);
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    value={selectedMhs.nama}
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">NIM</label>
                  <input
                    type="text"
                    value={selectedMhs.nim}
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Semester</label>
                  <div className="relative">
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                      className={selectFieldClass}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s: number) => (
                        <option key={s} value={s}>Semester {s}</option>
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
                        const fak = e.target.value;
                        setFormData({ ...formData, fakultas: fak, prodi: prodiMapping[fak]?.[0] || '' });
                      }}
                      className={selectFieldClass}
                    >
                      {Object.keys(prodiMapping).map((f: string) => (
                        <option key={f} value={f}>{f}</option>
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
                      {availableProdiForm.map((p: string) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Mendaftar Beasiswa Baru</label>
                  <div className="relative">
                    <select
                      value={formData.beasiswa}
                      onChange={(e) => setFormData({ ...formData, beasiswa: e.target.value })}
                      className={selectFieldClass}
                    >
                      <option value="KIP Kuliah">KIP Kuliah</option>
                      <option value="VDMI">VDMI</option>
                      <option value="Kebanksentralan">Program Bantuan Kebanksentralan</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status Pengajuan</label>
                  <input
                    type="text"
                    value="Calon Penerima"
                    disabled
                    className={disabledFieldClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Periode</label>
                  <div className="relative">
                    <select
                      value={formData.periode}
                      onChange={(e) => setFormData({ ...formData, periode: e.target.value })}
                      className={selectFieldClass}
                    >
                      {opsiPeriodeTersedia.map((tahun) => (
                        <option key={tahun} value={tahun}>
                          {tahun}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-200/80 mt-6">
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
                  Simpan &amp; Pindahkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS */}
      {activeModal === 'hapus' && selectedMhs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus data penerima ini?</h4>
            <p className="text-[11px] text-gray-500 mb-5">{selectedMhs.nama} ({selectedMhs.nim})</p>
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
                onClick={() => {
                  hapusPenerimaBeasiswa(selectedMhs.id);
                  setDataMahasiswa(sinkronkanCalonPenerimaAktif());
                  setActiveModal(null);
                }}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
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
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Filter Data Penerima</h3>
                <p className="text-[11px] text-gray-400">Pilih satu atau beberapa kriteria sekaligus</p>
              </div>
              <button type="button" onClick={() => setIsFilterOpen(false)} className="text-gray-400 font-bold text-xs cursor-pointer">✕</button>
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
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
                  disabled={!filterState.fakultas}
                  onChange={(e) => {
                    setFilterState({ ...filterState, prodi: e.target.value });
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {filterState.fakultas ? 'Semua Program Studi' : 'Pilih fakultas terlebih dahulu'}
                  </option>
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white outline-none cursor-pointer"
                >
                  <option value="">Semua Status</option>
                  <option value="Penerima">Penerima</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Diberhentikan">Diberhentikan</option>
                </select>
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
                onClick={() => setIsFilterOpen(false)}
                className="px-5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DataPenerima;
