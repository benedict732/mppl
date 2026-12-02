import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ambilSemuaProfilBeasiswa } from '../../utils/profilStorage';

const Beasiswa: React.FC = () => {
  const daftarBeasiswa = ambilSemuaProfilBeasiswa();
  const [isCursorInside, setIsCursorInside] = useState(false);
  const [cardEntered, setCardEntered] = useState(false);

  const glowMainRef = useRef<HTMLDivElement | null>(null);
  const glowTrail1Ref = useRef<HTMLDivElement | null>(null);
  const glowTrail2Ref = useRef<HTMLDivElement | null>(null);
  const glowTrail3Ref = useRef<HTMLDivElement | null>(null);

  const targetPos = useRef({ x: 0, y: 0 });
  const posMain = useRef({ x: 0, y: 0 });
  const posTrail1 = useRef({ x: 0, y: 0 });
  const posTrail2 = useRef({ x: 0, y: 0 });
  const posTrail3 = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const timer = requestAnimationFrame(() => setCardEntered(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  useEffect(() => {
    let animationFrameId: number;

    const animateGlow = () => {
      posMain.current.x += (targetPos.current.x - posMain.current.x) * 0.14;
      posMain.current.y += (targetPos.current.y - posMain.current.y) * 0.14;

      posTrail1.current.x += (posMain.current.x - posTrail1.current.x) * 0.16;
      posTrail1.current.y += (posMain.current.y - posTrail1.current.y) * 0.16;

      posTrail2.current.x += (posTrail1.current.x - posTrail2.current.x) * 0.16;
      posTrail2.current.y += (posTrail1.current.y - posTrail2.current.y) * 0.16;

      posTrail3.current.x += (posTrail2.current.x - posTrail3.current.x) * 0.16;
      posTrail3.current.y += (posTrail2.current.y - posTrail3.current.y) * 0.16;

      if (glowMainRef.current) {
        glowMainRef.current.style.transform = `translate3d(${posMain.current.x - 40}px, ${posMain.current.y - 40}px, 0)`;
      }
      if (glowTrail1Ref.current) {
        glowTrail1Ref.current.style.transform = `translate3d(${posTrail1.current.x - 30}px, ${posTrail1.current.y - 30}px, 0)`;
      }
      if (glowTrail2Ref.current) {
        glowTrail2Ref.current.style.transform = `translate3d(${posTrail2.current.x - 22}px, ${posTrail2.current.y - 22}px, 0)`;
      }
      if (glowTrail3Ref.current) {
        glowTrail3Ref.current.style.transform = `translate3d(${posTrail3.current.x - 14}px, ${posTrail3.current.y - 14}px, 0)`;
      }

      animationFrameId = requestAnimationFrame(animateGlow);
    };

    animationFrameId = requestAnimationFrame(animateGlow);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!isCursorInside) {
      posMain.current = { x, y };
      posTrail1.current = { x, y };
      posTrail2.current = { x, y };
      posTrail3.current = { x, y };
      setIsCursorInside(true);
    }
    targetPos.current = { x, y };
  };

  const handleHeroMouseLeave = () => {
    setIsCursorInside(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <div
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative overflow-hidden bg-linear-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
          <div
            ref={glowTrail3Ref}
            className="absolute top-0 left-0 w-[28px] h-[28px] rounded-full blur-sm transition-opacity duration-500 will-change-transform"
            style={{
              opacity: isCursorInside ? 1 : 0,
              background: 'radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, transparent 75%)',
            }}
          />
          <div
            ref={glowTrail2Ref}
            className="absolute top-0 left-0 w-[44px] h-[44px] rounded-full blur-sm transition-opacity duration-500 will-change-transform"
            style={{
              opacity: isCursorInside ? 1 : 0,
              background: 'radial-gradient(circle, rgba(255, 255, 255, 0.34) 0%, transparent 75%)',
            }}
          />
          <div
            ref={glowTrail1Ref}
            className="absolute top-0 left-0 w-[60px] h-[60px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
            style={{
              opacity: isCursorInside ? 1 : 0,
              background: 'radial-gradient(circle, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0.1) 55%, transparent 75%)',
            }}
          />
          <div
            ref={glowMainRef}
            className="absolute top-0 left-0 w-[80px] h-[80px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
            style={{
              opacity: isCursorInside ? 1 : 0,
              background: 'radial-gradient(circle, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.15) 50%, transparent 75%)',
            }}
          />
        </div>

        <header className="relative z-40 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Link
              to="/"
              className="flex items-center gap-3 px-3 py-1.5 rounded-xl border border-transparent hover:border-white/25 hover:bg-[#0B1E36] transition"
            >
              <img
                src="/logo.jpg"
                alt="Logo Kampus"
                className="w-9 h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm"
              />
              <div>
                <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider block">
                  UNIVERSITAS KATOLIK DE LA SALLE MANADO
                </span>
                <span className="text-sm font-extrabold text-white tracking-tight block">
                  PORTAL KEMAHASISWAAN
                </span>
              </div>
            </Link>
            <nav className="hidden md:flex items-center gap-2 text-xs font-semibold">
              <Link
                to="/"
                className="px-4 py-2 text-gray-200 hover:text-white hover:bg-[#0B1E36] rounded-xl font-bold transition"
              >
                Beranda
              </Link>
              <Link
                to="/beasiswa"
                className="px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition"
              >
                Beasiswa
              </Link>
              <Link
                to="/ormawa"
                className="px-4 py-2 text-gray-200 hover:text-white hover:bg-[#0B1E36] rounded-xl font-bold transition"
              >
                Ormawa
              </Link>
              <Link
                to="/kegiatan-agenda"
                className="px-4 py-2 text-gray-200 hover:text-white hover:bg-[#0B1E36] rounded-xl font-bold transition"
              >
                Pengumuman
              </Link>
            </nav>
            <div className="flex items-center gap-2">
              <Link
                to="/ormawa/login"
                className="px-4 py-2 text-gray-200 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition"
              >
                Login Ormawa
              </Link>
              <Link
                to="/biro/login"
                className="px-4 py-2 text-gray-200 hover:text-white hover:bg-[#0B1E36] text-xs font-bold rounded-xl transition"
              >
                Login Biro
              </Link>
            </div>
          </div>
        </header>

        <section className="relative z-10 py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12">
            <div className="max-w-2xl space-y-4">
              <span className="inline-block px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase tracking-wider">
                ✦ Informasi Beasiswa
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                Temukan Program Beasiswa
              </h1>
              <p className="text-sm sm:text-base text-gray-200 leading-relaxed max-w-2xl">
                Informasi program beasiswa yang dikelola dan diperbarui oleh Biro Kemahasiswaan.
              </p>
            </div>
            <div
              className={`w-full lg:w-96 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 text-white shadow-[0_25px_60px_-15px_rgba(0,0,0,0.55)] space-y-4 transition-all duration-700 ease-out transform ${
                cardEntered ? 'translate-x-0 opacity-100' : 'translate-x-12 opacity-0'
              }`}
            >
              <div className="flex items-center gap-3">
                <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-1 shadow" />
                <div>
                  <h3 className="text-sm font-bold">SI-BEO Beasiswa</h3>
                  <p className="text-xs text-gray-300">Biro Kemahasiswaan Kampus</p>
                </div>
              </div>
              <p className="text-xs text-gray-200 leading-relaxed">
                Ringkasan program beasiswa resmi yang dikelola untuk mendukung studi mahasiswa.
              </p>
              <div className="pt-2 border-t border-white/10 flex justify-center gap-12 text-xs text-center">
                <div>
                  <span className="block font-bold text-amber-400 text-xs">{daftarBeasiswa.length}</span>
                  <span className="text-xs text-gray-300">Program terdaftar</span>
                </div>
                <div>
                  <span className="block font-bold text-amber-400 text-xs">Resmi</span>
                  <span className="text-xs text-gray-300">Dikelola Biro</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-16 w-full flex-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Daftar Program Beasiswa ({daftarBeasiswa.length})
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Pilihan program beasiswa aktif dan terdaftar di portal kemahasiswaan.
            </p>
          </div>
        </div>

        {daftarBeasiswa.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500 shadow-sm">
            Belum ada profil beasiswa yang tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarBeasiswa.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex justify-end mb-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        item.statusPendaftaran === 'Dibuka'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.statusPendaftaran === 'Belum Dibuka'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.statusPendaftaran}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-gray-900 leading-snug mb-2">
                    {item.nama}
                  </h3>
                  <p className="text-[11px] text-gray-400 font-medium mb-3">
                    Penyelenggara: {item.penyelenggara}
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                    {item.tentang}
                  </p>
                </div>
                <Link
                  to={`/beasiswa/detail?id=${encodeURIComponent(item.id)}`}
                  className="block text-center py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
                >
                  Lihat Profil Beasiswa
                </Link>
              </article>
            ))}
          </div>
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

export default Beasiswa;