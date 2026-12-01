import React, { useState } from 'react';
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
import { daftarkanAkunBaru } from '../../utils/akunStorage';

export const BuatAkun: React.FC = () => {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rolePilihan, setRolePilihan] = useState<'bem' | 'bpm' | 'mpm'>('bem');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [sukses, setSukses] = useState('');
  const [loading, setLoading] = useState(false);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());
  const syaratMinimal8 = password.length >= 8;
  const syaratKapital = /[A-Z]/.test(password);
  const syaratAngka = /[0-9]/.test(password);
  const syaratKarakterUnik = /[^A-Za-z0-9]/.test(password);
  const kataSandiValid = syaratMinimal8 && syaratKapital && syaratAngka && syaratKarakterUnik;

  const handleBuatAkun = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSukses('');
    setLoading(true);

    setTimeout(() => {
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

      const hasil = daftarkanAkunBaru(bersihId, password, rolePilihan);
      setLoading(false);

      if (!hasil.ok) {
        setError(hasil.pesan);
        return;
      }

      setSukses(hasil.pesan);
      setTimeout(() => {
        navigate('/ormawa/login');
      }, 1500);
    }, 400);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row min-h-[580px]">

        {/* SISI KIRI: FORM BUAT AKUN ORMAWA */}
        <div className="w-full md:w-7/12 p-8 md:p-12 flex flex-col justify-between relative bg-white order-1">

          {/* Header Kiri: Tombol Kembali & Badge */}
          <div className="flex justify-between items-center gap-2">
            <Link
              to="/ormawa/login"
              title="Kembali ke Halaman Masuk"
              className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 flex items-center justify-center shadow-sm transition duration-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[#1B437C]" />
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-100">
              <Shield className="w-3.5 h-3.5 shrink-0" />
              Pendaftaran pengelola organisasi mahasiswa
            </span>
          </div>

          <div className="flex flex-col items-center mt-6">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-20 h-20 object-contain mb-5 rounded-xl bg-white p-1 shadow border border-gray-100"
            />

            <h3 className="text-2xl font-bold text-gray-800">Buat Akun Organisasi</h3>
            <p className="text-xs text-gray-500 mt-1 text-center">
              Daftarkan akun baru menggunakan email untuk mengakses ruang administrasi organisasi mahasiswa.
            </p>

            {error && (
              <div className="w-full mt-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg border border-red-200">
                {error}
              </div>
            )}

            {sukses && (
              <div className="w-full mt-4 p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200">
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
                    placeholder="Masukkan kata sandi baru"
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

                <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1 text-[11px]">
                  <p className="font-semibold text-gray-700">Ketentuan kata sandi:</p>
                  <p className={`flex items-center gap-1.5 ${syaratMinimal8 ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {syaratMinimal8 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    Minimal 8 karakter
                  </p>
                  <p className={`flex items-center gap-1.5 ${syaratKapital ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {syaratKapital ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    Mengandung huruf kapital (A–Z)
                  </p>
                  <p className={`flex items-center gap-1.5 ${syaratAngka ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {syaratAngka ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    Mengandung angka (0–9)
                  </p>
                  <p className={`flex items-center gap-1.5 ${syaratKarakterUnik ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {syaratKarakterUnik ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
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
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  <option value="bem">Badan Eksekutif Mahasiswa (BEM)</option>
                  <option value="bpm">Badan Perwakilan Mahasiswa (BPM)</option>
                  <option value="mpm">Majelis Permusyawaratan Mahasiswa (MPM)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow transition duration-200 mt-2 cursor-pointer"
              >
                {loading ? 'Memproses...' : 'Buat Akun'}
              </button>

              <p className="text-center text-xs text-gray-500">
                Sudah memiliki akun?{' '}
                <Link to="/ormawa/login" className="text-blue-600 hover:underline font-semibold">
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
        <div className="w-full md:w-5/12 bg-[#1B437C] text-white p-8 flex flex-col justify-between order-2">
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
                REGISTRASI PENGELOLA
              </p>
              <h1 className="text-lg font-bold">Organisasi Mahasiswa</h1>
            </div>

            <div className="mt-10">
              <div className="w-8 h-1 bg-amber-400 mb-4 rounded-full"></div>
              <h2 className="text-2xl font-bold leading-tight">
                Mulai kelola kegiatan dan data organisasi lebih rapi.
              </h2>
              <p className="text-sm text-blue-100 mt-3 leading-relaxed">
                Daftarkan email resmi pengelola untuk mengajukan akses ke portal administrasi BEM, BPM, atau MPM.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-blue-400/30">
            <div className="flex items-start gap-3">
              <UserPlus className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Aktivasi &amp; Persetujuan</p>
                <p className="text-[11px] text-blue-200">Akun diverifikasi sebelum akses penuh dibuka</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Peran Terstruktur</p>
                <p className="text-[11px] text-blue-200">Sesuaikan hak akses dengan organisasi Anda</p>
              </div>
            </div>

            <p className="text-[10px] text-blue-300 italic pt-2">Satu Akses, Beragam Peluang.</p>
          </div>
        </div>

      </div>
    </div>
  );
};

export default BuatAkun;