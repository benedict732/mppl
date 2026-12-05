import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilPengumumanPublik } from '../../utils/pengumumanStorage';
import type { KategoriPengumuman, PengumumanItem } from '../../types/pengumuman';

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

  const muatPengumuman = useCallback(() => {
    setDaftarPengumuman(ambilPengumumanPublik());
  }, []);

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
    muatPengumuman();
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

  const daftarSorotan = daftarPengumuman.slice(0, 5);
  const itemSorotan = daftarSorotan[indeksSorotan];

  const daftarTerfilter = daftarPengumuman.filter(
    (item) => filter === 'Semua' || item.kategori === filter
  );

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
              className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition"
            >
              Ormawa
            </Link>
            <Link
              to="/kegiatan-agenda"
              className="px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition"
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
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
          >
            Ormawa
          </Link>
          <Link
            to="/kegiatan-agenda"
            className="px-3.5 py-1.5 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition whitespace-nowrap"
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
                ✦ PUBLIKASI KAMPUS
              </span>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                Pengumuman &amp; Kegiatan
              </h1>
              <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed max-w-2xl">
                Informasi beasiswa dan kegiatan organisasi kemahasiswaan yang telah dipublikasikan oleh
                Biro maupun Ormawa.
              </p>
            </div>

            <div
              className={`w-full lg:w-96 shrink-0 bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6 text-white shadow-[0_25px_60px_-15px_rgba(11,30,54,0.6)] space-y-4 transition-all duration-700 ease-out transform ${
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
                      className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white hover:text-[#0B1E36] text-xs font-bold transition"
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
                      className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white hover:text-[#0B1E36] text-xs font-bold transition"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>

              {itemSorotan ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`px-2.5 py-0.5 rounded-md font-bold uppercase tracking-wider shrink-0 ${
                        itemSorotan.kategori === 'Beasiswa'
                          ? 'bg-amber-400 text-[#0B1E36]'
                          : 'bg-white/15 text-white border border-white/15'
                      }`}
                    >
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
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                    <span className="text-xs text-blue-200/80 truncate">
                      {itemSorotan.kategori === 'Kegiatan Ormawa'
                        ? formatTanggal(itemSorotan.tanggalKegiatan)
                        : formatTanggal(itemSorotan.tanggalSelesaiPendaftaran)}
                    </span>
                    <Link
                      to={`/kegiatan-agenda/detail?id=${encodeURIComponent(itemSorotan.id)}`}
                      className="shrink-0 px-3.5 py-1.5 bg-white text-[#0B1E36] hover:bg-blue-50 rounded-xl text-xs font-bold shadow-xs transition"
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
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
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
              className="w-full sm:w-auto bg-white border border-slate-200 text-gray-800 text-xs font-semibold rounded-xl px-3.5 py-2 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
            >
              <option value="Semua">Semua Kategori</option>
              <option value="Beasiswa">Beasiswa</option>
              <option value="Kegiatan Ormawa">Kegiatan Ormawa</option>
            </select>
          </div>
        </div>

        {daftarTerfilter.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center shadow-sm">
            <h3 className="text-base font-bold text-gray-800">Belum ada pengumuman</h3>
            <p className="text-xs text-gray-500 mt-2">
              Pengumuman pada kategori ini akan muncul setelah diterbitkan oleh pengelola.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarTerfilter.map((item) => {
              const tanggal =
                item.kategori === 'Kegiatan Ormawa'
                  ? formatTanggal(item.tanggalKegiatan)
                  : `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(
                      item.tanggalSelesaiPendaftaran
                    )}`;
              const ringkasan = item.isi.length > 150 ? `${item.isi.slice(0, 150)}…` : item.isi;
              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-lg hover:border-[#0F294A]/30 hover:-translate-y-1 transition-all duration-300 flex flex-col"
                >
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
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm ${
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
                    <h3 className="text-base font-bold text-gray-900 leading-snug mt-2">
                      {item.judul}
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed mt-2 flex-1">{ringkasan}</p>
                    <div className="pt-3 mt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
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
                      className="block text-center mt-4 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-xl text-xs font-bold shadow-sm transition"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </article>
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