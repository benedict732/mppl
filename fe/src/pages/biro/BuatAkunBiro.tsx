import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Users,
  Megaphone,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser } from '../../services/backend/authService';

export const BuatAkunBiro: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [sukses, setSukses] = useState('');
  const [loading, setLoading] = useState(false);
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

  const handlePanelMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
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

  const handlePanelMouseLeave = () => {
    setIsCursorInside(false);
  };

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const syaratMinimal8 = password.length >= 8;
  const syaratKapital = /[A-Z]/.test(password);
  const syaratAngka = /[0-9]/.test(password);
  const syaratKarakterUnik = /[^A-Za-z0-9]/.test(password);
  const kataSandiValid = syaratMinimal8 && syaratKapital && syaratAngka && syaratKarakterUnik;

  const handleBuatAkun = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSukses('');
    setLoading(true);

    const bersihEmail = email.trim();
    if (!bersihEmail || !emailValid) {
      setError('Wajib menggunakan alamat email yang valid (tidak diperbolehkan memakai username).');
      setLoading(false);
      return;
    }
    if (!kataSandiValid) {
      setError('Kata sandi belum memenuhi seluruh syarat keamanan yang ditentukan.');
      setLoading(false);
      return;
    }

    try {
      const hasil = await registerUser(bersihEmail, password, 'biro');
      setSukses(hasil.message);
      setTimeout(() => navigate('/biro/login'), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF3F9] flex flex-col font-sans text-slate-800">
      <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 py-10">
        {/* Card Container 2 Sisi */}
        <div className="w-full max-w-4xl bg-white rounded-2xl shadow-[0_18px_45px_-15px_rgba(11,30,54,0.14)] border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12">

          {/* Sisi Kiri: Identitas & Lingkup Layanan Biro Kemahasiswaan */}
          <div
            onMouseMove={handlePanelMouseMove}
            onMouseLeave={handlePanelMouseLeave}
            className="md:col-span-5 relative overflow-hidden bg-linear-to-b from-[#081931] via-[#0D2749] to-[#133866] text-white p-8 flex flex-col justify-between"
          >
            {/* Latar Foto Kampus Halus + Efek Glow Kursor */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <img
                src="/gedung-ukdlsm.jpg"
                alt=""
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover object-center opacity-[0.12] mix-blend-luminosity"
              />
              <div
                ref={glowTrail3Ref}
                className="absolute top-0 left-0 w-[28px] h-[28px] rounded-full blur-sm transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background: 'radial-gradient(circle, rgba(255, 255, 255, 0.24) 0%, transparent 75%)',
                }}
              />
              <div
                ref={glowTrail2Ref}
                className="absolute top-0 left-0 w-[44px] h-[44px] rounded-full blur-sm transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background: 'radial-gradient(circle, rgba(255, 255, 255, 0.3) 0%, transparent 75%)',
                }}
              />
              <div
                ref={glowTrail1Ref}
                className="absolute top-0 left-0 w-[60px] h-[60px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background: 'radial-gradient(circle, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.08) 55%, transparent 75%)',
                }}
              />
              <div
                ref={glowMainRef}
                className="absolute top-0 left-0 w-[80px] h-[80px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background: 'radial-gradient(circle, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0.12) 50%, transparent 75%)',
                }}
              />
            </div>

            <div className="relative z-10">
              {/* Identitas Aplikasi */}
              <div className="flex items-center gap-3">
                <img
                  src="/logo sibeo.jpeg"
                  alt="Logo SI-BEO"
                  className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 shadow-xs"
                />
                <div>
                  <span className="font-extrabold text-base tracking-wide block leading-none">
                    SI-BEO
                  </span>
                  <span className="text-[10px] text-blue-200/80 block mt-1">
                    Sistem Informasi Beasiswa &amp; Ormawa
                  </span>
                </div>
              </div>

              <div className="mt-6 border-t border-white/15 pt-5">
                <p className="text-[10px] font-bold text-amber-300 tracking-widest uppercase">
                  UNIVERSITAS KATOLIK DE LA SALLE MANADO
                </p>
                <h1 className="text-xl font-extrabold mt-1.5 leading-snug">
                  Registrasi Pengelola Biro Kemahasiswaan
                </h1>
                <p className="text-xs text-blue-100/85 mt-3 leading-relaxed">
                  Daftarkan akun resmi Staf atau Kepala Biro Kemahasiswaan untuk mengelola layanan beasiswa, Ormawa, dan pengumuman kampus.
                </p>
              </div>
            </div>

            {/* Lingkup Modul Biro */}
            <div className="relative z-10 space-y-3.5 pt-6 mt-8 border-t border-white/15">
              <div className="flex items-start gap-3">
                <GraduationCap className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">Manajemen Beasiswa</p>
                  <p className="text-[11px] text-blue-200/80">
                    Publikasi program, syarat, dan rekap penerima aktif
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">Administrasi Ormawa</p>
                  <p className="text-[11px] text-blue-200/80">
                    Profil organisasi, proposal, dan laporan kegiatan
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Megaphone className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">Pengumuman Kemahasiswaan</p>
                  <p className="text-[11px] text-blue-200/80">
                    Informasi jadwal kegiatan dan seleksi resmi
                  </p>
                </div>
              </div>

              <p className="text-[10px] text-blue-200/70 pt-2">
                Biro Kemahasiswaan · UKDLSM
              </p>
            </div>
          </div>

          {/* Sisi Kanan: Form Buat Akun Biro */}
          <div className="md:col-span-7 p-7 sm:p-10 md:p-12 flex flex-col justify-between bg-white">
            {/* Navigasi Kembali ke Halaman Masuk */}
            <div>
              <Link
                to="/biro/login"
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-[#0B1E36] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Halaman Masuk</span>
              </Link>
            </div>

            <div className="my-auto py-6">
              {/* Header Form */}
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo.jpg"
                  alt="Logo UNIKA De La Salle Manado"
                  className="w-12 h-12 object-contain rounded-xl bg-white p-1 border border-slate-200 shrink-0"
                />
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Daftar Akun Biro
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Gunakan email resmi institusi untuk mendaftarkan akun pengelola.
                  </p>
                </div>
              </div>

              {error && (
                <div className="w-full mt-5 p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
                  {error}
                </div>
              )}

              {sukses && (
                <div className="w-full mt-5 p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200">
                  {sukses}
                </div>
              )}

              <form onSubmit={handleBuatAkun} className="w-full mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email Institusi
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@unikadelasalle.ac.id"
                      className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-[#0B1E36]/15 focus:border-[#0B1E36] outline-none bg-white transition"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-10 py-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-[#0B1E36]/15 focus:border-[#0B1E36] outline-none bg-white transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Ketentuan kata sandi (dipertahankan persis) */}
                  <div className="mt-2.5 bg-slate-50/90 border border-slate-200/80 rounded-lg p-2.5 space-y-1 text-[11px]">
                    <p className="font-semibold text-gray-700">Ketentuan kata sandi:</p>
                    <p className={`flex items-center gap-1.5 transition-colors ${syaratMinimal8 ? 'text-emerald-600 font-medium' : 'text-gray-500'}`}>
                      {syaratMinimal8 ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      Minimal 8 karakter
                    </p>
                    <p className={`flex items-center gap-1.5 transition-colors ${syaratKapital ? 'text-emerald-600 font-medium' : 'text-gray-500'}`}>
                      {syaratKapital ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      Mengandung huruf kapital (A–Z)
                    </p>
                    <p className={`flex items-center gap-1.5 transition-colors ${syaratAngka ? 'text-emerald-600 font-medium' : 'text-gray-500'}`}>
                      {syaratAngka ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      Mengandung angka (0–9)
                    </p>
                    <p className={`flex items-center gap-1.5 transition-colors ${syaratKarakterUnik ? 'text-emerald-600 font-medium' : 'text-gray-500'}`}>
                      {syaratKarakterUnik ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      Mengandung karakter unik (contoh: ! @ # $ % &amp; *)
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white font-bold text-xs rounded-lg shadow-xs transition duration-200 mt-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Memproses...' : 'Daftarkan Akun Biro'}
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  Sudah memiliki akun?{' '}
                  <Link to="/biro/login" className="text-[#1B437C] hover:underline font-bold">
                    Masuk di sini
                  </Link>
                </p>
              </form>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-4">
              <span>Akun akan aktif setelah disetujui Super Admin.</span>
              <span className="inline-flex items-center gap-1 shrink-0">
                <Lock className="w-3 h-3" /> Akses Terbatas
              </span>
            </div>
          </div>

        </div>
      </div>

      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center">
        <p className="text-xs font-medium text-slate-500">
          © 2026 SI-BEO · Satu Akses.
        </p>
      </footer>
    </div>
  );
};

export default BuatAkunBiro;