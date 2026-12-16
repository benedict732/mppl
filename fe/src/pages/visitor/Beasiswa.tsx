import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listScholarshipProfiles } from '../../services/backend/profileService';
import { listPublicAnnouncements } from '../../services/backend/announcementService';
import type { ProfilBeasiswaItem } from '../../types/profil';
import type { PengumumanItem } from '../../types/pengumuman';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';
import { VisitorHeroBackground } from '../../components/VisitorHeroBackground/VisitorHeroBackground';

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

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

const LOGO_BEASISWA_3D = [
  {
    src: '/beasiswa/genbi.jpg',
    alt: 'Logo GenBI',
    tiltClass: '-rotate-6',
    offsetClass: '',
    paddingClass: 'p-2.5 sm:p-3',
  },
  {
    src: '/beasiswa/kip.png',
    alt: 'Logo KIP Kuliah',
    tiltClass: 'rotate-3',
    offsetClass: 'sm:-translate-y-2',
    paddingClass: 'p-2.5 sm:p-3',
  },
  {
    src: '/beasiswa/vdmi.jpg',
    alt: 'Logo Van Deventer-Maas Indonesia',
    tiltClass: '-rotate-6',
    offsetClass: '',
    paddingClass: 'p-2 sm:p-2.5',
  },
];

interface RevealOnScrollProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

