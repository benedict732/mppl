import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { endSession } from '../../utils/authStorage';
import { listAccounts, setAccountStatus, deleteAccount } from '../../services/backend/accountService';
import { getRegistrationSettings, updateRegistrationSettings, type RegistrationSettings } from '../../services/backend/settingsService';
import type { AccountStatus, OperationalRole } from '../../services/backend/authService';

type RoleAkun = OperationalRole;
type StatusAkun = AccountStatus;
type AkunPengguna = { id: string; email: string; role: RoleAkun; status: StatusAkun; tanggalDaftar: string };
type PengaturanRegistrasi = RegistrationSettings;

const labelRole = (role: RoleAkun): string => {
  if (role === 'biro') return 'Biro Kemahasiswaan';
  return role.toUpperCase();
};

const badgeStatus = (status: StatusAkun): string => {
  if (status === 'aktif') return 'bg-emerald-100 text-emerald-700';
  if (status === 'pending') return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-700';
};

const labelStatus = (status: StatusAkun): string => {
  if (status === 'aktif') return 'Aktif';
  if (status === 'pending') return 'Menunggu Persetujuan';
  return 'Nonaktif';
};

export const DashboardSuperAdmin: React.FC = () => {
  const [daftarAkun, setDaftarAkun] = useState<AkunPengguna[]>([]);
  const [filterRole, setFilterRole] = useState<'semua' | RoleAkun>('semua');
  const [pengaturan, setPengaturan] = useState<PengaturanRegistrasi>({
    bukaOrmawa: true,
    bukaBiro: true,
  });
  const [akunToDelete, setAkunToDelete] = useState<AkunPengguna | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatData = useCallback(async () => {
    try {
      const [accounts, settings] = await Promise.all([listAccounts(), getRegistrationSettings()]);
      const normalized = (accounts as Array<{ id: string; email: string; role: string; status: string; created_at: string }>)
        .filter((account) => account.role !== 'superadmin')
        .map((account) => ({ id: account.id, email: account.email, role: account.role as RoleAkun, status: account.status as StatusAkun, tanggalDaftar: account.created_at }));
      setDaftarAkun(normalized);
      setPengaturan(settings);
    } catch (error) {
      console.error('Gagal memuat akun dan pengaturan:', error);
      alert(error instanceof Error ? error.message : 'Gagal memuat data akun.');
    }
  }, []);

  useEffect(() => {
    muatData();
    window.addEventListener('storage', muatData);
    window.addEventListener('focus', muatData);
    return () => {
      window.removeEventListener('storage', muatData);
      window.removeEventListener('focus', muatData);
    };
  }, [muatData]);

  const handleToggleRegistrasi = async (target: 'bukaOrmawa' | 'bukaBiro') => {
    const baru = { ...pengaturan, [target]: !pengaturan[target] };
    try {
      await updateRegistrationSettings(baru);
      setPengaturan(baru);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Pengaturan gagal disimpan.');
    }
  };

  const handleUbahStatus = async (id: string, status: StatusAkun) => {
    try {
      await setAccountStatus(id, status);
      await muatData();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Status akun gagal diperbarui.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!akunToDelete) return;
    try {
      await deleteAccount(akunToDelete.id);
      setAkunToDelete(null);
      await muatData();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Akun gagal dihapus.');
    }
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    endSession();
    window.location.href = '/superadmin/login';
  };

  const akunTersaring =
    filterRole === 'semua' ? daftarAkun : daftarAkun.filter((a) => a.role === filterRole);

  const totalAkun = daftarAkun.length;
  const totalPending = daftarAkun.filter((a) => a.status === 'pending').length;
  const totalAktif = daftarAkun.filter((a) => a.status === 'aktif').length;
  const totalNonaktif = daftarAkun.filter((a) => a.status === 'nonaktif').length;

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI (GAYA BIRO) */}
      <aside className="sticky top-0 h-screen w-64 bg-linear-to-b from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white flex flex-col justify-between p-4 shrink-0 border-r border-white/10 shadow-[4px_0_24px_rgba(11,30,54,0.18)] overflow-y-auto">
        <div>
          <div className="flex items-center gap-3 mb-6 p-2.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-xl shrink-0 bg-white p-1 shadow-sm"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block truncate">
                SUPER ADMIN
              </span>
              <span className="text-[11px] text-blue-100/80 block truncate">
                Kendali Sistem SI-BEO
              </span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            <Link
              to="/superadmin/dashboard"
              className="group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 bg-white/12 text-white font-semibold border border-white/15 shadow-sm"
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-amber-400 rounded-r-full" />
              <UserCheck className="w-4 h-4 shrink-0 text-amber-300" />
              <span>Manajemen Akun &amp; Akses</span>
            </Link>
          </nav>
        </div>

        <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-white truncate">Super Admin</p>
              <p className="text-[10px] text-blue-200/70 truncate">Sesi Aktif</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 bg-rose-500/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-400/25 hover:border-rose-500 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-[#1B437C] uppercase font-bold tracking-widest">
              SUPER ADMIN / KONTROL AKSES
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Manajemen Akun &amp; Registrasi
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Setujui pendaftaran akun Biro Kemahasiswaan maupun Organisasi Mahasiswa serta atur pembukaan registrasi.
            </p>
          </div>
        </div>

        {/* KARTU RINGKASAN AKUN */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 shrink-0"
        >
          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B5299] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Total Akun</span>
              <span className="text-2xl font-extrabold text-gray-900">{totalAkun}</span>
              <span className="text-[10px] text-gray-400 block">Seluruh akun terdaftar</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Menunggu Persetujuan</span>
              <span className="text-2xl font-extrabold text-amber-600">{totalPending}</span>
              <span className="text-[10px] text-gray-400 block">Perlu verifikasi Super Admin</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Akun Aktif</span>
              <span className="text-2xl font-extrabold text-emerald-600">{totalAktif}</span>
              <span className="text-[10px] text-gray-400 block">Dapat masuk ke sistem</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Akun Nonaktif</span>
              <span className="text-2xl font-extrabold text-rose-600">{totalNonaktif}</span>
              <span className="text-[10px] text-gray-400 block">Akses ditangguhkan</span>
            </div>
          </div>
        </div>

        {/* PENGATURAN AKSES PENDAFTARAN */}
        <section
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6 shrink-0"
        >
          <div className="border-b border-gray-100 pb-3.5 mb-4">
            <h2 className="text-sm font-bold text-gray-900">Pengaturan Akses Registrasi</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Buka atau tutup formulir pembuatan akun baru pada halaman login Ormawa dan Biro Kemahasiswaan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between gap-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200/80">
              <div>
                <p className="text-xs font-bold text-gray-900">
                  Registrasi Akun Organisasi Mahasiswa
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Status: {pengaturan.bukaOrmawa ? 'Dibuka untuk pendaftaran baru' : 'Ditutup sementara'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleRegistrasi('bukaOrmawa')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer shrink-0 shadow-sm ${
                  pengaturan.bukaOrmawa
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-600 hover:bg-slate-700'
                }`}
              >
                {pengaturan.bukaOrmawa ? 'Aktif (Tutup)' : 'Nonaktif (Buka)'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200/80">
              <div>
                <p className="text-xs font-bold text-gray-900">
                  Registrasi Akun Biro Kemahasiswaan
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Status: {pengaturan.bukaBiro ? 'Dibuka untuk pendaftaran baru' : 'Ditutup sementara'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleRegistrasi('bukaBiro')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer shrink-0 shadow-sm ${
                  pengaturan.bukaBiro
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-600 hover:bg-slate-700'
                }`}
              >
                {pengaturan.bukaBiro ? 'Aktif (Tutup)' : 'Nonaktif (Buka)'}
              </button>
            </div>
          </div>
        </section>

        {/* TABEL DAFTAR AKUN TERDAFTAR */}
        <section
          style={{ animationDelay: '220ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-24 shrink-0"
        >
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Daftar Akun Terdaftar</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Kelola persetujuan pendaftaran dan status akses pengguna SI-BEO.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {(['semua', 'biro', 'bem', 'bpm', 'mpm'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilterRole(item)}
                  className={`px-3.5 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                    filterRole === item
                      ? 'bg-[#1B5299] text-white shadow-sm'
                      : 'bg-slate-50/90 text-gray-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item === 'semua' ? 'Semua' : item === 'biro' ? 'Biro' : item.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">HAK AKSES</th>
                  <th className="p-3.5">EMAIL</th>
                  <th className="p-3.5">TANGGAL DAFTAR</th>
                  <th className="p-3.5">STATUS AKUN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {akunTersaring.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-gray-400 font-medium">
                      Belum ada akun terdaftar pada kategori ini.
                    </td>
                  </tr>
                ) : (
                  akunTersaring.map((akun) => (
                    <tr key={akun.id} className="hover:bg-slate-50/60 transition">
                      <td className="p-3.5 font-bold text-gray-900">{labelRole(akun.role)}</td>
                      <td className="p-3.5 text-gray-600">{akun.email}</td>
                      <td className="p-3.5 text-gray-500">
                        {new Date(akun.tanggalDaftar).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatus(akun.status)}`}
                        >
                          {labelStatus(akun.status)}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex justify-center items-center gap-1.5">
                          {akun.status !== 'aktif' && (
                            <button
                              type="button"
                              onClick={() => handleUbahStatus(akun.id, 'aktif')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer shadow-sm"
                            >
                              Setujui
                            </button>
                          )}
                          {akun.status === 'aktif' && (
                            <button
                              type="button"
                              onClick={() => handleUbahStatus(akun.id, 'nonaktif')}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer shadow-sm"
                            >
                              Nonaktifkan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setAkunToDelete(akun)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* FOOTER BAWAH */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-gray-400">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>

          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL KONFIRMASI HAPUS AKUN */}
      {akunToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setAkunToDelete(null)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200/80 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <h3 className="text-sm font-bold text-gray-900">Hapus Akun Ini?</h3>
              <button
                type="button"
                onClick={() => setAkunToDelete(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-center">
              <p className="text-xs text-gray-500 mb-5 px-2 leading-relaxed">
                Apakah Anda yakin ingin menghapus akun{' '}
                <span className="font-bold text-gray-800">
                  &ldquo;{labelRole(akunToDelete.role)} ({akunToDelete.email})&rdquo;
                </span>
                ? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAkunToDelete(null)}
                  className="py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI LOGOUT */}
      {isLogoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setIsLogoutModalOpen(false)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200/80 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <h3 className="text-sm font-bold text-gray-900">Konfirmasi Keluar</h3>
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-center">
              <div className="my-3 flex justify-center">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-7 h-7" />
                </div>
              </div>
              <p className="text-xs text-gray-500 mb-5 px-2 leading-relaxed">
                Apakah Anda yakin ingin keluar dari sesi{' '}
                <span className="font-bold text-gray-800">Super Admin SI-BEO</span>?
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(false)}
                  className="py-2.5 border border-slate-300 bg-white text-gray-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
                >
                  Ya, Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardSuperAdmin;