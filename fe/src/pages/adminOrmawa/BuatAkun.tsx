import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser, type OperationalRole } from '../../services/backend/authService';

type OrmawaRegisterRole = Exclude<OperationalRole, 'biro'>;

const OPSI_ROLE: readonly {
  id: OrmawaRegisterRole;
  kode: string;
  nama: string;
}[] = [
  { id: 'bem', kode: 'BEM', nama: 'Badan Eksekutif Mahasiswa' },
  { id: 'bpm', kode: 'BPM', nama: 'Badan Perwakilan Mahasiswa' },
  { id: 'mpm', kode: 'MPM', nama: 'Majelis Permusyawaratan' },
  { id: 'ukm', kode: 'UKM', nama: 'Akun bersama seluruh UKM' },
];

const ALUR_AKTIVASI = [
  {
    nomor: '01',
    judul: 'Pilih peran & daftar',
    deskripsi: 'Gunakan email resmi pengelola dan buat kata sandi sesuai ketentuan.',
  },
  {
    nomor: '02',
    judul: 'Verifikasi Super Admin',
    deskripsi: 'Pendaftaran ditinjau terlebih dahulu sebelum status akun diaktifkan.',
  },
  {
    nomor: '03',
    judul: 'Masuk ke ruang kerja',
    deskripsi: 'Setelah disetujui, akun dapat langsung digunakan melalui halaman login.',
  },
] as const;

