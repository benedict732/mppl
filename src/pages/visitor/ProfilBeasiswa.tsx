import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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

const ProfilBeasiswa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [daftar, setDaftar] = useState<ProfilBeasiswaItem[]>([]);
  useEffect(() => { let aktif = true; void listScholarshipProfiles().then((data) => { if (aktif) setDaftar(data); }).catch((err) => console.error('Gagal memuat profil beasiswa:', err)); return () => { aktif = false; }; }, []);
  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const cariLegacy = (key: string) => {
    const value = key.toLowerCase();
    if (value.includes('kip')) return daftar.find((item) => item.nama.toLowerCase().includes('kip'));
    if (value.includes('vdmi') || value.includes('deventer')) return daftar.find((item) => item.nama.toLowerCase().includes('vdmi'));
    if (value.includes('bank indonesia') || value.includes('kebanksentralan')) return daftar.find((item) => item.nama.toLowerCase().includes('kebanksentralan'));
    return daftar.find((item) => item.nama.toLowerCase().includes(value));
  };

  // Mendukung UUID Supabase dan tautan lama yang masih memakai ID localStorage.
  const current = id
    ? daftar.find((item) => item.id === id) ?? cariLegacy(id.replace('beasiswa-', ''))
    : (legacyTab ? cariLegacy(legacyTab) : undefined) ?? daftar[0];

  const [isCursorInside, setIsCursorInside] = useState(false);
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

        {current && (
          <section className="relative z-10 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-4">
              <span className="inline-block px-3.5 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-extrabold uppercase tracking-wider">
                ✦ PROFIL BEASISWA
              </span>
              <div className="text-xs text-blue-200/80 font-semibold flex items-center gap-1.5">
                <Link to="/beasiswa" className="hover:text-white hover:underline">
                  Beasiswa
                </Link>
                <span>/</span>
                <span className="text-white">Detail Profil</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                {current.nama}
              </h1>
              <p className="text-sm sm:text-base text-blue-100/85">
                Penyelenggara:{' '}
                <strong className="text-white">
                  {tampilkanPenyelenggaraBeasiswa(current.nama, current.penyelenggara)}
                </strong>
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
        )}
      </div>

      {current ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
          <Link
            to="/beasiswa"
            className="inline-flex items-center justify-center mb-7 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-full text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all duration-200"
          >
            Kembali ke Daftar Beasiswa
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-3">Tentang Beasiswa</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {current.tentang || 'Informasi belum tersedia.'}
                </p>
              </section>

              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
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

              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-3">Benefit</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {current.benefit || 'Informasi benefit belum tersedia.'}
                </p>
              </section>
            </div>

            <aside className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm space-y-5 lg:sticky lg:top-24">
              <h2 className="text-base font-bold text-gray-900">Informasi Pendaftaran</h2>
              <div className="pt-3 border-t border-gray-100 space-y-3 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                    Penyelenggara
                  </span>
                  <span className="font-semibold text-gray-800 mt-1 block">
                    {tampilkanPenyelenggaraBeasiswa(current.nama, current.penyelenggara)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1.5">
                    Status Pendaftaran
                  </span>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                      current.statusPendaftaran === 'Dibuka'
                        ? 'bg-emerald-100 text-emerald-700'
                        : current.statusPendaftaran === 'Belum Dibuka'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {current.statusPendaftaran}
                  </span>
                </div>
              </div>
              <a
                href={current.tautanResmi}
                target="_blank"
                rel="noreferrer"
                className="block text-center bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-full py-3 px-5 text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all duration-200"
              >
                Kunjungi Situs Resmi
              </a>
            </aside>
          </div>
        </main>
      ) : (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-10 shadow-sm w-full">
            <h1 className="font-bold text-xl text-gray-900">Profil beasiswa tidak ditemukan</h1>
            <p className="text-sm text-gray-500 mt-2">
              Silakan kembali ke daftar program beasiswa.
            </p>
            <Link
              to="/beasiswa"
              className="inline-block mt-6 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-full font-bold text-xs tracking-wide shadow-sm transition"
            >
              Kembali ke Daftar Beasiswa
            </Link>
          </div>
        </main>
      )}

      <footer className="mt-auto bg-linear-to-r from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-center items-center text-center text-xs">
          <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default ProfilBeasiswa;