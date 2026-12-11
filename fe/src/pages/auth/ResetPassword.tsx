import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { setAccessToken } from '../../services/backend/apiClient';
import { signOutUser, updateAuthenticatedPassword } from '../../services/backend/authService';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let mounted = true;

    // Supabase dapat mengembalikan token melalui URL hash (implicit flow)
    // atau query `code` (PKCE flow). Sesi lama yang kebetulan masih tersimpan
    // tidak boleh dianggap sebagai sesi pemulihan password.
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const hasRecoveryCallback =
      hashParams.get('type') === 'recovery' ||
      searchParams.get('type') === 'recovery' ||
      searchParams.has('code');

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        setAccessToken(session.access_token);
        setError('');
        setReady(true);
      }
    });

    // Fallback untuk callback yang sudah diproses sebelum komponen selesai
    // memasang listener. Hanya diterima jika URL memang berasal dari callback.
    void supabase.auth.getSession().then(({ data: sessionData, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) {
        setError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
        return;
      }
      if (hasRecoveryCallback && sessionData.session) {
        setAccessToken(sessionData.session.access_token);
        setReady(true);
      }
    }).catch(() => {
      if (mounted) {
        setError('Sesi pemulihan tidak dapat diverifikasi. Minta tautan pemulihan baru.');
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const validPassword = password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!validPassword) {
      setError('Kata sandi minimal 8 karakter dan harus mengandung huruf kapital, angka, serta karakter khusus.');
      return;
    }
    if (password !== confirmation) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const role = await updateAuthenticatedPassword(password);
      setSuccess('Kata sandi berhasil diperbarui. Sesi pemulihan telah diakhiri. Silakan masuk kembali menggunakan kata sandi baru.');
      setReady(false);
      await signOutUser();
      const loginPath = ['bem', 'bpm', 'mpm'].includes(role) ? '/ormawa/login' : '/biro/login';
      window.setTimeout(() => navigate(loginPath), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kata sandi gagal diperbarui.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F4F7FC] flex items-center justify-center p-4">
      <section className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-7">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-[#1B437C] flex items-center justify-center mb-5">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Buat Kata Sandi Baru</h1>
        <p className="text-xs text-gray-500 mt-2">Gunakan tautan pemulihan dari email untuk menetapkan kata sandi akun SI-BEO.</p>
        {!isSupabaseConfigured && <p className="mt-5 p-3 rounded-lg bg-amber-50 text-amber-800 text-xs">Backend Supabase belum dikonfigurasi.</p>}
        {error && <p className="mt-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</p>}
        {success && <p className="mt-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">{success}</p>}
        {ready ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block text-xs font-semibold text-gray-700">Kata sandi baru
              <span className="relative block mt-1"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm outline-none focus:border-[#1B437C]" /></span>
            </label>
            <label className="block text-xs font-semibold text-gray-700">Konfirmasi kata sandi
              <span className="relative block mt-1"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" required className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm outline-none focus:border-[#1B437C]" /></span>
            </label>
            <button type="submit" disabled={loading} className="w-full py-2.5 bg-[#1B437C] hover:bg-[#12365F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg">{loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</button>
          </form>
        ) : (
          <div className="mt-6 space-y-3 text-xs text-gray-600">
            <p>Tautan pemulihan belum terdeteksi. Buka tautan terbaru yang dikirim ke email Anda. Jika tautan kedaluwarsa, minta tautan baru dari halaman Lupa Kata Sandi.</p>
            <Link to="/biro/lupa-password" className="block text-[#1B437C] font-semibold hover:underline">Kembali ke pemulihan akun Biro</Link>
            <Link to="/ormawa/lupa-password" className="block text-[#1B437C] font-semibold hover:underline">Kembali ke pemulihan akun Ormawa</Link>
          </div>
        )}
      </section>
    </main>
  );
}
