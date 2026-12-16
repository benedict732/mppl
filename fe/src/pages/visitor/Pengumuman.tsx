import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listPublicAnnouncements } from '../../services/backend/announcementService';
import type { KategoriPengumuman, PengumumanItem } from '../../types/pengumuman';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';
import { VisitorHeroBackground } from '../../components/VisitorHeroBackground/VisitorHeroBackground';

type FilterKategori = 'Semua' | KategoriPengumuman;

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const tanggal = new Date(`${value}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return value;
  return tanggal.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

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

const KegiatanAgenda: React.FC = () => {
  const [searchParams] = useSearchParams();
  const kategoriParam = searchParams.get('kategori');
  const kategoriAwal: FilterKategori =
    kategoriParam === 'Beasiswa' || kategoriParam === 'Kegiatan Ormawa'
      ? kategoriParam
      : 'Semua';
  const [filter, setFilter] = useState<FilterKategori>(kategoriAwal);
  const [daftarPengumuman, setDaftarPengumuman] = useState<PengumumanItem[]>([]);
  const [indeksSorotan, setIndeksSorotan] = useState(0);
  const [isSorotanPaused, setIsSorotanPaused] = useState(false);
  const [cardEntered, setCardEntered] = useState(false);

  const muatPengumuman = useCallback(async () => {
    try {
      setDaftarPengumuman(await listPublicAnnouncements());
    } catch (error) {
      console.error('Gagal memuat pengumuman publik:', error);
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

  useEffect(() => {
    setFilter(kategoriAwal);
  }, [kategoriAwal]);

  useEffect(() => {
    setIndeksSorotan((prev) =>
      daftarPengumuman.length === 0 ? 0 : Math.min(prev, daftarPengumuman.length - 1)
    );
  }, [daftarPengumuman.length]);

  const daftarSorotan = daftarPengumuman.slice(0, 5);

  useEffect(() => {
    if (daftarSorotan.length <= 1 || isSorotanPaused) return;
    const interval = window.setInterval(() => {
      setIndeksSorotan((prev) => (prev + 1) % daftarSorotan.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [daftarSorotan.length, isSorotanPaused]);

  const itemSorotan = daftarSorotan[indeksSorotan];

  const daftarTerfilter = daftarPengumuman.filter(
    (item) => filter === 'Semua' || item.kategori === filter
  );

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <style>{`
        @keyframes sorotanSlideIn {
          from {
            opacity: 0;
            transform: translateX(14px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .animate-sorotan-slide {
          animation: sorotanSlideIn 0.35s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-sorotan-slide {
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
                ✦ PUBLIKASI KAMPUS
              </span>
              <h1
                style={{ transitionDelay: '120ms' }}
                className={`text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                }`}
              >
                Pengumuman
              </h1>
              <p
                style={{ transitionDelay: '240ms' }}
                className={`text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-2xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-all duration-700 ease-out transform ${
                  cardEntered ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
                }`}
              >
                Informasi beasiswa dan kegiatan organisasi kemahasiswaan yang telah dipublikasikan
              </p>
            </div>

            <div
              onMouseEnter={() => setIsSorotanPaused(true)}
              onMouseLeave={() => setIsSorotanPaused(false)}
              onTouchStart={() => setIsSorotanPaused(true)}
              onTouchEnd={() => setIsSorotanPaused(false)}
              style={{ transitionDelay: '180ms' }}
              className={`w-full lg:w-96 shrink-0 bg-[#0B1E36]/65 backdrop-blur-md border border-white/20 rounded-md p-5 sm:p-6 text-white shadow-[0_25px_60px_-15px_rgba(11,30,54,0.65)] space-y-4 overflow-hidden transition-all duration-700 ease-out transform ${
                cardEntered ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Sorotan Terbaru
                </span>
                {daftarSorotan.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setIndeksSorotan((prev) =>
                          prev === 0 ? daftarSorotan.length - 1 : prev - 1
                        )
                      }
                      aria-label="Pengumuman sebelumnya"
                      className="w-7 h-7 rounded-md bg-white/10 hover:bg-white hover:text-[#0B1E36] text-xs font-bold transition cursor-pointer"
                    >
                      ‹
                    </button>
                    <span className="text-[11px] text-blue-200/80 px-1">
                      {indeksSorotan + 1}/{daftarSorotan.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setIndeksSorotan((prev) =>
                          prev === daftarSorotan.length - 1 ? 0 : prev + 1
                        )
                      }
                      aria-label="Pengumuman berikutnya"
                      className="w-7 h-7 rounded-md bg-white/10 hover:bg-white hover:text-[#0B1E36] text-xs font-bold transition cursor-pointer"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>

              {itemSorotan ? (
                <div key={itemSorotan.id} className="space-y-3 animate-sorotan-slide">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider shrink-0 bg-amber-400 text-[#0B1E36] shadow-xs">
                      {itemSorotan.kategori}
                    </span>
                    <span className="text-blue-200/80 truncate">{itemSorotan.penerbitNama}</span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug line-clamp-2">
                    {itemSorotan.judul}
                  </h3>
                  <p className="text-xs text-blue-100/80 line-clamp-2 leading-relaxed">
                    {itemSorotan.isi}
                  </p>
                  <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-3">
                    <span className="text-xs text-blue-200/80 truncate">
                      {itemSorotan.kategori === 'Kegiatan Ormawa'
                        ? formatTanggal(itemSorotan.tanggalKegiatan)
                        : formatTanggal(itemSorotan.tanggalSelesaiPendaftaran)}
                    </span>
                    <Link
                      to={`/kegiatan-agenda/detail?id=${encodeURIComponent(itemSorotan.id)}`}
                      className="shrink-0 px-3.5 py-1.5 bg-white text-[#0B1E36] hover:bg-amber-300 rounded-md text-xs font-bold shadow-xs transition-colors"
                    >
                      Baca Detail
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-blue-100/80 leading-relaxed">
                  Belum ada pengumuman terbaru yang dipublikasikan.
                </p>
              )}
            </div>
          </div>
        </section>
      </VisitorHeroBackground>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                Daftar Pengumuman ({daftarTerfilter.length})
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Hanya pengumuman yang sudah dipublikasikan yang ditampilkan.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label htmlFor="filter-pengumuman" className="text-xs font-bold text-gray-500 shrink-0">
                Kategori:
              </label>
              <select
                id="filter-pengumuman"
                value={filter}
                onChange={(e) => setFilter(e.target.value as FilterKategori)}
                className="w-full sm:w-auto bg-white border border-slate-300/90 text-gray-800 text-xs font-semibold rounded-md px-3.5 py-2 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
              >
                <option value="Semua">Semua Kategori</option>
                <option value="Beasiswa">Beasiswa</option>
                <option value="Kegiatan Ormawa">Kegiatan Ormawa</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>
        </RevealOnScroll>

        {daftarTerfilter.length === 0 ? (
          <RevealOnScroll delayMs={90}>
            <div className="bg-white rounded-md border border-slate-300/90 shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] p-8 text-center">
              <h3 className="text-base font-bold text-gray-800">Belum ada pengumuman</h3>
              <p className="text-xs text-gray-500 mt-2">
                Pengumuman pada kategori ini akan muncul setelah diterbitkan oleh pengelola.
              </p>
            </div>
          </RevealOnScroll>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {daftarTerfilter.map((item, index) => {
              const tanggal =
                item.kategori === 'Kegiatan Ormawa'
                  ? formatTanggal(item.tanggalKegiatan)
                  : `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(
                      item.tanggalSelesaiPendaftaran
                    )}`;
              const ringkasan = item.isi.length > 150 ? `${item.isi.slice(0, 150)}…` : item.isi;
              return (
                <RevealOnScroll key={item.id} delayMs={(index % 3) * 90} className="h-full">
                  <article className="h-full group bg-white rounded-md border border-slate-300/90 overflow-hidden shadow-[0_8px_22px_-6px_rgba(15,41,74,0.16)] hover:shadow-[0_14px_30px_-8px_rgba(11,30,54,0.28)] hover:border-[#0F294A] hover:-translate-y-0.5 transition-all duration-200 ease-out flex flex-col">
                    <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
                      {item.gambarUrl ? (
                        <img
                          src={item.gambarUrl}
                          alt={item.judul}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                          Poster belum tersedia
                        </div>
                      )}
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                          item.kategori === 'Beasiswa'
                            ? 'bg-amber-400 text-[#0B1E36]'
                            : 'bg-[#0F294A] text-white'
                        }`}
                      >
                        {item.kategori}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-[11px] font-semibold text-[#12365F]">
                        {item.kategori === 'Beasiswa'
                          ? 'Periode pendaftaran'
                          : 'Tanggal pelaksanaan'}
                        : {tanggal}
                      </p>
                      <h3 className="text-base font-bold text-gray-900 group-hover:text-[#0F294A] leading-snug mt-2 transition-colors duration-200">
                        {item.judul}
                      </h3>
                      <p className="text-xs text-gray-600 leading-relaxed mt-2 flex-1">{ringkasan}</p>
                      <div className="pt-3 mt-4 border-t border-gray-200/80 text-[11px] text-gray-500 space-y-1">
                        <p>
                          <strong className="text-gray-700">Penerbit:</strong> {item.penerbitNama}
                        </p>
                        <p>
                          <strong className="text-gray-700">Tahun akademik:</strong>{' '}
                          {item.tahunAkademik}
                        </p>
                        {item.kategori === 'Kegiatan Ormawa' &&
                          item.waktuMulai &&
                          item.waktuSelesai && (
                            <p>
                              <strong className="text-gray-700">Waktu:</strong> {item.waktuMulai}–
                              {item.waktuSelesai} WITA
                            </p>
                          )}
                        {item.kategori === 'Kegiatan Ormawa' && item.lokasi && (
                          <p className="truncate">
                            <strong className="text-gray-700">Lokasi:</strong> {item.lokasi}
                          </p>
                        )}
                      </div>
                      <Link
                        to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`}
                        className="block text-center mt-4 py-2 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-md text-xs font-bold shadow-sm transition-colors"
                      >
                        Lihat Detail
                      </Link>
                    </div>
                  </article>
                </RevealOnScroll>
              );
            })}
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

export default KegiatanAgenda;