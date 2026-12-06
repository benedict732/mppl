import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPublicAnnouncement } from '../../services/backend/announcementService';
import type { PengumumanItem } from '../../types/pengumuman';

const BATAS_KARAKTER_RINGKAS = 450;

const formatTanggal = (value?: string): string => {
  if (!value) return '-';
  const tanggal = new Date(`${value}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return value;
  return tanggal.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const DetailKegiatan: React.FC = () => {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const [pengumuman, setPengumuman] = useState<PengumumanItem | null>(null);
  const [bacaSelengkapnya, setBacaSelengkapnya] = useState(false);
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

  const muatDetail = useCallback(async () => {
    try { setPengumuman(id ? await getPublicAnnouncement(id) : null); }
    catch (error) { console.error('Gagal memuat detail pengumuman:', error); setPengumuman(null); }
  }, [id]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    void muatDetail();
    setBacaSelengkapnya(false);
    window.addEventListener('storage', muatDetail);
    window.addEventListener('focus', muatDetail);
    return () => {
      window.removeEventListener('storage', muatDetail);
      window.removeEventListener('focus', muatDetail);
    };
  }, [muatDetail]);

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

  const isiTeks = pengumuman?.isi ?? '';
  const perluPotong = isiTeks.length > BATAS_KARAKTER_RINGKAS;
  const teksDitampilkan =
    perluPotong && !bacaSelengkapnya
      ? `${isiTeks.slice(0, BATAS_KARAKTER_RINGKAS)}…`
      : isiTeks;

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

        {pengumuman ? (
          <section className="relative z-10 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  ✦ {pengumuman.kategori}
                </span>
              </div>

              <div className="text-xs text-blue-200/80 font-semibold flex items-center gap-1.5">
                <Link to="/kegiatan-agenda" className="hover:text-white hover:underline">
                  Pengumuman
                </Link>
                <span>/</span>
                <span className="text-white">Detail Informasi</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight max-w-4xl">
                {pengumuman.judul}
              </h1>

              <p className="text-xs sm:text-sm text-blue-100/85">
                Diterbitkan pada{' '}
                <strong className="text-white">
                  {formatTanggal(pengumuman.tanggalPublikasi.slice(0, 10))}
                </strong>{' '}
                oleh <strong className="text-white">{pengumuman.penerbitNama}</strong>
              </p>
            </div>
          </section>
        ) : (
          <div className="h-8 sm:h-12" />
        )}
      </div>

      {!pengumuman ? (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-10 shadow-sm w-full">
            <h1 className="text-xl font-bold text-gray-900">Pengumuman tidak ditemukan</h1>
            <p className="text-sm text-gray-500 mt-2">
              Pengumuman mungkin sudah dihapus atau tidak lagi dipublikasikan.
            </p>
            <Link
              to="/kegiatan-agenda"
              className="inline-block mt-6 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-full text-xs font-bold tracking-wide shadow-sm transition"
            >
              Kembali ke Pengumuman
            </Link>
          </div>
        </main>
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 pb-16 w-full flex-1">
          <Link
            to="/kegiatan-agenda"
            className="inline-flex items-center justify-center mb-7 px-6 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-full text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all duration-200"
          >
            Kembali ke Pengumuman
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {pengumuman.gambarUrl && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <img
                    src={pengumuman.gambarUrl}
                    alt={pengumuman.judul}
                    className="w-full max-h-[460px] object-cover bg-slate-100"
                  />
                </div>
              )}

              <section className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-3">Informasi Lengkap</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                  {teksDitampilkan}
                </p>
                {perluPotong && (
                  <button
                    type="button"
                    onClick={() => setBacaSelengkapnya((prev) => !prev)}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#12365F] hover:text-[#0B1E36] hover:underline cursor-pointer"
                  >
                    {bacaSelengkapnya ? 'Tampilkan Lebih Sedikit' : 'Baca Selengkapnya'}
                  </button>
                )}

                <p className="text-[11px] text-gray-400 mt-8 pt-4 border-t border-gray-100">
                  Terakhir diperbarui: {new Date(pengumuman.diperbaruiPada).toLocaleString('id-ID')}
                </p>
              </section>

              {pengumuman.kategori === 'Beasiswa' && Boolean(pengumuman.persyaratan?.length) && (
                <section className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-3">Persyaratan</h2>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600 leading-relaxed">
                    {pengumuman.persyaratan?.map((syarat, index) => (
                      <li key={`${index}-${syarat}`}>{syarat}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200/80 shadow-sm space-y-5 lg:sticky lg:top-24">
              <h2 className="text-base font-bold text-gray-900">
                {pengumuman.kategori === 'Beasiswa' ? 'Ringkasan Beasiswa' : 'Detail Pelaksanaan'}
              </h2>

              <div className="pt-3 border-t border-gray-100 space-y-4 text-xs">
                {pengumuman.kategori === 'Beasiswa' ? (
                  <>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Nama Beasiswa
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {pengumuman.namaBeasiswa || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Periode Pendaftaran
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {formatTanggal(pengumuman.tanggalMulaiPendaftaran)} –{' '}
                        {formatTanggal(pengumuman.tanggalSelesaiPendaftaran)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Penyelenggara
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {pengumuman.namaOrmawa || pengumuman.penerbitNama}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Tanggal Pelaksanaan
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {formatTanggal(pengumuman.tanggalKegiatan)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Waktu Pelaksanaan
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {pengumuman.waktuMulai || pengumuman.waktuKegiatan || '-'}
                        {pengumuman.waktuSelesai ? `–${pengumuman.waktuSelesai}` : ''} WITA
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Lokasi
                      </span>
                      <span className="font-semibold text-sm text-gray-800 mt-1 block">
                        {pengumuman.lokasi || '-'}
                      </span>
                    </div>
                  </>
                )}

                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                    Tahun Akademik
                  </span>
                  <span className="font-semibold text-sm text-gray-800 mt-1 block">
                    {pengumuman.tahunAkademik}
                  </span>
                </div>

                {pengumuman.kontak && (
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                      Kontak
                    </span>
                    <span className="font-semibold text-sm text-gray-800 mt-1 block break-words">
                      {pengumuman.kontak}
                    </span>
                  </div>
                )}
              </div>

              {pengumuman.tautanInformasi && (
                <a
                  href={pengumuman.tautanInformasi}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center bg-[#0F294A] hover:bg-[#163B6B] active:scale-[0.98] text-white rounded-full py-3 px-5 text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all duration-200"
                >
                  Buka Tautan Informasi
                </a>
              )}
            </aside>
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

export default DetailKegiatan;