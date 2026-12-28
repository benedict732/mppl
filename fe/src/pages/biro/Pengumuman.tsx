import React from 'react';
import { SidebarBiro } from './components/SidebarBiro';
import { endSession } from '../../utils/authStorage';
import { PengelolaPengumuman } from '../../components/pengumuman/PengelolaPengumuman';

const Pengumuman: React.FC = () => {
  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="pengumuman" onLogout={handleLogout} />

      <div className="flex-1 min-w-0 h-full overflow-y-auto">
        <PengelolaPengumuman isBiro />
      </div>
    </div>
  );
};

export default Pengumuman;