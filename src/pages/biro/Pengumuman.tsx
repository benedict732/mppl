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
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <div className="flex flex-1">
        {/* SIDEBAR KIRI */}
        <SidebarBiro currentMenu="pengumuman" onLogout={handleLogout} />

        <div className="flex-1 min-w-0">
          <PengelolaPengumuman isBiro />
        </div>
      </div>
    </div>
  );
};

export default Pengumuman;