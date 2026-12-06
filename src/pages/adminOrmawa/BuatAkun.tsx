import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  UserPlus,
  Building2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser } from '../../services/backend/authService';

export const BuatAkun: React.FC = () => {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rolePilihan, setRolePilihan] = useState<'bem' | 'bpm' | 'mpm'>('bem');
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
    setLoading(true);

    const bersihId = identifier.trim();
    if (!bersihId || !emailValid) {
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
      const hasil = await registerUser(bersihId, password, rolePilihan);
      setSukses(hasil.message);
      setTimeout(() => navigate('/ormawa/login'), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col">
      <div className="flex-1 flex flex-col justify-center items-center p-4 py-10">
        <div className="w-full max-w-4xl bg-white rounded-3xl shadow-[0_20px_50px_-15px_rgba(11,30,54,0.12)] border border-slate-200/80 overflow-hidden flex flex-col md:flex-row min-h-[580px]">

          {/* SISI KIRI: FORM BUAT AKUN ORMAWA */}
          <div className="w-full md:w-7/12 p-8 md:p-12 flex flex-col justify-between relative bg-white order-1">

            {/* Header Kiri: Tombol Kembali & Badge */}
            <div className="flex justify-between items-center gap-2">
              <Link
                to="/ormawa/login"
                title="Kembali ke Halaman Masuk"
                className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 text-gray-700 border border-slate-200 flex items-center justify-center shadow-2xs transition duration-200 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[#1B437C]" />
              </Link>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50/80 text-[#1B437C] border border-blue-100">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                Pendaftaran pengelola organisasi mahasiswa
              </span>
            </div>

            <div className="flex flex-col items-center mt-6">
              <img
                src="/logo.jpg"
                alt="Logo Kampus"
                className="w-20 h-20 object-contain mb-5 rounded-2xl bg-white p-1.5 shadow-sm border border-slate-200/80"
              />

              <h3 className="text-2xl font-bold text-gray-900">Buat Akun Organisasi</h3>
              <p className="text-xs text-gray-500 mt-1 text-center">
                Daftarkan akun baru menggunakan email untuk mengakses ruang administrasi organisasi mahasiswa.
              </p>

              {error && (
                <div className="w-full mt-4 p-3 bg-red-50 text-red-600 text-xs rounded-xl border border-red-200">
                  {error}
                </div>
              )}

              {sukses && (
                <div className="w-full mt-4 p-3 bg-emerald-50 text-emerald-700 text-xs rounded-xl border border-emerald-200">
                  {sukses}
                </div>
              )}

              <form onSubmit={handleBuatAkun} className="w-full mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Masukkan alamat email (contoh: nama@kampus.ac.id)"
                      className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#1B437C]/25 focus:border-[#1B437C] outline-none bg-white transition"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Kata sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi baru"
                      className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#1B437C]/25 focus:border-[#1B437C] outline-none bg-white transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="mt-2 bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5 space-y-1 text-[11px]">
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

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Hak akses organisasi
                  </label>
                  <select
                    value={rolePilihan}
                    onChange={(e) => setRolePilihan(e.target.value as 'bem' | 'bpm' | 'mpm')}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#1B437C]/25 focus:border-[#1B437C] outline-none bg-white transition"
                  >
                    <option value="bem">Badan Eksekutif Mahasiswa (BEM)</option>
                    <option value="bpm">Badan Perwakilan Mahasiswa (BPM)</option>
                    <option value="mpm">Majelis Permusyawaratan Mahasiswa (MPM)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#1B437C] hover:bg-[#12365F] text-white font-medium text-xs rounded-xl shadow-sm hover:shadow transition duration-200 mt-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Memproses...' : 'Buat Akun'}
                </button>

                <p className="text-center text-xs text-gray-500">
                  Sudah memiliki akun?{' '}
                  <Link to="/ormawa/login" className="text-[#1B437C] hover:underline font-semibold">
                    Masuk di sini
                  </Link>
                </p>
              </form>
            </div>

            <div className="flex justify-between items-center text-[10px] text-gray-400 border-t border-gray-100 pt-4 mt-8">
              <span>© 2026 SI-BEO</span>
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3" /> Hanya untuk pengelola berwenang
              </span>
            </div>
          </div>

          {/* SISI KANAN: PANEL INFORMASI ORMAWA */}
          <div
            onMouseMove={handlePanelMouseMove}
            onMouseLeave={handlePanelMouseLeave}
            className="w-full md:w-5/12 relative overflow-hidden bg-linear-to-br from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white p-8 flex flex-col justify-between order-2"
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

            <div className="relative z-10">
              <div className="flex items-center gap-2.5 mb-2">
                <img
                  src="/logo sibeo.jpeg"
                  alt="Logo SI-BEO"
                  className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 shadow-sm"
                />
                <span className="font-bold text-xl tracking-wide">SI-BEO</span>
              </div>

              <div className="mt-4 border-t border-white/15 pt-4">
                <p className="text-xs font-semibold text-amber-300 tracking-wider uppercase">
                  REGISTRASI PENGELOLA
                </p>
                <h1 className="text-lg font-bold mt-0.5">Organisasi Mahasiswa</h1>
              </div>

              <div className="mt-10">
                <div className="w-8 h-1 bg-amber-400 mb-4 rounded-full"></div>
                <h2 className="text-2xl font-bold leading-tight">
                  Mulai kelola kegiatan dan data organisasi lebih rapi.
                </h2>
                <p className="text-sm text-blue-100/90 mt-3 leading-relaxed">
                  Daftarkan email resmi pengelola untuk mengajukan akses ke portal administrasi BEM, BPM, atau MPM.
                </p>
              </div>
            </div>

            <div className="relative z-10 space-y-4 pt-6 border-t border-white/15">
              <div className="flex items-start gap-3">
                <UserPlus className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Aktivasi &amp; Persetujuan</p>
                  <p className="text-[11px] text-blue-200/85">Akun diverifikasi sebelum akses penuh dibuka</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Building2 className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Peran Terstruktur</p>
                  <p className="text-[11px] text-blue-200/85">Sesuaikan hak akses dengan organisasi Anda</p>
                </div>
              </div>

              <p className="text-[10px] text-blue-200/80 italic pt-2">Satu Akses, Beragam Peluang.</p>
            </div>
          </div>

        </div>
      </div>

      <footer className="bg-white border-t border-gray-200 py-4 px-4 text-center">
        <p className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
          © 2026 SI-BEO · SATU AKSES
        </p>
      </footer>
    </div>
  );
};

export default BuatAkun;