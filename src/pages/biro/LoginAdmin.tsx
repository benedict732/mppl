import React, { useState } from 'react';
import { Eye, EyeOff, User, Lock, GraduationCap, Users, Shield, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { startSession } from '../../utils/authStorage';
import { ambilSemuaAkun } from '../../utils/akunStorage';

export const LoginAdmin: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const daftarAkun = ambilSemuaAkun().filter((a) => a.role === 'biro');
      const akunTerdaftar = daftarAkun.find(
        (akun) => akun.email.toLowerCase() === identifier.trim().toLowerCase() && akun.password === password
      );

      if (akunTerdaftar) {
        if (akunTerdaftar.status === 'pending') {
          setError('Akun Anda masih menunggu persetujuan Super Admin.');
          return;
        }
        if (akunTerdaftar.status === 'nonaktif') {
          setError('Akun Anda telah dinonaktifkan oleh Super Admin.');
          return;
        }
        startSession('biro');
        window.location.href = '/biro/dashboard';
        return;
      }

      if (password === 'admin123') {
        startSession('biro');
        window.location.href = '/biro/dashboard';
      } else {
        setError('Email atau kata sandi tidak valid. Gunakan sandi: admin123');
      }
    } catch (err) {
      setError('Terjadi kesalahan pada sistem. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      {/* Card Container 2 Sisi */}
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-145">
        
        {/* Sisi Kiri: Panel Biro (Biru) */}
        <div className="md:col-span-5 bg-[#1B437C] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 shadow"
              />
              <span className="font-bold text-xl tracking-wide">SI-BEO</span>
            </div>

            <div className="mt-4 border-t border-blue-400/30 pt-4">
              <p className="text-xs font-semibold text-blue-200 tracking-wider uppercase">
                RUANG ADMINISTRASI
              </p>
              <h1 className="text-lg font-bold">Biro Kemahasiswaan</h1>
            </div>

            <div className="mt-10">
              <div className="w-8 h-1 bg-blue-400 mb-4 rounded-full"></div>
              <h2 className="text-2xl font-bold leading-tight">
                Informasi yang jelas, peluang yang terbuka.
              </h2>
              <p className="text-sm text-blue-100 mt-3 leading-relaxed">
                Kelola informasi beasiswa dan organisasi mahasiswa secara terpusat, terarah, dan bertanggung jawab.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-blue-400/30">
            <div className="flex items-start gap-3">
              <GraduationCap className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Informasi beasiswa</p>
                <p className="text-[11px] text-blue-200">Publikasi, persyaratan, dan tenggat</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Organisasi mahasiswa</p>
                <p className="text-[11px] text-blue-200">Profil, kegiatan, dan rekrutmen</p>
              </div>
            </div>

            <p className="text-[10px] text-blue-300 italic pt-2">Satu Akses, Beragam Peluang.</p>
          </div>
        </div>

        {/* Sisi Kanan: Form Login */}
        <div className="md:col-span-7 p-8 md:p-12 flex flex-col justify-between relative bg-white">
          
          {/* Header Kanan: Tombol Panah Kembali di Kiri Atas & Badge Akses Administrator di Kanan */}
          <div className="absolute top-6 left-6 right-6 md:left-8 md:right-12 flex justify-between items-center">
            <Link 
              to="/" 
              title="Kembali ke Beranda Visitor"
              className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 flex items-center justify-center shadow-sm transition duration-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#1B437C]" />
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-100">
              <Shield className="w-3.5 h-3.5" />
              Akses administrator
            </span>
          </div>

          <div className="flex flex-col items-center mt-12">
            {/* Logo kampus di atas form */}
            <img
              src="/logo.jpg" 
              alt="Logo Kampus"
              className="w-20 h-20 object-contain mb-6 rounded-xl bg-white p-1 shadow border border-gray-100"
            />

            <h3 className="text-2xl font-bold text-gray-800">Biro Kemahasiswaan</h3>
            <p className="text-xs text-gray-500 mt-1">
              Masuk untuk mengelola informasi beasiswa dan ormawa.
            </p>

            {error && (
              <div className="w-full mt-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg border border-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="w-full mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Masukkan email"
                    className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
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
                    placeholder="Masukkan kata sandi (admin123)"
                    className="w-full pl-9 pr-10 py-2.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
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
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow transition duration-200 mt-2 cursor-pointer"
              >
                {loading ? 'Memproses...' : 'Login'}
              </button>

              <div className="text-center text-xs text-gray-500 space-y-1">
                <p>
                  Belum punya akun?{' '}
                  <Link to="/biro/buat-akun" className="text-blue-600 hover:underline font-semibold">
                    Buat akun
                  </Link>
                </p>
                <p>
                  Masuk sebagai Super Admin?{' '}
                  <Link to="/superadmin/login" className="text-[#1B437C] hover:underline font-semibold">
                    Klik di sini
                  </Link>
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-gray-600">
                <span className="font-semibold text-gray-700">Akun Demo Biro:</span> sandi <code className="font-mono font-bold text-blue-700">admin123</code>
              </div>
            </form>
          </div>

          <div className="flex justify-between items-center text-[10px] text-gray-400 border-t border-gray-100 pt-4 mt-8">
            <span>© 2026 SI-BEO</span>
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3" /> Hanya untuk pengelola berwenang
            </span>
          </div>
        </div>

      </div>
    </div>
  );
};

export default LoginAdmin;