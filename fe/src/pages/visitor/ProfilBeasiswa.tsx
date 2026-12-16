import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Gift,
  GraduationCap,
  Wallet,
} from 'lucide-react';
import { listScholarshipProfiles } from '../../services/backend/profileService';
import type { ProfilBeasiswaItem } from '../../types/profil';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';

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

const pecahDaftarBenefit = (benefitText?: string): string[] => {
  if (!benefitText?.trim()) return [];
  return benefitText
    .split(/\r?\n|•|;/)
    .map((item) => item.replace(/^[-*\d.)\s]+/, '').trim())
    .filter(Boolean);
};

const ringkasTeks = (value: string, batas = 110): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

const IKON_BENEFIT = [Wallet, GraduationCap, Award, Gift];

const ProfilBeasiswa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [daftar, setDaftar] = useState<ProfilBeasiswaItem[]>([]);
  useEffect(() => {
    window.scrollTo(0, 0);
    let aktif = true;
    void listScholarshipProfiles()
      .then((data) => {
        if (aktif) setDaftar(data);
      })
      .catch((err) => console.error('Gagal memuat profil beasiswa:', err));
    return () => {
      aktif = false;
    };
  }, [searchParams]);

  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const cariLegacy = (key: string) => {
    const value = key.toLowerCase();
    if (value.includes('kip')) return daftar.find((item) => item.nama.toLowerCase().includes('kip'));
    if (value.includes('vdmi') || value.includes('deventer'))
      return daftar.find((item) => item.nama.toLowerCase().includes('vdmi'));
    if (value.includes('bank indonesia') || value.includes('kebanksentralan'))
      return daftar.find((item) => item.nama.toLowerCase().includes('kebanksentralan'));
    return daftar.find((item) => item.nama.toLowerCase().includes(value));
  };

  // Mendukung UUID Supabase dan tautan lama yang masih memakai ID localStorage.
  const current = id
    ? daftar.find((item) => item.id === id) ?? cariLegacy(id.replace('beasiswa-', ''))
    : (legacyTab ? cariLegacy(legacyTab) : undefined) ?? daftar[0];

  const beasiswaLainnya = daftar
    .filter((item) => item.id !== (current?.id ?? id))
    .slice(0, 3);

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

  const daftarBenefit = pecahDaftarBenefit(current?.benefit);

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
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-16 w-full flex-1 space-y-12">
          <div>
            

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* KOLOM UTAMA (01, 02, 03) */}
              <div className="lg:col-span-8 space-y-5">
                {/* 01. TENTANG BEASISWA */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      01. Tentang Beasiswa
                    </h2>
                  </div>
                  <div className="p-6">
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {current.tentang || 'Informasi belum tersedia.'}
                    </p>
                  </div>
                </section>

                {/* 02. PERSYARATAN UMUM */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <ClipboardList className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      02. Persyaratan Umum
                    </h2>
                  </div>
                  <div className="p-6">
                    {current.persyaratan.length ? (
                      <ul className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-sm text-slate-700 leading-relaxed">
                        {current.persyaratan.map((item, index) => (
                          <li key={index} className="flex items-start gap-3 px-4 py-3 bg-white">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">Informasi persyaratan belum tersedia.</p>
                    )}
                  </div>
                </section>

                {/* 03. BENEFIT BEASISWA */}
                <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                    <Gift className="w-4 h-4 text-[#0F294A] shrink-0" />
                    <h2 className="text-base font-bold text-slate-900">
                      03. Benefit Beasiswa
                    </h2>
                  </div>
                  <div className="p-6">
                    {daftarBenefit.length > 1 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {daftarBenefit.map((benefitItem, index) => {
                          const Ikon = IKON_BENEFIT[index % IKON_BENEFIT.length];
                          const nomor = String(index + 1).padStart(2, '0');
                          return (
                            <div
                              key={`${index}-${benefitItem}`}
                              className="rounded-sm bg-slate-50 border border-slate-200 p-4 flex flex-col justify-between gap-3"
                            >
                              <div className="flex items-center justify-between">
                                <Ikon className="w-4 h-4 text-[#0F294A]" />
                                <span className="text-[11px] font-bold text-slate-400">
                                  Benefit {nomor}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-slate-800 leading-snug">
                                {benefitItem}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : daftarBenefit.length === 1 ? (
                      <div className="rounded-sm bg-slate-50 border border-slate-200 p-4 flex items-start gap-3">
                        <Wallet className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-[11px] font-bold text-slate-400 mb-1">
                            Benefit 01
                          </span>
                          <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                            {daftarBenefit[0]}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">Informasi benefit belum tersedia.</p>
                    )}
                  </div>
                </section>
              </div>

              {/* 04. INFORMASI PENDAFTARAN (SIDEBAR) */}
              <aside className="lg:col-span-4 bg-white rounded-sm border border-slate-200 overflow-hidden lg:sticky lg:top-24">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#0F294A] shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">
                    04. Informasi Pendaftaran
                  </h2>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <span
                      className={`inline-block px-3 py-1 rounded-sm text-xs font-bold ${
                        current.statusPendaftaran === 'Dibuka'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : current.statusPendaftaran === 'Belum Dibuka'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {current.statusPendaftaran}
                    </span>
                  </div>

                  <dl className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-xs">
                    <div className="p-3.5 bg-slate-50/60">
                      <dt className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Program Beasiswa
                      </dt>
                      <dd className="font-bold text-sm text-slate-900 mt-1">{current.nama}</dd>
                    </div>
                    <div className="p-3.5 bg-white">
                      <dt className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Penyelenggara
                      </dt>
                      <dd className="font-semibold text-sm text-slate-800 mt-1">
                        {tampilkanPenyelenggaraBeasiswa(current.nama, current.penyelenggara)}
                      </dd>
                    </div>
                  </dl>

                  <a
                    href={current.tautanResmi}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm py-3 px-5 text-xs font-bold tracking-wide transition-colors"
                  >
                    <span>Kunjungi Situs Resmi</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </aside>
            </div>
          </div>

          {/* BEASISWA LAINNYA (MAKSIMAL 3 TERBARU) */}
          {beasiswaLainnya.length > 0 && (
            <section className="pt-10 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    Beasiswa Lainnya
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Program beasiswa lainnya yang tersedia di Universitas Katolik De La Salle Manado.
                  </p>
                </div>
                <Link
                  to="/beasiswa"
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-sm text-xs font-bold transition-colors"
                >
                  Lihat Semua Beasiswa
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {beasiswaLainnya.map((item) => (
                  <article
                    key={item.id}
                    className="group bg-white rounded-sm border border-slate-200 hover:border-slate-400 p-5 flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
                            item.statusPendaftaran === 'Dibuka'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.statusPendaftaran === 'Belum Dibuka'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {item.statusPendaftaran}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F294A] leading-snug transition-colors">
                        {item.nama}
                      </h3>

                      <p className="text-xs text-slate-500 mt-1">
                        Penyelenggara:{' '}
                        <span className="font-semibold text-slate-700">
                          {tampilkanPenyelenggaraBeasiswa(item.nama, item.penyelenggara)}
                        </span>
                      </p>

                      <p className="text-xs text-slate-600 leading-relaxed mt-3">
                        {item.tentang
                          ? ringkasTeks(item.tentang)
                          : 'Informasi deskripsi beasiswa belum tersedia.'}
                      </p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100">
                      <Link
                        to={`/beasiswa/detail?id=${encodeURIComponent(item.id)}`}
                        className="block text-center py-2 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm text-xs font-bold transition-colors"
                      >
                        Lihat Profil Beasiswa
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
            <h1 className="font-bold text-xl text-slate-900">Profil beasiswa tidak ditemukan</h1>
            <p className="text-sm text-slate-500 mt-2">
              Silakan kembali ke daftar program beasiswa.
            </p>
            <Link
              to="/beasiswa"
              className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm font-bold text-xs tracking-wide transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Daftar Beasiswa</span>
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

export default ProfilBeasiswa;