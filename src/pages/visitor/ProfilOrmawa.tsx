import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listOrganizationProfiles } from '../../services/backend/profileService';
import type { ProfilOrmawaItem } from '../../types/profil';

const ProfilOrmawa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [daftar, setDaftar] = useState<ProfilOrmawaItem[]>([]);
  useEffect(() => { let aktif = true; void listOrganizationProfiles().then((data) => { if (aktif) setDaftar(data); }).catch((err) => console.error('Gagal memuat profil Ormawa:', err)); return () => { aktif = false; }; }, []);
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
  const legacyIdRole = id?.toLowerCase().includes('bem') ? 'bem' : id?.toLowerCase().includes('bpm') ? 'bpm' : id?.toLowerCase().includes('mpm') ? 'mpm' : undefined;
  const current = id
    ? daftar.find((item) => item.id === id) ?? daftar.find((item) => item.pemilikRole === legacyIdRole)
    : daftar.find((item) => item.pemilikRole === legacyRole) ?? daftar[0];
  const struktur = current?.struktur;
  const jabatan = [
    { label: 'Ketua', nama: struktur?.ketua },
    { label: 'Wakil Ketua', nama: struktur?.wakilKetua },
    { label: 'Sekretaris', nama: struktur?.sekretaris },
    { label: 'Bendahara', nama: struktur?.bendahara },
  ];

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
              className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Beasiswa
            </Link>
            <Link
              to="/ormawa"
              className="px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition"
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
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
          >
            Beasiswa
          </Link>
          <Link
            to="/ormawa"
            className="px-3.5 py-1.5 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition whitespace-nowrap"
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
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
              {current.logoUrl ? (
                <img
                  src={current.logoUrl}
                  alt={`Logo ${current.nama}`}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white object-contain p-2 shadow-md border border-white/20 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-lg sm:text-xl font-black shrink-0">
                  {current.pemilikRole.toUpperCase()}
                </div>
              )}
              <div className="space-y-3 min-w-0">
                <span className="inline-block px-3.5 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-extrabold uppercase tracking-wider">
                  ✦ PROFIL ORMAWA · {current.pemilikRole.toUpperCase()}
                </span>
                <div className="text-xs text-blue-200/80 font-semibold flex items-center gap-1.5">
                  <Link to="/ormawa" className="hover:text-white hover:underline">
                    Ormawa
                  </Link>
                  <span>/</span>
                  <span className="text-white">Profil Organisasi</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                  {current.nama}
                </h1>
                <p className="text-sm sm:text-base text-blue-100/85">
                  Profil resmi organisasi kemahasiswaan
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      {current ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
          <Link
            to="/ormawa"
            className="inline-flex items-center justify-center mb-7 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-full text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all duration-200"
          >
            Kembali ke Daftar Ormawa
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-3">Tentang Organisasi</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {current.deskripsi || 'Deskripsi organisasi belum tersedia.'}
                </p>
              </section>

              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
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

              <section className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-4">Struktur Organisasi</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {jabatan.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-4"
                    >
                      <span className="block text-[10px] uppercase font-bold text-[#12365F] tracking-wider mb-1">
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
                          className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-3 text-sm text-gray-700"
                        >
                          {nama || `Koordinator ${index + 1}`}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            </div>

            <aside className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm space-y-5 lg:sticky lg:top-24">
              <h2 className="text-base font-bold text-gray-900">Kontak Organisasi</h2>
              <div className="pt-3 border-t border-gray-100 space-y-4">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                    Email
                  </span>
                  <span className="text-sm font-medium text-gray-700 break-all">
                    {current.email || 'Belum tersedia'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-1">
                    Nomor Kontak
                  </span>
                  <span className="text-sm font-medium text-gray-700">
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
                            className="text-sm font-medium text-[#12365F] hover:text-[#0B1E36] break-all hover:underline"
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
              </div>
            </aside>
          </div>
        </main>
      ) : (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-10 shadow-sm w-full">
            <h1 className="font-bold text-xl text-gray-900">Profil organisasi tidak ditemukan</h1>
            <Link
              to="/ormawa"
              className="inline-block mt-6 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-full font-bold text-xs tracking-wide shadow-sm transition"
            >
              Kembali ke Daftar Ormawa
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

export default ProfilOrmawa;