const RevealOnScroll: React.FC<RevealOnScrollProps> = ({
  children,
  delayMs = 0,
  className = '',
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
};

const Beasiswa: React.FC = () => {
  const [daftarBeasiswa, setDaftarBeasiswa] = useState<ProfilBeasiswaItem[]>([]);
  const [pengumuman, setPengumuman] = useState<PengumumanItem[]>([]);
  const [cardEntered, setCardEntered] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isSliderHovered, setIsSliderHovered] = useState(false);

  useEffect(() => {
    let aktif = true;
    void listScholarshipProfiles()
      .then((data) => {
        if (aktif) setDaftarBeasiswa(data);
      })
      .catch((err) => console.error('Gagal memuat daftar beasiswa:', err));
    return () => {
      aktif = false;
    };
  }, []);

  const muatPengumuman = useCallback(async () => {
    try {
      const data = await listPublicAnnouncements();
      setPengumuman(data);
      setActiveSlide(0);
    } catch (error) {
      console.error('Gagal memuat pengumuman beasiswa:', error);
    }
  }, []);

  useEffect(() => {
    void muatPengumuman();
    window.addEventListener('storage', muatPengumuman);
    window.addEventListener('focus', muatPengumuman);
    return () => {
      window.removeEventListener('storage', muatPengumuman);
      window.removeEventListener('focus', muatPengumuman);
    };
  }, [muatPengumuman]);

  useEffect(() => {
    const timer = requestAnimationFrame(() => setCardEntered(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  const pengumumanBeasiswa = useMemo(
    () => pengumuman.filter((item) => item.kategori === 'Beasiswa'),
    [pengumuman]
  );
  const beasiswaSlider = useMemo(() => pengumumanBeasiswa.slice(0, 10), [pengumumanBeasiswa]);

  useEffect(() => {
    if (beasiswaSlider.length <= 1 || isSliderHovered) return;
    const interval = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % beasiswaSlider.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [beasiswaSlider.length, isSliderHovered]);

  const safeSlideIndex = beasiswaSlider.length ? activeSlide % beasiswaSlider.length : 0;
  const slideAktif = beasiswaSlider[safeSlideIndex];

  const handlePrevSlide = () => {
    if (!beasiswaSlider.length) return;
    setActiveSlide((prev) => (prev - 1 + beasiswaSlider.length) % beasiswaSlider.length);
  };

  const handleNextSlide = () => {
    if (!beasiswaSlider.length) return;
    setActiveSlide((prev) => (prev + 1) % beasiswaSlider.length);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <style>{`
        @keyframes floatBeasiswaCoin {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-beasiswa-coin {
            animation: none !important;
          }
        }
      `}</style>

      <VisitorHeader />

      <VisitorHeroBackground className="text-white pt-24 lg:pt-16 lg:min-h-[464px] flex flex-col justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/55 via-black/35 to-black/60"
        />

        <section className="relative z-10 w-full pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 lg:gap-12">
            <div className="max-w-2xl space-y-4">
              <span
                style={{ transitionDelay: '0ms' }}
                className={`inline-block px-3.5 py-1 bg-amber-400 text-[#0B1E36] rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                }`}
              >
                ✦ INFORMASI BEASISWA
              </span>
              <h1
                style={{ transitionDelay: '120ms' }}
                className={`text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                }`}
              >
                Temukan Program Beasiswa
              </h1>
              <p
                style={{ transitionDelay: '240ms' }}
                className={`text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-2xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                }`}
              >
                Informasi program beasiswa yang dikelola dan diperbarui oleh Biro Kemahasiswaan.
              </p>
            </div>

            {/* 3 Logo Bulat 3D di Sisi Kanan (Bergerak Mengambang & Non-interaktif) */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none w-full lg:w-auto flex justify-center lg:justify-end shrink-0 lg:pr-4"
            >
              <div className="flex items-center gap-4 sm:gap-6">
                {LOGO_BEASISWA_3D.map((logo, index) => (
                  <div
                    key={logo.src}
                    style={{ transitionDelay: `${160 + index * 110}ms` }}
                    className={`transition-all duration-700 ease-out transform ${logo.offsetClass} ${
                      cardEntered
                        ? 'translate-y-0 scale-100 opacity-100'
                        : 'translate-y-6 scale-90 opacity-0'
                    }`}
                  >
                    <div
                      style={{
                        animation: 'floatBeasiswaCoin 3.6s ease-in-out infinite',
                        animationDelay: `${index * 0.65}s`,
                      }}
                      className="animate-beasiswa-coin will-change-transform"
                    >
                      <div
                        className={`relative w-18 h-18 sm:w-24 sm:h-24 rounded-full bg-white border-2 border-white overflow-hidden shadow-[0_4px_0_#cbd5e1,0_16px_30px_rgba(0,0,0,0.55),inset_0_4px_8px_rgba(255,255,255,1),inset_0_-6px_12px_rgba(15,41,74,0.2)] ${logo.tiltClass}`}
                      >
                        <img
                          src={logo.src}
                          alt={logo.alt}
                          className={`w-full h-full object-contain ${logo.paddingClass}`}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 rounded-full"
                          style={{
                            background:
                              'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.06) 45%, rgba(11,30,54,0.16) 100%)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </VisitorHeroBackground>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1 space-y-12">
        {/* 1. PENGUMUMAN BEASISWA TERBARU (SLIDER BANNER) */}
        <section>
          <RevealOnScroll>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                  Pengumuman Beasiswa Terbaru
                </h2>
             
              </div>
              <Link
                to="/kegiatan-agenda?kategori=Beasiswa"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0F294A] hover:text-[#163B6B] transition"
              >
                <span>Lihat Semua pengumuman Beasiswa</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </RevealOnScroll>

          {slideAktif ? (
            <RevealOnScroll delayMs={110}>
              <div
                onMouseEnter={() => setIsSliderHovered(true)}
                onMouseLeave={() => setIsSliderHovered(false)}
                className="relative w-full h-[400px] sm:h-[520px] lg:h-[620px] rounded-xl overflow-hidden bg-[#0B1E36] border border-slate-300/90 shadow-[0_14px_34px_-8px_rgba(11,30,54,0.28)] group"
              >
                {slideAktif.gambarUrl ? (
                  <img
                    src={slideAktif.gambarUrl}
                    alt={slideAktif.judul}
                    className="w-full h-full object-cover object-center transition-transform duration-500 ease-out"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs">
                    Gambar pengumuman beasiswa belum tersedia
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-black/10"
                />

                {beasiswaSlider.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label="Pengumuman beasiswa sebelumnya"
                      className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/45 hover:bg-[#0F294A] text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
                    >
                      <svg
                        className="w-4 h-4 sm:w-5 sm:h-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label="Pengumuman beasiswa berikutnya"
                      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/45 hover:bg-[#0F294A] text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
                    >
                      <svg
                        className="w-4 h-4 sm:w-5 sm:h-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </>
                )}

                <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="max-w-3xl space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2.5 py-1 rounded-sm bg-amber-400 text-[#0B1E36] text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                        {slideAktif.kategori}
                      </span>
                      <span className="text-xs font-medium text-white/90 drop-shadow">
                        {formatTanggal(slideAktif.tanggalMulaiPendaftaran)} –{' '}
                        {formatTanggal(slideAktif.tanggalSelesaiPendaftaran)}
                      </span>
                    </div>
                    <Link
                      to={`/kegiatan-agenda/detail?id=${encodeURIComponent(slideAktif.id)}`}
                      className="block text-lg sm:text-2xl lg:text-3xl font-extrabold text-white leading-snug hover:text-amber-300 transition-colors drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
                    >
                      {slideAktif.judul}
                    </Link>
                    <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 max-w-2xl">
                      {slideAktif.isi}
                    </p>
                  </div>

                  {beasiswaSlider.length > 1 && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {beasiswaSlider.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveSlide(idx)}
                          aria-label={`Pilih pengumuman beasiswa ke-${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === safeSlideIndex
                              ? 'w-6 bg-amber-400'
                              : 'w-2 bg-white/50 hover:bg-white/85'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </RevealOnScroll>
          ) : (
            <RevealOnScroll delayMs={110}>
              <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center text-xs text-gray-500">
                Belum ada pengumuman beasiswa terbaru yang dipublikasikan.
              </div>
            </RevealOnScroll>
          )}
        </section>

        {/* 2. DAFTAR PROGRAM BEASISWA */}
        <section className="pt-10 sm:pt-12 border-t-2 border-slate-400/75">
          <RevealOnScroll>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                  Daftar Program Beasiswa ({daftarBeasiswa.length})
                </h2>
              
              </div>
            </div>
          </RevealOnScroll>

          {daftarBeasiswa.length === 0 ? (
            <RevealOnScroll delayMs={90}>
              <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center text-xs text-gray-500">
                Belum ada profil beasiswa yang tersedia.
              </div>
            </RevealOnScroll>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {daftarBeasiswa.map((item, index) => (
                <RevealOnScroll key={item.id} delayMs={(index % 3) * 90} className="h-full">
                  <article className="h-full group bg-white rounded-md border border-slate-300/90 p-5 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] hover:shadow-[0_14px_30px_-8px_rgba(11,30,54,0.28)] hover:border-[#0F294A] hover:-translate-y-0.5 transition-all duration-200 ease-out flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#12365F]">
                          Program Beasiswa
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider shadow-xs ${
                            item.statusPendaftaran === 'Dibuka'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300/80'
                              : item.statusPendaftaran === 'Belum Dibuka'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300/80'
                              : 'bg-slate-100 text-slate-700 border border-slate-300/80'
                          }`}
                        >
                          {item.statusPendaftaran}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-gray-900 group-hover:text-[#0F294A] leading-snug mb-2 transition-colors duration-200">
                        {item.nama}
                      </h3>
                      <p className="text-[11px] text-gray-500 font-medium mb-3">
                        Penyelenggara:{' '}
                        <strong className="text-gray-800">
                          {tampilkanPenyelenggaraBeasiswa(item.nama, item.penyelenggara)}
                        </strong>
                      </p>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                        {item.tentang}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-gray-200/80">
                      <Link
                        to={`/beasiswa/detail?id=${encodeURIComponent(item.id)}`}
                        className="block text-center py-2 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-md text-xs font-bold shadow-sm transition-colors"
                      >
                        Lihat Profil Beasiswa
                      </Link>
                    </div>
                  </article>
                </RevealOnScroll>
              ))}
            </div>
          )}
        </section>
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