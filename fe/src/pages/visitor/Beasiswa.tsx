import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listScholarshipProfiles } from '../../services/backend/profileService';
import type { ProfilBeasiswaItem } from '../../types/profil';

const tampilkanPenyelenggaraBeasiswa = (namaBeasiswa: string, penyelenggara: string): string => {
  const namaLower = namaBeasiswa.trim().toLowerCase();
  const bersih = penyelenggara.trim();
  if (
    namaLower === 'kip' ||
    namaLower === 'kip kuliah' ||
    namaLower === 'program indonesia pintar' ||
    /kemendik/i.test(bersih)
  ) {
    return 'Pemerintah Republik Indonesia';
  }
  return penyelenggara;
};

const Beasiswa: React.FC = () => {
  const [daftarBeasiswa, setDaftarBeasiswa] = useState<ProfilBeasiswaItem[]>([]);
  useEffect(() => { let aktif = true; void listScholarshipProfiles().then((data) => { if (aktif) setDaftarBeasiswa(data); }).catch((err) => console.error('Gagal memuat daftar beasiswa:', err)); return () => { aktif = false; }; }, []);
  const [isCursorInside, setIsCursorInside] = useState(false);
  const [cardEntered, setCardEntered] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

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
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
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
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <header
        className={`fixed top-0 left-0 right-0 z-50 border-b transition-all duration-300 ${
          isScrolled
            ? 'bg-[#0B1E36]/90 backdrop-blur-xl border-white/15 shadow-[0_8px_32px_rgba(11,30,54,0.35)]'
            : 'bg-transparent border-white/10'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 lg:py-0 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-xl border border-transparent hover:border-white/20 hover:bg-white/10 transition min-w-0"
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
              className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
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
              className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Ormawa
            </Link>
            <Link
              to="/kegiatan-agenda"
              className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Pengumuman
            </Link>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/ormawa/login"
              className="px-2.5 sm:px-4 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/20 text-[11px] sm:text-xs font-bold rounded-xl transition whitespace-nowrap"
            >
              Masuk Akun Ormawa
            </Link>
            <Link
              to="/biro/login"
              className="px-2.5 sm:px-4 py-2 bg-amber-400 hover:bg-amber-300 text-[#0B1E36] text-[11px] sm:text-xs font-extrabold rounded-xl shadow-sm transition whitespace-nowrap"
            >
              Masuk Akun Biro
            </Link>
          </div>
        </div>
        <nav className="flex lg:hidden items-center gap-1.5 px-4 sm:px-6 pb-2.5 overflow-x-auto text-xs font-semibold">
          <Link
            to="/"
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
          >
            Beranda
          </Link>
          <Link
            to="/beasiswa"
            className="px-3.5 py-1.5 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition whitespace-nowrap"
          >
            Beasiswa
          </Link>
          <Link
            to="/ormawa"
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
          >
            Ormawa
          </Link>
          <Link
            to="/kegiatan-agenda"
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
          >
            Pengumuman
          </Link>
        </nav>
      </header>

      <div
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative overflow-hidden bg-linear-to-b from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white pt-24 lg:pt-16"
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

        <section className="relative z-10 py-10 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 lg:gap-12">
            <div className="max-w-2xl space-y-4">
              <span className="inline-block px-3.5 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-extrabold uppercase tracking-wider">
                ✦ INFORMASI BEASISWA
              </span>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                Temukan Program Beasiswa
              </h1>
              <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed max-w-2xl">
                Informasi program beasiswa yang dikelola dan diperbarui oleh Biro Kemahasiswaan.
              </p>
            </div>
            <div
              className={`w-full lg:w-96 shrink-0 bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6 text-white shadow-[0_25px_60px_-15px_rgba(11,30,54,0.6)] space-y-4 transition-all duration-700 ease-out transform ${
                cardEntered ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'
              }`}
            >
              <div className="flex items-center gap-3">
                <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-1 shadow shrink-0" />
                <div>
                  <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block">
                    KEMAHASISWAAN
                  </span>
                  <h3 className="text-sm font-bold">SI-BEO Beasiswa</h3>
                </div>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">
                Ringkasan program beasiswa resmi yang dikelola untuk mendukung studi mahasiswa.
              </p>
              <div className="pt-3 border-t border-white/10 flex justify-center gap-12 text-xs text-center">
                <div>
                  <span className="block font-bold text-white text-base">{daftarBeasiswa.length}</span>
                  <span className="text-xs text-blue-200/75">Program terdaftar</span>
                </div>
                <div>
                  <span className="block font-bold text-white text-base">Resmi</span>
                  <span className="text-xs text-blue-200/75">Dikelola Biro</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
        <div
          className={`flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7 transition-all duration-700 ease-out transform ${
            cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
          }`}
        >
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
              Daftar Program Beasiswa ({daftarBeasiswa.length})
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Pilihan program beasiswa aktif dan terdaftar di portal kemahasiswaan.
            </p>
          </div>
        </div>

        {daftarBeasiswa.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-gray-500 shadow-sm">
            Belum ada profil beasiswa yang tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarBeasiswa.map((item, index) => (
              <article
                key={item.id}
                style={{ transitionDelay: `${index * 110}ms` }}
                className={`group bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm hover:shadow-xl hover:-translate-y-1.5 hover:border-[#0F294A]/30 transition-all duration-500 ease-out transform flex flex-col justify-between gap-5 ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#12365F]">
                      Program Beasiswa
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-transform duration-300 group-hover:scale-105 ${
                        item.statusPendaftaran === 'Dibuka'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.statusPendaftaran === 'Belum Dibuka'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.statusPendaftaran}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-gray-900 group-hover:text-[#0F294A] leading-snug mb-2 transition-colors duration-300">
                    {item.nama}
                  </h3>
                  <p className="text-[11px] text-gray-500 font-medium mb-3">
                    Penyelenggara:{' '}
                    <strong className="text-gray-700">
                      {tampilkanPenyelenggaraBeasiswa(item.nama, item.penyelenggara)}
                    </strong>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                    {item.tentang}
                  </p>
                </div>
                <Link
                  to={`/beasiswa/detail?id=${encodeURIComponent(item.id)}`}
                  className="block text-center py-2.5 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-sm hover:shadow-md transition-all duration-300"
                >
                  Lihat Profil Beasiswa
                </Link>
              </article>
            ))}
          </div>
        )}
      </main>

      <footer className="mt-auto bg-linear-to-r from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-center items-center text-center text-xs">
          <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default Beasiswa;