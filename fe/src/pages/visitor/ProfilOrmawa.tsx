import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Compass,
  ExternalLink,
  Globe,
  Mail,
  Phone,
  Users,
} from 'lucide-react';
import { listOrganizationProfiles } from '../../services/backend/profileService';
import type { ProfilOrmawaItem } from '../../types/profil';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';

const ringkasTeks = (value: string, batas = 110): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

const ProfilOrmawa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [daftar, setDaftar] = useState<ProfilOrmawaItem[]>([]);
  useEffect(() => {
    window.scrollTo(0, 0);
    let aktif = true;
    void listOrganizationProfiles()
      .then((data) => {
        if (aktif) setDaftar(data);
      })
      .catch((err) => console.error('Gagal memuat profil Ormawa:', err));
    return () => {
      aktif = false;
    };
  }, [searchParams]);
  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const legacyRole = legacyTab?.toLowerCase().includes('bem')
    ? 'bem'
    : legacyTab?.toLowerCase().includes('bpm')
      ? 'bpm'
      : legacyTab?.toLowerCase().includes('mpm')
        ? 'mpm'
        : legacyTab?.toLowerCase().includes('ukm')
          ? 'ukm'
          : undefined;

  // ID yang tidak valid harus menghasilkan keadaan tidak ditemukan, bukan profil Ormawa lain.
  const normalizedId = id?.trim().toLowerCase();
  const legacyIdRole =
    normalizedId === 'bem' || normalizedId === 'ormawa-bem'
      ? 'bem'
      : normalizedId === 'bpm' || normalizedId === 'ormawa-bpm'
        ? 'bpm'
        : normalizedId === 'mpm' || normalizedId === 'ormawa-mpm'
          ? 'mpm'
          : normalizedId === 'ukm' || normalizedId === 'ormawa-ukm'
            ? 'ukm'
            : undefined;
  const current = id
    ? daftar.find((item) => item.id === id) ??
      (legacyIdRole
        ? daftar.find((item) => item.pemilikRole === legacyIdRole)
        : undefined)
    : (legacyRole
        ? daftar.find((item) => item.pemilikRole === legacyRole)
        : undefined) ?? daftar[0];

  const ormawaLainnya = daftar
    .filter((item) => item.id !== (current?.id ?? id))
    .slice(0, 3);

  const struktur = current?.struktur;
  const jabatan = [
    { label: 'Ketua', nama: struktur?.ketua },
    { label: 'Wakil Ketua', nama: struktur?.wakilKetua },
    { label: 'Sekretaris', nama: struktur?.sekretaris },
    { label: 'Bendahara', nama: struktur?.bendahara },
  ];

  const [isCursorInside, setIsCursorInside] = useState(false);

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
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 overflow-x-hidden">
      <VisitorHeader />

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
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0.1) 55%, transparent 75%)',
            }}
          />
          <div
            ref={glowMainRef}
            className="absolute top-0 left-0 w-[80px] h-[80px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
            style={{
              opacity: isCursorInside ? 1 : 0,
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.15) 50%, transparent 75%)',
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
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-16 w-full flex-1 space-y-12">
          <div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* KOLOM UTAMA (01, 02, 03) */}
              <div className="lg:col-span-8 space-y-5">
                {/* 01. TENTANG ORGANISASI */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      01. Tentang Organisasi
                    </h2>
                  </div>
                  <div className="p-6">
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {current.deskripsi || 'Deskripsi organisasi belum tersedia.'}
                    </p>
                  </div>
                </section>

                {/* 02. VISI & MISI */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <Compass className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      02. Visi &amp; Misi
                    </h2>
                  </div>
                  <div className="p-6 space-y-5">
                    <div>
                      <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">
                        Visi
                      </h3>
                      <div className="rounded-sm bg-slate-50 border border-slate-200 p-4">
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {current.visi || 'Visi belum tersedia.'}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">
                        Misi
                      </h3>
                      {current.misi.length ? (
                        <ol className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-sm text-slate-700 leading-relaxed">
                          {current.misi.map((misi, index) => (
                            <li
                              key={index}
                              className="flex items-start gap-3 px-4 py-3 bg-white"
                            >
                              <span className="w-5 h-5 rounded-full bg-[#0F294A] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {index + 1}
                              </span>
                              <span>{misi}</span>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-sm text-slate-500">Misi belum tersedia.</p>
                      )}
                    </div>
                  </div>
                </section>

                {/* 03. STRUKTUR ORGANISASI */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      03. Struktur Organisasi
                    </h2>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {jabatan.map((item, index) => (
                        <div
                          key={item.label}
                          className="rounded-sm bg-slate-50 border border-slate-200 p-4 flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] uppercase font-bold text-[#0F294A] tracking-wider">
                              {item.label}
                            </span>
                            <span className="text-[11px] font-bold text-slate-400">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                          </div>
                          <span className="text-sm font-semibold text-slate-800">
                            {item.nama || 'Belum diisi'}
                          </span>
                        </div>
                      ))}
                    </div>

                    {struktur?.koordinator?.length ? (
                      <div className="mt-5 pt-5 border-t border-slate-200">
                        <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-3">
                          Koordinator
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {struktur.koordinator.map((nama, index) => (
                            <div
                              key={index}
                              className="rounded-sm bg-slate-50 border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700"
                            >
                              {nama || `Koordinator ${index + 1}`}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </section>
              </div>

              {/* 04. KONTAK ORGANISASI (SIDEBAR) */}
              <aside className="lg:col-span-4 bg-white rounded-sm border border-slate-200 overflow-hidden lg:sticky lg:top-24">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#0F294A] shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">
                    04. Kontak Organisasi
                  </h2>
                </div>

                <div className="p-6 space-y-4">
                  <dl className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-xs">
                    <div className="p-3.5 bg-slate-50/60">
                      <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        <Mail className="w-3 h-3 text-[#0F294A]" />
                        <span>Email</span>
                      </dt>
                      <dd className="font-semibold text-sm text-slate-800 mt-1 break-all">
                        {current.email || 'Belum tersedia'}
                      </dd>
                    </div>

                    <div className="p-3.5 bg-white">
                      <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        <Phone className="w-3 h-3 text-[#0F294A]" />
                        <span>Nomor Kontak</span>
                      </dt>
                      <dd className="font-semibold text-sm text-slate-800 mt-1">
                        {current.nomorKontak || 'Belum tersedia'}
                      </dd>
                    </div>

                    <div className="p-3.5 bg-slate-50/60">
                      <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        <Globe className="w-3 h-3 text-[#0F294A]" />
                        <span>Media Sosial</span>
                      </dt>
                      <dd className="mt-1.5">
                        {current.mediaSosial.length ? (
                          <ul className="space-y-2">
                            {current.mediaSosial.map((url, index) => (
                              <li key={index}>
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F294A] hover:text-[#163B6B] break-all hover:underline"
                                >
                                  <span>{url}</span>
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-sm text-slate-500">Belum tersedia</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </aside>
            </div>
          </div>

          {/* ORMAWA LAINNYA (MAKSIMAL 3 TERBARU) */}
          {ormawaLainnya.length > 0 && (
            <section className="pt-10 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    Ormawa Lainnya
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Organisasi kemahasiswaan lainnya di Universitas Katolik De La Salle Manado.
                  </p>
                </div>
                <Link
                  to="/ormawa"
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-sm text-xs font-bold transition-colors"
                >
                  Lihat Semua Ormawa
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {ormawaLainnya.map((item) => (
                  <article
                    key={item.id}
                    className="group bg-white rounded-sm border border-slate-200 hover:border-slate-400 p-5 flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                          {item.pemilikRole.toUpperCase()}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F294A] leading-snug transition-colors">
                        {item.nama}
                      </h3>

                      <p className="text-xs text-slate-600 leading-relaxed mt-3">
                        {item.deskripsi
                          ? ringkasTeks(item.deskripsi)
                          : 'Deskripsi organisasi belum tersedia.'}
                      </p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100">
                      <Link
                        to={`/ormawa/profil?id=${encodeURIComponent(item.id)}`}
                        className="block text-center py-2 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm text-xs font-bold transition-colors"
                      >
                        Lihat Profil Ormawa
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </main>
      ) : (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-sm border border-slate-200 p-8 sm:p-10 w-full">
            <h1 className="font-bold text-xl text-slate-900">Profil organisasi tidak ditemukan</h1>
            <Link
              to="/ormawa"
              className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm font-bold text-xs tracking-wide transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Daftar Ormawa</span>
            </Link>
          </div>
        </main>
      )}

      <footer className="mt-auto bg-[#0B1E36] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-center items-center text-center text-xs">
          <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default ProfilOrmawa;