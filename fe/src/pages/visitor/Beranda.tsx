import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPublicAnnouncements } from '../../services/backend/announcementService';
import type { PengumumanItem } from '../../types/pengumuman';

const formatTanggal = (value?: string): string => {
  if (!value) return 'Tanggal belum tersedia';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

const ringkas = (value: string, batas = 145): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

const KartuPengumuman: React.FC<{ item: PengumumanItem }> = ({ item }) => {
  const tanggal = item.kategori === 'Beasiswa'
    ? `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(item.tanggalSelesaiPendaftaran)}`
    : formatTanggal(item.tanggalKegiatan);
  return (
    <article className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-lg hover:border-[#0F294A]/30 hover:-translate-y-1 transition-all duration-300 flex flex-col">
      <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
        {item.gambarUrl ? (
          <img src={item.gambarUrl} alt={item.judul} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
            Gambar belum tersedia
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
          {item.kategori === 'Beasiswa' ? 'Periode pendaftaran' : 'Tanggal kegiatan'}: {tanggal}
        </p>
        <h3 className="text-base font-bold text-gray-900 leading-snug mt-2">{item.judul}</h3>
        <p className="text-xs text-gray-600 leading-relaxed mt-2 flex-1">{ringkas(item.isi)}</p>
        <div className="pt-3 mt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
          <p><strong className="text-gray-700">Penerbit:</strong> {item.penerbitNama}</p>
          <p><strong className="text-gray-700">Tahun akademik:</strong> {item.tahunAkademik}</p>
        </div>
        <Link
          to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`}
          className="block text-center mt-4 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-xl text-xs font-bold shadow-sm transition"
        >
          Baca Selengkapnya
        </Link>
      </div>
    </article>
  );
};

export const Beranda: React.FC = () => {
  const [pengumuman, setPengumuman] = useState<PengumumanItem[]>([]);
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

  const muatPengumuman = useCallback(async () => {
    try { setPengumuman(await listPublicAnnouncements()); }
    catch (error) { console.error('Gagal memuat pengumuman beranda:', error); }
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
    void muatPengumuman();
    window.addEventListener('storage', muatPengumuman);
    window.addEventListener('focus', muatPengumuman);
    return () => {
      window.removeEventListener('storage', muatPengumuman);
      window.removeEventListener('focus', muatPengumuman);
    };
  }, [muatPengumuman]);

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

  const beasiswaTerbaru = useMemo(() => pengumuman.filter((item) => item.kategori === 'Beasiswa').slice(0, 3), [pengumuman]);
  const semuaKegiatan = useMemo(() => pengumuman.filter((item) => item.kategori === 'Kegiatan Ormawa'), [pengumuman]);
  const kegiatanTerbaru = semuaKegiatan.slice(0, 3);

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
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-xl border border-transparent hover:border-white/20 hover:bg-white/10 transition min-w-0">
            <img src="/logo.jpg" alt="Logo Kampus" className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm shrink-0" />
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] text-blue-200 font-bold uppercase tracking-wider block truncate">UNIVERSITAS KATOLIK DE LA SALLE MANADO</span>
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight block truncate">PORTAL KEMAHASISWAAN</span>
            </div>
          </Link>
          <nav className="hidden lg:flex items-center gap-2 text-xs font-semibold shrink-0">
            <Link to="/" className="px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition">Beranda</Link>
            <Link to="/beasiswa" className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition">Beasiswa</Link>
            <Link to="/ormawa" className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition">Ormawa</Link>
            <Link to="/kegiatan-agenda" className="px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition">Pengumuman</Link>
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
          <Link to="/" className="px-3.5 py-1.5 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition whitespace-nowrap">Beranda</Link>
          <Link to="/beasiswa" className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap">Beasiswa</Link>
          <Link to="/ormawa" className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap">Ormawa</Link>
          <Link to="/kegiatan-agenda" className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap">Pengumuman</Link>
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
              <span className="inline-block px-3.5 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-xs font-extrabold uppercase tracking-wider">✦ PORTAL KEMAHASISWAAN &amp; LAYANAN INFORMASI</span>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">Kembangkan Potensimu Lewat Beasiswa &amp; Organisasi Mahasiswa</h1>
              <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed max-w-xl">Satu portal terpadu untuk menemukan informasi beasiswa, mengenal organisasi kemahasiswaan kampus, serta mengikuti pengumuman dan kegiatan terbaru.</p>
            </div>
            <div
              className={`w-full lg:w-96 shrink-0 bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6 text-white shadow-[0_25px_60px_-15px_rgba(11,30,54,0.6)] space-y-4 transition-all duration-700 ease-out transform ${
                cardEntered ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'
              }`}
            >
              <div className="flex items-center gap-3">
                <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-10 h-10 object-contain rounded-xl bg-white p-1 shadow shrink-0" />
                <div>
                  <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block">KEMAHASISWAAN</span>
                  <h3 className="text-sm font-bold">SI-BEO Terpadu</h3>
                </div>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">Pusat informasi beasiswa dan publikasi kegiatan organisasi kemahasiswaan yang telah diterbitkan secara resmi.</p>
              <div className="pt-3 border-t border-white/10 flex justify-between gap-2 text-xs">
                <div><span className="block font-bold text-white text-base">2</span><span className="text-[11px] sm:text-[12px] text-blue-200/75">Kategori informasi</span></div>
                <div><span className="block font-bold text-white text-base">3</span><span className="text-[11px] sm:text-[12px] text-blue-200/75">Lembaga aktif</span></div>
                <div><span className="block font-bold text-white text-base">Publik</span><span className="text-[11px] sm:text-[12px] text-blue-200/75">Akses informasi</span></div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 w-full">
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
        {beasiswaTerbaru.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {beasiswaTerbaru.map((item) => <KartuPengumuman key={item.id} item={item} />)}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500">
            Belum ada pengumuman Beasiswa yang dipublikasikan.
          </div>
        )}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-16 w-full border-t-2 border-slate-300/90">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-7">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Kegiatan Ormawa</h2>
            <p className="text-xs text-gray-500 mt-1">Tiga pengumuman kegiatan Ormawa terbaru yang telah dipublikasikan.</p>
          </div>
          <Link
            to="/kegiatan-agenda?kategori=Kegiatan%20Ormawa"
            className="px-4 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            Lihat Semua
          </Link>
        </div>
        {kegiatanTerbaru.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {kegiatanTerbaru.map((item) => <KartuPengumuman key={item.id} item={item} />)}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-500">
            Belum ada pengumuman Kegiatan Ormawa yang dipublikasikan.
          </div>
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
                <Link
                  to="/tentang-kami"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-[#0F294A] hover:text-[#12365F] transition"
                >
                  <span>Tentang Kami</span>
                  <span aria-hidden="true">→</span>
                </Link>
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="break-words">Email: <span className="text-[#12365F] font-semibold">[tempatkan email resmi]</span></span>
                </p>
                <p className="flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <span className="break-words">Telepon: <span className="text-[#12365F] font-semibold">[tempatkan nomor resmi]</span></span>
                </p>
                <p className="flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="break-words">Lokasi: <span className="text-[#12365F] font-semibold">[tempatkan alamat resmi]</span></span>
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
                  href="#"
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
                  href="#"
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
                  href="#"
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