import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrganizationProfiles } from '../../services/backend/profileService';
import type { ProfilOrmawaItem } from '../../types/profil';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';
import { VisitorHeroBackground } from '../../components/VisitorHeroBackground/VisitorHeroBackground';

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

const Ormawa: React.FC = () => {
  const [daftarOrmawa, setDaftarOrmawa] = useState<ProfilOrmawaItem[]>([]);
  useEffect(() => { let aktif = true; void listOrganizationProfiles().then((data) => { if (aktif) setDaftarOrmawa(data); }).catch((err) => console.error('Gagal memuat daftar Ormawa:', err)); return () => { aktif = false; }; }, []);
  const [cardEntered, setCardEntered] = useState(false);

  useEffect(() => {
    const timer = requestAnimationFrame(() => setCardEntered(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <style>{`
        @keyframes floatOrmawaCoin {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-ormawa-coin {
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
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-10">
            {/* Kiri: Gambar St. John Baptist de La Salle (Tidak Bulat) + Teks Hero */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-7 max-w-3xl">
              <div
                style={{ transitionDelay: '0ms' }}
                className={`shrink-0 transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-x-0 opacity-100' : '-translate-x-6 opacity-0'
                }`}
              >
                <div className="w-28 h-36 sm:w-36 sm:h-44 lg:w-40 lg:h-48 rounded-2xl overflow-hidden bg-white border-2 border-white/85 shadow-[0_18px_38px_rgba(0,0,0,0.55)]">
                  <img
                    src="/ormawa/john.jpg"
                    alt="St. John Baptist de La Salle"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <span
                  style={{ transitionDelay: '80ms' }}
                  className={`inline-block px-3.5 py-1 bg-amber-400 text-[#0B1E36] rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-all duration-700 ease-out transform ${
                    cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                  }`}
                >
                  ✦ ORGANISASI KEMAHASISWAAN
                </span>
                <h1
                  style={{ transitionDelay: '180ms' }}
                  className={`text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition-all duration-700 ease-out transform ${
                    cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                  }`}
                >
                  Kenali Organisasi Mahasiswa
                </h1>
                <p
                  style={{ transitionDelay: '280ms' }}
                  className={`text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-all duration-700 ease-out transform ${
                    cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                  }`}
                >
                  Profil organisasi, visi dan misi, struktur kepengurusan, serta informasi kontak Ormawa.
                </p>
              </div>
            </div>

            {/* Kanan: 3 Logo Piramida (De La Salle di atas, BEM & BPM di bawah) */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none w-full lg:w-auto flex flex-col items-center shrink-0 lg:pr-4 gap-3 sm:gap-4"
            >
              {/* Baris Atas: Logo De La Salle */}
              <div
                style={{ transitionDelay: '180ms' }}
                className={`transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-6 scale-90 opacity-0'
                }`}
              >
                <div
                  style={{
                    animation: 'floatOrmawaCoin 3.6s ease-in-out infinite',
                    animationDelay: '0s',
                  }}
                  className="animate-ormawa-coin will-change-transform"
                >
                  <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white border-2 border-white overflow-hidden shadow-[0_4px_0_#cbd5e1,0_16px_30px_rgba(0,0,0,0.55),inset_0_4px_8px_rgba(255,255,255,1),inset_0_-6px_12px_rgba(15,41,74,0.2)]">
                    <img
                      src="/ormawa/delasalle.jpg"
                      alt="Logo UNIKA De La Salle Manado"
                      className="w-full h-full object-contain p-1.5 sm:p-2"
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

              {/* Baris Bawah: Logo BEM & BPM */}
              <div className="flex items-center justify-center gap-5 sm:gap-7">
                <div
                  style={{ transitionDelay: '290ms' }}
                  className={`transition-all duration-700 ease-out transform ${
                    cardEntered ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-6 scale-90 opacity-0'
                  }`}
                >
                  <div
                    style={{
                      animation: 'floatOrmawaCoin 3.6s ease-in-out infinite',
                      animationDelay: '0.65s',
                    }}
                    className="animate-ormawa-coin will-change-transform"
                  >
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-black border-2 border-white/90 overflow-hidden -rotate-6 shadow-[0_4px_0_#94a3b8,0_16px_30px_rgba(0,0,0,0.6),inset_0_4px_8px_rgba(255,255,255,0.35),inset_0_-6px_12px_rgba(0,0,0,0.5)]">
                      <img
                        src="/ormawa/bem.jpg"
                        alt="Logo Badan Eksekutif Mahasiswa"
                        className="w-full h-full object-contain p-1"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.05) 45%, rgba(0,0,0,0.25) 100%)',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  style={{ transitionDelay: '400ms' }}
                  className={`transition-all duration-700 ease-out transform ${
                    cardEntered ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-6 scale-90 opacity-0'
                  }`}
                >
                  <div
                    style={{
                      animation: 'floatOrmawaCoin 3.6s ease-in-out infinite',
                      animationDelay: '1.3s',
                    }}
                    className="animate-ormawa-coin will-change-transform"
                  >
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-black border-2 border-white/90 overflow-hidden rotate-6 shadow-[0_4px_0_#94a3b8,0_16px_30px_rgba(0,0,0,0.6),inset_0_4px_8px_rgba(255,255,255,0.35),inset_0_-6px_12px_rgba(0,0,0,0.5)]">
                      <img
                        src="/ormawa/bpm.jpg"
                        alt="Logo Badan Perwakilan Mahasiswa"
                        className="w-full h-full object-contain p-1.5"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.05) 45%, rgba(0,0,0,0.25) 100%)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </VisitorHeroBackground>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                Daftar Organisasi ({daftarOrmawa.length})
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Lembaga dan organisasi kemahasiswaan aktif di lingkungan kampus.
              </p>
            </div>
          </div>
        </RevealOnScroll>

        {daftarOrmawa.length === 0 ? (
          <RevealOnScroll delayMs={90}>
            <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center text-xs text-gray-500">
              Belum ada profil organisasi yang tersedia.
            </div>
          </RevealOnScroll>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {daftarOrmawa.map((item, index) => (
              <RevealOnScroll key={item.id} delayMs={(index % 3) * 90} className="h-full">
                <article className="h-full group bg-white rounded-md border border-slate-300/90 p-5 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] hover:shadow-[0_14px_30px_-8px_rgba(11,30,54,0.28)] hover:border-[#0F294A] hover:-translate-y-0.5 transition-all duration-200 ease-out flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3.5">
                      {item.logoUrl ? (
                        <img
                          src={item.logoUrl}
                          alt={`Logo ${item.nama}`}
                          className="w-15 h-15 rounded-md object-contain border border-slate-300/90 bg-white p-1 shrink-0 transition-transform duration-200 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-15 h-15 rounded-md bg-[#0F294A]/10 text-[#0F294A] border border-slate-300/90 flex items-center justify-center text-xl font-black shrink-0 transition-transform duration-200 group-hover:scale-105">
                          {item.pemilikRole.toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-extrabold text-[#12365F] tracking-wider block">
                          {item.pemilikRole}
                        </span>
                        <h3 className="text-base font-bold text-gray-900 group-hover:text-[#0F294A] leading-snug mt-0.5 transition-colors duration-200">
                          {item.nama}
                        </h3>
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                      {item.deskripsi || 'Deskripsi organisasi belum tersedia.'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-gray-200/80">
                    <Link
                      to={`/ormawa/profil?id=${encodeURIComponent(item.id)}`}
                      className="block text-center py-2 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-md text-xs font-bold shadow-sm transition-colors"
                    >
                      Lihat Profil Organisasi
                    </Link>
                  </div>
                </article>
              </RevealOnScroll>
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

export default Ormawa;