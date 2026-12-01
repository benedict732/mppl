import React, { useCallback, useEffect, useState } from 'react';
import { endSession } from '../../utils/authStorage';
import {
  ambilPengaturanRegistrasi,
  ambilSemuaAkun,
  hapusAkun,
  simpanPengaturanRegistrasi,
  ubahStatusAkun,
  type AkunPengguna,
  type PengaturanRegistrasi,
  type RoleAkun,
  type StatusAkun,
} from '../../utils/akunStorage';

const labelRole = (role: RoleAkun): string => {
  if (role === 'biro') return 'Biro Kemahasiswaan';
  return role.toUpperCase();
};

const badgeStatus = (status: StatusAkun): string => {
  if (status === 'aktif') return 'bg-emerald-100 text-emerald-700';
  if (status === 'pending') return 'bg-amber-100 text-amber-700';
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

  const muatData = useCallback(() => {
    setDaftarAkun(ambilSemuaAkun());
    setPengaturan(ambilPengaturanRegistrasi());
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

  const handleToggleRegistrasi = (target: 'bukaOrmawa' | 'bukaBiro') => {
    const baru = { ...pengaturan, [target]: !pengaturan[target] };
    simpanPengaturanRegistrasi(baru);
    setPengaturan(baru);
  };

  const handleUbahStatus = (id: string, status: StatusAkun) => {
    ubahStatusAkun(id, status);
    muatData();
  };

  const handleConfirmDelete = () => {
    if (!akunToDelete) return;
    hapusAkun(akunToDelete.id);
    setAkunToDelete(null);
    muatData();
  };

  const handleLogout = () => {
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
      {/* SIDEBAR KIRI */}
      <aside className="w-64 h-full bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 overflow-hidden">
        <div>
          <div className="flex items-center gap-3 mb-6 px-2 pt-2">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-lg shrink-0 bg-white p-0.5 shadow"
            />
            <div>
              <span className="text-[10px] font-bold text-amber-300 tracking-wider uppercase block">
                SUPER ADMIN
              </span>
              <span className="text-xs text-gray-400 block mt-0.5">Kendali Sistem SI-BEO</span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            <a
              href="/superadmin/dashboard"
              className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition"
            >
              Manajemen Akun &amp; Akses
            </a>
          </nav>
        </div>

        <div className="pt-4 border-t border-gray-700/50">
          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition shadow-sm cursor-pointer"
          >
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
              SUPER ADMIN / KONTROL AKSES
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Manajemen Akun &amp; Registrasi</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Setujui pendaftaran akun Biro Kemahasiswaan maupun Organisasi Mahasiswa serta atur pembukaan registrasi.
            </p>
          </div>
        </div>

        {/* KARTU RINGKASAN AKUN */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="px-4">
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">TOTAL AKUN</p>
            <p className="text-3xl font-extrabold text-gray-900 mt-2">{totalAkun}</p>
            <p className="text-xs text-gray-500 mt-0.5">Seluruh akun terdaftar</p>
          </div>
          <div className="px-4 pt-4 sm:pt-0 border-t sm:border-t-0 sm:border-l border-gray-100">
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">MENUNGGU PERSETUJUAN</p>
            <p className="text-3xl font-extrabold text-amber-600 mt-2">{totalPending}</p>
            <p className="text-xs text-gray-500 mt-0.5">Perlu verifikasi Super Admin</p>
          </div>
          <div className="px-4 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-gray-100">
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">AKUN AKTIF</p>
            <p className="text-3xl font-extrabold text-emerald-600 mt-2">{totalAktif}</p>
            <p className="text-xs text-gray-500 mt-0.5">Dapat masuk ke sistem</p>
          </div>
          <div className="px-4 pt-4 sm:pt-0 border-t sm:border-t-0 sm:border-l border-gray-100">
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">AKUN NONAKTIF</p>
            <p className="text-3xl font-extrabold text-red-600 mt-2">{totalNonaktif}</p>
            <p className="text-xs text-gray-500 mt-0.5">Akses ditangguhkan</p>
          </div>
        </div>

        {/* PENGATURAN AKSES PENDAFTARAN */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6">
          <h3 className="text-sm font-bold text-gray-900 mb-1">Pengaturan Akses Registrasi</h3>
          <p className="text-[11px] text-gray-400 mb-4">
            Buka atau tutup formulir pembuatan akun baru pada halaman login Ormawa dan Biro Kemahasiswaan.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-gray-100">
              <div>
                <p className="text-xs font-bold text-gray-900">Registrasi Akun Organisasi Mahasiswa</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Status: {pengaturan.bukaOrmawa ? 'Dibuka untuk pendaftaran baru' : 'Ditutup sementara'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleRegistrasi('bukaOrmawa')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer ${
                  pengaturan.bukaOrmawa
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-gray-500 hover:bg-gray-600'
                }`}
              >
                {pengaturan.bukaOrmawa ? 'Aktif (Tutup)' : 'Nonaktif (Buka)'}
              </button>
            </div>

            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-gray-100">
              <div>
                <p className="text-xs font-bold text-gray-900">Registrasi Akun Biro Kemahasiswaan</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Status: {pengaturan.bukaBiro ? 'Dibuka untuk pendaftaran baru' : 'Ditutup sementara'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleRegistrasi('bukaBiro')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer ${
                  pengaturan.bukaBiro
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-gray-500 hover:bg-gray-600'
                }`}
              >
                {pengaturan.bukaBiro ? 'Aktif (Tutup)' : 'Nonaktif (Buka)'}
              </button>
            </div>
          </div>
        </div>

        {/* TABEL DAFTAR AKUN TERDAFTAR */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-24">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Daftar Akun Terdaftar</h3>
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
                  className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                    filterRole === item
                      ? 'bg-[#0B2545] text-white'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {item === 'semua' ? 'Semua' : item === 'biro' ? 'Biro' : item.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/80 text-gray-500 font-semibold uppercase text-[10px]">
                <tr>
                  <th className="p-3">HAK AKSES</th>
                  <th className="p-3">EMAIL</th>
                  <th className="p-3">TANGGAL DAFTAR</th>
                  <th className="p-3">STATUS AKUN</th>
                  <th className="p-3 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {akunTersaring.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-gray-400">
                      Belum ada akun terdaftar pada kategori ini.
                    </td>
                  </tr>
                ) : (
                  akunTersaring.map((akun) => (
                    <tr key={akun.id} className="hover:bg-white/60 transition">
                      <td className="p-3 font-bold text-gray-900">{labelRole(akun.role)}</td>
                      <td className="p-3 text-gray-600">{akun.email}</td>
                      <td className="p-3 text-gray-500">
                        {new Date(akun.tanggalDaftar).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="p-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatus(akun.status)}`}>
                          {labelStatus(akun.status)}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex justify-center items-center gap-1.5">
                          {akun.status !== 'aktif' && (
                            <button
                              type="button"
                              onClick={() => handleUbahStatus(akun.id, 'aktif')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
                            >
                              Setujui
                            </button>
                          )}
                          {akun.status === 'aktif' && (
                            <button
                              type="button"
                              onClick={() => handleUbahStatus(akun.id, 'nonaktif')}
                              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
                            >
                              Nonaktifkan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setAkunToDelete(akun)}
                            className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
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
        </div>

        {/* FOOTER BAWAH */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span>
              <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
            </div>
          </div>

          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL KONFIRMASI HAPUS AKUN */}
      {akunToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <h4 className="text-base font-bold text-gray-900 mb-1">Hapus Akun Ini?</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin menghapus akun <br />
              <span className="font-bold text-gray-800">"{labelRole(akunToDelete.role)} ({akunToDelete.email})"</span>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAkunToDelete(null)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow cursor-pointer transition"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI LOGOUT */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi <br />
              <span className="font-bold text-gray-800">Super Admin SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow cursor-pointer transition"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardSuperAdmin;