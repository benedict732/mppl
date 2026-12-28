import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { signInUser } from '../../services/backend/authService';

const CAKUPAN_PORTAL = [
  { kode: 'BEM', keterangan: 'Eksekutif & kegiatan' },
  { kode: 'BPM', keterangan: 'Perwakilan mahasiswa' },
  { kode: 'MPM', keterangan: 'Kegiatan & Laporan' },
  { kode: 'UKM', keterangan: 'Satu akun bersama unit' },
] as const;

export const LoginOrmawa: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const bersihEmail = identifier.trim();
    if (!bersihEmail || !password) {
      setError('Mohon lengkapi email dan kata sandi terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const profile = await signInUser(bersihEmail, password, ['bem', 'bpm', 'mpm', 'ukm']);
      window.location.href = `/${profile.role}/dashboard`;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan pada sistem. Silakan coba lagi.',
      );
      setLoading(false);
    }
  };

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

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="animate-auth-enter w-full max-w-[940px] bg-white border border-slate-300/90 rounded-xl shadow-[0_1px_2px_rgba(11,30,54,0.06),0_14px_34px_-14px_rgba(11,30,54,0.14)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* SISI KIRI: FORM MASUK */}
          <section className="md:col-span-7 p-7 sm:p-10 lg:p-11 flex flex-col justify-between bg-white">
            <div>
              {/* Navigasi Atas */}
              <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200/80">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1E36] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Beranda</span>
                </Link>
                <span className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-400">
                  Portal Ormawa
                </span>
              </div>

              {/* Identitas Halaman */}
              <div className="flex items-center gap-3.5 mt-7">
                <img
                  src="/logo.jpg"
                  alt="Logo Kampus"
                  className="w-11 h-11 object-contain rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-[22px] font-bold tracking-[-0.02em] text-slate-900 leading-tight">
                    Organisasi Mahasiswa
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Masuk ke ruang administrasi BEM, BPM, MPM, maupun akun bersama UKM.
                  </p>
                </div>
              </div>

              {/* Notifikasi Error */}
              {error && (
                <div
                  role="alert"
                  className="mt-5 px-3.5 py-2.5 rounded-md border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50/85 text-xs font-medium text-rose-800 leading-relaxed"
                >
                  {error}
                </div>
              )}

              {/* Formulir */}
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-ormawa-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email akun
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-ormawa-email"
                      type="text"
                      inputMode="email"
                      autoComplete="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="nama@kampus.ac.id"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="login-ormawa-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Kata sandi
                    </label>
                    <Link
                      to="/ormawa/lupa-password"
                      className="text-[11.5px] font-medium text-[#1B437C] hover:text-[#0B1E36] hover:underline underline-offset-2 transition-colors"
                    >
                      Lupa kata sandi?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-ormawa-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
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
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#0B1E36] hover:bg-[#132E52] text-white text-[13px] font-semibold tracking-[0.01em] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Memverifikasi sesi...' : 'Masuk'}
                </button>
              </form>
            </div>

            {/* Footer Dalam Form */}
            <div className="mt-8 pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-slate-500">
                Belum punya akun?{' '}
                <Link
                  to="/ormawa/buat-akun"
                  className="font-semibold text-[#0B1E36] hover:underline underline-offset-2"
                >
                  Ajukan akun
                </Link>
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <Lock className="w-3 h-3" />
                Khusus pengelola terverifikasi
              </span>
            </div>
          </section>

          {/* SISI KANAN: PANEL IDENTITAS */}
          <aside className="md:col-span-5 relative overflow-hidden bg-[#0B1E36] text-white p-7 sm:p-9 flex flex-col justify-between">
            {/* Aksen geometris statis yang sangat halus */}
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
                  Ruang Administrasi
                </p>
                <h2 className="mt-2 text-[21px] font-semibold tracking-[-0.02em] leading-[1.3] text-white">
                  Satu ruang kerja untuk pengajuan proposal dan pelaporan kegiatan.
                </h2>
                <p className="mt-3 text-xs text-slate-300/85 leading-relaxed">
                  Gunakan akun yang telah disetujui Super Admin untuk mengelola dokumen kegiatan,
                  revisi, struktur pengurus, dan pendataan anggota.
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 mb-2">
                Cakupan Hak Akses
              </p>
              <div className="grid grid-cols-2 rounded-lg border border-white/12 bg-white/[0.03] overflow-hidden">
                {CAKUPAN_PORTAL.map((item, idx) => (
                  <div
                    key={item.kode}
                    className={`px-3 py-2.5 ${idx % 2 === 1 ? 'border-l border-white/10' : ''} ${
                      idx >= 2 ? 'border-t border-white/10' : ''
                    }`}
                  >
                    <p className="text-[11px] font-bold tracking-[0.04em] text-white">
                      {item.kode}
                    </p>
                    <p className="text-[10.5px] text-slate-300/75 leading-snug mt-0.5">
                      {item.keterangan}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-5 pt-3.5 border-t border-white/12 text-[11px] text-slate-400">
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

export default LoginOrmawa;