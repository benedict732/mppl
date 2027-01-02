import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Megaphone,
  FilePenLine,
  X,
  ChevronDown,
  Image as ImageIcon,
  Upload,
  Trash2,
  SquarePen,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Tag,
  Clock,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { KategoriPengumuman, PengumumanItem, RoleOrmawa } from '../../types/pengumuman';
import {
  KATEGORI_PENGUMUMAN,
  DAFTAR_BEASISWA_PENGUMUMAN,
  NAMA_ORMAWA,
} from '../../utils/pengumumanStorage';
import { getActiveSession } from '../../utils/authStorage';
import {
  createAnnouncement,
  deleteAnnouncement,
  listManagedAnnouncements,
  updateAnnouncement,
  uploadAnnouncementImage,
} from '../../services/backend/announcementService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

const MAX_FOTO_BYTES = 5 * 1024 * 1024;
const TIPE_FOTO_VALID = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const EKSTENSI_FOTO_VALID = ['.jpg', '.jpeg', '.png', '.webp'];

type FormState = {
  judul: string;
  kategori: KategoriPengumuman;
  tahunAkademik: string;
  namaBeasiswa: string;
  namaOrmawa: string;
  isi: string;
  tanggalKegiatan: string;
  tanggalSelesaiKegiatan: string;
  waktuMulai: string;
  waktuSelesai: string;
  lokasi: string;
  kontak: string;
  tanggalMulaiPendaftaran: string;
  tanggalSelesaiPendaftaran: string;
  persyaratan: string;
  gambarUrl: string;
};

const formKosong = (isBiro: boolean, roleOrmawa?: RoleOrmawa): FormState => ({
  judul: '',
  kategori: isBiro ? 'Beasiswa' : 'Kegiatan Ormawa',
  tahunAkademik: '',
  namaBeasiswa: '',
  namaOrmawa: roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : '',
  isi: '',
  tanggalKegiatan: '',
  tanggalSelesaiKegiatan: '',
  waktuMulai: '',
  waktuSelesai: '',
  lokasi: '',
  kontak: '',
  tanggalMulaiPendaftaran: '',
  tanggalSelesaiPendaftaran: '',
  persyaratan: '',
  gambarUrl: '',
});

const tanggalID = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

const tanggalDenganHariID = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
};

const formatRentangTanggalHari = (mulai?: string, selesai?: string) => {
  if (!mulai) return '-';
  if (!selesai || selesai === mulai) return tanggalDenganHariID(mulai);
  return `${tanggalDenganHariID(mulai)} – ${tanggalDenganHariID(selesai)}`;
};

const badgeKategoriCard = (kategori: KategoriPengumuman) => {
  if (kategori === 'Beasiswa') return 'bg-[#0B1E36]/90';
  if (kategori === 'Kegiatan Ormawa') return 'bg-emerald-800/90';
  return 'bg-amber-700/90';
};

const badgeKategoriDetail = (kategori: KategoriPengumuman) => {
  if (kategori === 'Beasiswa') return 'bg-[#0B1E36]/[0.06] border-[#0B1E36]/20 text-[#0B1E36]';
  if (kategori === 'Kegiatan Ormawa') return 'bg-emerald-50 border-emerald-200 text-emerald-800';
  return 'bg-amber-50 border-amber-200 text-amber-800';
};

const waktuID = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '-'
    : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};

const bacaFileDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const labelClass = 'block text-[11px] font-semibold text-slate-700 mb-1.5';

const toolbarLabelClass =
  'block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5';

const inputFieldClass =
  'w-full h-9 px-3 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors';

const selectFieldClass =
  'w-full h-9 appearance-none pl-3 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors';

const filterSelectClass =
  'w-full h-9 appearance-none pl-9 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors';

const textareaFieldClass =
  'w-full px-3 py-2.5 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors resize-y';

const disabledFieldClass =
  'w-full h-9 px-3 rounded-[4px] border border-slate-300 bg-slate-100 text-xs font-semibold text-slate-600 outline-none cursor-not-allowed';

interface Props {
  isBiro: boolean;
}

