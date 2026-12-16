import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Code2,
  Database,
  FileCheck2,
  FileText,
  GraduationCap,
  Layers,
  Megaphone,
  PenTool,
  Rocket,
  Search,
  Users,
} from 'lucide-react';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';

interface PeranBadge {
  label: string;
  ikon: React.ElementType;
}

interface AnggotaPengembang {
  nama: string;
  nim: string;
  foto: string;
  instagramUrl: string;
  instagramHandle: string;
  badges: PeranBadge[];
  deskripsi: string;
  techStack: string;
}

const TIM_PENGEMBANG: AnggotaPengembang[] = [
  {
    nama: 'Rafael Benedictus Siby',
    nim: '24013006',
    foto: '/pengembang/Rafael.jpeg',
    instagramUrl: 'https://www.instagram.com/rafaelsiby_/',
    instagramHandle: '@rafaelsiby_',
    badges: [
      { label: 'Project Manager', ikon: Briefcase },
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Menjembatani kebutuhan bisnis dan teknis, memimpin koordinasi tim frontend dan backend, serta memastikan arsitektur dan pengembangan sistem berjalan selaras dengan kebutuhan pengguna dan tujuan proyek.',
    techStack: 'System Architecture · React · TypeScript · Supabase',
  },
  {
    nama: 'Aristo Theodore Lukas',
    nim: '24013008',
    foto: '/pengembang/Aristo.jpeg',
    instagramUrl: 'https://www.instagram.com/aristolukas00123/',
    instagramHandle: '@aristolukas00123',
    badges: [
      { label: 'Data Analyst', ikon: BarChart3 },
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Menganalisis dan mengelola kebutuhan data beasiswa serta organisasi mahasiswa sekaligus mengembangkan fitur frontend dan backend untuk mendukung pengelolaan informasi yang terintegrasi dan akurat.',
    techStack: 'Data Modeling · React · TypeScript · Supabase',
  },
  {
    nama: 'Erick Karuna Putra Sugianto',
    nim: '24013007',
    foto: '/pengembang/Erick.jpeg',
    instagramUrl: 'https://www.instagram.com/ericksugianto__/',
    instagramHandle: '@ericksugianto__',
    badges: [
      { label: 'Frontend', ikon: Code2 },
      { label: 'Backend', ikon: Database },
    ],
    deskripsi:
      'Mengembangkan antarmuka portal kemahasiswaan yang responsif dan intuitif menggunakan React, TypeScript, dan Tailwind CSS, serta mengintegrasikan layanan backend untuk memastikan fungsionalitas aplikasi berjalan optimal.',
    techStack: 'React · TypeScript · Tailwind · Supabase',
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
    judul: 'Tata Kelola Ormawa',
    keterangan:
      'Memfasilitasi pendataan profil organisasi kemahasiswaan, struktur kepengurusan, serta publikasi agenda dan kegiatan resmi kampus.',
  },
  {
    ikon: Megaphone,
    judul: 'Publikasi Pengumuman',
    keterangan:
      'Menyajikan pengumuman resmi pendaftaran beasiswa serta jadwal dan detail kegiatan Ormawa secara terstruktur agar mudah dipantau mahasiswa dan dosen.',
  },
  {
    ikon: FileCheck2,
    judul: 'Efisiensi Biro Kemahasiswaan',
    keterangan:
      'Menyederhanakan alur pengajuan proposal dan laporan kegiatan Ormawa sekaligus memisahkan akses publik mahasiswa/dosen dengan akun pengelola.',
  },
];

const TAHAPAN_PENGEMBANGAN = [
  {
    nomor: '1.',
    judul: 'Planning & Research',
    keterangan: 'Analisis kebutuhan pengguna',
    ikon: Search,
  },
  {
    nomor: '2.',
    judul: 'UI/UX Design',
    keterangan: 'Perancangan desain antarmuka',
    ikon: PenTool,
  },
  {
    nomor: '3.',
    judul: 'Development',
    keterangan: 'Pengembangan fitur utama',
    ikon: Code2,
  },
  {
    nomor: '4.',
    judul: 'Testing',
    keterangan: 'Pengujian sistem dan perbaikan',
    ikon: Check,
  },
  {
    nomor: '5.',
    judul: 'Deployment',
    keterangan: 'Peluncuran sistem ke pengguna',
    ikon: Rocket,
  },
];

const INFORMASI_PROYEK = [
  { ikon: FileText, label: 'Nama Sistem', nilai: 'SI-BEO' },
  { ikon: Layers, label: 'Kepanjangan', nilai: 'Sistem Informasi Beasiswa & Ormawa' },
  { ikon: Building2, label: 'Institusi', nilai: 'UNIKA De La Salle Manado' },
  { ikon: Users, label: 'Pengembang', nilai: 'SibyGrup' },
  { ikon: Calendar, label: 'Tahun Pengembangan', nilai: '2026' },
];

const GarisPembatas: React.FC<{ entered: boolean; delay?: number }> = ({
  entered,
  delay = 0,
}) => (
  <div
    style={{ transitionDelay: `${delay}ms` }}
    className={`flex items-center justify-center gap-3.5 py-1 transition-all duration-700 ease-out ${
      entered ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-95'
    }`}
  >
    <div className="h-[2px] flex-1 rounded-full bg-linear-to-r from-transparent via-[#1B5299]/35 to-[#0B1E36]/75" />
    <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 border border-slate-300 shadow-xs">
      <span className="w-1.5 h-1.5 rounded-full bg-[#1B5299]" />
      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-3 ring-amber-400/30" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#1B5299]" />
    </div>
    <div className="h-[2px] flex-1 rounded-full bg-linear-to-l from-transparent via-[#1B5299]/35 to-[#0B1E36]/75" />
  </div>
);

const renderKartuPengembangMelebar = (
  anggota: AnggotaPengembang,
  index: number,
  entered: boolean,
  isLead = false
) => (
  <article
    key={anggota.nim}
    style={{ transitionDelay: `${120 + index * 120}ms` }}
    className={`group relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-500 ease-out flex flex-col sm:flex-row items-center sm:items-stretch gap-4 sm:gap-5 p-4 sm:p-5 ${
      entered
        ? 'opacity-100 translate-y-0'
        : 'opacity-0 translate-y-6'
    }`}
  >
    {/* Kolom Kiri: Foto Avatar Tajam */}
    <div className="shrink-0 flex flex-col items-center justify-center">
      <div className="p-1 rounded-xl bg-white border border-slate-200 shadow-2xs">
        <div
          className={`${
            isLead ? 'w-28 h-32 sm:w-32 sm:h-36' : 'w-24 h-28 sm:w-28 sm:h-32'
          } overflow-hidden rounded-lg bg-slate-100`}
        >
          <img
            src={anggota.foto}
            alt={anggota.nama}
            className="w-full h-full object-cover object-top contrast-[1.04] group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      </div>
    </div>

    {/* Kolom Kanan: Identitas, Peran, Deskripsi & Kontak */}
    <div className="flex-1 min-w-0 flex flex-col justify-between text-center sm:text-left">
      <div>
        {/* Baris Nama & NIM */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0B1E36] leading-snug">
            {anggota.nama}
          </h2>
          <span className="self-center sm:self-auto inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-[#1B5299] shrink-0">
            NIM {anggota.nim}
          </span>
        </div>

        {/* Badge Peran */}
        <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-2">
          {anggota.badges.map((badge) => {
            const IkonPeran = badge.ikon;
            return (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0F294A]/[0.05] border border-slate-200 text-[#0F294A]"
              >
                <IkonPeran className="w-2.5 h-2.5 text-[#1B5299]" />
                <span>{badge.label}</span>
              </span>
            );
          })}
        </div>

        {/* Deskripsi Kontribusi */}
        <p className="mt-2.5 text-[11.5px] text-gray-600 leading-relaxed">
          {anggota.deskripsi}
        </p>
      </div>

      {/* Footer Card: Tech Stack & Instagram */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
          <Layers className="w-3 h-3 text-[#1B5299] shrink-0" />
          <span>{anggota.techStack}</span>
        </div>

        <a
          href={anggota.instagramUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Instagram ${anggota.nama}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-[#0F294A] border border-slate-200 hover:border-[#0F294A] text-[10.5px] font-bold text-[#0F294A] hover:text-white transition-colors duration-200 shrink-0"
        >
          <svg
            className="w-3 h-3 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.9}
          >
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
          </svg>
          <span>{anggota.instagramHandle}</span>
        </a>
      </div>
    </div>
  </article>
);

export const TentangKami: React.FC = () => {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    const timer = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  const [pengembangUtama, ...pengembangAnggota] = TIM_PENGEMBANG;

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-gray-800 overflow-x-hidden">
      <VisitorHeader />

      {/* HERO BANNER */}
      <section className="relative overflow-hidden bg-linear-to-r from-[#071933] via-[#0D2B55] to-[#133C73] text-white pt-24 lg:pt-16">
        {/* Pola Grid Halus & Pendaran Cahaya Menyatu di Sisi Kanan */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '36px 36px',
            WebkitMaskImage:
              'linear-gradient(to left, rgba(0,0,0,1) 20%, rgba(0,0,0,0.3) 60%, transparent 90%)',
            maskImage:
              'linear-gradient(to left, rgba(0,0,0,1) 20%, rgba(0,0,0,0.3) 60%, transparent 90%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 w-96 h-96 rounded-full bg-[#2B6CB0]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-24 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl"
        />

        {/* Aksen Lengkungan Gelap & Pita Kuning Emas di Kiri */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 320"
          fill="none"
          className="pointer-events-none absolute left-0 bottom-0 h-full w-auto max-w-none"
        >
          <path
            d="M0 40 C 120 110, 175 215, 195 320 L 0 320 Z"
            fill="#061429"
            fillOpacity="0.65"
          />
          <path
            d="M0 78 C 72 150, 118 232, 136 320 L 106 320 C 86 238, 45 162, 0 105 Z"
            fill="#F5B81D"
          />
        </svg>

        {/* Konten Hero */}
        <div
          className={`relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-10 sm:py-14 flex flex-col md:flex-row md:items-center justify-between gap-8 transition-all duration-700 ease-out ${
            entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <div className="max-w-xl space-y-3.5 pl-4 sm:pl-6">
            <span className="inline-block px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/45 text-amber-300 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
              PENGEMBANG & APLIKASI
            </span>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              Tim Developer SI-BEO
            </h1>

            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed max-w-md">
              Bersama SibyGrup membangun sistem informasi beasiswa &amp; Ormawa untuk mendukung perkembangan
              mahasiswa UNIKA De La Salle Manado.
            </p>

            <div className="pt-1">
              <span className="block w-10 h-0.5 rounded-full bg-amber-400" />
            </div>
          </div>

          {/* Tipografi Tagline di Sisi Kanan */}
          <div className="hidden md:flex flex-col items-end text-right pr-4 lg:pr-12 select-none">
            <p
              className="text-2xl sm:text-3xl lg:text-4xl text-white/95 leading-snug -rotate-2 drop-shadow-sm"
              style={{ fontFamily: "'Brush Script MT', 'Segoe Script', cursive" }}
            >
              Build Better,
              <br />
              Serve Greater
            </p>
            <span className="mt-1.5 block w-32 h-0.5 rounded-full bg-linear-to-r from-transparent via-amber-400 to-amber-300 -rotate-2" />
            <span className="mt-2 text-[11px] font-semibold tracking-widest uppercase text-blue-200/75">
              SibyGrup · Teknik Informatika
            </span>
          </div>
        </div>
      </section>

      {/* KONTEN UTAMA */}
      <main className="relative flex-1 bg-white py-10 sm:py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Garis Grid Halus di Latar Belakang */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.34]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #CBD5E1 1px, transparent 1px), linear-gradient(to bottom, #CBD5E1 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 max-w-5xl w-full mx-auto space-y-11">
          {/* BAGIAN 1: TIM PENGEMBANG (LAYOUT MELEBAR 1 ATAS + 2 BAWAH) */}
          <section className="space-y-5">
            <div
              className={`flex flex-col sm:flex-row sm:items-end justify-between gap-2 transition-all duration-700 ease-out ${
                entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-amber-400 shrink-0" />
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0B1E36]">
                    Tim Pengembang
                  </h2>
                </div>
                <p className="text-xs text-gray-600 mt-1 pl-4">
                  SibyGrup · Program Studi Teknik Informatika · Universitas Katolik De La Salle Manado
                </p>
              </div>
            </div>

            {/* Baris 1: Lead / Project Manager (Card Melebar Penuh) */}
            {pengembangUtama && (
              <div>{renderKartuPengembangMelebar(pengembangUtama, 0, entered, true)}</div>
            )}

            {/* Baris 2: 2 Anggota Pengembang Sejajar Melebar */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {pengembangAnggota.map((anggota, index) =>
                renderKartuPengembangMelebar(anggota, index + 1, entered, false)
              )}
            </div>
          </section>

          {/* PEMBATAS HALUS 1 */}
          <GarisPembatas entered={entered} delay={360} />

          {/* BAGIAN 2: TENTANG APLIKASI (KONSEP WARNA SELARAS DENGAN PERJALANAN PENGEMBANGAN) */}
          <section
            style={{ transitionDelay: '420ms' }}
            className={`rounded-3xl bg-white/85 backdrop-blur-xl border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white p-6 sm:p-8 shadow-[0_18px_46px_-14px_rgba(11,30,54,0.14),0_4px_14px_-4px_rgba(11,30,54,0.06)] transition-all duration-700 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Sisi Kiri: Narasi Latar Belakang SI-BEO */}
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-1.5 h-5 rounded-full bg-amber-400 shrink-0" />
                    <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E36]">
                      Latar Belakang SI-BEO
                    </h2>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 pl-4">
                    Tentang Aplikasi · Sistem Informasi Beasiswa &amp; Ormawa
                  </p>
                </div>

                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  <strong className="font-bold text-[#0B1E36]">
                    Sistem Informasi Beasiswa &amp; Ormawa (SI-BEO)
                  </strong>{' '}
                  dikembangkan oleh <strong className="font-bold text-[#0B1E36]">SibyGrup</strong>{' '}
                  untuk menjawab kebutuhan digitalisasi layanan informasi dan administrasi di{' '}
                  <strong className="font-semibold text-gray-800">
                    Biro Kemahasiswaan Universitas Katolik De La Salle Manado
                  </strong>
                  .
                </p>

                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Sebelumnya, penyebaran informasi beasiswa, profil organisasi kemahasiswaan
                  (Ormawa), pengumuman resmi kegiatan kampus, serta pengelolaan berkas kegiatan
                  masih tersebar sehingga membutuhkan satu portal terpadu yang mudah diakses oleh
                  mahasiswa, dosen, pengurus Ormawa, maupun pihak biro.
                </p>

                <div className="pt-2 flex items-center gap-3">
                  <img
                    src="/logo sibeo.jpeg"
                    alt="Logo SI-BEO"
                    className="w-10 h-10 object-contain rounded-xl bg-white p-1 border border-slate-200 shadow-xs shrink-0"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#0B1E36]">SI-BEO</p>
                    <p className="text-[11px] text-gray-500">
                      Biro Kemahasiswaan · UKDLSM
                    </p>
                  </div>
                </div>
              </div>

              {/* Sisi Kanan: 4 Pilar Utama dengan Aksen Navy & Emas */}
              <div className="lg:col-span-7 space-y-3">
                {PILAR_SISTEM.map((pilar) => {
                  const Ikon = pilar.ikon;
                  return (
                    <div
                      key={pilar.judul}
                      className="group rounded-2xl bg-slate-50/90 hover:bg-white border border-slate-200 hover:border-amber-400/80 p-4 shadow-2xs hover:shadow-sm transition-all duration-300 flex items-start gap-3.5"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#0B1E36] text-white ring-2 ring-amber-400/40 flex items-center justify-center shadow-xs shrink-0 mt-0.5 group-hover:scale-105 transition-transform duration-300">
                        <Ikon className="w-4 h-4 text-amber-300" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#0B1E36]">{pilar.judul}</h3>
                        <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
                          {pilar.keterangan}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* PEMBATAS HALUS 2 (ANTARA TENTANG APLIKASI & PERJALANAN PENGEMBANGAN) */}
          <GarisPembatas entered={entered} delay={520} />

          {/* BAGIAN 3: PERJALANAN PENGEMBANGAN & INFORMASI PROYEK */}
          <section
            style={{ transitionDelay: '580ms' }}
            className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch transition-all duration-700 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            {/* Kiri: Perjalanan Pengembangan */}
            <div className="lg:col-span-8 rounded-3xl bg-white/85 backdrop-blur-xl border-[1.5px] border-slate-300/95 ring-1 ring-inset ring-white p-6 sm:p-7 shadow-[0_18px_46px_-14px_rgba(11,30,54,0.14),0_4px_14px_-4px_rgba(11,30,54,0.06)] flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-amber-400 shrink-0" />
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E36]">
                    Perjalanan Pengembangan
                  </h2>
                </div>
                <p className="text-xs text-gray-600 mt-1 pl-4">
                  Proses pengembangan SI-BEO melalui beberapa tahap penting.
                </p>
              </div>

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-5 gap-6 sm:gap-2">
                {TAHAPAN_PENGEMBANGAN.map((tahap, index) => {
                  const IkonTahap = tahap.ikon;
                  const bukanTerakhir = index < TAHAPAN_PENGEMBANGAN.length - 1;

                  return (
                    <div
                      key={tahap.judul}
                      className="relative flex flex-col items-center text-center px-1"
                    >
                      {/* Garis & Panah Penghubung ke Tahap Berikutnya (Desktop) */}
                      {bukanTerakhir && (
                        <div
                          aria-hidden="true"
                          className="hidden sm:flex items-center absolute top-5 left-[calc(50%+22px)] w-[calc(100%-36px)] z-0"
                        >
                          <div className="h-[1.5px] flex-1 bg-amber-400" />
                          <span className="w-0 h-0 border-y-[3.5px] border-y-transparent border-l-[5px] border-l-amber-400" />
                        </div>
                      )}

                      {/* Lingkaran Ikon */}
                      <div className="relative z-10 w-10 h-10 rounded-full bg-[#0B1E36] text-white flex items-center justify-center shadow-sm">
                        <IkonTahap className="w-4 h-4" />
                      </div>

                      {/* Judul Tahap */}
                      <h3 className="mt-3 text-xs font-extrabold text-[#0B1E36] leading-snug">
                        {tahap.nomor} {tahap.judul}
                      </h3>

                      {/* Titik Aksen */}
                      <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-400" />

                      {/* Keterangan Singkat */}
                      <p className="mt-1.5 text-[11px] text-gray-500 leading-snug">
                        {tahap.keterangan}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Kanan: Informasi Proyek */}
            <aside className="lg:col-span-4 relative overflow-hidden rounded-3xl bg-linear-to-br from-[#081A33] via-[#0D2B55] to-[#133C73] text-white border-[1.5px] border-[#0B1E36] p-6 sm:p-7 shadow-[0_18px_46px_-14px_rgba(11,30,54,0.28)] flex flex-col justify-between">
              {/* Aksen Dekoratif Pojok Kanan Bawah */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/[0.04] border border-white/10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -bottom-12 w-36 h-20 -rotate-12 rounded-full bg-amber-400/90"
              />

              <div className="relative z-10">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-amber-400 shrink-0" />
                  <h2 className="text-base sm:text-lg font-extrabold text-white">
                    Informasi Proyek
                  </h2>
                </div>
                <p className="text-xs text-blue-100/80 mt-1 pl-4">
                  Detail singkat mengenai proyek SI-BEO.
                </p>

                <dl className="mt-5 space-y-2.5 text-xs">
                  {INFORMASI_PROYEK.map((info) => {
                    const IkonInfo = info.ikon;
                    return (
                      <div key={info.label} className="flex items-start gap-2.5">
                        <IkonInfo className="w-3.5 h-3.5 text-blue-200/85 shrink-0 mt-0.5" />
                        <dt className="w-32 shrink-0 text-blue-100/85 font-medium">
                          {info.label}
                        </dt>
                        <dd className="text-white font-semibold leading-snug">
                          : {info.nilai}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </aside>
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