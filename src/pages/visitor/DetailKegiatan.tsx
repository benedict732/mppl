import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilDetailPengumumanPublik } from '../../utils/pengumumanStorage';
import type { PengumumanItem } from '../../types/pengumuman';

const formatTanggal = (value?: string): string => {
  if (!value) return '-';
  const tanggal = new Date(`${value}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return value;
  return tanggal.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const DetailKegiatan: React.FC = () => {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const [pengumuman, setPengumuman] = useState<PengumumanItem | null>(null);

  const muatDetail = useCallback(() => {
    setPengumuman(id ? ambilDetailPengumumanPublik(id) : null);
  }, [id]);

  useEffect(() => {
    muatDetail();
    window.addEventListener('storage', muatDetail);
    window.addEventListener('focus', muatDetail);
    return () => {
      window.removeEventListener('storage', muatDetail);
      window.removeEventListener('focus', muatDetail);
    };
  }, [muatDetail]);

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

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 pb-16 w-full flex-1">
        <Link
          to="/kegiatan-agenda"
          className="inline-flex items-center justify-center mb-7 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
        >
          Kembali ke Pengumuman
        </Link>

        {!pengumuman ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center shadow-sm">
            <h1 className="text-lg font-bold text-gray-900">Pengumuman tidak ditemukan</h1>
            <p className="text-xs text-gray-500 mt-2">
              Pengumuman mungkin sudah dihapus atau tidak lagi dipublikasikan.
            </p>
            <Link
              to="/kegiatan-agenda"
              className="inline-block mt-5 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              Lihat Pengumuman
            </Link>
          </div>
        ) : (
          <article className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {pengumuman.gambarUrl && (
              <img
                src={pengumuman.gambarUrl}
                alt={pengumuman.judul}
                className="w-full max-h-[420px] object-cover bg-gray-100"
              />
            )}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase ${
                    pengumuman.kategori === 'Beasiswa'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {pengumuman.kategori}
                </span>
                <span className="text-[11px] text-gray-500">
                  Tahun akademik {pengumuman.tahunAkademik}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight">
                {pengumuman.judul}
              </h1>
              <p className="text-xs text-gray-500 mt-3">
                Diterbitkan {formatTanggal(pengumuman.tanggalPublikasi.slice(0, 10))} oleh{' '}
                {pengumuman.penerbitNama}
              </p>
              <div className="border-t border-gray-100 my-6" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {pengumuman.kategori === 'Beasiswa' ? (
                  <>
                    <div>
                      <p className="text-xs text-gray-500">Nama beasiswa</p>
                      <p className="font-semibold mt-1">{pengumuman.namaBeasiswa || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Periode pendaftaran</p>
                      <p className="font-semibold mt-1">
                        {formatTanggal(pengumuman.tanggalMulaiPendaftaran)} –{' '}
                        {formatTanggal(pengumuman.tanggalSelesaiPendaftaran)}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-xs text-gray-500">Penyelenggara</p>
                      <p className="font-semibold mt-1">
                        {pengumuman.namaOrmawa || pengumuman.penerbitNama}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Tanggal pelaksanaan</p>
                      <p className="font-semibold mt-1">
                        {formatTanggal(pengumuman.tanggalKegiatan)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Waktu pelaksanaan</p>
                      <p className="font-semibold mt-1">
                        {pengumuman.waktuMulai || pengumuman.waktuKegiatan || '-'}
                        {pengumuman.waktuSelesai ? `–${pengumuman.waktuSelesai}` : ''} WITA
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Lokasi</p>
                      <p className="font-semibold mt-1">{pengumuman.lokasi || '-'}</p>
                    </div>
                  </>
                )}
                {pengumuman.kontak && (
                  <div>
                    <p className="text-xs text-gray-500">Kontak</p>
                    <p className="font-semibold mt-1">{pengumuman.kontak}</p>
                  </div>
                )}
              </div>
              <section className="mt-7">
                <h2 className="text-sm font-bold text-gray-900 mb-2">Informasi</h2>
                <p className="text-sm text-gray-700 leading-7 whitespace-pre-wrap">
                  {pengumuman.isi}
                </p>
              </section>
              {pengumuman.kategori === 'Beasiswa' && Boolean(pengumuman.persyaratan?.length) && (
                <section className="mt-7">
                  <h2 className="text-sm font-bold text-gray-900 mb-2">Persyaratan</h2>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700">
                    {pengumuman.persyaratan?.map((syarat, index) => (
                      <li key={`${index}-${syarat}`}>{syarat}</li>
                    ))}
                  </ul>
                </section>
              )}
              {pengumuman.tautanInformasi && (
                <a
                  href={pengumuman.tautanInformasi}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex mt-7 text-sm font-bold text-blue-700 hover:underline"
                >
                  Buka tautan informasi ↗
                </a>
              )}
              <p className="text-[11px] text-gray-400 mt-8 pt-4 border-t border-gray-100">
                Terakhir diperbarui: {new Date(pengumuman.diperbaruiPada).toLocaleString('id-ID')}
              </p>
            </div>
          </article>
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

export default DetailKegiatan;