import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilSemuaProfilBeasiswa } from '../../utils/profilStorage';

const ProfilBeasiswa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const daftar = ambilSemuaProfilBeasiswa();
  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const legacyId =
    legacyTab === 'KIP Kuliah'
      ? 'beasiswa-kip-kuliah'
      : legacyTab === 'VDMI'
      ? 'beasiswa-vdmi'
      : legacyTab === 'Bank Indonesia'
      ? 'beasiswa-kebanksentralan'
      : undefined;

  // Jika URL membawa ID, hanya tampilkan profil dengan ID tersebut. Jangan diam-diam
  // mengalihkan pengunjung ke profil pertama ketika ID tidak dikenal.
  const current = id
    ? daftar.find((item) => item.id === id)
    : (legacyId ? daftar.find((item) => item.id === legacyId) : undefined) ??
      (legacyTab
        ? daftar.find((item) => item.nama.toLowerCase().includes(legacyTab.toLowerCase()))
        : undefined) ??
      daftar[0];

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
              className="text-blue-600 font-bold border-b-2 border-blue-600 py-1.5 transition"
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
              className="text-gray-600 hover:text-blue-600 border-b-2 border-transparent py-1.5 transition"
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

      {current ? (
        <>
          <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-14 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-4">
              <div className="text-xs text-amber-300 font-bold flex items-center gap-1.5">
                <Link to="/beasiswa" className="hover:underline">
                  Beasiswa
                </Link>
                <span>/</span>
                <span>Detail Profil</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                {current.nama}
              </h1>
              <p className="text-sm sm:text-base text-gray-200">
                Penyelenggara: <strong className="text-white">{current.penyelenggara}</strong>
              </p>
              <div className="pt-1">
                <span
                  className={`inline-block px-3.5 py-1.5 rounded-full text-xs font-bold ${
                    current.statusPendaftaran === 'Dibuka'
                      ? 'bg-emerald-100 text-emerald-800'
                      : current.statusPendaftaran === 'Belum Dibuka'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  Pendaftaran {current.statusPendaftaran}
                </span>
              </div>
            </div>
          </section>

          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-16 w-full flex-1">
            <Link
              to="/beasiswa"
              className="inline-flex items-center justify-center mb-7 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              Kembali ke Daftar Beasiswa
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 space-y-6">
                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Tentang Beasiswa</h2>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {current.tentang || 'Informasi belum tersedia.'}
                  </p>
                </section>

                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Persyaratan Umum</h2>
                  {current.persyaratan.length ? (
                    <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600 leading-relaxed">
                      {current.persyaratan.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-gray-500">Informasi persyaratan belum tersedia.</p>
                  )}
                </section>

                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Benefit</h2>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {current.benefit || 'Informasi benefit belum tersedia.'}
                  </p>
                </section>
              </div>

              <aside className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm space-y-5">
                <h2 className="text-base font-bold text-gray-900">Informasi Pendaftaran</h2>
                <div className="pt-1 border-t border-gray-100">
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1.5">
                    Status Pendaftaran
                  </span>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                      current.statusPendaftaran === 'Dibuka'
                        ? 'bg-emerald-100 text-emerald-700'
                        : current.statusPendaftaran === 'Belum Dibuka'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {current.statusPendaftaran}
                  </span>
                </div>
                <a
                  href={current.tautanResmi}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl py-3 text-xs font-bold shadow-sm transition"
                >
                  Kunjungi Situs Resmi ↗
                </a>
              </aside>
            </div>
          </main>
        </>
      ) : (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center">
          <div className="bg-white rounded-2xl border border-gray-100 p-8 sm:p-10 shadow-sm w-full">
            <h1 className="font-bold text-xl text-gray-900">Profil beasiswa tidak ditemukan</h1>
            <p className="text-sm text-gray-500 mt-2">
              Silakan kembali ke daftar program beasiswa.
            </p>
            <Link
              to="/beasiswa"
              className="inline-block mt-6 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl font-bold text-xs shadow-sm transition"
            >
              Kembali ke Beasiswa
            </Link>
          </div>
        </main>
      )}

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

export default ProfilBeasiswa;