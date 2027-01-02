import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  Megaphone,
  RotateCcw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../services/backend/authService';

type TahapReset = 'email' | 'verifikasi';
type TipeToast = 'success' | 'warning' | 'error';

interface ToastState {
  id: number;
  tipe: TipeToast;
  judul: string;
  pesan: string;
}

const DURASI_PENGINGAT_DETIK = 10;

export const LupaPasswordBiro: React.FC = () => {
  const [tahap, setTahap] = useState<TahapReset>('email');
  const [email, setEmail] = useState('');

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [sukses, setSukses] = useState('');
  const [loading, setLoading] = useState(false);

  const [sisaDetik, setSisaDetik] = useState(0);
  const [pengingatAktif, setPengingatAktif] = useState(false);
  const [timerNonce, setTimerNonce] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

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

  const toastTimeoutRef = useRef<number | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFocusEmailRef = useRef(false);

  const handleTutupToast = useCallback(() => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setToast(null);
  }, []);

  const tampilkanNotifikasi = useCallback(
    (tipe: TipeToast, judul: string, pesan: string, durasiMs = 6500) => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
      setToast({
        id: Date.now(),
        tipe,
        judul,
        pesan,
      });
      toastTimeoutRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimeoutRef.current = null;
      }, durasiMs);
    },
    []
  );

  // Bersihkan timer toast saat komponen dilepas
  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Fokus otomatis ke kolom email saat kembali dari tombol "Isi Kembali Email"
  useEffect(() => {
    if (tahap === 'email' && shouldFocusEmailRef.current) {
      shouldFocusEmailRef.current = false;
      emailInputRef.current?.focus();
      emailInputRef.current?.select();
    }
  }, [tahap]);

  // Hitung mundur pengingat 10 detik setelah tautan pemulihan dikirim
  useEffect(() => {
    if (tahap !== 'verifikasi' || timerNonce === 0) return;

    let detikTersisa = DURASI_PENGINGAT_DETIK;
    const intervalId = window.setInterval(() => {
      detikTersisa -= 1;
      setSisaDetik(Math.max(0, detikTersisa));

      if (detikTersisa <= 0) {
        window.clearInterval(intervalId);
        setPengingatAktif(true);
        tampilkanNotifikasi(
          'warning',
          'Belum menerima email dalam 10 detik?',
          'Mohon isi kembali email Anda secara benar, atau periksa folder spam.',
          9000
        );
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [tahap, timerNonce, tampilkanNotifikasi]);

  // Cursor Glow Trail Effect (tidak diubah)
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

  const emailBersih = email.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailBersih);

  const mulaiTimerPengingat = () => {
    setSisaDetik(DURASI_PENGINGAT_DETIK);
    setPengingatAktif(false);
    setTimerNonce((prev) => prev + 1);
  };

  const kembaliKeInputEmail = () => {
    shouldFocusEmailRef.current = true;
    setTahap('email');
    setSisaDetik(0);
    setPengingatAktif(false);
    setError('');
    setInfo('');
    setSukses('');
    handleTutupToast();
  };

  const handleKirimKode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError('');
    setInfo('');
    setSukses('');

    if (!emailBersih || !emailValid) {
      const pesanError = 'Mohon isi kembali alamat email Anda dengan benar.';
      setError(pesanError);
      tampilkanNotifikasi('error', 'Email tidak valid', pesanError);
      emailInputRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      await requestPasswordReset(emailBersih);
      setTahap('verifikasi');
      setSukses('Silakan cek email Anda. Permintaan pemulihan kata sandi telah diproses.');
      setInfo(
        `Jika email ${emailBersih} terdaftar pada akun Biro, tautan pemulihan akan dikirim ke kotak masuk atau folder spam email tersebut.`
      );
      tampilkanNotifikasi(
        'success',
        'Silakan cek email Anda',
        `Tautan pemulihan dikirim ke ${emailBersih} jika akun terdaftar. Periksa kotak masuk atau folder spam.`
      );
      mulaiTimerPengingat();
    } catch (err) {
      const pesanError =
        err instanceof Error
          ? err.message
          : 'Gagal mengirim tautan pemulihan. Mohon isi kembali email Anda secara benar.';
      setError(pesanError);
      tampilkanNotifikasi('error', 'Pengiriman gagal', pesanError);
    } finally {
      setLoading(false);
    }
  };

  const handleKirimUlangKode = async () => {
    if (loading) return;

    setError('');
    setInfo('');
    setLoading(true);
    try {
      await requestPasswordReset(emailBersih);
      setSukses('Silakan cek email Anda. Tautan pemulihan baru telah dikirim.');
      setInfo(
        `Jika akun dengan email ${emailBersih} ditemukan, tautan pemulihan baru akan dikirim. Periksa kotak masuk maupun folder spam.`
      );
      tampilkanNotifikasi(
        'success',
        'Silakan cek email Anda',
        'Tautan pemulihan baru sedang dikirim ulang. Periksa kotak masuk atau folder spam.'
      );
      mulaiTimerPengingat();
    } catch (err) {
      const pesanError =
        err instanceof Error ? err.message : 'Gagal mengirim ulang tautan pemulihan.';
      setError(pesanError);
      tampilkanNotifikasi('error', 'Gagal kirim ulang', pesanError);
    } finally {
      setLoading(false);
    }
  };

  const langkahAktif = tahap === 'email' ? 1 : 2;
  const persentaseCountdown = Math.max(
    0,
    Math.min(100, (sisaDetik / DURASI_PENGINGAT_DETIK) * 100)
  );

  return (
    <div className="min-h-screen bg-[#EEF3F9] flex flex-col font-sans text-slate-800 relative">
      <style>{`
        @keyframes sibeoToastEnter {
          0% {
            opacity: 0;
            transform: translateY(-8px) translateX(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0) translateX(0);
          }
        }
        @keyframes sibeoStepSwap {
          0% {
            opacity: 0.35;
            transform: translateY(4px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-toast-enter {
          animation: sibeoToastEnter 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-step-swap {
          animation: sibeoStepSwap 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* Notifikasi Toast Mengambang */}
      {toast && (
        <div
          key={toast.id}
          role={toast.tipe === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`animate-toast-enter fixed top-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm bg-white rounded-xl border border-slate-200 border-l-4 shadow-[0_14px_32px_-10px_rgba(11,30,54,0.22)] p-4 flex items-start gap-3 ${
            toast.tipe === 'success'
              ? 'border-l-emerald-600'
              : toast.tipe === 'warning'
                ? 'border-l-amber-500'
                : 'border-l-red-600'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              toast.tipe === 'success'
                ? 'bg-emerald-50 text-emerald-600'
                : toast.tipe === 'warning'
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-red-50 text-red-600'
            }`}
          >
            {toast.tipe === 'success' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : toast.tipe === 'warning' ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#0B1E36] leading-snug">{toast.judul}</p>
            <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{toast.pesan}</p>
            {toast.tipe === 'warning' && tahap === 'verifikasi' && (
              <button
                type="button"
                onClick={kembaliKeInputEmail}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B1E36] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Isi kembali email sekarang</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleTutupToast}
            className="w-6 h-6 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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
                  background:
                    'radial-gradient(circle, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.08) 55%, transparent 75%)',
                }}
              />
              <div
                ref={glowMainRef}
                className="absolute top-0 left-0 w-[80px] h-[80px] rounded-full blur-md transition-opacity duration-500 will-change-transform"
                style={{
                  opacity: isCursorInside ? 1 : 0,
                  background:
                    'radial-gradient(circle, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0.12) 50%, transparent 75%)',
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
                  Pemulihan Akses Akun Biro
                </h1>
                <p className="text-xs text-blue-100/85 mt-3 leading-relaxed">
                  Verifikasi alamat email terdaftar untuk menerima tautan pengaturan ulang kata sandi akun Staf atau Kepala Biro Kemahasiswaan.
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

          {/* Sisi Kanan: Form Lupa Kata Sandi */}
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
                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                    tahap === 'verifikasi'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-200 text-[#0B1E36]'
                  }`}
                >
                  {tahap === 'verifikasi' ? (
                    <MailCheck className="w-5 h-5" />
                  ) : (
                    <KeyRound className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    {tahap === 'email' ? 'Atur Ulang Kata Sandi' : 'Silakan Cek Email Anda'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tahap === 'email'
                      ? 'Masukkan email akun Biro untuk menerima tautan pemulihan akses.'
                      : 'Buka email terdaftar Anda dan ikuti tautan untuk mengatur kata sandi baru.'}
                  </p>
                </div>
              </div>

              {/* Stepper Pemulihan Akun */}
              <div className="w-full grid grid-cols-2 gap-2 mt-6 text-[11px]">
                {[
                  { step: 1, label: '1. Verifikasi Email' },
                  { step: 2, label: '2. Periksa Kotak Masuk' },
                ].map((item) => {
                  const aktif = langkahAktif === item.step;
                  const selesai = langkahAktif > item.step;
                  return (
                    <div
                      key={item.step}
                      className={`py-2 px-3 rounded-lg border flex items-center justify-center gap-1.5 font-bold transition ${
                        aktif
                          ? 'bg-[#0B1E36] text-white border-[#0B1E36]'
                          : selesai
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-400 border-slate-200'
                      }`}
                    >
                      {selesai && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Pesan Error */}
              {error && (
                <div
                  role="alert"
                  className="animate-step-swap w-full mt-4 p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {/* Pesan Sukses */}
              {sukses && (
                <div
                  role="status"
                  className="animate-step-swap w-full mt-4 p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 font-medium flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{sukses}</span>
                </div>
              )}

              {/* TAHAP 1: EMAIL */}
              {tahap === 'email' && (
                <form
                  onSubmit={handleKirimKode}
                  noValidate
                  className="animate-step-swap w-full mt-6 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="email-reset-biro"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      Email Institusi Terdaftar
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={emailInputRef}
                        id="email-reset-biro"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="nama@unikadelasalle.ac.id"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-[#0B1E36]/15 focus:border-[#0B1E36] outline-none bg-white transition"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white font-bold text-xs rounded-lg shadow-xs transition duration-200 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Mengirim tautan...' : 'Kirim Tautan Pemulihan'}
                  </button>
                </form>
              )}

              {/* TAHAP 2: TAUTAN PEMULIHAN & PENGINGAT 10 DETIK */}
              {tahap === 'verifikasi' && (
                <div className="animate-step-swap w-full mt-5 space-y-3.5">
                  {info && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                      <p>{info}</p>
                    </div>
                  )}

                  {!pengingatAktif ? (
                    <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#0B1E36] shrink-0" />
                          <span>Memantau penerimaan tautan...</span>
                        </span>
                        <span className="font-bold text-[#0B1E36] tabular-nums">
                          {sisaDetik}d
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0B1E36] transition-all duration-1000 ease-linear rounded-full"
                          style={{ width: `${persentaseCountdown}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Jika dalam 10 detik belum masuk, Anda akan diingatkan untuk memeriksa kembali alamat email.
                      </p>
                    </div>
                  ) : (
                    <div
                      role="alert"
                      className="animate-step-swap p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-amber-900">
                          Belum menerima email dalam 10 detik?
                        </p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          Mohon isi kembali email Anda secara benar (pastikan penulisan{' '}
                          <span className="font-semibold break-all">{emailBersih}</span> sudah tepat), atau periksa folder spam.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={kembaliKeInputEmail}
                      className={`py-2.5 px-3 inline-flex items-center justify-center gap-1.5 border font-bold text-xs rounded-lg transition cursor-pointer ${
                        pengingatAktif
                          ? 'bg-amber-600 hover:bg-amber-700 border-amber-600 text-white'
                          : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Isi Kembali Email</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleKirimUlangKode}
                      disabled={loading}
                      className="py-2.5 px-3 inline-flex items-center justify-center gap-1.5 bg-[#0B1E36] hover:bg-[#13335C] text-white font-bold text-xs rounded-lg shadow-xs transition duration-200 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>{loading ? 'Mengirim...' : 'Kirim Ulang Tautan'}</span>
                    </button>
                  </div>
                </div>
              )}

              <p className="text-center text-xs text-slate-500 mt-5">
                Sudah mengingat kata sandi?{' '}
                <Link
                  to="/biro/login"
                  className="text-[#1B437C] hover:underline font-bold"
                >
                  Masuk ke Akun Biro
                </Link>
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-100 pt-4">
              <span>Tautan pemulihan hanya berlaku untuk email terdaftar.</span>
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

export default LupaPasswordBiro;