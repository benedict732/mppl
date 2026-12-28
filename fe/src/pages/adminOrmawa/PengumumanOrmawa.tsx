import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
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
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <SidebarAdmin
        currentMenu="pengumuman"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      <div className="flex-1 min-w-0 h-full overflow-y-auto flex flex-col">
        <PengelolaPengumuman isBiro={false} />
      </div>

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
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
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">{role} SI-BEO</span>?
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

export default PengumumanOrmawa;