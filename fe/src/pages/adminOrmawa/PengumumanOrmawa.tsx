import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { PengelolaPengumuman } from '../../components/pengumuman/PengelolaPengumuman';
import { endSession } from '../../utils/authStorage';

export const PengumumanOrmawa: React.FC = () => {
  const location = useLocation();
  const role = location.pathname.startsWith('/mpm')
    ? 'MPM'
    : location.pathname.startsWith('/bpm')
      ? 'BPM'
      : location.pathname.startsWith('/ukm')
        ? 'UKM'
        : location.pathname.startsWith('/bem')
          ? 'BEM'
          : 'ORMAWA';

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      <SidebarAdmin
        currentMenu="pengumuman"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      <div className="flex-1 min-w-0 h-full overflow-y-auto flex flex-col">
        <PengelolaPengumuman isBiro={false} />
      </div>

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 shadow-xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <LogOut className="w-5 h-5" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-slate-500 mb-5 px-2 leading-relaxed">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-slate-900">{role} SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-white text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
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

export default PengumumanOrmawa;