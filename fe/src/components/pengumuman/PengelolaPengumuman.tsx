import React, { useEffect, useMemo, useRef, useState } from 'react';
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

const MAX_FOTO_BYTES = 5 * 1024 * 1024;
const TIPE_FOTO_VALID = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const EKSTENSI_FOTO_VALID = ['.jpg', '.jpeg', '.png', '.webp'];

const buatDaftarTahunAkademik = (sekarang: Date = new Date()): string[] => {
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
  const date = new Date(`${value}T00:00:00`);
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
  if (kategori === 'Beasiswa') return 'bg-[#0B1E36]/10 border-[#0B1E36]/20 text-[#0B1E36]';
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

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.05)]';

const labelClass = 'mb-1.5 block text-[11px] font-semibold tracking-[0.01em] text-slate-700';

const inputFieldClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20';

const selectFieldClass =
  'w-full appearance-none rounded-md border border-slate-300 bg-white pl-3 pr-9 py-2 text-xs font-medium text-slate-900 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';

const textareaFieldClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium leading-relaxed text-slate-900 placeholder:text-slate-400 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 resize-y';

const disabledFieldClass =
  'w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 outline-none cursor-not-allowed';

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
  const roleOrmawa = role === 'bem' || role === 'bpm' || role === 'mpm' || role === 'ukm' ? role : undefined;
  const namaRole =
    role === 'biro' ? 'Biro Kemahasiswaan' : roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : 'Ormawa';
  const [form, setForm] = useState<FormState>(() => formKosong(isBiro, roleOrmawa));
  const [namaFileFoto, setNamaFileFoto] = useState('');
  const [fileFoto, setFileFoto] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraggingFoto, setIsDraggingFoto] = useState(false);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    try {
      setItems(await listManagedAnnouncements());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengumuman dari server.');
    }
  };
  useEffect(() => {
    void refresh();
  }, []);

  const daftarTahunOtomatis = useMemo(() => buatDaftarTahunAkademik(), []);

  const pilihanTahun = useMemo(
    () =>
      Array.from(
        new Set([...daftarTahunOtomatis, ...items.map((item) => item.tahunAkademik).filter(Boolean)])
      ).sort((a, b) => b.localeCompare(a)),
    [daftarTahunOtomatis, items]
  );

  const pilihanTahunForm = useMemo(
    () => Array.from(new Set([...daftarTahunOtomatis, form.tahunAkademik].filter(Boolean))),
    [daftarTahunOtomatis, form.tahunAkademik]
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
      tanggalSelesaiKegiatan:
        item.tanggalSelesaiKegiatan ??
        (item.kategori === 'Kegiatan Ormawa' ? item.tanggalKegiatan ?? '' : ''),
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
          form.kategori === 'Beasiswa' ? form.tanggalSelesaiPendaftaran : undefined,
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
      const ownerRole = role === 'bem' || role === 'bpm' || role === 'mpm' || role === 'ukm' ? role : 'biro';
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
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* Header Terpadu & Tombol Buat */}
      <header
        style={{ animationDelay: '0ms' }}
        className={`animate-card-enter ${cardClass} px-5 py-4 mb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0`}
      >
        <div className="min-w-0 flex items-start gap-3">
          <span
            className="hidden sm:block w-1 h-11 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400 tracking-[0.02em]">PENGUMUMAN</p>
            <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
              Pengumuman
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola informasi dan pengumuman untuk pengguna SI-BEO.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={bukaBuat}
          className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors inline-flex items-center gap-2 shrink-0"
        >
          <Megaphone className="w-3.5 h-3.5" />
          <span>Buat Pengumuman</span>
        </button>
      </header>

      {/* Toolbar Filter */}
      <div
        style={{ animationDelay: '50ms' }}
        className={`animate-card-enter ${cardClass} px-5 py-4 mb-5 shrink-0`}
      >
        <div className={`grid grid-cols-1 ${isBiro ? 'md:grid-cols-2' : 'md:grid-cols-1'} gap-4`}>
          {isBiro && (
            <div>
              <label className={labelClass}>Filter Kategori</label>
              <div className="relative">
                <select
                  value={filterKategori}
                  onChange={(event) =>
                    setFilterKategori(event.target.value as 'Semua' | KategoriPengumuman)
                  }
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Kategori</option>
                  {KATEGORI_PENGUMUMAN.map((kategori) => (
                    <option key={kategori} value={kategori}>
                      {kategori}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}
          <div>
            <label className={labelClass}>Filter Tahun Akademik</label>
            <div className="relative">
              <select
                value={filterTahun}
                onChange={(event) => setFilterTahun(event.target.value)}
                className={selectFieldClass}
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahun.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Pengumuman */}
      <section style={{ animationDelay: '100ms' }} className="animate-card-enter mb-12 shrink-0">
        {filtered.length === 0 ? (
          <div className={`${cardClass} py-14 px-6 text-center`}>
            <p className="text-xs font-semibold text-slate-600">
              Belum ada pengumuman untuk ditampilkan
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Klik tombol <strong>Buat Pengumuman</strong> di pojok kanan atas untuk menambahkan
              informasi baru.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filtered.map((item) => (
              <article
                key={item.id}
                className={`group ${cardClass} overflow-hidden flex flex-col justify-between transition-all duration-200 hover:border-slate-400 hover:shadow-[0_6px_16px_-4px_rgba(15,23,42,0.1)]`}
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
                      className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-bold tracking-[0.02em] text-white border border-white/15 shadow-sm backdrop-blur-[2px] ${badgeKategoriCard(
                        item.kategori
                      )}`}
                    >
                      {item.kategori}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col min-w-0">
                    <h3 className="font-bold text-[13px] text-slate-900 tracking-[-0.01em] leading-snug line-clamp-2 mb-2">
                      {item.judul}
                    </h3>
                    <div className="mt-auto space-y-1 text-[10.5px] leading-snug">
                      <p className="font-medium text-slate-600 break-words tabular-nums">
                        {item.penerbitNama} · {tanggalID(item.tanggalPublikasi)}
                      </p>
                      <p className="text-slate-500 tabular-nums">
                        Tahun akademik: {item.tahunAkademik || 'Belum diatur'}
                      </p>
                      <p className="text-[10px] text-slate-400 tabular-nums pt-0.5">
                        Terakhir diedit: {waktuID(item.diperbaruiPada)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50/75 border-t border-slate-200/90 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setModal('detail');
                    }}
                    className="text-[11px] font-bold text-[#0B1E36] hover:text-[#1B5299] transition-colors cursor-pointer"
                  >
                    Selengkapnya
                  </button>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => bukaEdit(item)}
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white transition-colors cursor-pointer"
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
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-500 hover:border-rose-600 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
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

      {/* MODAL BUAT / EDIT PENGUMUMAN */}
      {modal === 'form' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E36]/45 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-slate-300 shadow-[0_12px_36px_-8px_rgba(11,30,54,0.28)] overflow-hidden">
            <div className="flex justify-between items-center gap-4 px-6 py-4 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-[#0B1E36] text-white flex items-center justify-center shadow-[0_1px_2px_rgba(11,30,54,0.22)] shrink-0">
                  {isEditing ? (
                    <FilePenLine className="w-4 h-4" />
                  ) : (
                    <Megaphone className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="text-sm font-bold text-slate-900 tracking-[-0.01em]">
                      {isEditing ? 'Edit Pengumuman' : 'Buat Pengumuman'}
                    </h3>
                    <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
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
                onClick={() => setModal(null)}
                className="w-8 h-8 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col flex-1 min-h-0 overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div>
                  <label className={labelClass}>Judul Pengumuman *</label>
                  <input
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
                      <label className={labelClass}>Kategori *</label>
                      <div className="relative">
                        <select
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
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}
                  <div className={isBiro ? '' : 'md:col-span-2'}>
                    <label className={labelClass}>Tahun Akademik *</label>
                    <div className="relative">
                      <select
                        required
                        value={form.tahunAkademik}
                        onChange={(e) => setForm({ ...form, tahunAkademik: e.target.value })}
                        className={selectFieldClass}
                      >
                        <option value="">Pilih tahun akademik</option>
                        {pilihanTahunForm.map((tahun) => (
                          <option key={tahun} value={tahun}>
                            {tahun}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {form.kategori === 'Beasiswa' ? (
                  <>
                    <div>
                      <label className={labelClass}>Nama Beasiswa *</label>
                      <div className="relative">
                        <select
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
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass}>Tanggal Mulai Pendaftaran *</label>
                        <input
                          required
                          type="date"
                          value={form.tanggalMulaiPendaftaran}
                          onChange={(e) =>
                            setForm({ ...form, tanggalMulaiPendaftaran: e.target.value })
                          }
                          className={inputFieldClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Tanggal Berakhir Pendaftaran *</label>
                        <input
                          required
                          type="date"
                          min={form.tanggalMulaiPendaftaran || undefined}
                          value={form.tanggalSelesaiPendaftaran}
                          onChange={(e) =>
                            setForm({ ...form, tanggalSelesaiPendaftaran: e.target.value })
                          }
                          className={inputFieldClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>Persyaratan *</label>
                      <textarea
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
                  </>
                ) : (
                  <>
                    {form.kategori === 'Kegiatan Ormawa' &&
                      (isBiro ? (
                        <div>
                          <label className={labelClass}>Nama Ormawa *</label>
                          <div className="relative">
                            <select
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
                            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className={labelClass}>Nama Ormawa</label>
                          <input
                            readOnly
                            value={roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : ''}
                            className={disabledFieldClass}
                          />
                        </div>
                      ))}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass}>
                          {form.kategori === 'Umum'
                            ? 'Tanggal Mulai Pelaksanaan (opsional)'
                            : 'Tanggal Mulai Pelaksanaan *'}
                        </label>
                        <input
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="date"
                          value={form.tanggalKegiatan}
                          onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })}
                          className={inputFieldClass}
                        />
                        {form.tanggalKegiatan && (
                          <p className="mt-1 text-[10.5px] font-medium text-slate-500">
                            {tanggalDenganHariID(form.tanggalKegiatan)}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className={labelClass}>
                          {form.kategori === 'Umum'
                            ? 'Tanggal Berakhir Pelaksanaan (opsional)'
                            : 'Tanggal Berakhir Pelaksanaan *'}
                        </label>
                        <input
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="date"
                          min={form.tanggalKegiatan || undefined}
                          value={form.tanggalSelesaiKegiatan}
                          onChange={(e) =>
                            setForm({ ...form, tanggalSelesaiKegiatan: e.target.value })
                          }
                          className={inputFieldClass}
                        />
                        {form.tanggalSelesaiKegiatan && (
                          <p className="mt-1 text-[10.5px] font-medium text-slate-500">
                            {tanggalDenganHariID(form.tanggalSelesaiKegiatan)}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className={labelClass}>
                          {form.kategori === 'Umum' ? 'Waktu Mulai (opsional)' : 'Waktu Mulai *'}
                        </label>
                        <input
                          required={form.kategori === 'Kegiatan Ormawa'}
                          type="time"
                          value={form.waktuMulai}
                          onChange={(e) => setForm({ ...form, waktuMulai: e.target.value })}
                          className={inputFieldClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>
                          {form.kategori === 'Umum'
                            ? 'Waktu Selesai (opsional)'
                            : 'Waktu Selesai *'}
                        </label>
                        <input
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
                          className={inputFieldClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>
                        {form.kategori === 'Umum' ? 'Lokasi (opsional)' : 'Lokasi *'}
                      </label>
                      <input
                        required={form.kategori === 'Kegiatan Ormawa'}
                        value={form.lokasi}
                        onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                        className={inputFieldClass}
                        placeholder={
                          form.kategori === 'Umum' ? 'Lokasi (jika ada)' : 'Lokasi kegiatan'
                        }
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className={labelClass}>Isi Pengumuman *</label>
                  <textarea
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
                    <label className={labelClass}>Kontak (opsional)</label>
                    <input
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
                    Unggah Foto *{' '}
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
                      className={`w-full px-4 py-6 border border-dashed rounded-md flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                        isDraggingFoto
                          ? 'bg-[#0B1E36]/[0.04] border-[#0B1E36]'
                          : 'bg-slate-50/75 border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-md bg-white border border-slate-200 flex items-center justify-center text-[#0B1E36] shadow-[0_1px_1px_rgba(15,23,42,0.03)] mb-2.5">
                        <Upload className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-semibold text-slate-800">
                        Klik untuk memilih foto atau seret gambar ke sini
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Format yang didukung: JPG, JPEG, PNG, WEBP (Maksimal 5 MB)
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50/75 border border-slate-300 rounded-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={form.gambarUrl}
                          alt="Pratinjau poster"
                          className="w-20 h-14 rounded object-cover border border-slate-200 bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {namaFileFoto || 'Foto terunggah'}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                            Foto siap dipublikasikan
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#0B1E36]" />
                          <span>Ganti Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleHapusFoto}
                          className="p-1.5 bg-white border border-slate-300 hover:border-rose-600 hover:bg-rose-600 text-rose-600 hover:text-white rounded-md cursor-pointer transition-colors"
                          title="Hapus Foto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {error && (
                  <p className="text-xs font-medium text-rose-800 bg-rose-50/80 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-md px-3.5 py-2.5">
                    {error}
                  </p>
                )}
              </div>

              <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="cursor-pointer rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Publikasikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PENGUMUMAN */}
      {modal === 'detail' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E36]/45 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl max-h-[90vh] flex flex-col rounded-lg border border-slate-300 shadow-[0_12px_36px_-8px_rgba(11,30,54,0.28)] overflow-hidden">
            <div className="flex-1 overflow-y-auto">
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
                <div>
                  <span
                    className={`inline-flex items-center text-[10px] font-bold tracking-[0.02em] px-2 py-0.5 rounded border ${badgeKategoriDetail(
                      selected.kategori
                    )}`}
                  >
                    {selected.kategori}
                  </span>
                  <h3 className="text-[17px] font-bold text-slate-900 tracking-[-0.015em] leading-snug mt-2.5">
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

                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50/75 p-4 rounded-md border border-slate-200">
                  {selected.isi}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs empty:hidden">
                  {selected.namaBeasiswa && (
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Nama Beasiswa
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.namaBeasiswa}</p>
                    </div>
                  )}
                  {selected.namaOrmawa && (
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Penyelenggara
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.namaOrmawa}</p>
                    </div>
                  )}
                  {selected.tanggalKegiatan && (
                    <div
                      className={`pb-2.5 border-b border-slate-200/75 ${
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
                    <div className="pb-2.5 border-b border-slate-200/75">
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
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Lokasi
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.lokasi}</p>
                    </div>
                  )}
                  {selected.tanggalMulaiPendaftaran && (
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Mulai Pendaftaran
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {tanggalID(selected.tanggalMulaiPendaftaran)}
                      </p>
                    </div>
                  )}
                  {selected.tanggalSelesaiPendaftaran && (
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Akhir Pendaftaran
                      </p>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {tanggalID(selected.tanggalSelesaiPendaftaran)}
                      </p>
                    </div>
                  )}
                  {selected.kontak && (
                    <div className="pb-2.5 border-b border-slate-200/75">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                        Kontak
                      </p>
                      <p className="font-semibold text-slate-900 mt-1">{selected.kontak}</p>
                    </div>
                  )}
                </div>

                {Boolean(selected.persyaratan?.length) && (
                  <div className="p-4 rounded-md border border-slate-200 bg-slate-50/75">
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

            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HAPUS PENGUMUMAN */}
      {modal === 'hapus' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E36]/45 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-lg border border-slate-300 shadow-[0_12px_36px_-8px_rgba(11,30,54,0.28)] overflow-hidden">
            <div className="p-6 text-center">
              <div className="mb-3.5 flex justify-center">
                <div className="w-11 h-11 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 tracking-[-0.01em] mb-1">
                Hapus pengumuman ini?
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">{selected.judul}</p>
              {error && (
                <p className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2 mt-3.5">
                  {error}
                </p>
              )}
            </div>
            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-md border border-slate-300 bg-white hover:bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="cursor-pointer rounded-md bg-rose-600 hover:bg-rose-700 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(225,29,72,0.2)] transition-colors"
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