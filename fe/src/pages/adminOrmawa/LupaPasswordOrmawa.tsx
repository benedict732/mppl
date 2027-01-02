import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  RotateCcw,
  Send,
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

export const LupaPasswordOrmawa: React.FC = () => {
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

  // Hitung mundur pengingat 10 detik setelah tautan dikirim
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
        `Jika email ${emailBersih} terdaftar pada akun Ormawa, tautan pemulihan akan dikirim ke kotak masuk atau folder spam.`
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
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await requestPasswordReset(emailBersih);
      setSukses('Silakan cek email Anda. Tautan pemulihan baru telah dikirim.');
      setInfo(
        `Jika akun dengan email ${emailBersih} ditemukan, tautan pemulihan baru akan dikirim. Periksa kotak masuk dan folder spam.`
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
    <div className="min-h-screen bg-[#EEF2F6] flex flex-col font-sans text-slate-800 relative">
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
          className={`animate-toast-enter fixed top-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm bg-white rounded-xl border border-slate-200 border-l-4 shadow-[0_14px_32px_-10px_rgba(7,22,42,0.22)] p-4 flex items-start gap-3 ${
            toast.tipe === 'success'
              ? 'border-l-emerald-600'
              : toast.tipe === 'warning'
                ? 'border-l-amber-500'
                : 'border-l-rose-600'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              toast.tipe === 'success'
                ? 'bg-emerald-50 text-emerald-600'
                : toast.tipe === 'warning'
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-rose-50 text-rose-600'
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
            <p className="text-xs font-bold text-[#08172B] leading-snug">{toast.judul}</p>
            <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{toast.pesan}</p>
            {toast.tipe === 'warning' && tahap === 'verifikasi' && (
              <button
                type="button"
                onClick={kembaliKeInputEmail}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#08172B] hover:underline cursor-pointer"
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

      {/* Area Kartu Utama */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 py-10">
        <div className="w-full max-w-[960px] bg-white rounded-2xl shadow-[0_20px_50px_-15px_rgba(7,22,42,0.12)] border border-slate-200/70 overflow-hidden flex flex-col md:flex-row min-h-[560px]">
          {/* Panel Kiri: Form Lupa Kata Sandi */}
          <div className="w-full md:w-[56%] p-8 sm:p-10 md:p-11 flex flex-col justify-between bg-white order-1">
            <div>
              {/* Bar Atas */}
              <div className="flex items-center justify-between gap-3 pb-5 border-b border-slate-100">
                <Link
                  to="/ormawa/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#08172B] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Masuk</span>
                </Link>
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  PORTAL ORMAWA
                </span>
              </div>

              {/* Header Judul (Rata Kiri seperti Halaman Login) */}
              <div className="mt-8 flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-center text-[#08172B] shrink-0 shadow-sm">
                  {tahap === 'verifikasi' ? (
                    <MailCheck className="w-5 h-5 text-emerald-700" />
                  ) : (
                    <KeyRound className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="text-[22px] sm:text-2xl font-bold text-[#08172B] tracking-tight leading-snug">
                    {tahap === 'email' ? 'Lupa Kata Sandi' : 'Silakan Cek Email Anda'}
                  </h1>
                  <p className="text-xs sm:text-[12.5px] text-slate-500 mt-1 leading-relaxed">
                    {tahap === 'email'
                      ? 'Masukkan email akun BEM, BPM, MPM, maupun akun bersama UKM untuk menerima tautan pemulihan.'
                      : 'Buka email terdaftar Anda dan ikuti tautan pemulihan untuk menetapkan kata sandi baru.'}
                  </p>
                </div>
              </div>

              {/* Indikator Langkah */}
              <div className="grid grid-cols-2 gap-2.5 mt-6 text-[11px]">
                {[
                  { step: 1, label: '1. Email Akun' },
                  { step: 2, label: '2. Cek Email' },
                ].map((item) => {
                  const aktif = langkahAktif === item.step;
                  const selesai = langkahAktif > item.step;
                  return (
                    <div
                      key={item.step}
                      className={`h-9 px-3 rounded-lg border flex items-center justify-center gap-1.5 font-semibold transition-colors ${
                        aktif
                          ? 'bg-[#08172B] text-white border-[#08172B]'
                          : selesai
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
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
                  className="animate-step-swap mt-4 p-3 bg-rose-50 text-rose-700 text-xs rounded-lg border border-rose-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {/* Pesan Sukses */}
              {sukses && (
                <div
                  role="status"
                  className="animate-step-swap mt-4 p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{sukses}</span>
                </div>
              )}

              {/* TAHAP 1: INPUT EMAIL */}
              {tahap === 'email' && (
                <form
                  onSubmit={handleKirimKode}
                  noValidate
                  className="animate-step-swap mt-6 space-y-5"
                >
                  <div>
                    <label
                      htmlFor="email-reset-ormawa"
                      className="block text-xs font-semibold text-[#08172B] mb-1.5"
                    >
                      Email akun
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={emailInputRef}
                        id="email-reset-ormawa"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="nama@kampus.ac.id"
                        className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300/90 rounded-lg text-xs sm:text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#08172B] focus:ring-2 focus:ring-[#08172B]/10 outline-none transition-colors"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#08172B] hover:bg-[#10294A] disabled:opacity-60 text-white font-semibold text-xs sm:text-[13px] rounded-lg transition-colors cursor-pointer"
                  >
                    <span>{loading ? 'Mengirim tautan...' : 'Kirim Tautan Pemulihan'}</span>
                  </button>
                </form>
              )}

              {/* TAHAP 2: CEK EMAIL & PENGINGAT 10 DETIK */}
              {tahap === 'verifikasi' && (
                <div className="animate-step-swap mt-5 space-y-3.5">
                  {info && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
                      <p>{info}</p>
                    </div>
                  )}

                  {!pengingatAktif ? (
                    <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#08172B] shrink-0" />
                          <span>Memantau penerimaan tautan...</span>
                        </span>
                        <span className="font-bold text-[#08172B] tabular-nums">
                          {sisaDetik}d
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#08172B] transition-all duration-1000 ease-linear rounded-full"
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
                      className={`h-10 px-3 inline-flex items-center justify-center gap-1.5 border font-semibold text-xs rounded-lg transition-colors cursor-pointer ${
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
                      className="h-10 px-3 inline-flex items-center justify-center gap-1.5 bg-[#08172B] hover:bg-[#10294A] disabled:opacity-60 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>{loading ? 'Mengirim...' : 'Kirim Ulang Tautan'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Kecil Panel Kiri */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100 pt-5 mt-8">
              <p>
                Sudah ingat kata sandi?{' '}
                <Link
                  to="/ormawa/login"
                  className="font-semibold text-[#08172B] hover:underline"
                >
                  Masuk
                </Link>
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <Lock className="w-3.5 h-3.5" />
                <span>Khusus pengelola terverifikasi</span>
              </span>
            </div>
          </div>

          {/* Panel Kanan: Identitas SI-BEO Midnight Navy */}
          <div className="w-full md:w-[44%] bg-[#07162A] text-white p-8 sm:p-10 relative overflow-hidden flex flex-col justify-between order-2">
            {/* Aksen Lengkungan Halus seperti Halaman Login */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full border border-white/[0.04]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full border border-white/[0.04]"
            />

            <div className="relative z-10">
              <div className="flex items-center gap-3">
                <img
                  src="/logo sibeo.jpeg"
                  alt="Logo SI-BEO"
                  className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 shrink-0"
                />
                <div>
                  <p className="text-sm font-bold text-white leading-tight">SI-BEO</p>
                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
                    Biro Kemahasiswaan
                  </p>
                </div>
              </div>

              <div className="border-t border-white/10 my-6" />

              <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                PEMULIHAN AKUN
              </p>
              <h2 className="text-[22px] sm:text-2xl font-bold text-white leading-snug tracking-[-0.02em] mt-2.5">
                Atur ulang akses akun secara aman dan terkendali.
              </h2>
              <p className="text-xs sm:text-[12.5px] text-slate-400 leading-relaxed mt-3">
                Verifikasi email yang terdaftar untuk kembali mengelola dokumen kegiatan, revisi, struktur pengurus, dan pendataan anggota.
              </p>
            </div>

            <div className="relative z-10 mt-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 mb-3">
                CAKUPAN HAK AKSES
              </p>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden grid grid-cols-2">
                <div className="p-3.5 border-r border-b border-white/10">
                  <p className="text-xs font-bold text-white">BEM</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Eksekutif &amp; kegiatan</p>
                </div>
                <div className="p-3.5 border-b border-white/10">
                  <p className="text-xs font-bold text-white">BPM</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Perwakilan mahasiswa</p>
                </div>
                <div className="p-3.5 border-r border-white/10">
                  <p className="text-xs font-bold text-white">MPM</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Kegiatan &amp; Laporan</p>
                </div>
                <div className="p-3.5">
                  <p className="text-xs font-bold text-white">UKM</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Satu akun bersama unit</p>
                </div>
              </div>

              <div className="border-t border-white/10 pt-5 mt-6">
                <p className="text-[11px] text-slate-400">Satu Akses, Beragam Peluang.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-[#EEF2F6] border-t border-slate-200/80 py-4 px-4 text-center">
        <p className="text-xs text-slate-500">
          © 2026 SI-BEO · Sistem Informasi Beasiswa &amp; Ormawa
        </p>
      </footer>
    </div>
  );
};

export default LupaPasswordOrmawa;