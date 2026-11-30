import React from 'react';
import { Link } from 'react-router-dom';
import { ambilSemuaProfilOrmawa } from '../../utils/profilStorage';

const Ormawa: React.FC = () => {
  const daftarOrmawa = ambilSemuaProfilOrmawa();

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

      <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <span className="inline-block px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase tracking-wider">
            ✦ Organisasi Kemahasiswaan
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Kenali Organisasi Mahasiswa
          </h1>
          <p className="text-sm sm:text-base text-gray-200 leading-relaxed max-w-2xl">
            Profil organisasi, visi dan misi, struktur kepengurusan, serta informasi kontak Ormawa.
          </p>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-16 w-full flex-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Daftar Organisasi ({daftarOrmawa.length})
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Lembaga dan organisasi kemahasiswaan aktif di lingkungan kampus.
            </p>
          </div>
        </div>

        {daftarOrmawa.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500 shadow-sm">
            Belum ada profil organisasi yang tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarOrmawa.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    {item.logoUrl ? (
                      <img
                        src={item.logoUrl}
                        alt={`Logo ${item.nama}`}
                        className="w-16 h-16 rounded-xl object-contain border border-gray-100 bg-white p-1 shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-blue-50 text-blue-800 flex items-center justify-center text-xl font-black shrink-0">
                        {item.pemilikRole.toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="text-base font-bold text-gray-900 leading-snug">
                        {item.nama}
                      </h3>
                      <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block mt-0.5">
                        {item.pemilikRole}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                    {item.deskripsi || 'Deskripsi organisasi belum tersedia.'}
                  </p>
                </div>
                <Link
                  to={`/ormawa/profil?id=${encodeURIComponent(item.id)}`}
                  className="block text-center py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
                >
                  Lihat Profil Organisasi
                </Link>
              </article>
            ))}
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

export default Ormawa;