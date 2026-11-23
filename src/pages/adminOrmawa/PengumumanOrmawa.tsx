import React from 'react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { PengelolaPengumuman } from '../../components/pengumuman/PengelolaPengumuman';

export const PengumumanOrmawa: React.FC = () => (
  <div className="min-h-screen bg-[#F4F7FC] flex font-sans text-gray-800">
    <SidebarAdmin currentMenu="pengumuman" />
    <PengelolaPengumuman isBiro={false} />
  </div>
);

export default PengumumanOrmawa;
