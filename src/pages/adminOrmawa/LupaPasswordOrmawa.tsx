import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Mail,
  Lock,
  KeyRound,
  ArrowLeft,
  GraduationCap,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { requestPasswordReset } from '../../services/backend/authService';

type TahapReset = 'email' | 'verifikasi';

export const LupaPasswordOrmawa: React.FC = () => {
  const [tahap, setTahap] = useState<TahapReset>('email');
  const [email, setEmail] = useState('');

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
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

  const handleKirimKode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSukses('');
    if (!email.trim() || !emailValid) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setTahap('verifikasi');
      setSukses('Permintaan pemulihan kata sandi telah diproses.');
      setInfo(`Jika email akun Ormawa terdaftar, tautan pemulihan akan dikirim ke email tersebut. Buka email dan ikuti tautan untuk membuat kata sandi baru.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim tautan pemulihan.');
    } finally {
      setLoading(false);
    }
  };

  const handleKirimUlangKode = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setInfo('Jika akun ditemukan, tautan pemulihan baru akan dikirim. Periksa kotak masuk dan folder spam.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulang tautan pemulihan.');
    } finally {
      setLoading(false);
    }
  };

  const langkahAktif = tahap === 'email' ? 1 : 2;

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col">
      <div className="flex-1 flex flex-col justify-center items-center p-4 py-10">
        <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden flex flex-col md:flex-row min-h-[580px]">
          {/* Sisi Kiri: Form Lupa Kata Sandi */}
          <div className="w-full md:w-7/12 p-8 md:p-12 flex flex-col justify-between relative bg-white order-1">
            <div className="flex justify-between items-center gap-2">
              <Link
                to="/ormawa/login"
                title="Kembali ke Halaman Masuk"
                className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 flex items-center justify-center shadow-sm transition duration-200 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[#1B437C]" />
              </Link>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-[#1B437C] border border-blue-100">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                Pemulihan kata sandi ormawa
              </span>
            </div>

            <div className="flex flex-col items-center mt-6">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-[#1B437C] flex items-center justify-center mb-4 shadow-2xs">
                <KeyRound className="w-7 h-7" />
              </div>

              <h3 className="text-2xl font-bold text-gray-800">Lupa Kata Sandi</h3>
              <p className="text-xs text-gray-500 mt-1 text-center max-w-md">
                Masukkan email akun untuk menerima tautan pemulihan kata sandi yang aman.
              </p>

              {/* Stepper pemulihan akun */}
              <div className="w-full grid grid-cols-2 gap-2 mt-6 text-[11px]">
                {[
                  { step: 1, label: '1. Email Akun' },
                  { step: 2, label: '2. Cek Email' },
                ].map((item) => {
                  const aktif = langkahAktif === item.step;
                  const selesai = langkahAktif > item.step;
                  return (
                    <div
                      key={item.step}
                      className={`py-2 px-2.5 rounded-lg border text-center font-semibold transition ${
                        aktif
                          ? 'bg-[#1B437C] text-white border-[#1B437C] shadow-2xs'
                          : selesai
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-gray-400 border-slate-200'
                      }`}
                    >
                      {item.label}
                    </div>
                  );
                })}
              </div>

              {error && (
                <div className="w-full mt-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg border border-red-200">
                  {error}
                </div>
              )}

              {sukses && (
                <div className="w-full mt-4 p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200 font-medium">
                  {sukses}
                </div>
              )}

              {/* TAHAP 1: EMAIL */}
              {tahap === 'email' && (
                <form onSubmit={handleKirimKode} className="w-full mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Email Terdaftar
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Masukkan email akun Ormawa"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-[#1B437C] outline-none bg-white"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#1B437C] hover:bg-[#12365F] text-white font-medium text-xs rounded-lg shadow transition duration-200 cursor-pointer"
                  >
                    {loading ? 'Mengirim tautan...' : 'Kirim Tautan Pemulihan'}
                  </button>
                </form>
              )}

              {/* TAHAP 2: TAUTAN PEMULIHAN */}
              {tahap === 'verifikasi' && (
                <div className="w-full mt-6 space-y-4">
                  {info && (
                    <div className="p-3 bg-blue-50/80 border border-blue-200/80 rounded-lg text-[11px] text-slate-700">
                      <p>{info}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleKirimUlangKode}
                    disabled={loading}
                    className="w-full py-2.5 bg-[#1B437C] hover:bg-[#12365F] text-white font-medium text-xs rounded-lg shadow transition duration-200 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Mengirim ulang...' : 'Kirim Ulang Tautan Pemulihan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTahap('email'); setError(''); setInfo(''); setSukses(''); }}
                    className="w-full py-2.5 border border-gray-300 text-gray-700 font-medium text-xs rounded-lg hover:bg-gray-50 transition cursor-pointer"
                  >
                    Ganti Email
                  </button>
                </div>
              )}

              <p className="text-center text-xs text-gray-500 mt-5">
                Sudah ingat kata sandi?{' '}
                <Link
                  to="/ormawa/login"
                  className="text-[#1B437C] hover:underline font-semibold"
                >
                  Kembali masuk
                </Link>
              </p>
            </div>

            <div className="flex justify-between items-center text-[10px] text-gray-400 border-t border-gray-100 pt-4 mt-8">
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3" /> Hanya untuk pengelola berwenang
              </span>
            </div>
          </div>

          {/* Sisi Kanan: Panel Informasi Ormawa */}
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
                  background:
                    'radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, transparent 75%)',
                }}
              />
              <div
                ref={glowTrail2Ref}
                className="absolute top-0 left-0 w-[44px] h-[44px] rounded-full blur-sm transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background:
                    'radial-gradient(circle, rgba(255, 255, 255, 0.34) 0%, transparent 75%)',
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

            <div className="relative z-10">
              <div className="flex items-center gap-2.5 mb-2">
                <img
                  src="/logo sibeo.jpeg"
                  alt="Logo SI-BEO"
                  className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 shadow"
                />
                <span className="font-bold text-xl tracking-wide">SI-BEO</span>
              </div>

              <div className="mt-4 border-t border-white/15 pt-4">
                <p className="text-xs font-semibold text-amber-300 tracking-wider uppercase">
                  PEMULIHAN AKUN
                </p>
                <h1 className="text-lg font-bold">Organisasi Mahasiswa</h1>
              </div>

              <div className="mt-10">
                <div className="w-8 h-1 bg-amber-400 mb-4 rounded-full" />
                <h2 className="text-2xl font-bold leading-tight">
                  Atur ulang akses akun secara aman.
                </h2>
                <p className="text-sm text-blue-100 mt-3 leading-relaxed">
                  Verifikasi email terdaftar dan tetapkan kata sandi baru untuk kembali mengelola proposal, laporan, dan struktur organisasi.
                </p>
              </div>
            </div>

            <div className="relative z-10 space-y-4 pt-6 border-t border-white/15">
              <div className="flex items-start gap-3">
                <GraduationCap className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Pengajuan &amp; Laporan</p>
                  <p className="text-[11px] text-blue-200">
                    Unggah proposal dan pertanggungjawaban
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Manajemen Anggota</p>
                  <p className="text-[11px] text-blue-200">
                    Pendataan struktur dan kepengurusan
                  </p>
                </div>
              </div>

              <p className="text-[10px] text-blue-200 italic pt-2">
                Satu Akses, Beragam Peluang.
              </p>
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

export default LupaPasswordOrmawa;