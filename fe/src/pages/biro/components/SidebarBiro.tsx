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
  X,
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

  useEffect(() => {
    if (!isLogoutModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLogoutModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLogoutModalOpen]);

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

  const menuDataMaster = [
    { key: 'ormawa', label: 'Data Ormawa', path: '/biro/ormawa', icon: Users },
    { key: 'struktur', label: 'Struktur Kepengurusan', path: '/biro/struktur', icon: Network },
    { key: 'kelola-profil', label: 'Kelola Profil', path: '/biro/kelola-profil', icon: UserCog },
  ];

  const menuOperasional = [
    { key: 'pengumuman', label: 'Pengumuman', path: '/biro/pengumuman', icon: Megaphone },
    { key: 'agenda-kegiatan', label: 'Kegiatan', path: '/biro/agenda-kegiatan', icon: Calendar },
    { key: 'proposal', label: 'Proposal & Laporan', path: '/biro/proposal', icon: FileText },
    { key: 'rekapitulasi', label: 'Rekapitulasi', path: '/biro/rekapitulasi', icon: BarChart3 },
  ];

  const dashboardActive = isActive('dashboard', '/biro/dashboard');
  const penerimaActive = isActive(['penerima', 'beasiswa-penerima'], '/biro/beasiswa/penerima');
  const calonActive = isActive(['calon', 'beasiswa-calon'], '/biro/beasiswa/calon');

  const renderMenuItem = (item: {
    key: string;
    label: string;
    path: string;
    icon: React.ElementType;
  }) => {
    const Icon = item.icon;
    const active = isActive(item.key, item.path);

    return (
      <Link
        key={item.key}
        to={item.path}
        className={`group relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors duration-150 ${
          active
            ? 'bg-white/[0.11] text-white font-semibold'
            : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white font-medium'
        }`}
      >
        {active && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400 rounded-r-full" />
        )}
        <Icon
          className={`w-4 h-4 shrink-0 transition-colors ${
            active ? 'text-amber-300' : 'text-slate-400 group-hover:text-slate-200'
          }`}
        />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <>
      <aside className="sticky top-0 h-screen w-64 bg-[#0B1E36] text-white flex flex-col justify-between shrink-0 border-r border-slate-800/80 select-none">
        {/* Bagian Atas: Brand + Navigasi */}
        <div className="flex flex-col min-h-0 flex-1">
          {/* Header Identitas Portal */}
          <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="Logo UNIKA De La Salle Manado"
              className="w-9 h-9 object-contain rounded-lg bg-white p-1 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-white">
                  SI-BEO
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded bg-amber-400/15 text-amber-300 border border-amber-400/25">
                  Biro
                </span>
              </div>
              <p className="text-[11px] text-slate-300/75 truncate mt-0.5">
                Biro Kemahasiswaan · UKDLSM
              </p>
            </div>
          </div>

          {/* Daftar Menu Scrollable */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
            {/* Dasbor */}
            <div>
              <Link
                to="/biro/dashboard"
                className={`group relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors duration-150 ${
                  dashboardActive
                    ? 'bg-white/[0.11] text-white font-semibold'
                    : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white font-medium'
                }`}
              >
                {dashboardActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400 rounded-r-full" />
                )}
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    dashboardActive ? 'text-amber-300' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span>Dasbor</span>
              </Link>
            </div>

            {/* Grup 1: Beasiswa & Ormawa */}
            <div className="pt-2 border-t border-white/[0.07]">
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400/70">
                Beasiswa &amp; Ormawa
              </p>
              <div className="space-y-0.5">
                {/* Dropdown Data Beasiswa */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                    className={`w-full group relative flex items-center justify-between px-3 py-2 rounded-lg text-[13px] text-left transition-colors duration-150 cursor-pointer ${
                      isBeasiswaPath
                        ? 'bg-white/[0.11] text-white font-semibold'
                        : isBeasiswaOpen
                        ? 'bg-white/[0.05] text-white font-medium'
                        : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white font-medium'
                    }`}
                  >
                    {isBeasiswaPath && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400 rounded-r-full" />
                    )}
                    <span className="flex items-center gap-3 min-w-0">
                      <GraduationCap
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isBeasiswaPath
                            ? 'text-amber-300'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">Data Beasiswa</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isBeasiswaOpen ? 'rotate-180 text-amber-300' : ''
                      }`}
                    />
                  </button>

                  {isBeasiswaOpen && (
                    <div className="mt-1 ml-5 pl-3 border-l border-white/10 space-y-0.5">
                      <Link
                        to="/biro/beasiswa/penerima"
                        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-colors duration-150 ${
                          penerimaActive
                            ? 'text-amber-300 font-semibold bg-white/[0.07]'
                            : 'text-slate-300/75 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            penerimaActive ? 'bg-amber-400' : 'bg-slate-500'
                          }`}
                        />
                        <span className="truncate">Data Penerima</span>
                      </Link>
                      <Link
                        to="/biro/beasiswa/calon"
                        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-colors duration-150 ${
                          calonActive
                            ? 'text-amber-300 font-semibold bg-white/[0.07]'
                            : 'text-slate-300/75 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            calonActive ? 'bg-amber-400' : 'bg-slate-500'
                          }`}
                        />
                        <span className="truncate">Data Calon Penerima</span>
                      </Link>
                    </div>
                  )}
                </div>

                {menuDataMaster.map(renderMenuItem)}
              </div>
            </div>

            {/* Grup 2: Publikasi & Laporan */}
            <div className="pt-2 border-t border-white/[0.07]">
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400/70">
                Publikasi &amp; Laporan
              </p>
              <div className="space-y-0.5">
                {menuOperasional.map(renderMenuItem)}
              </div>
            </div>
          </nav>
        </div>

        {/* Bagian Bawah: Periode Akademik & Keluar */}
        <div className="p-3.5 border-t border-white/10 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Periode Aktif</span>
            <span className="font-bold text-amber-300">TA 2026/2027</span>
          </div>

          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold text-rose-300/90 hover:text-white hover:bg-rose-600/90 transition-colors duration-150 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Modal Konfirmasi Keluar */}
      {isLogoutModalOpen && (
        <div
          onClick={() => setIsLogoutModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-logout-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-xl shadow-[0_20px_50px_-12px_rgba(11,30,54,0.28)] border border-slate-200 overflow-hidden"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-[#0B1E36]/[0.07] border border-[#0B1E36]/15 flex items-center justify-center text-[#0B1E36] shrink-0 mt-0.5">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <div>
                    <h4
                      id="modal-logout-title"
                      className="text-sm sm:text-base font-bold text-slate-900 leading-snug"
                    >
                      Akhiri Sesi Biro Kemahasiswaan?
                    </h4>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Anda akan keluar dari ruang administrasi{' '}
                      <span className="font-semibold text-slate-700">SI-BEO</span>. Pastikan seluruh perubahan data sudah tersimpan sebelum melanjutkan.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(false)}
                  aria-label="Tutup dialog"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                Keluar dari Sesi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SidebarBiro;