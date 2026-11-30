import React from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { endSession } from '../../../utils/authStorage';

interface SidebarAdminProps {
  currentMenu?: string;
  onLogoutClick?: () => void;
}

export const SidebarAdmin: React.FC<SidebarAdminProps> = ({ currentMenu, onLogoutClick }) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Deteksi otomatis hak akses berdasarkan alamat halaman
  const role = location.pathname.startsWith('/mpm') ? 'mpm' : location.pathname.startsWith('/bpm') ? 'bpm' : location.pathname.startsWith('/bem') ? 'bem' : 'ormawa';
  const isMpm = role === 'mpm';
  const prefix = `/${role}`;

  const handleLogout = () => {
    if (onLogoutClick) {
      onLogoutClick();
      return;
    }
    endSession();
    navigate('/ormawa/login');
  };

  const menuAnggota =
  role === 'bem'
    ? { key: 'data-anggota-bem', label: 'Data Anggota BEM', path: `${prefix}/data-anggota-bem` }
    : role === 'bpm'
      ? { key: 'data-anggota-bpm', label: 'Data Anggota BPM', path: `${prefix}/data-anggota-bpm` }
      : role === 'mpm'
        ? { key: 'data-anggota-mpm', label: 'Data Anggota MPM', path: `${prefix}/data-anggota-mpm` }
        : { key: 'data-ormawa', label: 'Data Ormawa', path: `${prefix}/data-ormawa` };

  // Daftar menu yang disesuaikan berdasarkan peran
  const menuList = [
    { key: 'dashboard', label: 'Dashboard', path: `${prefix}/dashboard` },
    menuAnggota,
    { key: 'pengumuman', label: 'Pengumuman', path: `${prefix}/pengumuman` },
    { key: 'agenda-kegiatan', label: 'Kegiatan', path: `${prefix}/agenda-kegiatan` },
    { key: 'proposal', label: 'Proposal & Laporan', path: `${prefix}/proposal` },
    { key: 'struktur', label: 'Struktur Kepengurusan', path: `${prefix}/struktur` },
  ];

  // Item ke-9 khusus: MPM memeriksa proposal BEM/BPM, sedangkan Ormawa lain mengakses Edit Profil
  if (isMpm) {
    menuList.push({
      key: 'pengumpulan-laporan',
      label: 'Pemeriksaan Proposal BEM/BPM',
      path: '/mpm/pengumpulan-laporan',
    });
  }

  // Semua organisasi, termasuk MPM, dapat mengelola profil organisasinya sendiri.
  menuList.push({
    key: 'profil-organisasi',
    label: 'Profil Organisasi',
    path: `${prefix}/profil-organisasi`,
  });

  const isItemActive = (item: { key: string; path: string }) => {
    if (currentMenu) {
      return currentMenu === item.key;
    }
    return location.pathname === item.path;
  };

  return (
    <aside className="w-64 h-full bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 overflow-hidden">
      <div>
        {/* Header Identitas Sesuai Gambar: MPM / ORMAWA */}
        <div className="flex items-center gap-3 mb-8 px-2 pt-2">
          <img
            src="/logo.jpg"
            alt="Logo Kampus"
            className="w-10 h-10 object-contain rounded-xl shrink-0 bg-white p-1 shadow-sm"
          />
          <div>
            <span className="text-xs font-black text-amber-400 tracking-wider uppercase block">
              {role.toUpperCase()}
            </span>
            <span className="text-[11px] text-gray-400 block font-normal">
              Portal Manajemen
            </span>
          </div>
        </div>

        {/* Menu Navigasi Sesuai Referensi Gambar */}
        <nav className="space-y-1.5 text-xs">
          {menuList.map((item) => {
            const active = isItemActive(item);
            return (
              <Link
                key={item.key}
                to={item.path}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition duration-150 ${
                  active
                    ? 'bg-[#133E6D] text-white font-semibold shadow-md overflow-hidden'
                    : 'text-gray-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {/* Indikator Kuning di Sisi Kiri untuk Menu Aktif */}
                {active && (
                  <span className="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400 rounded-l-xl" />
                )}

                {/* Bullet titik sesuai referensi screenshot */}
                <span className={`text-base leading-none ${active ? 'text-amber-400 font-bold' : 'text-gray-400'}`}>
                  •
                </span>

                <span className="leading-snug">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Tombol Logout */}
      <div className="pt-4 border-t border-gray-700/50 mt-6">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow cursor-pointer"
        >
          <span>🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default SidebarAdmin;