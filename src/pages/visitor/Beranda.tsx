import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ambilPengumumanPublik } from '../../utils/pengumumanStorage';
import type { PengumumanItem } from '../../types/pengumuman';

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

const ringkas = (value: string, batas = 145): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

const KartuPengumuman: React.FC<{ item: PengumumanItem }> = ({ item }) => {
  const tanggal = item.kategori === 'Beasiswa'
    ? `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(item.tanggalSelesaiPendaftaran)}`
    : formatTanggal(item.tanggalKegiatan);
  return (
    <article className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      <div className="relative h-48 w-full bg-gray-100 overflow-hidden">
        {item.gambarUrl ? <img src={item.gambarUrl} alt={item.judul} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">Gambar belum tersedia</div>}
        <span className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm ${item.kategori === 'Beasiswa' ? 'bg-amber-400 text-gray-950' : 'bg-blue-600 text-white'}`}>{item.kategori}</span>
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <p className="text-[11px] font-semibold text-blue-600">{item.kategori === 'Beasiswa' ? 'Periode pendaftaran' : 'Tanggal kegiatan'}: {tanggal}</p>
        <h3 className="text-base font-bold text-gray-900 leading-snug mt-2">{item.judul}</h3>
        <p className="text-xs text-gray-600 leading-relaxed mt-2 flex-1">{ringkas(item.isi)}</p>
        <div className="pt-3 mt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
          <p><strong className="text-gray-700">Penerbit:</strong> {item.penerbitNama}</p>
          <p><strong className="text-gray-700">Tahun akademik:</strong> {item.tahunAkademik}</p>
        </div>
        <Link to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`} className="block text-center mt-4 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition">Baca Selengkapnya</Link>
      </div>
    </article>
  );
};

