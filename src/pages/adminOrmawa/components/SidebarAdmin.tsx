import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Megaphone,
  Calendar,
  FileText,
  Network,
  ClipboardCheck,
  UserCog,
  LogOut,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { endSession } from '../../../utils/authStorage';

interface SidebarAdminProps {
  currentMenu?: string;
  onLogoutClick?: () => void;
}

export const SidebarAdmin: React.FC<SidebarAdminProps> = ({ currentMenu, onLogoutClick }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const role = location.pathname.startsWith('/mpm')
    ? 'mpm'
    : location.pathname.startsWith('/bpm')
      ? 'bpm'
      : location.pathname.startsWith('/bem')
        ? 'bem'
        : 'ormawa';
  const isMpm = role === 'mpm';
  const prefix = `/${role}`;

  const namaRoleLabel =
    role === 'bem'
      ? 'Admin BEM'
      : role === 'bpm'
        ? 'Admin BPM'
        : role === 'mpm'
          ? 'Admin MPM'
          : 'Admin Ormawa';

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    endSession();
    onLogoutClick?.();
    navigate('/ormawa/login', { replace: true });
  };

  const menuAnggota =
    role === 'bem'
      ? { key: 'data-anggota-bem', label: 'Data Anggota BEM', path: `${prefix}/data-anggota-bem`, icon: Users }
      : role === 'bpm'
        ? { key: 'data-anggota-bpm', label: 'Data Anggota BPM', path: `${prefix}/data-anggota-bpm`, icon: Users }
        : role === 'mpm'
          ? { key: 'data-anggota-mpm', label: 'Data Anggota MPM', path: `${prefix}/data-anggota-mpm`, icon: Users }
          : { key: 'data-ormawa', label: 'Data Ormawa', path: `${prefix}/data-ormawa`, icon: Users };

  const menuList = [
    { key: 'dashboard', label: 'Dasbor', path: `${prefix}/dashboard`, icon: LayoutDashboard },
    menuAnggota,
    { key: 'pengumuman', label: 'Pengumuman', path: `${prefix}/pengumuman`, icon: Megaphone },
    { key: 'agenda-kegiatan', label: 'Kegiatan', path: `${prefix}/agenda-kegiatan`, icon: Calendar },
    { key: 'proposal', label: 'Proposal & Laporan', path: `${prefix}/proposal`, icon: FileText },
    { key: 'struktur', label: 'Struktur Kepengurusan', path: `${prefix}/struktur`, icon: Network },
  ];

  if (isMpm) {
    menuList.push({
      key: 'pengumpulan-laporan',
      label: 'Pemeriksaan Proposal BEM/BPM',
      path: '/mpm/pengumpulan-laporan',
      icon: ClipboardCheck,
    });
  }

  menuList.push({
    key: 'profil-organisasi',
    label: 'Profil Organisasi',
    path: `${prefix}/profil-organisasi`,
    icon: UserCog,
  });

  const isItemActive = (item: { key: string; path: string }) => {
    if (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)) {
      return true;
    }
    if (currentMenu) {
      return currentMenu === item.key;
    }
    return false;
  };

  return (
    <>
      <aside className="sticky top-0 h-screen w-64 bg-linear-to-b from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white flex flex-col justify-between p-4 shrink-0 border-r border-white/10 shadow-[4px_0_24px_rgba(11,30,54,0.18)] overflow-y-auto">
        <div>
          <div className="flex items-center gap-3 mb-6 p-2.5 rounded-2xl bg-white/5 border border-white/10">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-xl shrink-0 bg-white p-1 shadow-sm"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block truncate">
                {role.toUpperCase()}
              </span>
              <span className="text-[11px] text-blue-100/80 block truncate">
                Portal Manajemen
              </span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            {menuList.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item);
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors duration-150 ${
                    active
                      ? 'bg-white/12 text-white font-semibold border border-white/15 shadow-sm'
                      : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-amber-400 rounded-r-full" />
                  )}
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      active ? 'text-amber-300' : 'text-blue-300 group-hover:text-amber-300'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-white truncate">{namaRoleLabel}</p>
              <p className="text-[10px] text-blue-200/70 truncate">Sesi Aktif</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 bg-rose-500/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-400/25 hover:border-rose-500 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin{' '}
              <strong className="text-gray-800">{role.toUpperCase()} SI-BEO</strong>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SidebarAdmin;