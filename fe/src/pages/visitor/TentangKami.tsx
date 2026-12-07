import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  Code2,
  Database,
  FileCheck2,
  GraduationCap,
  Layers,
  Sparkles,
  Users,
} from 'lucide-react';

interface PeranBadge {
  label: string;
  ikon: React.ElementType;
}

interface AnggotaPengembang {
  nama: string;
  nim: string;
  foto: string;
  badges: PeranBadge[];
  deskripsi: string;
  techStack: string;
}

const TIM_PENGEMBANG: AnggotaPengembang[] = [
  {
    nama: 'Erick Karuna Putra Sugianto',
    nim: '24013007',
    foto: '/pengembang/Erick.jpeg',
    badges: [
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Membangun antarmuka portal kemahasiswaan yang responsif menggunakan React, TypeScript, dan Tailwind CSS serta mendukung pengembangan layanan backend.',
    techStack: 'React · TypeScript · Tailwind · Supabase',
  },
  {
    nama: 'Rafael Benedictus Siby',
    nim: '24013006',
    foto: '/pengembang/Rafael.jpeg',
    badges: [
      { label: 'Project Manager', ikon: Briefcase },
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Mengkoordinasikan alur pengembangan sistem, merancang antarmuka pengguna, serta mengintegrasikan logika aplikasi dan basis data.',
    techStack: 'System Architecture · React · TypeScript · Supabase',
  },
  {
    nama: 'Aristo Theodore Lukas',
    nim: '24013008',
    foto: '/pengembang/Aristo.jpeg',
    badges: [
      { label: 'Data Analyst', ikon: BarChart3 },
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Menganalisis kebutuhan struktur data beasiswa dan organisasi mahasiswa sekaligus mengembangkan fitur frontend dan backend.',
    techStack: 'Data Modeling · React · TypeScript · Supabase',
  },
];

const ANGGOTA_TIM_PENDUKUNG = [
  {
    nama: 'Maltrian Juaninho Rondonuwu',
    nim: '24013067',
  },
  {
    nama: 'Brain Vincentius Yanly Martinu',
    nim: '23013048',
  },
];

const PILAR_SISTEM = [
  {
    ikon: GraduationCap,
    judul: 'Sentralisasi Beasiswa',
    keterangan:
      'Menyatukan publikasi informasi beasiswa, pendataan calon penerima, serta rekapitulasi penerima aktif per periode akademik dalam satu portal.',
  },
  {
    ikon: Users,
    judul: 'Tata Kelola ORMAWA',
    keterangan:
      'Memfasilitasi pendataan profil organisasi kemahasiswaan, struktur kepengurusan, serta publikasi agenda dan kegiatan resmi kampus.',
  },
  {
    ikon: FileCheck2,
    judul: 'Efisiensi Biro Kemahasiswaan',
    keterangan:
      'Menyederhanakan alur pengajuan proposal dan laporan kegiatan ORMAWA sekaligus memisahkan akses publik mahasiswa/dosen dengan akun pengelola.',
  },
];

export const TentangKami: React.FC = () => {
  const [entered, setEntered] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    const timer = requestAnimationFrame(() => setEntered(true));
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

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-gray-800 overflow-x-hidden">
      {/* HEADER FIXED & MENGIKUTI SAAT SCROLL */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 border-b transition-all duration-300 ${
          isScrolled
            ? 'bg-[#0B1E36]/90 backdrop-blur-xl border-white/15 shadow-[0_8px_32px_rgba(11,30,54,0.35)]'
            : 'bg-[#0B1E36] border-white/10 shadow-sm'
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
            className="px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition whitespace-nowrap"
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

      {/* KONTEN UTAMA */}
      <main className="relative flex-1 bg-white pt-40 lg:pt-32 pb-14 sm:pb-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Garis Grid Halus di Latar Belakang */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.34]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #CBD5E1 1px, transparent 1px), linear-gradient(to bottom, #CBD5E1 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 max-w-5xl w-full mx-auto space-y-16">
          {/* BAGIAN 1: TIM PENGEMBANG */}
          <section>
            <div
              className={`text-center max-w-xl mx-auto mb-11 transition-all duration-700 ease-out ${
                entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/90 border border-slate-300/90 text-[#0F294A] text-[10px] font-extrabold uppercase tracking-widest shadow-2xs">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Tim Pengembang SI-BEO</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B1E36] mt-3">
                Tentang Kami
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 mt-1.5 font-medium">
                Program Studi Teknik Informatika · Universitas Katolik De La Salle Manado
              </p>
            </div>

            {/* Wrapper dengan Aksen Geometris di Belakang agar Glassmorphism Terbias Nyata */}
            <div className="relative">
              <div className="pointer-events-none hidden md:block absolute -inset-x-4 top-1/2 -translate-y-1/2 h-44 -skew-y-2 rounded-3xl bg-linear-to-r from-[#0B1E36]/[0.06] via-[#1B5299]/[0.09] to-amber-400/[0.14] border border-slate-300/80" />
              <div className="pointer-events-none hidden md:block absolute -top-5 left-10 w-24 h-24 rounded-2xl rotate-12 border border-blue-300/80 bg-blue-50/75" />
              <div className="pointer-events-none hidden md:block absolute -bottom-5 right-10 w-24 h-24 rounded-full border border-amber-300/80 bg-amber-50/80" />

              {/* 3 Kartu Glassmorphism Pengembang */}
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7">
                {TIM_PENGEMBANG.map((anggota, index) => (
                  <article
                    key={anggota.nim}
                    style={{ transitionDelay: `${index * 130}ms` }}
                    className={`group relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white shadow-[0_20px_50px_-14px_rgba(11,30,54,0.16),0_4px_16px_-4px_rgba(11,30,54,0.08)] hover:border-[#1B5299]/60 hover:shadow-[0_28px_60px_-12px_rgba(11,30,54,0.22)] hover:-translate-y-1.5 transition-all duration-500 ease-out flex flex-col ${
                      entered
                        ? 'opacity-100 translate-y-0 scale-100'
                        : 'opacity-0 translate-y-7 scale-[0.96]'
                    }`}
                  >
                    {/* Garis Aksen Gradien Navy–Emas di Tepi Atas */}
                    <div className="h-1.5 w-full bg-linear-to-r from-[#0B1E36] via-[#1B5299] to-amber-400 shrink-0" />

                    {/* Header Aksen Lembut */}
                    <div className="h-20 w-full bg-linear-to-br from-[#0B1E36]/[0.07] via-[#1B5299]/[0.06] to-amber-400/[0.12] border-b border-slate-300/75 shrink-0" />

                    {/* Isi Kartu */}
                    <div className="px-6 pb-5 flex-1 flex flex-col items-center text-center">
                      {/* Bingkai Foto Glassmorphism Overlapping */}
                      <div className="-mt-11 relative p-1.5 rounded-2xl bg-white/95 backdrop-blur-md border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white shadow-[0_12px_28px_-6px_rgba(11,30,54,0.20)] group-hover:border-[#1B5299]/50 transition-colors duration-300">
                        <div className="w-28 h-36 overflow-hidden rounded-xl bg-slate-100">
                          <img
                            src={anggota.foto}
                            alt={anggota.nama}
                            className="w-full h-full object-cover object-top scale-[1.06] group-hover:scale-[1.12] transition-transform duration-500"
                          />
                        </div>
                      </div>

                      {/* Nama & NIM */}
                      <h2 className="mt-4 text-sm sm:text-[15px] font-extrabold text-[#0B1E36] leading-snug">
                        {anggota.nama}
                      </h2>
                      <span className="mt-1 inline-block px-2.5 py-0.5 rounded-md bg-blue-50/95 border border-blue-200/80 text-[11px] font-mono font-bold text-[#1B5299]">
                        NIM {anggota.nim}
                      </span>

                      {/* Badge Peran dengan Ikon */}
                      <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                        {anggota.badges.map((badge) => {
                          const IkonPeran = badge.ikon;
                          return (
                            <span
                              key={badge.label}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0F294A]/[0.06] border border-[#0F294A]/15 text-[#0F294A]"
                            >
                              <IkonPeran className="w-2.5 h-2.5 text-[#1B5299]" />
                              <span>{badge.label}</span>
                            </span>
                          );
                        })}
                      </div>

                      {/* Garis Pemisah */}
                      <div className="w-10 h-0.5 rounded-full bg-linear-to-r from-[#0F294A]/25 via-amber-400/75 to-[#0F294A]/25 my-3.5" />

                      {/* Deskripsi Kontribusi */}
                      <p className="text-xs text-gray-600 leading-relaxed flex-1">
                        {anggota.deskripsi}
                      </p>

                      {/* Baris Tech Stack */}
                      <div className="w-full mt-4 pt-3 border-t border-slate-200/90 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-500">
                        <Layers className="w-3 h-3 text-[#1B5299] shrink-0" />
                        <span>{anggota.techStack}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Daftar Anggota Tim Lainnya (Border Luar Diam, Efek Hanya pada Border Dalam) */}
            <div className="relative z-10 mt-7 flex flex-col items-center">
              <div
                style={{ transitionDelay: '420ms' }}
                className={`w-full max-w-2xl rounded-2xl bg-white/80 backdrop-blur-xl border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white px-5 py-4 shadow-[0_12px_32px_-12px_rgba(11,30,54,0.12)] transition-opacity duration-700 ease-out ${
                  entered ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 text-center mb-3">
                  Anggota Tim Lainnya
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ANGGOTA_TIM_PENDUKUNG.map((anggota) => (
                    <div
                      key={anggota.nim}
                      className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50/90 hover:bg-white border border-slate-200/90 hover:border-[#1B5299]/60 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-300"
                    >
                      <span className="text-xs font-bold text-[#0B1E36] truncate">
                        {anggota.nama}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-50/95 border border-blue-200/80 text-[10px] font-mono font-bold text-[#1B5299] shrink-0">
                        {anggota.nim}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* PEMBATAS HALUS */}
          <div className="flex items-center justify-center gap-3.5 py-1">
            <div className="h-[2px] flex-1 rounded-full bg-linear-to-r from-transparent via-[#1B5299]/35 to-[#0B1E36]/75" />
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 border border-slate-300 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1B5299]" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-3 ring-amber-400/30" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1B5299]" />
            </div>
            <div className="h-[2px] flex-1 rounded-full bg-linear-to-l from-transparent via-[#1B5299]/35 to-[#0B1E36]/75" />
          </div>

          {/* BAGIAN 2: LATAR BELAKANG APLIKASI (SPLIT KIRI–KANAN) */}
          <section
            className={`rounded-3xl bg-white/85 backdrop-blur-xl border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white p-6 sm:p-8 lg:p-10 shadow-[0_18px_46px_-14px_rgba(11,30,54,0.14),0_4px_14px_-4px_rgba(11,30,54,0.06)] transition-all duration-700 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Sisi Kiri: Narasi Latar Belakang SI-BEO */}
              <div className="lg:col-span-5 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F294A]/[0.06] border border-[#0F294A]/15 text-[#0F294A] text-[10px] font-extrabold uppercase tracking-widest">
                  <span>Tentang Aplikasi</span>
                </span>

                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0B1E36] leading-snug">
                  Latar Belakang SI-BEO
                </h2>

                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  <strong className="font-bold text-[#0B1E36]">
                    Sistem Informasi Beasiswa &amp; Ormawa (SI-BEO)
                  </strong>{' '}
                  dikembangkan untuk menjawab kebutuhan digitalisasi layanan informasi dan
                  administrasi di{' '}
                  <strong className="font-semibold text-gray-800">
                    Biro Kemahasiswaan Universitas Katolik De La Salle Manado
                  </strong>
                  .
                </p>

                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Sebelumnya, penyebaran informasi beasiswa, profil organisasi kemahasiswaan
                  (ORMAWA), serta pengelolaan berkas kegiatan masih tersebar sehingga membutuhkan
                  satu portal terpadu yang mudah diakses oleh mahasiswa, dosen, pengurus ORMAWA,
                  maupun pihak biro.
                </p>

                <div className="pt-2 flex items-center gap-3">
                  <img
                    src="/logo sibeo.jpeg"
                    alt="Logo SI-BEO"
                    className="w-10 h-10 object-contain rounded-xl bg-white p-1 border border-slate-200 shadow-xs shrink-0"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#0B1E36]">SI-BEO Terpadu</p>
                    <p className="text-[11px] text-gray-500">
                      Biro Kemahasiswaan · UKDLSM
                    </p>
                  </div>
                </div>
              </div>

              {/* Sisi Kanan: 3 Pilar Utama Tersusun Vertikal */}
              <div className="lg:col-span-7 space-y-3.5">
                {PILAR_SISTEM.map((pilar) => {
                  const Ikon = pilar.ikon;
                  return (
                    <div
                      key={pilar.judul}
                      className="group rounded-2xl bg-slate-50/90 hover:bg-white border-[1.5px] border-slate-200/95 hover:border-[#1B5299]/45 p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all duration-300 flex items-start gap-4"
                    >
                      <div className="w-10 h-10 rounded-xl bg-linear-to-br from-[#0B1E36] to-[#1B5299] text-white flex items-center justify-center shadow-sm shrink-0 mt-0.5 group-hover:scale-105 transition-transform duration-300">
                        <Ikon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#0B1E36]">{pilar.judul}</h3>
                        <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                          {pilar.keterangan}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="mt-auto bg-linear-to-r from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-center text-xs">
          <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default TentangKami;