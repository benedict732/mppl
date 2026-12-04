import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilDetailPengumumanPublik } from '../../utils/pengumumanStorage';
import type { PengumumanItem } from '../../types/pengumuman';

const BATAS_KARAKTER_RINGKAS = 450;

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
  const [bacaSelengkapnya, setBacaSelengkapnya] = useState(false);

  const muatDetail = useCallback(() => {
    setPengumuman(id ? ambilDetailPengumumanPublik(id) : null);
  }, [id]);

  useEffect(() => {
    muatDetail();
    setBacaSelengkapnya(false);
    window.addEventListener('storage', muatDetail);
    window.addEventListener('focus', muatDetail);
    return () => {
      window.removeEventListener('storage', muatDetail);
      window.removeEventListener('focus', muatDetail);
    };
  }, [muatDetail]);

  const isiTeks = pengumuman?.isi ?? '';
  const perluPotong = isiTeks.length > BATAS_KARAKTER_RINGKAS;
  const teksDitampilkan =
    perluPotong && !bacaSelengkapnya
      ? `${isiTeks.slice(0, BATAS_KARAKTER_RINGKAS)}…`
      : isiTeks;

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-[#0B1E36] text-white border-b border-white/15 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 lg:py-0 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-xl border border-transparent hover:border-white/25 hover:bg-white/10 transition min-w-0"
          >
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] text-blue-200 font-bold uppercase tracking-wider block truncate">
                UNIVERSITAS KATOLIK DE LA SALLE MANADO
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight block truncate">
                PORTAL KEMAHASISWAAN
              </span>
            </div>
          </Link>
          <nav className="hidden lg:flex items-center gap-2 text-xs font-semibold shrink-0">
            <Link
              to="/"
              className="px-4 py-2 text-gray-200 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Beranda
            </Link>
            <Link
              to="/beasiswa"
              className="px-4 py-2 text-gray-200 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Beasiswa
            </Link>
            <Link
              to="/ormawa"
              className="px-4 py-2 text-gray-200 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Ormawa
            </Link>
            <Link
              to="/kegiatan-agenda"
              className="px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition"
            >
              Pengumuman
            </Link>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/ormawa/login"
              className="px-2.5 sm:px-4 py-2 text-gray-200 hover:text-white hover:bg-white/10 text-[11px] sm:text-xs font-bold rounded-xl transition whitespace-nowrap"
            >
              Login Ormawa
            </Link>
            <Link
              to="/biro/login"
              className="px-2.5 sm:px-4 py-2 text-gray-200 hover:text-white hover:bg-white/10 text-[11px] sm:text-xs font-bold rounded-xl transition whitespace-nowrap"
            >
              Login Biro
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 pb-16 w-full flex-1">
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
                <h2 className="text-sm font-bold text-gray-900 mb-2">Informasi Lengkap</h2>
                <p className="text-sm text-gray-700 leading-7 whitespace-pre-wrap">
                  {teksDitampilkan}
                </p>
                {perluPotong && (
                  <button
                    type="button"
                    onClick={() => setBacaSelengkapnya((prev) => !prev)}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#1B437C] hover:text-blue-900 hover:underline cursor-pointer"
                  >
                    {bacaSelengkapnya ? 'Tampilkan Lebih Sedikit ↑' : 'Baca Selengkapnya ↓'}
                  </button>
                )}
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

      <footer className="mt-auto bg-[#1B437C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-center items-center text-center text-xs">
          <p className="font-medium">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default DetailKegiatan;