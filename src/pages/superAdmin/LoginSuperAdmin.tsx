import React, { useState } from 'react';
import { Eye, EyeOff, User, Lock, Shield, ArrowLeft, Settings, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { startSession } from '../../utils/authStorage';

export const LoginSuperAdmin: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    setTimeout(() => {
      if (identifier.trim().length > 0 && password === 'superadmin123') {
        startSession('superadmin');
        window.location.href = '/superadmin/dashboard';
      } else {
        setError('Email/username atau kata sandi tidak valid. Gunakan sandi: superadmin123');
        setLoading(false);
      }
    }, 400);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px]">

        {/* SISI KIRI: PANEL SUPER ADMIN */}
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
              <h1 className="text-lg font-bold">Super Admin</h1>
            </div>

            <div className="mt-10">
              <div className="w-8 h-1 bg-blue-400 mb-4 rounded-full"></div>
              <h2 className="text-2xl font-bold leading-tight">
                Otoritas penuh atas akses pengguna dan registrasi.
              </h2>
              <p className="text-sm text-blue-100 mt-3 leading-relaxed">
                Verifikasi pendaftaran akun baru, kelola hak akses Biro Kemahasiswaan maupun Ormawa, dan atur pembukaan registrasi sistem.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-blue-400/30">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Persetujuan Akun</p>
                <p className="text-[11px] text-blue-200">Validasi pendaftaran Biro, BEM, BPM, dan MPM</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Settings className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Kontrol Registrasi</p>
                <p className="text-[11px] text-blue-200">Buka atau tutup pendaftaran mandiri kapan saja</p>
              </div>
            </div>

            <p className="text-[10px] text-blue-300 italic pt-2">Satu Akses, Beragam Peluang.</p>
          </div>
        </div>

        {/* SISI KANAN: FORM LOGIN */}
        <div className="md:col-span-7 p-8 md:p-12 flex flex-col justify-between relative bg-white">
          <div className="absolute top-6 left-6 right-6 md:left-8 md:right-12 flex justify-between items-center">
            <Link
              to="/biro/login"
              title="Kembali ke Login Biro Kemahasiswaan"
              className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 flex items-center justify-center shadow-sm transition duration-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#1B437C]" />
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-100">
              <Shield className="w-3.5 h-3.5" />
              Akses administrator utama
            </span>
          </div>

          <div className="flex flex-col items-center mt-12">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-20 h-20 object-contain mb-6 rounded-xl bg-white p-1 shadow border border-gray-100"
            />

            <h3 className="text-2xl font-bold text-gray-800">Super Admin</h3>
            <p className="text-xs text-gray-500 mt-1">
              Masuk untuk mengatur mengelola SI-BEO.
            </p>

            {error && (
              <div className="w-full mt-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg border border-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="w-full mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Email atau username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Masukkan email atau username"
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
                    placeholder="Masukkan kata sandi (superadmin123)"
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

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-gray-600">
                <span className="font-semibold text-gray-700">Akun Demo Super Admin:</span> sandi <code className="font-mono font-bold text-blue-700">superadmin123</code>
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

export default LoginSuperAdmin;