export const PengelolaPengumuman: React.FC<Props> = ({ isBiro }) => {
  const [items, setItems] = useState<PengumumanItem[]>([]);
  const [filterKategori, setFilterKategori] = useState<'Semua' | KategoriPengumuman>('Semua');
  const [filterTahun, setFilterTahun] = useState('Semua');
  const [modal, setModal] = useState<'form' | 'detail' | 'hapus' | null>(null);
  const [selected, setSelected] = useState<PengumumanItem | null>(null);
  const role = getActiveSession()?.role;
  const roleOrmawa =
    role === 'bem' || role === 'bpm' || role === 'mpm' || role === 'ukm' ? role : undefined;
  const namaRole =
    role === 'biro' ? 'Biro Kemahasiswaan' : roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : 'Ormawa';
  const breadcrumbRole = isBiro
    ? 'BIRO KEMAHASISWAAN'
    : roleOrmawa
    ? roleOrmawa.toUpperCase()
    : 'ORMAWA';

  const [form, setForm] = useState<FormState>(() => formKosong(isBiro, roleOrmawa));
  const [namaFileFoto, setNamaFileFoto] = useState('');
  const [fileFoto, setFileFoto] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraggingFoto, setIsDraggingFoto] = useState(false);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const modulPeriode = isBiro ? 'biro' : 'ormawa';
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(
    () => ambilStatePeriodeModul(modulPeriode).daftar
  );

  const terapkanPeriodeDariCache = useCallback(() => {
    setDaftarPeriodeMaster(ambilStatePeriodeModul(modulPeriode).daftar);
  }, [modulPeriode]);

  const refresh = useCallback(async () => {
    try {
      const [hasilPeriode, list] = await Promise.all([
        fetchPeriodeDariServer(modulPeriode).catch((err) => {
          console.error('Gagal memuat periode pengumuman:', err);
          return null;
        }),
        listManagedAnnouncements(),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengumuman dari server.');
    }
  }, [modulPeriode, terapkanPeriodeDariCache]);

  useEffect(() => {
    void refresh();
    const handleStorage = () => {
      terapkanPeriodeDariCache();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('storage', handleStorage);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleStorage);
    };
  }, [refresh, terapkanPeriodeDariCache]);

  const pilihanTahun = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(
        daftarPeriodeMaster,
        items.map((item) => item.tahunAkademik)
      ),
    [daftarPeriodeMaster, items]
  );

  const pilihanTahunForm = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(
        daftarPeriodeMaster,
        isEditing && form.tahunAkademik ? [form.tahunAkademik] : []
      ),
    [daftarPeriodeMaster, isEditing, form.tahunAkademik]
  );

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (filterTahun === 'Semua' || item.tahunAkademik === filterTahun) &&
          (!isBiro || filterKategori === 'Semua' || item.kategori === filterKategori)
      ),
    [items, filterKategori, filterTahun, isBiro]
  );

  const adaFilterAktif = filterTahun !== 'Semua' || (isBiro && filterKategori !== 'Semua');

  const handleResetFilter = () => {
    setFilterTahun('Semua');
    setFilterKategori('Semua');
  };

  const bukaBuat = () => {
    setSelected(null);
    setForm(formKosong(isBiro, roleOrmawa));
    setNamaFileFoto('');
    setFileFoto(null);
    setIsEditing(false);
    setError('');
    setFileKey((k) => k + 1);
    setModal('form');
  };

  const bukaEdit = (item: PengumumanItem) => {
    setSelected(item);
    setForm({
      judul: item.judul ?? '',
      kategori: item.kategori,
      tahunAkademik: item.tahunAkademik ?? '',
      namaBeasiswa: item.namaBeasiswa ?? '',
      namaOrmawa: isBiro ? item.namaOrmawa ?? '' : roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : '',
      isi: item.isi ?? '',
      tanggalKegiatan: item.tanggalKegiatan ?? '',
      tanggalSelesaiKegiatan: item.tanggalSelesaiKegiatan ?? '',
      waktuMulai: item.waktuMulai ?? item.waktuKegiatan ?? '',
      waktuSelesai: item.waktuSelesai ?? '',
      lokasi: item.lokasi ?? '',
      kontak: item.kontak ?? '',
      tanggalMulaiPendaftaran: item.tanggalMulaiPendaftaran ?? '',
      tanggalSelesaiPendaftaran: item.tanggalSelesaiPendaftaran ?? '',
      persyaratan: (item.persyaratan ?? []).join('\n'),
      gambarUrl: item.gambarUrl ?? '',
    });
    setNamaFileFoto(item.gambarUrl ? 'Foto pengumuman tersimpan' : '');
    setFileFoto(null);
    setIsEditing(true);
    setError('');
    setFileKey((k) => k + 1);
    setModal('form');
  };

  const handleTutupForm = () => {
    if (isSaving) return;
    setModal(null);
  };

  const prosesFileFoto = async (file?: File) => {
    if (!file) return;

    const namaLower = file.name.toLowerCase();
    const cocokExt = EKSTENSI_FOTO_VALID.some((ext) => namaLower.endsWith(ext));
    const cocokTipe = TIPE_FOTO_VALID.has(file.type.toLowerCase());

    if (!cocokExt && !cocokTipe) {
      setError('Format foto harus JPG, JPEG, PNG, atau WEBP.');
      return;
    }
    if (file.size > MAX_FOTO_BYTES) {
      setError('Ukuran foto maksimal 5 MB.');
      return;
    }

    try {
      const dataUrl = await bacaFileDataUrl(file);
      setError('');
      setNamaFileFoto(file.name);
      setForm((prev) => ({ ...prev, gambarUrl: dataUrl }));
      setFileFoto(file);
    } catch {
      setError('Gagal membaca file foto.');
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    await prosesFileFoto(file);
    event.target.value = '';
  };

  const handleDropFoto = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingFoto(false);
    const file = event.dataTransfer.files?.[0];
    await prosesFileFoto(file);
  };

  const handleHapusFoto = () => {
    setForm((prev) => ({ ...prev, gambarUrl: '' }));
    setFileFoto(null);
    setNamaFileFoto('');
    setFileKey((k) => k + 1);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      const punyaJadwal = form.kategori === 'Kegiatan Ormawa' || form.kategori === 'Umum';

      if (
        punyaJadwal &&
        form.tanggalKegiatan &&
        form.tanggalSelesaiKegiatan &&
        form.tanggalSelesaiKegiatan < form.tanggalKegiatan
      ) {
        throw new Error('Tanggal berakhir pelaksanaan tidak boleh sebelum tanggal mulai.');
      }

      if (
        form.kategori === 'Beasiswa' &&
        form.tanggalMulaiPendaftaran &&
        form.tanggalSelesaiPendaftaran &&
        form.tanggalSelesaiPendaftaran < form.tanggalMulaiPendaftaran
      ) {
        throw new Error('Tanggal berakhir pendaftaran tidak boleh sebelum tanggal mulai.');
      }

      const input = {
        judul: form.judul.trim(),
        kategori: form.kategori,
        isi: form.isi.trim(),
        tahunAkademik: form.tahunAkademik,
        gambarUrl: form.gambarUrl.trim(),
        namaBeasiswa: form.kategori === 'Beasiswa' ? form.namaBeasiswa : undefined,
        namaOrmawa:
          form.kategori === 'Kegiatan Ormawa'
            ? isBiro
              ? form.namaOrmawa
              : roleOrmawa
              ? NAMA_ORMAWA[roleOrmawa]
              : ''
            : undefined,
        tanggalKegiatan: punyaJadwal
          ? isEditing
            ? form.tanggalKegiatan
            : form.tanggalKegiatan || undefined
          : undefined,
        tanggalSelesaiKegiatan: punyaJadwal
          ? isEditing
            ? form.tanggalSelesaiKegiatan
            : form.tanggalSelesaiKegiatan || undefined
          : undefined,
        waktuMulai: punyaJadwal
          ? isEditing
            ? form.waktuMulai
            : form.waktuMulai || undefined
          : undefined,
        waktuSelesai: punyaJadwal
          ? isEditing
            ? form.waktuSelesai
            : form.waktuSelesai || undefined
          : undefined,
        lokasi: punyaJadwal
          ? isEditing
            ? form.lokasi.trim()
            : form.lokasi.trim() || undefined
          : undefined,
        kontak: punyaJadwal
          ? isEditing
            ? form.kontak.trim()
            : form.kontak.trim() || undefined
          : undefined,
        tanggalMulaiPendaftaran:
          form.kategori === 'Beasiswa' ? form.tanggalMulaiPendaftaran : undefined,
        tanggalSelesaiPendaftaran:
          form.kategori === 'Beasiswa'
            ? isEditing
              ? form.tanggalSelesaiPendaftaran
              : form.tanggalSelesaiPendaftaran || undefined
            : undefined,
        persyaratan:
          form.kategori === 'Beasiswa'
            ? form.persyaratan
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
            : undefined,
      };
      let gambarPath: string | undefined;
      if (!fileFoto && !form.gambarUrl.trim()) throw new Error('Foto pengumuman wajib diunggah.');
      if (fileFoto) {
        const ownerRole =
          role === 'bem' || role === 'bpm' || role === 'mpm' || role === 'ukm' ? role : 'biro';
        gambarPath = (await uploadAnnouncementImage(fileFoto, ownerRole)).path;
      } else if (!isEditing) {
        throw new Error('Foto pengumuman wajib diunggah.');
      }
      if (isEditing && selected) {
        await updateAnnouncement(selected.id, { ...input, ...(gambarPath ? { gambarPath } : {}) });
      } else if (gambarPath) {
        await createAnnouncement(input, { gambarPath });
      }
      await refresh();
      setModal(null);
      setSelected(null);
      setFileFoto(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengumuman gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    try {
      await deleteAnnouncement(selected.id);
      await refresh();
      setModal(null);
      setSelected(null);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengumuman gagal dihapus.');
    }
  };

  return (
    <main className="flex-1 min-h-full p-6 lg:p-8 min-w-0 flex flex-col text-slate-800">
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
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* Header Panel */}
      <header
        style={{ animationDelay: '0ms' }}
        className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 shrink-0`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                {breadcrumbRole} / PENGUMUMAN
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-slate-500">SI-BEO Kemahasiswaan</span>
            </div>
            <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
              Pengumuman
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola informasi dan pengumuman untuk pengguna SI-BEO.
            </p>
          </div>

          <button
            type="button"
            onClick={bukaBuat}
            className="group inline-flex items-center justify-center gap-2 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Megaphone className="w-3.5 h-3.5 text-slate-200 group-hover:text-white transition-colors" />
            <span>Buat Pengumuman</span>
          </button>
        </div>
      </header>

      {/* Banner Error Server */}
      {error && modal === null && (
        <div className="animate-panel-enter mb-4 px-4 py-2.5 bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-[4px] text-xs font-medium text-rose-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            className="w-6 h-6 rounded-[3px] text-rose-500 hover:bg-rose-100 hover:text-rose-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
            aria-label="Tutup pesan error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Toolbar Filter */}
      <section
        style={{ animationDelay: '40ms' }}
        className={`animate-panel-enter ${panelClass} p-4 mb-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3 shrink-0`}
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1 min-w-0">
          {isBiro && (
            <div className="w-full sm:w-56 shrink-0">
              <label htmlFor="filter-kategori-pengumuman" className={toolbarLabelClass}>
                Filter Kategori
              </label>
              <div className="relative">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="filter-kategori-pengumuman"
                  value={filterKategori}
                  onChange={(event) =>
                    setFilterKategori(event.target.value as 'Semua' | KategoriPengumuman)
                  }
                  className={filterSelectClass}
                >
                  <option value="Semua">Semua Kategori</option>
                  {KATEGORI_PENGUMUMAN.map((kategori) => (
                    <option key={kategori} value={kategori}>
                      {kategori}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          <div className="w-full sm:w-64 shrink-0">
            <label htmlFor="filter-tahun-pengumuman" className={toolbarLabelClass}>
              Filter Tahun Akademik
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="filter-tahun-pengumuman"
                value={filterTahun}
                onChange={(event) => setFilterTahun(event.target.value)}
                className={`${filterSelectClass} tabular-nums`}
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahun.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {adaFilterAktif && (
            <button
              type="button"
              onClick={handleResetFilter}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[4px] border border-slate-300 bg-white hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-slate-700 cursor-pointer transition-colors shrink-0 self-start sm:self-end"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start lg:self-end">
          <span className="h-9 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-600 tabular-nums inline-flex items-center">
            Total: <strong className="text-[#0B1E36] ml-1 mr-1">{filtered.length}</strong> pengumuman
          </span>
        </div>
      </section>

      {/* Daftar Pengumuman */}
      <section style={{ animationDelay: '75ms' }} className="animate-panel-enter mb-8 shrink-0">
        {filtered.length === 0 ? (
          <div className={`${panelClass} py-14 px-6 text-center`}>
            <div className="w-10 h-10 rounded-[4px] border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Megaphone className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-slate-800">
              {adaFilterAktif
                ? 'Tidak ada pengumuman yang sesuai filter'
                : 'Belum ada pengumuman untuk ditampilkan'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
              {adaFilterAktif
                ? 'Ubah pilihan filter atau reset untuk menampilkan seluruh pengumuman.'
                : 'Klik tombol Buat Pengumuman di pojok kanan atas untuk menambahkan informasi baru.'}
            </p>
            {adaFilterAktif && (
              <button
                type="button"
                onClick={handleResetFilter}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:text-[#0B1E36] text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset filter</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <article
                key={item.id}
                className={`group ${panelClass} overflow-hidden flex flex-col justify-between transition-all duration-150 hover:border-[#0B1E36]/45 hover:shadow-[0_6px_16px_-4px_rgba(11,30,54,0.12)]`}
              >
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="w-full aspect-[4/3] bg-slate-100 overflow-hidden relative border-b border-slate-200">
                    {item.gambarUrl ? (
                      <img
                        src={item.gambarUrl}
                        alt={item.judul}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[10px] font-medium text-slate-400">
                        <ImageIcon className="w-5 h-5 text-slate-300" />
                        <span>Tidak ada gambar</span>
                      </div>
                    )}
                    <span
                      className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.03em] text-white border border-white/20 shadow-sm backdrop-blur-[2px] ${badgeKategoriCard(
                        item.kategori
                      )}`}
                    >
                      {item.kategori}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col min-w-0">
                    <h3 className="font-bold text-[13px] text-[#0B1E36] tracking-[-0.01em] leading-snug line-clamp-2 mb-2.5">
                      {item.judul}
                    </h3>
                    <div className="mt-auto space-y-1.5 text-[11px] leading-snug">
                      <p className="font-semibold text-slate-700 break-words">
                        {item.penerbitNama}
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-500 tabular-nums text-[10.5px]">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{tanggalID(item.tanggalPublikasi)}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-500 tabular-nums">
                        Tahun akademik:{' '}
                        <strong className="font-semibold text-slate-700">
                          {item.tahunAkademik || 'Belum diatur'}
                        </strong>
                      </p>
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-400 tabular-nums pt-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>Diedit: {waktuID(item.diperbaruiPada)}</span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50/75 border-t border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setModal('detail');
                    }}
                    className="group/btn inline-flex items-center gap-1 text-[11px] font-bold text-[#0B1E36] hover:text-[#173A68] transition-colors cursor-pointer"
                  >
                    <span>Selengkapnya</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover/btn:translate-x-0.5" />
                  </button>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => bukaEdit(item)}
                      className="w-7 h-7 inline-flex items-center justify-center rounded-[4px] border border-slate-300 bg-white text-slate-700 hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white transition-colors duration-150 cursor-pointer"
                      title="Edit Pengumuman"
                      aria-label="Edit Pengumuman"
                    >
                      <SquarePen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setError('');
                        setModal('hapus');
                      }}
                      className="w-7 h-7 inline-flex items-center justify-center rounded-[4px] border border-rose-200 bg-white text-rose-600 hover:border-rose-600 hover:bg-rose-600 hover:text-white transition-colors duration-150 cursor-pointer"
                      title="Hapus Pengumuman"
                      aria-label="Hapus Pengumuman"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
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

      {/* ================= MODAL BUAT / EDIT PENGUMUMAN ================= */}
      {modal === 'form' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  {isEditing ? (
                    <FilePenLine className="w-4 h-4" />
                  ) : (
                    <Megaphone className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="text-sm font-bold text-[#0B1E36]">
                      {isEditing ? 'Edit Pengumuman' : 'Buat Pengumuman'}
                    </h3>
                    <span className="text-[10px] font-bold tracking-[0.02em] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-[2px]">
                      {namaRole}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pengumuman akan langsung dipublikasikan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleTutupForm}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col flex-1 min-h-0 overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
                {/* Grup 1: Informasi Utama */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Informasi Utama
                    </span>
                    <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                  </div>

                  <div>
                    <label htmlFor="pengumuman-judul" className={labelClass}>
                      Judul Pengumuman <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="pengumuman-judul"
                      required
                      value={form.judul}
                      onChange={(e) => setForm({ ...form, judul: e.target.value })}
                      className={inputFieldClass}
                      placeholder="Masukkan judul pengumuman"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {isBiro && (
                      <div>
                        <label htmlFor="pengumuman-kategori" className={labelClass}>
                          Kategori <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative">
                          <select
                            id="pengumuman-kategori"
                            required
                            value={form.kategori}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                kategori: e.target.value as KategoriPengumuman,
                                namaBeasiswa: '',
                                namaOrmawa: '',
                                tanggalMulaiPendaftaran: '',
                                tanggalSelesaiPendaftaran: '',
                                tanggalKegiatan: '',
                                tanggalSelesaiKegiatan: '',
                                waktuMulai: '',
                                waktuSelesai: '',
                                lokasi: '',
                                kontak: '',
                                persyaratan: '',
                              })
                            }
                            className={selectFieldClass}
                          >
                            {KATEGORI_PENGUMUMAN.map((kategori) => (
                              <option key={kategori} value={kategori}>
                                {kategori}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>
                    )}
                    <div className={isBiro ? '' : 'md:col-span-2'}>
                      <label htmlFor="pengumuman-tahun" className={labelClass}>
                        Tahun Akademik <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <select
                          id="pengumuman-tahun"
                          required
                          value={form.tahunAkademik}
                          onChange={(e) => setForm({ ...form, tahunAkademik: e.target.value })}
                          className={`${selectFieldClass} tabular-nums`}
                        >
                          <option value="">Pilih tahun akademik</option>
                          {pilihanTahunForm.map((tahun) => (
                            <option key={tahun} value={tahun}>
                              {tahun}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Grup 2: Beasiswa atau Jadwal Pelaksanaan */}
                {form.kategori === 'Beasiswa' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Detail Beasiswa
                      </span>
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </div>

                    <div>
                      <label htmlFor="pengumuman-beasiswa" className={labelClass}>
                        Nama Beasiswa <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <select
                          id="pengumuman-beasiswa"
                          required
                          value={form.namaBeasiswa}
                          onChange={(e) => setForm({ ...form, namaBeasiswa: e.target.value })}
                          className={selectFieldClass}
                        >
                          <option value="">Pilih beasiswa</option>
                          {DAFTAR_BEASISWA_PENGUMUMAN.map((nama) => (
                            <option key={nama} value={nama}>
                              {nama}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="pengumuman-daftar-mulai" className={labelClass}>
                          Tanggal Mulai Pendaftaran <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="pengumuman-daftar-mulai"
                          required
                          type="date"
                          value={form.tanggalMulaiPendaftaran}
                          onChange={(e) =>
                            setForm({ ...form, tanggalMulaiPendaftaran: e.target.value })
                          }
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label htmlFor="pengumuman-daftar-selesai" className={labelClass}>
                          Tanggal Berakhir Pendaftaran{' '}
                          <span className="font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                          id="pengumuman-daftar-selesai"
                          type="date"
                          min={form.tanggalMulaiPendaftaran || undefined}
                          value={form.tanggalSelesaiPendaftaran}
                          onChange={(e) =>
                            setForm({ ...form, tanggalSelesaiPendaftaran: e.target.value })
                          }
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="pengumuman-persyaratan" className={labelClass}>
                        Persyaratan <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        id="pengumuman-persyaratan"
                        required
                        rows={5}
                        value={form.persyaratan}
                        onChange={(e) => setForm({ ...form, persyaratan: e.target.value })}
                        className={textareaFieldClass}
                        placeholder={
                          'Tuliskan satu persyaratan pada setiap baris. Contoh:\n1. Mahasiswa aktif semester 2–8\n2. IPK minimal 3,00\n3. Tidak sedang menerima beasiswa lain\n4. Melampirkan transkrip nilai terbaru'
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Jadwal &amp; Lokasi Pelaksanaan
                      </span>
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </div>

                    {form.kategori === 'Kegiatan Ormawa' &&
                      (isBiro ? (
                        <div>
                          <label htmlFor="pengumuman-ormawa" className={labelClass}>
                            Nama Ormawa <span className="text-rose-600">*</span>
                          </label>
                          <div className="relative">
                            <select
                              id="pengumuman-ormawa"
                              required
                              value={form.namaOrmawa}
                              onChange={(e) => setForm({ ...form, namaOrmawa: e.target.value })}
                              className={selectFieldClass}
                            >
                              <option value="">Pilih Ormawa</option>
                              {Object.entries(NAMA_ORMAWA).map(([key, nama]) => (
                                <option key={key} value={nama}>
                                  {nama}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label htmlFor="pengumuman-ormawa-ro" className={labelClass}>
                            Nama Ormawa
                          </label>
                          <input
                            id="pengumuman-ormawa-ro"
                            readOnly
                            value={roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : ''}
                            className={disabledFieldClass}
                          />
                        </div>
                      ))}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="pengumuman-tgl-mulai" className={labelClass}>
                          {form.kategori === 'Umum' ? (
                            <>
                              Tanggal Mulai Pelaksanaan{' '}
                              <span className="font-normal text-slate-400">(opsional)</span>
                            </>
                          ) : (
                            <>
                              Tanggal Mulai Pelaksanaan <span className="text-rose-600">*</span>
                            </>
                          )}
                        </label>
                        <input
                          id="pengumuman-tgl-mulai"
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="date"
                          value={form.tanggalKegiatan}
                          onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                        {form.tanggalKegiatan && (
                          <p className="mt-1 text-[10.5px] font-medium text-slate-500">
                            {tanggalDenganHariID(form.tanggalKegiatan)}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="pengumuman-tgl-selesai" className={labelClass}>
                          Tanggal Berakhir Pelaksanaan{' '}
                          <span className="font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                          id="pengumuman-tgl-selesai"
                          type="date"
                          min={form.tanggalKegiatan || undefined}
                          value={form.tanggalSelesaiKegiatan}
                          onChange={(e) =>
                            setForm({ ...form, tanggalSelesaiKegiatan: e.target.value })
                          }
                          className={`${inputFieldClass} tabular-nums`}
                        />
                        {form.tanggalSelesaiKegiatan ? (
                          <p className="mt-1 text-[10.5px] font-medium text-slate-500">
                            {tanggalDenganHariID(form.tanggalSelesaiKegiatan)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[10.5px] text-slate-400">
                            Kosongkan jika kegiatan berlangsung satu hari.
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="pengumuman-waktu-mulai" className={labelClass}>
                          {form.kategori === 'Umum' ? (
                            <>
                              Waktu Mulai{' '}
                              <span className="font-normal text-slate-400">(opsional)</span>
                            </>
                          ) : (
                            <>
                              Waktu Mulai <span className="text-rose-600">*</span>
                            </>
                          )}
                        </label>
                        <input
                          id="pengumuman-waktu-mulai"
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="time"
                          value={form.waktuMulai}
                          onChange={(e) => setForm({ ...form, waktuMulai: e.target.value })}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label htmlFor="pengumuman-waktu-selesai" className={labelClass}>
                          {form.kategori === 'Umum' ? (
                            <>
                              Waktu Selesai{' '}
                              <span className="font-normal text-slate-400">(opsional)</span>
                            </>
                          ) : (
                            <>
                              Waktu Selesai <span className="text-rose-600">*</span>
                            </>
                          )}
                        </label>
                        <input
                          id="pengumuman-waktu-selesai"
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="time"
                          min={
                            form.tanggalKegiatan &&
                            form.tanggalSelesaiKegiatan &&
                            form.tanggalSelesaiKegiatan > form.tanggalKegiatan
                              ? undefined
                              : form.waktuMulai || undefined
                          }
                          value={form.waktuSelesai}
                          onChange={(e) => setForm({ ...form, waktuSelesai: e.target.value })}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="pengumuman-lokasi" className={labelClass}>
                        {form.kategori === 'Umum' ? (
                          <>
                            Lokasi <span className="font-normal text-slate-400">(opsional)</span>
                          </>
                        ) : (
                          <>
                            Lokasi <span className="text-rose-600">*</span>
                          </>
                        )}
                      </label>
                      <input
                        id="pengumuman-lokasi"
                        required={form.kategori === 'Kegiatan Ormawa'}
                        value={form.lokasi}
                        onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                        className={inputFieldClass}
                        placeholder={
                          form.kategori === 'Umum' ? 'Lokasi (jika ada)' : 'Lokasi kegiatan'
                        }
                      />
                    </div>
                  </div>
                )}

                {/* Grup 3: Konten & Lampiran */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Konten &amp; Lampiran
                    </span>
                    <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                  </div>

                  <div>
                    <label htmlFor="pengumuman-isi" className={labelClass}>
                      Isi Pengumuman <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="pengumuman-isi"
                      required
                      rows={5}
                      value={form.isi}
                      onChange={(e) => setForm({ ...form, isi: e.target.value })}
                      className={textareaFieldClass}
                      placeholder="Tuliskan isi pengumuman..."
                    />
                  </div>

                  {(form.kategori === 'Kegiatan Ormawa' || form.kategori === 'Umum') && (
                    <div>
                      <label htmlFor="pengumuman-kontak" className={labelClass}>
                        Kontak <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <input
                        id="pengumuman-kontak"
                        value={form.kontak}
                        onChange={(e) => setForm({ ...form, kontak: e.target.value })}
                        className={inputFieldClass}
                        placeholder="Kontak narahubung"
                      />
                    </div>
                  )}

                  {/* UNGGAH FOTO GAMBAR LOKAL SAJA (TANPA INPUT URL/HTTPS) */}
                  <div>
                    <label className={labelClass}>
                      Unggah Foto <span className="text-rose-600">*</span>{' '}
                      <span className="font-normal text-slate-400">
                        (JPG, JPEG, PNG, WEBP · Maks. 5 MB · Maks. 1 foto)
                      </span>
                    </label>

                    <input
                      ref={fileInputRef}
                      key={fileKey}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    {!form.gambarUrl ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingFoto(true);
                        }}
                        onDragLeave={() => setIsDraggingFoto(false)}
                        onDrop={handleDropFoto}
                        className={`w-full px-4 py-6 border-2 border-dashed rounded-[4px] flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                          isDraggingFoto
                            ? 'bg-[#0B1E36]/[0.04] border-[#0B1E36]'
                            : 'bg-slate-50/60 border-slate-300 hover:border-[#0B1E36] hover:bg-slate-50'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-[4px] bg-white border border-slate-300 flex items-center justify-center text-[#0B1E36] mb-2.5">
                          <Upload className="w-4 h-4" />
                        </div>
                        <p className="text-xs font-semibold text-slate-800">
                          Klik untuk memilih foto atau{' '}
                          <span className="text-[#0B1E36] underline underline-offset-2 font-bold">
                            seret gambar ke sini
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Format yang didukung: JPG, JPEG, PNG, WEBP (Maksimal 5 MB)
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-emerald-50/40 border border-emerald-200 rounded-[4px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={form.gambarUrl}
                            alt="Pratinjau poster"
                            className="w-20 h-14 rounded-[3px] object-cover border border-slate-300 bg-white shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {namaFileFoto || 'Foto terunggah'}
                            </p>
                            <p className="text-[11px] text-emerald-800 font-medium mt-0.5 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Foto siap dipublikasikan</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="h-7 px-2.5 bg-white border border-slate-300 hover:border-[#0B1E36] hover:text-[#0B1E36] text-slate-700 text-[11px] font-semibold rounded-[4px] cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Ganti Foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleHapusFoto}
                            className="w-7 h-7 bg-white border border-rose-200 hover:border-rose-600 hover:bg-rose-600 text-rose-600 hover:text-white rounded-[4px] cursor-pointer inline-flex items-center justify-center transition-colors"
                            title="Hapus Foto"
                            aria-label="Hapus Foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-[4px] px-3.5 py-2.5 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleTutupForm}
                  className="h-9 px-4 cursor-pointer rounded-[4px] border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 disabled:opacity-50 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-9 px-5 cursor-pointer rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Publikasikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL PENGUMUMAN ================= */}
      {modal === 'detail' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-xl max-h-[90vh] flex flex-col rounded-[4px] border border-slate-300 border-t-[3px] border-t-[#0B1E36] shadow-2xl overflow-hidden">
            <div className="flex-1 overflow-y-auto relative">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="absolute top-3 right-3 z-10 w-8 h-8 rounded-[4px] bg-white/95 hover:bg-white border border-slate-300 text-slate-600 hover:text-slate-900 shadow-sm flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>

              {selected.gambarUrl && (
                <div className="w-full max-h-64 bg-slate-100 border-b border-slate-200 overflow-hidden">
                  <img
                    src={selected.gambarUrl}
                    alt={selected.judul}
                    className="w-full max-h-64 object-cover"
                  />
                </div>
              )}

              <div className="p-6 space-y-5">
                <div className={selected.gambarUrl ? '' : 'pr-10'}>
                  <span
                    className={`inline-flex items-center text-[10px] font-bold tracking-[0.03em] px-2 py-0.5 rounded-[2px] border ${badgeKategoriDetail(
                      selected.kategori
                    )}`}
                  >
                    {selected.kategori}
                  </span>
                  <h3 className="text-[17px] font-bold text-[#0B1E36] tracking-[-0.015em] leading-snug mt-2.5">
                    {selected.judul}
                  </h3>
                  <div className="mt-1.5 space-y-0.5 text-[11px] tabular-nums">
                    <p className="text-slate-600 font-medium break-words">
                      Diterbitkan {tanggalID(selected.tanggalPublikasi)} · {selected.penerbitNama}
                    </p>
                    <p className="text-slate-500">Tahun akademik: {selected.tahunAkademik}</p>
                    <p className="text-[10px] text-slate-400">
                      Terakhir diedit: {waktuID(selected.diperbaruiPada)}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50/75 p-4 rounded-[4px] border border-slate-200">
                  {selected.isi}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs empty:hidden">
                  {selected.namaBeasiswa && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Nama Beasiswa
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.namaBeasiswa}</p>
                    </div>
                  )}
                  {selected.namaOrmawa && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Penyelenggara
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.namaOrmawa}</p>
                    </div>
                  )}
                  {selected.tanggalKegiatan && (
                    <div
                      className={`pb-2.5 border-b border-slate-200/80 ${
                        selected.tanggalSelesaiKegiatan &&
                        selected.tanggalSelesaiKegiatan !== selected.tanggalKegiatan
                          ? 'sm:col-span-2'
                          : ''
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Tanggal Pelaksanaan
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {formatRentangTanggalHari(
                          selected.tanggalKegiatan,
                          selected.tanggalSelesaiKegiatan
                        )}
                      </p>
                    </div>
                  )}
                  {(selected.waktuMulai || selected.waktuKegiatan) && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Waktu
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {selected.waktuMulai ?? selected.waktuKegiatan}
                        {selected.waktuSelesai ? ` – ${selected.waktuSelesai}` : ''}
                      </p>
                    </div>
                  )}
                  {selected.lokasi && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Lokasi
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.lokasi}</p>
                    </div>
                  )}
                  {selected.tanggalMulaiPendaftaran && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Mulai Pendaftaran
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {tanggalID(selected.tanggalMulaiPendaftaran)}
                      </p>
                    </div>
                  )}
                  {selected.tanggalSelesaiPendaftaran && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Akhir Pendaftaran
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {tanggalID(selected.tanggalSelesaiPendaftaran)}
                      </p>
                    </div>
                  )}
                  {selected.kontak && (
                    <div className="pb-2.5 border-b border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Kontak
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.kontak}</p>
                    </div>
                  )}
                </div>

                {Boolean(selected.persyaratan?.length) && (
                  <div className="p-4 rounded-[4px] border border-slate-200 bg-slate-50/75">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em]">
                      Persyaratan
                    </p>
                    <ul className="list-disc pl-5 text-xs text-slate-700 mt-2 space-y-1 leading-relaxed">
                      {selected.persyaratan?.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => bukaEdit(selected)}
                className="h-9 px-4 cursor-pointer rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:text-[#0B1E36] text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
              >
                <SquarePen className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="h-9 px-5 cursor-pointer rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL HAPUS PENGUMUMAN ================= */}
      {modal === 'hapus' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 border-t-[3px] border-t-rose-600 shadow-2xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Hapus pengumuman ini?
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed mb-5">{selected.judul}</p>
            {error && (
              <div className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-[4px] px-3 py-2 mb-4 flex items-start gap-2 text-left">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="py-2 cursor-pointer rounded-[4px] border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-xs font-semibold text-slate-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="py-2 cursor-pointer rounded-[4px] bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-xs font-semibold text-white transition-colors"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};