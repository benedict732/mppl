import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPublicAnnouncements } from '../../services/backend/announcementService';
import type { PengumumanItem } from '../../types/pengumuman';
import { VisitorHeroBackground } from '../../components/VisitorHeroBackground/VisitorHeroBackground';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

const ringkas = (value: string, batas = 95): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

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

const KartuPengumuman: React.FC<{ item: PengumumanItem }> = ({ item }) => {
  const tanggal = item.kategori === 'Beasiswa'
    ? `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(item.tanggalSelesaiPendaftaran)}`
    : formatTanggal(item.tanggalKegiatan);
  return (
    <article className="h-full group bg-white rounded-md border border-slate-300/90 overflow-hidden shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] hover:shadow-[0_14px_30px_-8px_rgba(11,30,54,0.28)] hover:border-[#0F294A] hover:-translate-y-0.5 transition-all duration-200 ease-out flex flex-col">
      <div className="relative h-32 w-full bg-slate-100 overflow-hidden">
        {item.gambarUrl ? (
          <img src={item.gambarUrl} alt={item.judul} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-[11px]">
            Gambar belum tersedia
          </div>
        )}
        <span
          className={`absolute top-2 left-2 px-2 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider shadow-sm ${
            item.kategori === 'Beasiswa'
              ? 'bg-amber-400 text-[#0B1E36]'
              : 'bg-[#0F294A] text-white'
          }`}
        >
          {item.kategori}
        </span>
      </div>
      <div className="p-3.5 flex-1 flex flex-col">
        <p className="text-[10px] font-semibold text-[#12365F]">
          {item.kategori === 'Beasiswa' ? 'Periode pendaftaran' : 'Tanggal kegiatan'}: {tanggal}
        </p>
        <h3 className="text-[13px] font-bold text-gray-900 leading-snug mt-1 group-hover:text-[#0F294A] transition-colors">{item.judul}</h3>
        <p className="text-[11px] text-gray-600 leading-relaxed mt-1 flex-1">{ringkas(item.isi)}</p>
        <div className="pt-2 mt-2.5 border-t border-gray-200/80 text-[10px] text-gray-500 space-y-0.5">
          <p><strong className="text-gray-700">Penerbit:</strong> {item.penerbitNama}</p>
          <p><strong className="text-gray-700">Tahun akademik:</strong> {item.tahunAkademik}</p>
        </div>
        <Link
          to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`}
          className="block text-center mt-2.5 py-1.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-md text-[11px] font-bold shadow-sm transition-colors"
        >
          Baca Selengkapnya
        </Link>
      </div>
    </article>
  );
};

export const Beranda: React.FC = () => {
  const [pengumuman, setPengumuman] = useState<PengumumanItem[]>([]);
  const [cardEntered, setCardEntered] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isSliderHovered, setIsSliderHovered] = useState(false);

  const muatPengumuman = useCallback(async () => {
    try {
      const data = await listPublicAnnouncements();
      setPengumuman(data);
      setActiveSlide(0);
    } catch (error) {
      console.error('Gagal memuat pengumuman beranda:', error);
    }
  }, []);

  useEffect(() => {
    const timer = requestAnimationFrame(() => setCardEntered(true));
    return () => cancelAnimationFrame(timer);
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

  const handleJelajahiClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById('informasi-beasiswa');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const beasiswaTerbaru = useMemo(
    () => pengumuman.filter((item) => item.kategori === 'Beasiswa').slice(0, 3),
    [pengumuman]
  );
  const semuaKegiatan = useMemo(
    () => pengumuman.filter((item) => item.kategori === 'Kegiatan Ormawa'),
    [pengumuman]
  );
  const kegiatanTerbaru = useMemo(() => semuaKegiatan.slice(0, 10), [semuaKegiatan]);

  useEffect(() => {
    if (kegiatanTerbaru.length <= 1 || isSliderHovered) return;
    const interval = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % kegiatanTerbaru.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [kegiatanTerbaru.length, isSliderHovered]);

  const safeSlideIndex = kegiatanTerbaru.length ? activeSlide % kegiatanTerbaru.length : 0;
  const slideAktif = kegiatanTerbaru[safeSlideIndex];

  const handlePrevSlide = () => {
    if (!kegiatanTerbaru.length) return;
    setActiveSlide((prev) => (prev - 1 + kegiatanTerbaru.length) % kegiatanTerbaru.length);
  };

  const handleNextSlide = () => {
    if (!kegiatanTerbaru.length) return;
    setActiveSlide((prev) => (prev + 1) % kegiatanTerbaru.length);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <VisitorHeader />

      <VisitorHeroBackground className="min-h-screen flex flex-col justify-between pt-28 lg:pt-24 pb-6 sm:pb-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/50 via-black/30 to-black/55"
        />
        <section className="relative z-10 flex-1 flex items-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto w-full flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 lg:gap-12">
            <div className="max-w-2xl space-y-5">
              <span
                className={`inline-block px-3.5 py-1 bg-amber-400 text-[#0B1E36] rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-all duration-700 delay-100 ease-out transform ${
                  cardEntered ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'
                }`}
              >
                ✦ PORTAL RESMI BEASISWA &amp; ORMAWA
              </span>
              <h1
                className={`text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight leading-[1.12] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition-all duration-700 delay-200 ease-out transform ${
                  cardEntered ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'
                }`}
              >
                Satu Pintu Informasi Beasiswa &amp; Ormawa serta pengumuman kegiatan
              </h1>
              <p
                className={`text-sm sm:text-base text-white/90 font-medium leading-relaxed max-w-xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-all duration-700 delay-300 ease-out transform ${
                  cardEntered ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'
                }`}
              >
                Akses informasi beasiswa resmi, profil organisasi kemahasiswaan serta pengumuman kegiatan UKDLSM secara cepat dan terpadu.
              </p>
            </div>
            <div
              className={`w-full lg:w-88 shrink-0 lg:self-end lg:mt-28 bg-[#0B1E36]/75 backdrop-blur-md border border-white/25 rounded-2xl p-5 sm:p-6 text-white shadow-[0_25px_60px_-15px_rgba(0,0,0,0.65)] space-y-4 transition-all duration-700 ease-out transform ${
                cardEntered ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'
              }`}
            >
              <div className="flex items-center gap-3">
                <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-1 shadow shrink-0" />
                <div>
                  <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block">KEMAHASISWAAN</span>
                  <h3 className="text-sm font-bold text-white">SI-BEO </h3>
                </div>
              </div>
              <p className="text-xs text-slate-100 leading-relaxed">Pusat informasi Beasiswa dan Ormawa serta pengumuman resmi dari Biro Kemahasiswaan.</p>
              <div className="pt-3 border-t border-white/15 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-slate-100 border border-white/20 cursor-default select-none transition-all duration-200 hover:bg-amber-400/20 hover:border-amber-300/60 hover:text-amber-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(251,191,36,0.2)]">
                  Informasi Beasiswa
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-slate-100 border border-white/20 cursor-default select-none transition-all duration-200 hover:bg-amber-400/20 hover:border-amber-300/60 hover:text-amber-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(251,191,36,0.2)]">
                  Organisasi Kemahasiswaan
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-slate-100 border border-white/20 cursor-default select-none transition-all duration-200 hover:bg-amber-400/20 hover:border-amber-300/60 hover:text-amber-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(251,191,36,0.2)]">
                  Pengumuman Kampus
                </span>
              </div>
            </div>
          </div>
        </section>

        <div className="relative z-10 flex justify-center pb-2">
          <a
            href="#informasi-beasiswa"
            onClick={handleJelajahiClick}
            className="group inline-flex flex-col items-center gap-1.5 px-5 py-2 rounded-full border border-transparent text-[11px] font-extrabold uppercase tracking-[0.2em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] hover:text-[#FFD60A] hover:bg-[#0B1E36]/75 hover:border-amber-400/70 hover:shadow-[0_0_20px_rgba(251,191,36,0.45)] active:scale-95 transition-all duration-300"
          >
            <span>Jelajahi</span>
            <svg className="w-4 h-4 animate-bounce group-hover:translate-y-0.5 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </a>
        </div>
      </VisitorHeroBackground>

      {/* 1. INFORMASI BEASISWA */}
      <section id="informasi-beasiswa" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8 pt-8 sm:pt-10 pb-10 sm:pb-12 w-full border-t-2 border-slate-400/75 scroll-mt-20">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Informasi Beasiswa</h2>
              <p className="text-xs text-gray-500 mt-1">Tiga pengumuman beasiswa terbaru yang telah dipublikasikan.</p>
            </div>
            <Link
              to="/kegiatan-agenda?kategori=Beasiswa"
              className="px-4 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              Lihat Semua
            </Link>
          </div>
        </RevealOnScroll>
        {beasiswaTerbaru.length ? (
          <div className="max-w-5xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {beasiswaTerbaru.map((item, idx) => (
              <RevealOnScroll key={item.id} delayMs={idx * 90} className="h-full">
                <KartuPengumuman item={item} />
              </RevealOnScroll>
            ))}
          </div>
        ) : (
          <RevealOnScroll delayMs={90}>
            <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center text-xs text-gray-500">
              Belum ada pengumuman Beasiswa yang dipublikasikan.
            </div>
          </RevealOnScroll>
        )}
      </section>

      {/* 2. KEGIATAN TERBARU (SLIDER BANNER) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-10 sm:pb-12 w-full border-t-2 border-slate-400/75">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Kegiatan Terbaru</h2>
              <p className="text-xs text-gray-500 mt-1">Sorotan hingga 10 kegiatan terbaru yang baru dipublikasikan.</p>
            </div>
            <Link
              to="/kegiatan-agenda?kategori=Kegiatan%20Ormawa"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0F294A] hover:text-[#163B6B] transition"
            >
              <span>Lihat Semua Kegiatan</span>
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
                  Gambar kegiatan belum tersedia
                </div>
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-black/10"
              />

              {kegiatanTerbaru.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    aria-label="Kegiatan sebelumnya"
                    className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/45 hover:bg-[#0F294A] text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSlide}
                    aria-label="Kegiatan berikutnya"
                    className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/45 hover:bg-[#0F294A] text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </>
              )}

              <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-3xl space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-2.5 py-1 rounded-sm bg-[#0F294A] text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm border border-white/15">
                      {slideAktif.kategori}
                    </span>
                    <span className="text-xs font-medium text-white/90 drop-shadow">
                      {formatTanggal(slideAktif.tanggalKegiatan)}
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

                {kegiatanTerbaru.length > 1 && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {kegiatanTerbaru.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSlide(idx)}
                        aria-label={`Pilih kegiatan ke-${idx + 1}`}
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
              Belum ada kegiatan terbaru yang dipublikasikan.
            </div>
          </RevealOnScroll>
        )}
      </section>

      {/* 3. KEGIATAN (MAKSIMAL 10 POSTINGAN TERBARU) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-16 w-full border-t-2 border-slate-400/75">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Kegiatan</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0F294A] text-white text-[11px] font-bold">
                  {kegiatanTerbaru.length} kegiatan
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">Menampilkan maksimal 10 pengumuman kegiatan terbaru yang telah dipublikasikan.</p>
            </div>
            <Link
              to="/kegiatan-agenda?kategori=Kegiatan%20Ormawa"
              className="px-4 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              Lihat Semua
            </Link>
          </div>
        </RevealOnScroll>
        {kegiatanTerbaru.length ? (
          <div className="max-w-5xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {kegiatanTerbaru.map((item, idx) => (
              <RevealOnScroll key={item.id} delayMs={(idx % 3) * 90} className="h-full">
                <KartuPengumuman item={item} />
              </RevealOnScroll>
            ))}
          </div>
        ) : (
          <RevealOnScroll delayMs={90}>
            <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center text-xs text-gray-500">
              Belum ada pengumuman Kegiatan yang dipublikasikan.
            </div>
          </RevealOnScroll>
        )}
      </section>

      <footer className="mt-auto bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            <div className="flex items-start gap-3.5">
              <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-11 h-11 object-contain rounded-xl bg-white p-0.5 shadow shrink-0 border border-gray-100" />
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-extrabold text-sm text-gray-900 tracking-tight">SI-BEO</span>
                  <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
                </div>
                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">Platform informasi beasiswa dan organisasi kemahasiswaan untuk memudahkan pencarian peluang dan pengembangan diri di kampus.</p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-gray-600">
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-0.5 bg-[#0F294A] inline-block" />
                <p className="font-extrabold text-[#0F294A] uppercase tracking-wider text-xs">Kontak Kampus</p>
              </div>
              <div className="space-y-2">
                <p className="flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="break-words">Lokasi: <span className="text-[#12365F] font-semibold">Kombos, Manado, Sulawesi Utara, Indonesia</span></span>
                </p>
                <p className="flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <span className="break-words">Telepon: <span className="text-[#12365F] font-semibold">+62 811-4390-1500</span></span>
                </p>
                <p className="flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="break-words">Email: <span className="text-[#12365F] font-semibold">[tempatkan email resmi]</span></span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-0.5 bg-[#0F294A] inline-block" />
                <p className="font-extrabold text-[#0F294A] uppercase tracking-wider text-xs">Media Sosial</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-2.5">
                <a
                  href="https://www.instagram.com/kemahasiswaan.ukdlsm/"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-gray-700 hover:border-[#0F294A] hover:text-[#0F294A] hover:bg-slate-50 transition"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                  <span>Instagram</span>
                </a>
                <a
                  href="https://www.facebook.com/unikadelasalle"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-gray-700 hover:border-[#0F294A] hover:text-[#0F294A] hover:bg-slate-50 transition"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3z" />
                  </svg>
                  <span>Facebook</span>
                </a>
                <a
                  href="https://www.tiktok.com/@unikadelasalle"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-gray-700 hover:border-[#0F294A] hover:text-[#0F294A] hover:bg-slate-50 transition"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z" />
                  </svg>
                  <span>TikTok</span>
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="bg-linear-to-r from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-center text-xs">
            <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Beranda;