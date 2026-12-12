import { useAcademicPeriods } from '../../hooks/useAcademicPeriods';
import { cocokPeriodeAkademik } from '../../utils/periodeStorage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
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
import { createAnnouncement, deleteAnnouncement, listManagedAnnouncements, updateAnnouncement, uploadAnnouncementImage } from '../../services/backend/announcementService';

const MAX_FOTO_BYTES = 5 * 1024 * 1024;
const TIPE_FOTO_VALID = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const EKSTENSI_FOTO_VALID = ['.jpg', '.jpeg', '.png', '.webp'];

const getTanggalHariIni = (): string => {
  const now = new Date();
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const hari = String(now.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
};

type FormState = {
  judul: string;
  kategori: KategoriPengumuman;
  tahunAkademik: string;
  namaBeasiswa: string;
  namaOrmawa: string;
  isi: string;
  tanggalKegiatan: string;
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
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

const waktuID = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};

const bacaFileDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

const textareaFieldClass =
  'w-full p-3.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 resize-y transition-colors';

const disabledFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-100/90 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none cursor-not-allowed';

interface Props { isBiro: boolean; }

export const PengelolaPengumuman: React.FC<Props> = ({ isBiro }) => {
  const [items, setItems] = useState<PengumumanItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState<'Semua' | KategoriPengumuman>('Semua');
  const [filterTahun, setFilterTahun] = useState('Semua');
  const [modal, setModal] = useState<'form' | 'detail' | 'hapus' | null>(null);
  const [selected, setSelected] = useState<PengumumanItem | null>(null);
  const role = getActiveSession()?.role;
  const roleOrmawa = role === 'bem' || role === 'bpm' || role === 'mpm' ? role : undefined;
  const namaRole = role === 'biro' ? 'Biro Kemahasiswaan' : (roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : 'Ormawa');
  const [form, setForm] = useState<FormState>(() => formKosong(isBiro, roleOrmawa));
  const [namaFileFoto, setNamaFileFoto] = useState('');
  const [fileFoto, setFileFoto] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraggingFoto, setIsDraggingFoto] = useState(false);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tanggalHariIni = getTanggalHariIni();

  const refresh = async () => {
    try { setItems(await listManagedAnnouncements()); }
    catch (err) { setError(err instanceof Error ? err.message : 'Gagal memuat pengumuman dari server.'); }
  };
  useEffect(() => { void refresh(); }, []);

  const daftarTahunOtomatis = useAcademicPeriods();

  const pilihanTahun = useMemo(() => Array.from(new Set([
    ...daftarTahunOtomatis,
    ...items.map((item) => item.tahunAkademik).filter(Boolean),
  ])).sort((a, b) => b.localeCompare(a)), [daftarTahunOtomatis, items]);

  const pilihanTahunForm = useMemo(() => Array.from(new Set([
    ...daftarTahunOtomatis,
    form.tahunAkademik,
  ].filter(Boolean))), [daftarTahunOtomatis, form.tahunAkademik]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return items.filter((item) =>
      (filterTahun === 'Semua' || cocokPeriodeAkademik(item, filterTahun)) &&
      (!isBiro || filterKategori === 'Semua' || item.kategori === filterKategori) &&
      (!keyword || item.judul.toLowerCase().includes(keyword)),
    );
  }, [items, filterKategori, filterTahun, isBiro, search]);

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
      judul: item.judul,
      kategori: item.kategori,
      tahunAkademik: item.tahunAkademik ?? '',
      namaBeasiswa: item.namaBeasiswa ?? '',
      namaOrmawa: isBiro ? item.namaOrmawa ?? '' : roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : '',
      isi: item.isi,
      tanggalKegiatan: item.tanggalKegiatan ?? '',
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
      const batasTanggalHariIni = getTanggalHariIni();
      if (form.kategori === 'Beasiswa') {
        const minMulai =
          isEditing && selected?.tanggalMulaiPendaftaran && selected.tanggalMulaiPendaftaran < batasTanggalHariIni
            ? selected.tanggalMulaiPendaftaran
            : batasTanggalHariIni;
        if (!form.tanggalMulaiPendaftaran || form.tanggalMulaiPendaftaran < minMulai) {
          throw new Error('Tanggal mulai pendaftaran tidak boleh melewati tanggal saat ini.');
        }
        if (!form.tanggalSelesaiPendaftaran || form.tanggalSelesaiPendaftaran < form.tanggalMulaiPendaftaran) {
          throw new Error('Tanggal berakhir pendaftaran tidak boleh sebelum tanggal mulai pendaftaran.');
        }
        if (!isEditing && form.tanggalSelesaiPendaftaran < batasTanggalHariIni) {
          throw new Error('Tanggal berakhir pendaftaran tidak boleh melewati tanggal saat ini.');
        }
      } else {
        const minKegiatan =
          isEditing && selected?.tanggalKegiatan && selected.tanggalKegiatan < batasTanggalHariIni
            ? selected.tanggalKegiatan
            : batasTanggalHariIni;
        if (!form.tanggalKegiatan || form.tanggalKegiatan < minKegiatan) {
          throw new Error('Tanggal pelaksanaan tidak boleh melewati tanggal saat ini.');
        }
      }

      const input = {
        judul: form.judul.trim(),
        kategori: form.kategori,
        isi: form.isi.trim(),
        tahunAkademik: form.tahunAkademik,
        gambarUrl: form.gambarUrl.trim(),
        namaBeasiswa: form.kategori === 'Beasiswa' ? form.namaBeasiswa : undefined,
        namaOrmawa: form.kategori === 'Kegiatan Ormawa' ? (isBiro ? form.namaOrmawa : roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : '') : undefined,
        tanggalKegiatan: form.kategori === 'Kegiatan Ormawa' ? form.tanggalKegiatan : undefined,
        waktuMulai: form.kategori === 'Kegiatan Ormawa' ? form.waktuMulai : undefined,
        waktuSelesai: form.kategori === 'Kegiatan Ormawa' ? form.waktuSelesai : undefined,
        lokasi: form.kategori === 'Kegiatan Ormawa' ? form.lokasi.trim() : undefined,
        kontak: form.kategori === 'Kegiatan Ormawa' ? form.kontak.trim() || undefined : undefined,
        tanggalMulaiPendaftaran: form.kategori === 'Beasiswa' ? form.tanggalMulaiPendaftaran : undefined,
        tanggalSelesaiPendaftaran: form.kategori === 'Beasiswa' ? form.tanggalSelesaiPendaftaran : undefined,
        persyaratan: form.kategori === 'Beasiswa' ? form.persyaratan.split('\n').map((line) => line.trim()).filter(Boolean) : undefined,
      };
      let gambarPath: string | undefined;
      if (!fileFoto && !form.gambarUrl.trim()) throw new Error('Foto pengumuman wajib diunggah.');
      if (fileFoto) {
        const ownerRole = role === 'bem' || role === 'bpm' || role === 'mpm' ? role : 'biro';
        gambarPath = (await uploadAnnouncementImage(fileFoto, ownerRole)).path;
      } else if (!isEditing) {
        throw new Error('Foto pengumuman wajib diunggah.');
      }
      if (isEditing && selected) await updateAnnouncement(selected.id, { ...input, ...(gambarPath ? { gambarPath } : {}) });
      else if (gambarPath) await createAnnouncement(input, { gambarPath });
      await refresh();
      setModal(null);
      setSelected(null);
      setFileFoto(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengumuman gagal disimpan.');
    } finally { setIsSaving(false); }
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
    <main className="flex-1 min-h-full p-8 min-w-0 flex flex-col">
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

      {/* Header Breadcrumb & Tombol Buat */}
      <div
        style={{ animationDelay: '0ms' }}
        className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6"
      >
        <div>
          <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">PENGUMUMAN</p>
          <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Pengumuman</h1>
          <p className="text-xs text-gray-500 mt-0.5">Kelola informasi dan pengumuman untuk pengguna SI-BEO.</p>
        </div>
        <button
          type="button"
          onClick={bukaBuat}
          className="px-4 py-2.5 bg-[#0B2545] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2"
        >
          <Megaphone className="w-3.5 h-3.5" />
          <span>Buat Pengumuman</span>
        </button>
      </div>

      {/* Kartu Pencarian & Filter */}
      <div
        style={{ animationDelay: '80ms' }}
        className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className={isBiro ? 'md:col-span-6' : 'md:col-span-8'}>
            <label className="block text-xs font-bold text-gray-800 mb-1.5">Cari Nama Pengumuman</label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Masukkan nama pengumuman..."
                className="w-full pl-10 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-gray-400 hover:text-gray-600 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {isBiro && (
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-gray-800 mb-1.5">Filter Kategori</label>
              <div className="relative">
                <select
                  value={filterKategori}
                  onChange={(event) => setFilterKategori(event.target.value as 'Semua' | KategoriPengumuman)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Kategori</option>
                  {KATEGORI_PENGUMUMAN.map((kategori) => (
                    <option key={kategori} value={kategori}>{kategori}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          <div className={isBiro ? 'md:col-span-3' : 'md:col-span-4'}>
            <label className="block text-xs font-bold text-gray-800 mb-1.5">Filter Tahun Akademik</label>
            <div className="relative">
              <select
                value={filterTahun}
                onChange={(event) => setFilterTahun(event.target.value)}
                className={selectFieldClass}
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahun.map((tahun) => (
                  <option key={tahun} value={tahun}>{tahun}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Kartu Daftar Pengumuman */}
      <section
        style={{ animationDelay: '160ms' }}
        className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-24"
      >
        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-xs font-semibold text-gray-500">
              {items.length === 0
                ? 'Belum ada pengumuman untuk ditampilkan'
                : 'Pengumuman tidak ditemukan'}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {items.length === 0 ? (
                <>
                  Klik tombol <strong>Buat Pengumuman</strong> di pojok kanan atas untuk menambahkan informasi baru.
                </>
              ) : (
                'Coba ubah kata kunci pencarian atau filter yang dipilih.'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="border border-gray-200/80 rounded-2xl p-4 flex flex-col justify-between bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] relative"
              >
                <div>
                  <div className="w-full aspect-[4/3] bg-gray-100 rounded-xl overflow-hidden mb-3 relative border border-gray-100">
                    {item.gambarUrl ? (
                      <img src={item.gambarUrl} alt={item.judul} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[10px] text-gray-400">
                        <ImageIcon className="w-5 h-5 text-gray-300" />
                        <span>Tidak ada gambar</span>
                      </div>
                    )}
                    <span
                      className={`absolute top-2 left-2 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-sm ${
                        item.kategori === 'Beasiswa' ? 'bg-blue-600' : 'bg-emerald-600'
                      }`}
                    >
                      {item.kategori}
                    </span>
                  </div>
                  <h3 className="font-bold text-xs text-gray-900 line-clamp-2 mb-1">{item.judul}</h3>
                  <p className="text-[10px] text-gray-500 mb-1">{item.penerbitNama} · {tanggalID(item.tanggalPublikasi)}</p>
                  <p className="text-[10px] text-gray-500 mb-1">Tahun akademik: {item.tahunAkademik || 'Belum diatur'}</p>
                  <p className="text-[10px] text-gray-400">Terakhir diedit: {waktuID(item.diperbaruiPada)}</p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-3 mt-3">
                  <button
                    type="button"
                    onClick={() => { setSelected(item); setModal('detail'); }}
                    className="text-xs font-semibold text-[#1B5299] cursor-pointer"
                  >
                    Selengkapnya
                  </button>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => bukaEdit(item)}
                      className="w-8 h-8 inline-flex items-center justify-center bg-[#0F294A]/10 hover:bg-[#0F294A] text-[#0F294A] hover:text-amber-300 border border-[#0F294A]/20 hover:border-[#0F294A] rounded-xl transition-all duration-200 cursor-pointer"
                      title="Edit Pengumuman"
                      aria-label="Edit Pengumuman"
                    >
                      <SquarePen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSelected(item); setError(''); setModal('hapus'); }}
                      className="w-8 h-8 inline-flex items-center justify-center bg-rose-500/12 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-400/30 hover:border-rose-600 rounded-xl transition-all duration-200 cursor-pointer"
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

      {/* MODAL BUAT / EDIT PENGUMUMAN */}
      {modal === 'form' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="animate-card-enter bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80 my-6">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  {isEditing ? <FilePenLine className="w-4 h-4" /> : <Megaphone className="w-4 h-4" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-gray-900">
                      {isEditing ? 'Edit Pengumuman' : 'Buat Pengumuman'}
                    </h3>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      {namaRole}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-0.5">Pengumuman akan langsung dipublikasikan.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Judul Pengumuman *</label>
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
                    <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Kategori *</label>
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
                            waktuMulai: '',
                            waktuSelesai: '',
                            lokasi: '',
                            persyaratan: '',
                          })
                        }
                        className={selectFieldClass}
                      >
                        {KATEGORI_PENGUMUMAN.map((kategori) => (
                          <option key={kategori} value={kategori}>{kategori}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                )}
                <div className={isBiro ? '' : 'md:col-span-2'}>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Tahun Akademik *</label>
                  <div className="relative">
                    <select
                      required
                      value={form.tahunAkademik}
                      onChange={(e) => setForm({ ...form, tahunAkademik: e.target.value })}
                      className={selectFieldClass}
                    >
                      <option value="">Pilih tahun akademik</option>
                      {pilihanTahunForm.map((tahun) => (
                        <option key={tahun} value={tahun}>{tahun}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {form.kategori === 'Beasiswa' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Beasiswa *</label>
                    <div className="relative">
                      <select
                        required
                        value={form.namaBeasiswa}
                        onChange={(e) => setForm({ ...form, namaBeasiswa: e.target.value })}
                        className={selectFieldClass}
                      >
                        <option value="">Pilih beasiswa</option>
                        {DAFTAR_BEASISWA_PENGUMUMAN.map((nama) => (
                          <option key={nama} value={nama}>{nama}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Tanggal Mulai Pendaftaran *</label>
                      <input
                        required
                        type="date"
                        min={
                          isEditing && selected?.tanggalMulaiPendaftaran && selected.tanggalMulaiPendaftaran < tanggalHariIni
                            ? selected.tanggalMulaiPendaftaran
                            : tanggalHariIni
                        }
                        value={form.tanggalMulaiPendaftaran}
                        onChange={(e) => setForm({ ...form, tanggalMulaiPendaftaran: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Tanggal Berakhir Pendaftaran *</label>
                      <input
                        required
                        type="date"
                        min={
                          form.tanggalMulaiPendaftaran ||
                          (isEditing && selected?.tanggalSelesaiPendaftaran && selected.tanggalSelesaiPendaftaran < tanggalHariIni
                            ? selected.tanggalSelesaiPendaftaran
                            : tanggalHariIni)
                        }
                        value={form.tanggalSelesaiPendaftaran}
                        onChange={(e) => setForm({ ...form, tanggalSelesaiPendaftaran: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Persyaratan *</label>
                    <textarea
                      required
                      rows={5}
                      value={form.persyaratan}
                      onChange={(e) => setForm({ ...form, persyaratan: e.target.value })}
                      className={textareaFieldClass}
                      placeholder={'Tuliskan satu persyaratan pada setiap baris. Contoh:\n1. Mahasiswa aktif semester 2–8\n2. IPK minimal 3,00\n3. Tidak sedang menerima beasiswa lain\n4. Melampirkan transkrip nilai terbaru'}
                    />
                  </div>
                </>
              ) : (
                <>
                  {isBiro ? (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Ormawa *</label>
                      <div className="relative">
                        <select
                          required
                          value={form.namaOrmawa}
                          onChange={(e) => setForm({ ...form, namaOrmawa: e.target.value })}
                          className={selectFieldClass}
                        >
                          <option value="">Pilih Ormawa</option>
                          {Object.entries(NAMA_ORMAWA).map(([key, nama]) => (
                            <option key={key} value={nama}>{nama}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Nama Ormawa</label>
                      <input
                        readOnly
                        value={roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : ''}
                        className={disabledFieldClass}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Tanggal Pelaksanaan *</label>
                      <input
                        required
                        type="date"
                        min={
                          isEditing && selected?.tanggalKegiatan && selected.tanggalKegiatan < tanggalHariIni
                            ? selected.tanggalKegiatan
                            : tanggalHariIni
                        }
                        value={form.tanggalKegiatan}
                        onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Lokasi *</label>
                      <input
                        required
                        value={form.lokasi}
                        onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                        className={inputFieldClass}
                        placeholder="Lokasi kegiatan"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Waktu Mulai *</label>
                      <input
                        required
                        type="time"
                        value={form.waktuMulai}
                        onChange={(e) => setForm({ ...form, waktuMulai: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Waktu Selesai *</label>
                      <input
                        required
                        type="time"
                        min={form.waktuMulai || undefined}
                        value={form.waktuSelesai}
                        onChange={(e) => setForm({ ...form, waktuSelesai: e.target.value })}
                        className={inputFieldClass}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Isi Pengumuman *</label>
                <textarea
                  required
                  rows={5}
                  value={form.isi}
                  onChange={(e) => setForm({ ...form, isi: e.target.value })}
                  className={textareaFieldClass}
                  placeholder="Tuliskan isi pengumuman..."
                />
              </div>

              {form.kategori === 'Kegiatan Ormawa' && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Kontak (opsional)</label>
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
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                  Unggah Foto *{' '}
                  <span className="font-normal text-gray-400">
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
                    className={`w-full px-4 py-5 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                      isDraggingFoto
                        ? 'bg-blue-50/70 border-[#1B5299]'
                        : 'bg-slate-50/90 border-slate-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1B5299] shadow-sm mb-2">
                      <Upload className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-bold text-gray-800">
                      Klik untuk memilih foto atau seret gambar ke sini
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Format yang didukung: JPG, JPEG, PNG, WEBP (Maksimal 5 MB)
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 bg-slate-50/90 border border-slate-300 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={form.gambarUrl}
                        alt="Pratinjau poster"
                        className="w-20 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 truncate">
                          {namaFileFoto || 'Foto terunggah'}
                        </p>
                        <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                          Foto siap dipublikasikan
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-white border border-slate-300 text-gray-700 text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#1B5299]" />
                        <span>Ganti Foto</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleHapusFoto}
                        className="p-1.5 bg-red-50 border border-red-200 text-red-600 rounded-lg cursor-pointer"
                        title="Hapus Foto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-xl rounded-2xl shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto border border-gray-100">
            {selected.gambarUrl && (
              <img src={selected.gambarUrl} alt={selected.judul} className="w-full max-h-64 object-cover rounded-xl border border-gray-100" />
            )}
            <div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                  selected.kategori === 'Beasiswa' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {selected.kategori}
              </span>
              <h3 className="text-lg font-bold text-gray-900 mt-2">{selected.judul}</h3>
              <p className="text-xs text-gray-500 mt-0.5">Diterbitkan {tanggalID(selected.tanggalPublikasi)} · {selected.penerbitNama}</p>
              <p className="text-xs text-gray-500 mt-0.5">Tahun akademik: {selected.tahunAkademik}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Terakhir diedit: {waktuID(selected.diperbaruiPada)}</p>
            </div>
            <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed bg-slate-50/70 p-3.5 rounded-xl border border-gray-100">
              {selected.isi}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {selected.namaBeasiswa && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Nama Beasiswa</p>
                  <p className="font-bold text-gray-800 mt-0.5">{selected.namaBeasiswa}</p>
                </div>
              )}
              {selected.namaOrmawa && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Penyelenggara</p>
                  <p className="font-bold text-gray-800 mt-0.5">{selected.namaOrmawa}</p>
                </div>
              )}
              {selected.tanggalKegiatan && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Tanggal</p>
                  <p className="font-bold text-gray-800 mt-0.5">{tanggalID(selected.tanggalKegiatan)}</p>
                </div>
              )}
              {(selected.waktuMulai || selected.waktuKegiatan) && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Waktu</p>
                  <p className="font-bold text-gray-800 mt-0.5">
                    {selected.waktuMulai ?? selected.waktuKegiatan}{selected.waktuSelesai ? ` – ${selected.waktuSelesai}` : ''}
                  </p>
                </div>
              )}
              {selected.lokasi && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Lokasi</p>
                  <p className="font-bold text-gray-800 mt-0.5">{selected.lokasi}</p>
                </div>
              )}
              {selected.tanggalMulaiPendaftaran && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Mulai Pendaftaran</p>
                  <p className="font-bold text-gray-800 mt-0.5">{tanggalID(selected.tanggalMulaiPendaftaran)}</p>
                </div>
              )}
              {selected.tanggalSelesaiPendaftaran && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Akhir Pendaftaran</p>
                  <p className="font-bold text-gray-800 mt-0.5">{tanggalID(selected.tanggalSelesaiPendaftaran)}</p>
                </div>
              )}
              {selected.kontak && (
                <div className="p-3 rounded-xl border border-gray-100 bg-white">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase">Kontak</p>
                  <p className="font-bold text-gray-800 mt-0.5">{selected.kontak}</p>
                </div>
              )}
            </div>
            {Boolean(selected.persyaratan?.length) && (
              <div className="p-3.5 rounded-xl border border-gray-100 bg-slate-50/70">
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Persyaratan</p>
                <ul className="list-disc pl-5 text-xs text-gray-700 mt-1.5 space-y-1">
                  {selected.persyaratan?.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>
            )}
            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HAPUS PENGUMUMAN */}
      {modal === 'hapus' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Hapus pengumuman ini?</h4>
            <p className="text-[11px] text-gray-500 mb-4">{selected.judul}</p>
            {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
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