export const Beranda: React.FC = () => {
  const [pengumuman, setPengumuman] = useState<PengumumanItem[]>([]);

  const muatPengumuman = useCallback(() => setPengumuman(ambilPengumumanPublik()), []);

  useEffect(() => {
    muatPengumuman();
    window.addEventListener('storage', muatPengumuman);
    window.addEventListener('focus', muatPengumuman);
    return () => {
      window.removeEventListener('storage', muatPengumuman);
      window.removeEventListener('focus', muatPengumuman);
    };
  }, [muatPengumuman]);

  const beasiswaTerbaru = useMemo(() => pengumuman.filter((item) => item.kategori === 'Beasiswa').slice(0, 3), [pengumuman]);
  const semuaKegiatan = useMemo(() => pengumuman.filter((item) => item.kategori === 'Kegiatan Ormawa'), [pengumuman]);
  const kegiatanTerbaru = semuaKegiatan.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo.jpg" alt="Logo Kampus" className="w-9 h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm border border-gray-100" />
            <div><span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">UNIVERSITAS</span><span className="text-sm font-extrabold text-[#0B1E36] tracking-tight block">PORTAL KEMAHASISWAAN</span></div>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold">
            <Link to="/" className="text-blue-600 font-bold border-b-2 border-blue-600 py-1.5 transition">Beranda</Link>
            <Link to="/beasiswa" className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition">Beasiswa</Link>
            <Link to="/ormawa" className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition">Ormawa</Link>
            <Link to="/kegiatan-agenda" className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition">Pengumuman</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/ormawa/login" className="px-4 py-2 text-gray-500 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition">Login Ormawa</Link>
            <Link to="/biro/login" className="px-4 py-2 text-gray-500 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition">Login Biro</Link>
          </div>
        </div>
      </header>

      <section className="bg-linear-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12">
          <div className="max-w-2xl space-y-4">
            <span className="inline-block px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase tracking-wider">✦ Portal Kemahasiswaan &amp; Layanan Informasi</span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">Kembangkan Potensimu Lewat Beasiswa &amp; Organisasi Mahasiswa</h1>
            <p className="text-sm sm:text-base text-gray-200 leading-relaxed max-w-xl">Satu portal terpadu untuk menemukan informasi beasiswa, mengenal organisasi kemahasiswaan kampus, serta mengikuti pengumuman dan kegiatan terbaru.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/kegiatan-agenda" className="px-6 py-3 bg-transparent border border-white/25 text-white hover:bg-white hover:text-[#0B1E36] hover:border-white hover:shadow-lg text-xs font-extrabold rounded-xl transition">Lihat Pengumuman</Link>
              <Link to="/ormawa" className="px-6 py-3 bg-transparent border border-white/25 text-white hover:bg-white hover:text-[#0B1E36] hover:border-white hover:shadow-lg text-xs font-bold rounded-xl transition">Lihat Organisasi</Link>
            </div>
          </div>
          <div className="w-full lg:w-96 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 text-white shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-1 shadow" />
              <div><h3 className="text-sm font-bold">SI-BEO Terpadu</h3><p className="text-xs text-gray-300">Akses Cepat Informasi Kampus</p></div>
            </div>
            <p className="text-xs text-gray-200 leading-relaxed">Pusat informasi beasiswa dan publikasi kegiatan organisasi kemahasiswaan yang telah diterbitkan secara resmi.</p>
            <div className="pt-2 border-t border-white/10 flex justify-between text-xs">
              <div><span className="block font-bold text-amber-400 text-base">2</span><span className="text-[10px] text-gray-300">Kategori informasi</span></div>
              <div><span className="block font-bold text-amber-400 text-base">MPM, BEM, BPM</span><span className="text-[10px] text-gray-300">Lembaga aktif</span></div>
              <div><span className="block font-bold text-amber-400 text-base">Publik</span><span className="text-[10px] text-gray-300">Akses informasi</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
          <div><h2 className="text-2xl font-bold text-gray-900">Informasi Beasiswa</h2><p className="text-xs text-gray-500 mt-1">Tiga pengumuman beasiswa terbaru yang telah dipublikasikan.</p></div>
          <Link to="/kegiatan-agenda?kategori=Beasiswa" className="px-4 py-2 border border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl text-xs font-bold transition">Lihat Semua Beasiswa →</Link>
        </div>
        {beasiswaTerbaru.length ? <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{beasiswaTerbaru.map((item) => <KartuPengumuman key={item.id} item={item} />)}</div> : <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500">Belum ada pengumuman Beasiswa yang dipublikasikan.</div>}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
          <div><h2 className="text-2xl font-bold text-gray-900">Kegiatan Ormawa</h2><p className="text-xs text-gray-500 mt-1">Tiga pengumuman kegiatan Ormawa terbaru yang telah dipublikasikan.</p></div>
          {semuaKegiatan.length > 3 && <Link to="/kegiatan-agenda?kategori=Kegiatan%20Ormawa" className="px-4 py-2 border border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl text-xs font-bold transition">Lihat Semua Kegiatan →</Link>}
        </div>
        {kegiatanTerbaru.length ? <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{kegiatanTerbaru.map((item) => <KartuPengumuman key={item.id} item={item} />)}</div> : <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500">Belum ada pengumuman Kegiatan Ormawa yang dipublikasikan.</div>}
      </section>

      <footer className="mt-auto bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row justify-between gap-8 pb-8">
            <div className="flex items-start gap-3.5 max-w-md">
              <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-0.5 shadow shrink-0 border border-gray-100" />
              <div><div className="flex items-baseline gap-2"><span className="font-extrabold text-sm text-gray-900 tracking-tight">SI-BEO</span><span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span></div><p className="text-xs text-gray-500 mt-1 leading-relaxed">Platform informasi beasiswa dan organisasi kemahasiswaan untuk memudahkan pencarian peluang dan pengembangan diri di kampus.</p></div>
            </div>
            <div className="space-y-1.5 text-xs text-gray-600"><p className="font-bold text-gray-900 text-xs mb-2">Kontak Kampus</p><p>Email: <span className="text-blue-600 font-medium">[tempatkan email resmi]</span></p><p>Telepon: <span className="text-blue-600 font-medium">[tempatkan nomor resmi]</span></p><p>Lokasi: <span className="text-blue-600 font-medium">[tempatkan alamat resmi]</span></p></div>
          </div>
          <div className="pt-6 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-400 gap-2"><p>© 2026 SI-BEO · Satu Akses.</p><div className="flex items-center gap-4 text-xs"><span>Pusat informasi kampus</span><span>•</span><span>Pengumuman resmi</span></div></div>
        </div>
      </footer>
    </div>
  );
};

export default Beranda;