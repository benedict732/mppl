import React, { useEffect, useMemo, useState } from 'react';
import type { KategoriPengumuman, PengumumanItem, RoleOrmawa } from '../../types/pengumuman';
import {
  ambilPengumumanUntukPengelola,
  buatPengumuman,
  hapusPengumuman,
  KATEGORI_PENGUMUMAN,
  perbaruiPengumuman,
  DAFTAR_BEASISWA_PENGUMUMAN,
  NAMA_ORMAWA,
  TAHUN_AKADEMIK_PENGUMUMAN,
} from '../../utils/pengumumanStorage';
import { getActiveSession } from '../../utils/authStorage';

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

interface Props { isBiro: boolean; }

export const PengelolaPengumuman: React.FC<Props> = ({ isBiro }) => {
  const [items, setItems] = useState<PengumumanItem[]>([]);
  const [filterKategori, setFilterKategori] = useState<'Semua' | KategoriPengumuman>('Semua');
  const [filterTahun, setFilterTahun] = useState('Semua');
  const [modal, setModal] = useState<'form' | 'detail' | 'hapus' | null>(null);
  const [selected, setSelected] = useState<PengumumanItem | null>(null);
  const role = getActiveSession()?.role;
  const roleOrmawa = role === 'bem' || role === 'bpm' || role === 'mpm' ? role : undefined;
  const namaRole = role === 'biro' ? 'Biro Kemahasiswaan' : (roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : 'Ormawa');
  const [form, setForm] = useState<FormState>(() => formKosong(isBiro, roleOrmawa));
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  const refresh = () => setItems(ambilPengumumanUntukPengelola());
  useEffect(() => { refresh(); }, []);

  const pilihanTahun = useMemo(() => Array.from(new Set([
    ...TAHUN_AKADEMIK_PENGUMUMAN,
    ...items.map((item) => item.tahunAkademik).filter(Boolean),
  ])).sort((a, b) => b.localeCompare(a)), [items]);

  const filtered = useMemo(() => items.filter((item) =>
    (filterTahun === 'Semua' || item.tahunAkademik === filterTahun) &&
    (!isBiro || filterKategori === 'Semua' || item.kategori === filterKategori),
  ), [items, filterKategori, filterTahun, isBiro]);

  const bukaBuat = () => {
    setSelected(null);
    setForm(formKosong(isBiro, roleOrmawa));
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
    setIsEditing(true);
    setError('');
    setFileKey((k) => k + 1);
    setModal('form');
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; // maksimal 1 foto
    if (!file) return;

    const namaLower = file.name.toLowerCase();
    const cocokExt = EKSTENSI_FOTO_VALID.some((ext) => namaLower.endsWith(ext));
    const cocokTipe = TIPE_FOTO_VALID.has(file.type.toLowerCase());

    if (!cocokExt && !cocokTipe) {
      setError('Format foto harus JPG, JPEG, PNG, atau WEBP.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_FOTO_BYTES) {
      setError('Ukuran foto maksimal 5 MB.');
      event.target.value = '';
      return;
    }

    try {
      const dataUrl = await bacaFileDataUrl(file);
      setError('');
      setForm((prev) => ({ ...prev, gambarUrl: dataUrl }));
    } catch {
      setError('Gagal membaca file foto.');
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    try {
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
      if (isEditing && selected) perbaruiPengumuman(selected.id, input);
      else buatPengumuman(input);
      refresh();
      setModal(null);
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengumuman gagal disimpan.');
    }
  };

  const handleDelete = () => {
    if (!selected) return;
    try {
      hapusPengumuman(selected.id);
      refresh();
      setModal(null);
      setSelected(null);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengumuman gagal dihapus.');
    }
  };

  return (
    <main className="flex-1 p-8 overflow-y-auto min-w-0">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">PENGUMUMAN</p>
          <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Pengumuman</h1>
          <p className="text-xs text-gray-500 mt-0.5">Kelola informasi dan pengumuman untuk pengguna SI-BEO.</p>
        </div>
        <button onClick={bukaBuat} className="px-5 py-2.5 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm transition">Buat Pengumuman</button>
      </div>

      <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6">
        <div className={`grid grid-cols-1 ${isBiro ? 'md:grid-cols-2' : 'md:grid-cols-1'} gap-4`}>
          {isBiro && <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Filter Kategori</label>
            <select value={filterKategori} onChange={(event) => setFilterKategori(event.target.value as 'Semua' | KategoriPengumuman)} className="w-full px-4 py-2 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 bg-white/90">
              <option value="Semua">Semua Kategori</option>
              {KATEGORI_PENGUMUMAN.map((kategori) => <option key={kategori} value={kategori}>{kategori}</option>)}
            </select>
          </div>}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Filter Tahun Akademik</label>
            <select value={filterTahun} onChange={(event) => setFilterTahun(event.target.value)} className="w-full px-4 py-2 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 bg-white/90">
              <option value="Semua">Semua Tahun Akademik</option>
              {pilihanTahun.map((tahun) => <option key={tahun} value={tahun}>{tahun}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-8">
        {filtered.length === 0 ? <div className="py-12 text-center text-sm text-gray-400">Belum ada pengumuman untuk ditampilkan.</div> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((item) => <article key={item.id} className="border border-gray-200/80 rounded-2xl p-4 flex flex-col justify-between hover:shadow-md transition bg-white/90 relative group">
              <div>
                <div className="w-full aspect-[4/3] bg-gray-100 rounded-xl overflow-hidden mb-3 relative">
                  {item.gambarUrl ? <img src={item.gambarUrl} alt={item.judul} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" /> : <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-400">Tidak ada gambar</div>}
                  <span className={`absolute top-2 left-2 px-2.5 py-1 rounded-md text-[10px] font-bold text-white shadow-sm ${item.kategori === 'Beasiswa' ? 'bg-blue-600' : 'bg-emerald-600'}`}>{item.kategori}</span>
                </div>
                <h3 className="font-bold text-xs text-gray-800 line-clamp-2 mb-1">{item.judul}</h3>
                <p className="text-[10px] text-gray-400 mb-1">{item.penerbitNama} · {tanggalID(item.tanggalPublikasi)}</p>
                <p className="text-[10px] text-gray-500 mb-1">Tahun akademik: {item.tahunAkademik || 'Belum diatur'}</p>
                <p className="text-[10px] text-gray-400">Terakhir diedit: {waktuID(item.diperbaruiPada)}</p>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 border-t border-gray-100 pt-3 mt-3">
                <button onClick={() => { setSelected(item); setModal('detail'); }} className="text-xs font-semibold text-blue-600 hover:underline">Selengkapnya</button>
                <div className="flex gap-2"><button onClick={() => bukaEdit(item)} className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold">Edit</button><button onClick={() => { setSelected(item); setError(''); setModal('hapus'); }} className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold" title="Hapus Pengumuman">🗑️</button></div>
              </div>
            </article>)}
          </div>
        )}
      </div>

      <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3"><img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100" /><div><span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span><span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span></div></div>
        <div className="text-center md:text-right text-xs text-gray-400"><p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p></div>
      </footer>

      {modal === 'form' && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
        <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-gray-100 my-8">
          <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100 bg-gray-50/50"><div><span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{namaRole}</span><h3 className="text-base font-bold text-gray-900 mt-1">{isEditing ? 'Edit Pengumuman' : 'Buat Pengumuman'}</h3><p className="text-[11px] text-gray-400">Pengumuman akan langsung dipublikasikan.</p></div><button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 font-bold">✕</button></div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
            <div><label className="block text-xs font-bold text-gray-700 mb-1">Judul Pengumuman *</label><input required value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500" placeholder="Masukkan judul pengumuman" /></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {isBiro && <div><label className="block text-xs font-bold text-gray-700 mb-1">Kategori *</label><select required value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value as KategoriPengumuman, namaBeasiswa: '', namaOrmawa: '', tanggalMulaiPendaftaran: '', tanggalSelesaiPendaftaran: '', tanggalKegiatan: '', waktuMulai: '', waktuSelesai: '', lokasi: '', persyaratan: '' })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white">{KATEGORI_PENGUMUMAN.map((kategori) => <option key={kategori} value={kategori}>{kategori}</option>)}</select></div>}
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Tahun Akademik *</label><select required value={form.tahunAkademik} onChange={(e) => setForm({ ...form, tahunAkademik: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"><option value="">Pilih tahun akademik</option>{TAHUN_AKADEMIK_PENGUMUMAN.map((tahun) => <option key={tahun} value={tahun}>{tahun}</option>)}</select></div>
            </div>
            {form.kategori === 'Beasiswa' ? <>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Nama Beasiswa *</label><select required value={form.namaBeasiswa} onChange={(e) => setForm({ ...form, namaBeasiswa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"><option value="">Pilih beasiswa</option>{DAFTAR_BEASISWA_PENGUMUMAN.map((nama) => <option key={nama} value={nama}>{nama}</option>)}</select></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3"><div><label className="block text-xs font-bold text-gray-700 mb-1">Tanggal Mulai Pendaftaran *</label><input required type="date" value={form.tanggalMulaiPendaftaran} onChange={(e) => setForm({ ...form, tanggalMulaiPendaftaran: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs" /></div><div><label className="block text-xs font-bold text-gray-700 mb-1">Tanggal Berakhir Pendaftaran *</label><input required type="date" min={form.tanggalMulaiPendaftaran || undefined} value={form.tanggalSelesaiPendaftaran} onChange={(e) => setForm({ ...form, tanggalSelesaiPendaftaran: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs" /></div></div>
              <div><label className="block text-xs font-bold text-gray-700 mb-1">Persyaratan *</label><textarea required rows={4} value={form.persyaratan} onChange={(e) => setForm({ ...form, persyaratan: e.target.value })} className="w-full p-3 border border-gray-200 rounded-xl text-xs resize-y" placeholder={'Tuliskan satu persyaratan pada setiap baris. Contoh:\n1. Mahasiswa aktif semester 2–8\n2. IPK minimal 3,00\n3. Tidak sedang menerima beasiswa lain\n4. Melampirkan transkrip nilai terbaru'} /></div>
            </> : <>
              {isBiro ? <div><label className="block text-xs font-bold text-gray-700 mb-1">Nama Ormawa *</label><select required value={form.namaOrmawa} onChange={(e) => setForm({ ...form, namaOrmawa: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"><option value="">Pilih Ormawa</option>{Object.entries(NAMA_ORMAWA).map(([key, nama]) => <option key={key} value={nama}>{nama}</option>)}</select></div> : <div><label className="block text-xs font-bold text-gray-700 mb-1">Nama Ormawa</label><input readOnly value={roleOrmawa ? NAMA_ORMAWA[roleOrmawa] : ''} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-gray-100 text-gray-600" /></div>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3"><div><label className="block text-xs font-bold text-gray-700 mb-1">Tanggal Pelaksanaan *</label><input required type="date" value={form.tanggalKegiatan} onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs" /></div><div><label className="block text-xs font-bold text-gray-700 mb-1">Lokasi *</label><input required value={form.lokasi} onChange={(e) => setForm({ ...form, lokasi: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs" placeholder="Lokasi kegiatan" /></div><div><label className="block text-xs font-bold text-gray-700 mb-1">Waktu Mulai *</label><input required type="time" value={form.waktuMulai} onChange={(e) => setForm({ ...form, waktuMulai: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs" /></div><div><label className="block text-xs font-bold text-gray-700 mb-1">Waktu Selesai *</label><input required type="time" min={form.waktuMulai || undefined} value={form.waktuSelesai} onChange={(e) => setForm({ ...form, waktuSelesai: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs" /></div></div>
            </>}
            <div><label className="block text-xs font-bold text-gray-700 mb-1">Isi Pengumuman *</label><textarea required rows={5} value={form.isi} onChange={(e) => setForm({ ...form, isi: e.target.value })} className="w-full p-3 border border-gray-200 rounded-xl text-xs resize-y" placeholder="Tuliskan isi pengumuman..." /></div>
            {form.kategori === 'Kegiatan Ormawa' && <div><label className="block text-xs font-bold text-gray-700 mb-1">Kontak (opsional)</label><input value={form.kontak} onChange={(e) => setForm({ ...form, kontak: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs" placeholder="Kontak narahubung" /></div>}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Unggah Foto * <span className="font-normal text-gray-400">(JPG, JPEG, PNG, WEBP · Maks. 5 MB · Maks. 1 foto)</span></label>
              <input key={fileKey} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleFileChange} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
              {form.gambarUrl && <img src={form.gambarUrl} alt="Pratinjau poster" className="mt-2 max-h-36 rounded-lg object-contain" />}
            </div>
            {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg p-3">{error}</p>}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100"><button type="button" onClick={() => setModal(null)} className="px-5 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl">Batal</button><button type="submit" className="px-6 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-xl">{isEditing ? 'Simpan Perubahan' : 'Publikasikan'}</button></div>
          </form>
        </div>
      </div>}

      {modal === 'detail' && selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"><div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">{selected.gambarUrl && <img src={selected.gambarUrl} alt={selected.judul} className="w-full max-h-64 object-cover rounded-xl" />}<div><span className="text-[10px] font-bold px-2.5 py-1 bg-blue-100 text-blue-700 rounded-full">{selected.kategori}</span><h3 className="text-lg font-bold text-gray-900 mt-2">{selected.judul}</h3><p className="text-xs text-gray-400">Diterbitkan {tanggalID(selected.tanggalPublikasi)} · {selected.penerbitNama}</p><p className="text-xs text-gray-500 mt-1">Tahun akademik: {selected.tahunAkademik}</p><p className="text-[10px] text-gray-400 mt-1">Terakhir diedit: {waktuID(selected.diperbaruiPada)}</p></div><p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{selected.isi}</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">{selected.namaBeasiswa && <p><b>Nama beasiswa:</b> {selected.namaBeasiswa}</p>}{selected.namaOrmawa && <p><b>Penyelenggara:</b> {selected.namaOrmawa}</p>}{selected.tanggalKegiatan && <p><b>Tanggal:</b> {tanggalID(selected.tanggalKegiatan)}</p>}{(selected.waktuMulai || selected.waktuKegiatan) && <p><b>Waktu:</b> {selected.waktuMulai ?? selected.waktuKegiatan}{selected.waktuSelesai ? `–${selected.waktuSelesai}` : ''}</p>}{selected.lokasi && <p><b>Lokasi:</b> {selected.lokasi}</p>}{selected.tanggalMulaiPendaftaran && <p><b>Mulai pendaftaran:</b> {tanggalID(selected.tanggalMulaiPendaftaran)}</p>}{selected.tanggalSelesaiPendaftaran && <p><b>Akhir pendaftaran:</b> {tanggalID(selected.tanggalSelesaiPendaftaran)}</p>}{selected.kontak && <p><b>Kontak:</b> {selected.kontak}</p>}</div>{Boolean(selected.persyaratan?.length) && <div><b className="text-xs">Persyaratan</b><ul className="list-disc pl-5 text-xs mt-1">{selected.persyaratan?.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}<div className="flex justify-end"><button onClick={() => setModal(null)} className="px-5 py-2 bg-[#0B2545] text-white text-xs rounded-xl">Tutup</button></div></div></div>}

      {modal === 'hapus' && selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"><div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center"><h3 className="text-base font-bold text-gray-900">Hapus Pengumuman?</h3><p className="text-xs text-gray-500 my-3">Yakin ingin menghapus “{selected.judul}”?</p>{error && <p className="text-xs text-red-600 mb-3">{error}</p>}<div className="grid grid-cols-2 gap-3"><button onClick={() => setModal(null)} className="py-2.5 border border-gray-300 text-gray-700 text-xs rounded-xl">Batal</button><button onClick={handleDelete} className="py-2.5 bg-red-600 text-white text-xs rounded-xl">Ya, Hapus</button></div></div></div>}
    </main>
  );
};