import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilPengumumanPublik } from '../../utils/pengumumanStorage';
import type { KategoriPengumuman, PengumumanItem } from '../../types/pengumuman';

type FilterKategori = 'Semua' | KategoriPengumuman;

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const tanggal = new Date(`${value}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return value;
  return tanggal.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const KegiatanAgenda: React.FC = () => {
  const [searchParams] = useSearchParams();
  const kategoriParam = searchParams.get('kategori');
  const kategoriAwal: FilterKategori =
    kategoriParam === 'Beasiswa' || kategoriParam === 'Kegiatan Ormawa'
      ? kategoriParam
      : 'Semua';
  const [filter, setFilter] = useState<FilterKategori>(kategoriAwal);
  const [daftarPengumuman, setDaftarPengumuman] = useState<PengumumanItem[]>([]);

  const muatPengumuman = useCallback(() => {
    setDaftarPengumuman(ambilPengumumanPublik());
  }, []);

  useEffect(() => {
    muatPengumuman();
    window.addEventListener('storage', muatPengumuman);
    window.addEventListener('focus', muatPengumuman);
    return () => {
      window.removeEventListener('storage', muatPengumuman);
      window.removeEventListener('focus', muatPengumuman);
    };
  }, [muatPengumuman]);

  useEffect(() => {
    setFilter(kategoriAwal);
  }, [kategoriAwal]);

  const daftarTerfilter = daftarPengumuman.filter(
    (item) => filter === 'Semua' || item.kategori === filter
  );

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm border border-gray-100"
            />
            <div>
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                UNIVERSITAS
              </span>
              <span className="text-sm font-extrabold text-[#0B1E36] tracking-tight block">
                PORTAL KEMAHASISWAAN
              </span>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold">
            <Link
              to="/"
              className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition"
            >
              Beranda
            </Link>
            <Link
              to="/beasiswa"
              className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition"
            >
              Beasiswa
            </Link>
            <Link
              to="/ormawa"
              className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition"
            >
              Ormawa
            </Link>
            <Link
              to="/kegiatan-agenda"
              className="text-blue-600 font-bold border-b-2 border-blue-600 py-1.5 transition"
            >
              Pengumuman
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/ormawa/login"
              className="px-4 py-2 text-gray-500 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition"
            >
              Login Ormawa
            </Link>
            <Link
              to="/biro/login"
              className="px-4 py-2 text-gray-500 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition"
            >
              Login Biro
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <span className="inline-block px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase tracking-wider">
            ✦ Publikasi Kampus
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Pengumuman &amp; Kegiatan
          </h1>
          <p className="text-sm sm:text-base text-gray-200 leading-relaxed max-w-2xl">
            Informasi beasiswa dan kegiatan organisasi kemahasiswaan yang telah dipublikasikan oleh
            Biro maupun Ormawa.
          </p>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-16 w-full flex-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Daftar Pengumuman ({daftarTerfilter.length})
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Hanya pengumuman yang sudah dipublikasikan yang ditampilkan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-pengumuman" className="text-xs font-bold text-gray-500">
              Kategori:
            </label>
            <select
              id="filter-pengumuman"
              value={filter}
              onChange={(e) => setFilter(e.target.value as FilterKategori)}
              className="bg-white border border-gray-300 text-gray-800 text-xs font-semibold rounded-xl px-3 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="Semua">Semua Kategori</option>
              <option value="Beasiswa">Beasiswa</option>
              <option value="Kegiatan Ormawa">Kegiatan Ormawa</option>
            </select>
          </div>
        </div>

        {daftarTerfilter.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center shadow-sm">
            <h3 className="text-base font-bold text-gray-800">Belum ada pengumuman</h3>
            <p className="text-xs text-gray-500 mt-2">
              Pengumuman pada kategori ini akan muncul setelah diterbitkan oleh pengelola.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarTerfilter.map((item) => {
              const tanggal =
                item.kategori === 'Kegiatan Ormawa'
                  ? formatTanggal(item.tanggalKegiatan)
                  : `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(
                      item.tanggalSelesaiPendaftaran
                    )}`;
              const ringkasan = item.isi.length > 150 ? `${item.isi.slice(0, 150)}…` : item.isi;
              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                >
                  <div className="relative h-48 w-full bg-gray-100 overflow-hidden">
                    {item.gambarUrl ? (
                      <img
                        src={item.gambarUrl}
                        alt={item.judul}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                        Poster belum tersedia
                      </div>
                    )}
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                        item.kategori === 'Beasiswa'
                          ? 'bg-amber-400 text-gray-950'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      {item.kategori}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-[11px] font-semibold text-blue-600">
                      {item.kategori === 'Beasiswa'
                        ? 'Periode pendaftaran'
                        : 'Tanggal pelaksanaan'}
                      : {tanggal}
                    </p>
                    <h3 className="text-base font-bold text-gray-900 leading-snug mt-2">
                      {item.judul}
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed mt-2 flex-1">{ringkasan}</p>
                    <div className="pt-3 mt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
                      <p>
                        <strong className="text-gray-700">Penerbit:</strong> {item.penerbitNama}
                      </p>
                      <p>
                        <strong className="text-gray-700">Tahun akademik:</strong>{' '}
                        {item.tahunAkademik}
                      </p>
                      {item.kategori === 'Kegiatan Ormawa' &&
                        item.waktuMulai &&
                        item.waktuSelesai && (
                          <p>
                            <strong className="text-gray-700">Waktu:</strong> {item.waktuMulai}–
                            {item.waktuSelesai} WITA
                          </p>
                        )}
                      {item.kategori === 'Kegiatan Ormawa' && item.lokasi && (
                        <p className="truncate">
                          <strong className="text-gray-700">Lokasi:</strong> {item.lokasi}
                        </p>
                      )}
                    </div>
                    <Link
                      to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`}
                      className="block text-center mt-4 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <footer className="mt-auto bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row justify-between gap-8 pb-8">
            <div className="flex items-start gap-3.5 max-w-md">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-10 h-10 object-contain rounded-xl bg-white p-0.5 shadow shrink-0 border border-gray-100"
              />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-extrabold text-sm text-gray-900 tracking-tight">SI-BEO</span>
                  <span className="text-[10px] text-gray-400">
                    Sistem Informasi Beasiswa &amp; Ormawa
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Platform informasi beasiswa dan organisasi kemahasiswaan untuk memudahkan
                  pencarian peluang dan pengembangan diri di kampus.
                </p>
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-gray-600">
              <p className="font-bold text-gray-900 text-xs mb-2">Kontak Kampus</p>
              <p>
                Email: <span className="text-blue-600 font-medium">[tempatkan email resmi]</span>
              </p>
              <p>
                Telepon: <span className="text-blue-600 font-medium">[tempatkan nomor resmi]</span>
              </p>
              <p>
                Lokasi: <span className="text-blue-600 font-medium">[tempatkan alamat resmi]</span>
              </p>
            </div>
          </div>
          <div className="pt-6 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-400 gap-2">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
            <div className="flex items-center gap-4 text-xs">
              <span>Pusat informasi kampus</span>
              <span>•</span>
              <span>Pengumuman resmi</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default KegiatanAgenda;