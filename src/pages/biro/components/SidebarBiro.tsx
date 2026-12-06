import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Megaphone,
  Calendar,
  FileText,
  BarChart3,
  UserCog,
  Network,
  LogOut,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

import { endSession } from '../../../utils/authStorage';
interface SidebarBiroProps {
  currentMenu?: string;
  onLogout?: () => void;
}

export const SidebarBiro: React.FC<SidebarBiroProps> = ({ currentMenu, onLogout }) => {
  const location = useLocation();
  const isBeasiswaPath =
    location.pathname.startsWith('/biro/beasiswa') ||
    currentMenu === 'penerima' ||
    currentMenu === 'calon' ||
    currentMenu === 'beasiswa-penerima' ||
    currentMenu === 'beasiswa-calon';

  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(isBeasiswaPath);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  useEffect(() => {
    if (isBeasiswaPath) {
      setIsBeasiswaOpen(true);
    }
  }, [isBeasiswaPath]);

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
      return;
    }
    endSession();
    window.location.href = '/biro/login';
  };

  const isActive = (keys: string | string[], path: string) => {
    if (location.pathname === path || location.pathname.startsWith(`${path}/`)) {
      return true;
    }
    if (currentMenu) {
      return Array.isArray(keys) ? keys.includes(currentMenu) : currentMenu === keys;
    }
    return false;
  };

  const menuUtama = [
    { key: 'dashboard', label: 'Dasbor', path: '/biro/dashboard', icon: LayoutDashboard },
  ];

  const menuLainnya = [
    { key: 'ormawa', label: 'Data Ormawa', path: '/biro/ormawa', icon: Users },
    { key: 'pengumuman', label: 'Pengumuman', path: '/biro/pengumuman', icon: Megaphone },
    { key: 'agenda-kegiatan', label: 'Kegiatan', path: '/biro/agenda-kegiatan', icon: Calendar },
    { key: 'proposal', label: 'Proposal & Laporan', path: '/biro/proposal', icon: FileText },
    { key: 'rekapitulasi', label: 'Rekapitulasi', path: '/biro/rekapitulasi', icon: BarChart3 },
    { key: 'kelola-profil', label: 'Kelola Profil', path: '/biro/kelola-profil', icon: UserCog },
    { key: 'struktur', label: 'Struktur Kepengurusan', path: '/biro/struktur', icon: Network },
  ];

  const penerimaActive = isActive(['penerima', 'beasiswa-penerima'], '/biro/beasiswa/penerima');
  const calonActive = isActive(['calon', 'beasiswa-calon'], '/biro/beasiswa/calon');

  return (
    <>
      <aside className="sticky top-0 h-screen w-64 bg-linear-to-b from-[#0B1E36] via-[#0F294A] to-[#12365F] text-white flex flex-col justify-between p-4 shrink-0 border-r border-white/10 shadow-[4px_0_24px_rgba(11,30,54,0.18)] overflow-y-auto">
        <div>
          {/* Brand Header */}
          <div className="flex items-center gap-3 mb-6 p-2.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-xl shrink-0 bg-white p-1 shadow-sm"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase block truncate">
                KEMAHASISWAAN
              </span>
              <span className="text-[11px] text-blue-100/80 block truncate">
                Portal Manajemen
              </span>
            </div>
          </div>

          {/* Menu Navigasi */}
          <nav className="space-y-1 text-xs">
            {menuUtama.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.key, item.path);
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 ${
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
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Dropdown Data Beasiswa */}
            <div>
              <button
                type="button"
                onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                className={`w-full group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-all duration-200 cursor-pointer ${
                  isBeasiswaPath
                    ? 'bg-white/12 text-white font-semibold border border-white/15 shadow-sm'
                    : isBeasiswaOpen
                    ? 'bg-white/10 text-white font-semibold'
                    : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
                }`}
              >
                {isBeasiswaPath && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-amber-400 rounded-r-full" />
                )}
                <span className="flex items-center gap-3">
                  <GraduationCap
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isBeasiswaPath ? 'text-amber-300' : 'text-blue-300 group-hover:text-amber-300'
                    }`}
                  />
                  <span>Data Beasiswa</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-blue-200/70 transition-transform duration-200 ${
                    isBeasiswaOpen ? 'rotate-180 text-amber-300' : ''
                  }`}
                />
              </button>
              {isBeasiswaOpen && (
                <div className="ml-5 mt-1 space-y-1 border-l border-white/15 pl-3 py-0.5">
                  <Link
                    to="/biro/beasiswa/penerima"
                    className={`flex items-center gap-2 py-2 px-3 rounded-lg text-xs transition-all duration-150 ${
                      penerimaActive
                        ? 'bg-white/15 text-amber-300 font-semibold border border-white/15 shadow-sm'
                        : 'text-blue-100/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        penerimaActive ? 'bg-amber-400 ring-2 ring-amber-400/30' : 'bg-blue-300/60'
                      }`}
                    />
                    <span>Data Penerima</span>
                  </Link>
                  <Link
                    to="/biro/beasiswa/calon"
                    className={`flex items-center gap-2 py-2 px-3 rounded-lg text-xs transition-all duration-150 ${
                      calonActive
                        ? 'bg-white/15 text-amber-300 font-semibold border border-white/15 shadow-sm'
                        : 'text-blue-100/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        calonActive ? 'bg-amber-400 ring-2 ring-amber-400/30' : 'bg-blue-300/60'
                      }`}
                    />
                    <span>Data Calon Penerima</span>
                  </Link>
                </div>
              )}
            </div>

            {menuLainnya.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.key, item.path);
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 ${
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
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Kartu Akun & Keluar */}
        <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-white truncate">Staf Biro</p>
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

      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin{' '}
              <strong className="text-gray-800">Biro Kemahasiswaan SI-BEO</strong>?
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

export default SidebarBiro;