export const BuatAkun: React.FC = () => {
  const navigate = useNavigate();
  const redirectTimerRef = useRef<number | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rolePilihan, setRolePilihan] = useState<OrmawaRegisterRole>('bem');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [sukses, setSukses] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());
  const syaratMinimal8 = password.length >= 8;
  const syaratKapital = /[A-Z]/.test(password);
  const syaratAngka = /[0-9]/.test(password);
  const syaratKarakterUnik = /[^A-Za-z0-9]/.test(password);
  const kataSandiValid = syaratMinimal8 && syaratKapital && syaratAngka && syaratKarakterUnik;

  const handleBuatAkun = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSukses('');

    const bersihEmail = identifier.trim();
    if (!bersihEmail || !emailValid) {
      setError('Wajib menggunakan alamat email yang valid (bukan username).');
      return;
    }
    if (!kataSandiValid) {
      setError('Kata sandi belum memenuhi seluruh syarat keamanan yang ditentukan.');
      return;
    }

    setLoading(true);
    try {
      const hasil = await registerUser(bersihEmail, password, rolePilihan);
      setSukses(hasil.message);
      setPassword('');
      redirectTimerRef.current = window.setTimeout(() => navigate('/ormawa/login'), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  const daftarSyarat = [
    { label: 'Minimal 8 karakter', terpenuhi: syaratMinimal8 },
    { label: 'Huruf kapital (A–Z)', terpenuhi: syaratKapital },
    { label: 'Angka (0–9)', terpenuhi: syaratAngka },
    { label: 'Simbol (! @ # $ % *)', terpenuhi: syaratKarakterUnik },
  ];

  return (
    <div className="min-h-screen bg-[#EDF1F6] text-slate-800 flex flex-col">
      <style>{`
        @keyframes sibeoAuthEnter {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-auth-enter {
          animation: sibeoAuthEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-auth-enter {
            animation: none;
          }
        }
      `}</style>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="animate-auth-enter w-full max-w-[940px] bg-white border border-slate-300/90 rounded-xl shadow-[0_1px_2px_rgba(11,30,54,0.06),0_14px_34px_-14px_rgba(11,30,54,0.14)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* SISI KIRI: FORM PENDAFTARAN */}
          <section className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-between bg-white">
            <div>
              {/* Navigasi Atas */}
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
                <Link
                  to="/ormawa/login"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1E36] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Halaman Masuk</span>
                </Link>
                <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-400">
                  Registrasi Akun
                </span>
              </div>

              {/* Identitas Halaman */}
              <div className="flex items-center gap-3.5 mt-6">
                <img
                  src="/logo.jpg"
                  alt="Logo Kampus"
                  className="w-11 h-11 object-contain rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-[21px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                    Buat Akun Organisasi
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Daftarkan email pengelola untuk mengajukan akses ke portal administrasi.
                  </p>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 px-3.5 py-2.5 rounded-md border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50/85 text-xs font-medium text-rose-800 leading-relaxed"
                >
                  {error}
                </div>
              )}

              {sukses && (
                <div
                  role="status"
                  className="mt-4 px-3.5 py-2.5 rounded-md border border-emerald-200 border-l-[3px] border-l-emerald-600 bg-emerald-50/85 text-xs font-medium text-emerald-800 leading-relaxed"
                >
                  {sukses}
                </div>
              )}

              <form onSubmit={handleBuatAkun} className="mt-5 space-y-4">
                {/* Pilihan Role Organisasi */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Hak akses organisasi
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Hak akses organisasi"
                    className="grid grid-cols-2 gap-2"
                  >
                    {OPSI_ROLE.map((opsi) => {
                      const aktif = rolePilihan === opsi.id;
                      return (
                        <button
                          key={opsi.id}
                          type="button"
                          role="radio"
                          aria-checked={aktif}
                          onClick={() => setRolePilihan(opsi.id)}
                          className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                            aktif
                              ? 'border-[#0B1E36] bg-[#0B1E36]/[0.04]'
                              : 'border-slate-300/90 bg-white hover:border-slate-400 hover:bg-slate-50/70'
                          }`}
                        >
                          <span className="min-w-0">
                            <span
                              className={`text-xs font-bold block tracking-[0.02em] ${
                                aktif ? 'text-[#0B1E36]' : 'text-slate-800'
                              }`}
                            >
                              {opsi.kode}
                            </span>
                            <span className="text-[10.5px] text-slate-500 block leading-snug mt-0.5 truncate">
                              {opsi.nama}
                            </span>
                          </span>
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              aktif
                                ? 'border-[#0B1E36] bg-[#0B1E36] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {aktif && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {rolePilihan === 'ukm' && (
                    <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
                      Seluruh UKM (Basket, Airsoft, dan unit lainnya) menggunakan 1 akun bersama ini.
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="buat-akun-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email resmi
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="buat-akun-email"
                      type="email"
                      autoComplete="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="nama@kampus.ac.id"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10"
                      required
                    />
                  </div>
                </div>

                {/* Kata Sandi + Checklist Ringkas */}
                <div>
                  <label
                    htmlFor="buat-akun-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Kata sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="buat-akun-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Buat kata sandi baru"
                      className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5">
                    {daftarSyarat.map((item) => (
                      <span
                        key={item.label}
                        className={`inline-flex items-center gap-1.5 text-[11px] transition-colors ${
                          item.terpenuhi ? 'text-emerald-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            item.terpenuhi
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-slate-50'
                          }`}
                          aria-hidden="true"
                        >
                          {item.terpenuhi && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || Boolean(sukses)}
                  className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#0B1E36] hover:bg-[#132E52] text-white text-[13px] font-semibold tracking-[0.01em] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Memproses pendaftaran...' : 'Buat Akun'}
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-slate-500">
                Sudah memiliki akun?{' '}
                <Link
                  to="/ormawa/login"
                  className="font-semibold text-[#0B1E36] hover:underline underline-offset-2"
                >
                  Masuk di sini
                </Link>
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <Lock className="w-3 h-3" />
                Menunggu verifikasi admin
              </span>
            </div>
          </section>

          {/* SISI KANAN: ALUR AKTIVASI */}
          <aside className="md:col-span-5 relative overflow-hidden bg-[#0B1E36] text-white p-7 sm:p-9 flex flex-col justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full border border-white/[0.06]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-20 w-72 h-72 rounded-full border border-white/[0.05]"
            />

            <div className="relative z-10">
              <div className="flex items-center gap-2.5 pb-5 border-b border-white/12">
                <img
                  src="/logo sibeo.jpeg"
                  alt="Logo SI-BEO"
                  className="w-8 h-8 object-contain rounded-md bg-white p-0.5 shrink-0"
                />
                <div>
                  <span className="text-sm font-bold tracking-[0.02em] block leading-tight">
                    SI-BEO
                  </span>
                  <span className="text-[10.5px] text-slate-300/80 block">
                    Biro Kemahasiswaan
                  </span>
                </div>
              </div>

              <div className="mt-8">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-300/75">
                  Pendaftaran Pengelola
                </p>
                <h2 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] leading-[1.3] text-white">
                  Alur pengajuan akses organisasi mahasiswa.
                </h2>
                <p className="mt-2.5 text-xs text-slate-300/85 leading-relaxed">
                  Berlaku untuk pendaftaran akun BEM, BPM, MPM, serta 1 akun bersama bagi seluruh
                  Unit Kegiatan Mahasiswa (UKM).
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-8">
              <ol className="space-y-4">
                {ALUR_AKTIVASI.map((langkah) => (
                  <li key={langkah.nomor} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded border border-white/20 bg-white/[0.05] text-[10.5px] font-semibold tabular-nums text-white flex items-center justify-center shrink-0 mt-0.5">
                      {langkah.nomor}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white leading-snug">
                        {langkah.judul}
                      </p>
                      <p className="text-[11px] text-slate-300/75 leading-relaxed mt-0.5">
                        {langkah.deskripsi}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <p className="mt-6 pt-3.5 border-t border-white/12 text-[11px] text-slate-400">
                Satu Akses, Beragam Peluang.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <footer className="py-4 px-4 text-center border-t border-slate-300/70 bg-[#EDF1F6]">
        <p className="text-[11px] font-medium text-slate-500">
          © 2026 SI-BEO · Sistem Informasi Beasiswa &amp; Ormawa
        </p>
      </footer>
    </div>
  );
};

export default BuatAkun;