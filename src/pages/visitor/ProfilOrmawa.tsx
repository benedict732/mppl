import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilSemuaProfilOrmawa } from '../../utils/profilStorage';

const ProfilOrmawa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const daftar = ambilSemuaProfilOrmawa();
  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const legacyRole = legacyTab?.toLowerCase().includes('bem')
    ? 'bem'
    : legacyTab?.toLowerCase().includes('bpm')
    ? 'bpm'
    : legacyTab?.toLowerCase().includes('mpm')
    ? 'mpm'
    : undefined;

  // ID yang tidak valid harus menghasilkan keadaan tidak ditemukan, bukan profil Ormawa lain.
  const current = id
    ? daftar.find((item) => item.id === id)
    : daftar.find((item) => item.pemilikRole === legacyRole) ?? daftar[0];
  const struktur = current?.struktur;
  const jabatan = [
    { label: 'Ketua', nama: struktur?.ketua },
    { label: 'Wakil Ketua', nama: struktur?.wakilKetua },
    { label: 'Sekretaris', nama: struktur?.sekretaris },
    { label: 'Bendahara', nama: struktur?.bendahara },
  ];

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
              className="text-blue-600 font-bold border-b-2 border-blue-600 py-1.5 transition"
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
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-5">
              {current.logoUrl ? (
                <img
                  src={current.logoUrl}
                  alt={`Logo ${current.nama}`}
                  className="w-20 h-20 rounded-2xl bg-white object-contain p-2 shadow shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-xl font-black shrink-0">
                  {current.pemilikRole.toUpperCase()}
                </div>
              )}
              <div className="space-y-2.5">
                <div className="text-xs text-amber-300 font-bold flex items-center gap-1.5">
                  <Link to="/ormawa" className="hover:underline">
                    Ormawa
                  </Link>
                  <span>/</span>
                  <span>Profil Organisasi</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                  {current.nama}
                </h1>
                <p className="text-sm sm:text-base text-gray-200">
                  Profil resmi organisasi kemahasiswaan
                </p>
              </div>
            </div>
          </section>

          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-16 w-full flex-1">
            <Link
              to="/ormawa"
              className="inline-flex items-center justify-center mb-7 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              Kembali ke Daftar Ormawa
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 space-y-6">
                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Tentang Organisasi</h2>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {current.deskripsi || 'Deskripsi organisasi belum tersedia.'}
                  </p>
                </section>

                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Visi</h2>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {current.visi || 'Visi belum tersedia.'}
                  </p>
                  <h2 className="text-base font-bold text-gray-900 mt-6 mb-3">Misi</h2>
                  {current.misi.length ? (
                    <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-600 leading-relaxed">
                      {current.misi.map((misi, index) => (
                        <li key={index}>{misi}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-gray-500">Misi belum tersedia.</p>
                  )}
                </section>

                <section className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-4">Struktur Organisasi</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {jabatan.map((item) => (
                      <div key={item.label} className="rounded-xl bg-gray-50 p-4">
                        <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                          {item.label}
                        </span>
                        <span className="text-sm font-semibold text-gray-800">
                          {item.nama || 'Belum diisi'}
                        </span>
                      </div>
                    ))}
                  </div>
                  {struktur?.koordinator?.length ? (
                    <div className="mt-5">
                      <h3 className="text-xs uppercase font-bold text-gray-400 tracking-wider mb-3">
                        Koordinator
                      </h3>
                      <div className="space-y-2">
                        {struktur.koordinator.map((nama, index) => (
                          <div
                            key={index}
                            className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700"
                          >
                            {nama || `Koordinator ${index + 1}`}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </section>
              </div>

              <aside className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-100 shadow-sm space-y-5">
                <h2 className="text-base font-bold text-gray-900">Kontak Organisasi</h2>
                <div className="pt-1 border-t border-gray-100">
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                    Email
                  </span>
                  <span className="text-sm text-gray-700 break-all">
                    {current.email || 'Belum tersedia'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                    Nomor Kontak
                  </span>
                  <span className="text-sm text-gray-700">
                    {current.nomorKontak || 'Belum tersedia'}
                  </span>
                </div>
                {current.mediaSosial.length ? (
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-2">
                      Media Sosial
                    </span>
                    <ul className="space-y-2">
                      {current.mediaSosial.map((url, index) => (
                        <li key={index}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-blue-700 break-all hover:underline"
                          >
                            {url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                      Media Sosial
                    </span>
                    <span className="text-sm text-gray-500">Belum tersedia</span>
                  </div>
                )}
              </aside>
            </div>
          </main>
        </>
      ) : (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center">
          <div className="bg-white rounded-2xl border border-gray-100 p-8 sm:p-10 shadow-sm w-full">
            <h1 className="font-bold text-xl text-gray-900">Profil organisasi tidak ditemukan</h1>
            <Link
              to="/ormawa"
              className="inline-block mt-6 px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl font-bold text-xs shadow-sm transition"
            >
              Kembali ke Daftar Ormawa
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

export default ProfilOrmawa;