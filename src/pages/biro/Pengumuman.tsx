import React, { useState } from 'react';
import { endSession } from '../../utils/authStorage';
import { PengelolaPengumuman } from '../../components/pengumuman/PengelolaPengumuman';

const Pengumuman: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex font-sans text-gray-800">
      <aside className="w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 min-h-screen">
        <div>
          <div className="flex items-center gap-3 mb-6 px-2 pt-2"><img src="/logo.jpg" alt="Logo Kampus" className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 shadow" /><div><span className="text-[10px] font-bold text-blue-300 tracking-wider uppercase block">KEMAHASISWAAN</span><span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span></div></div>
          <nav className="space-y-1 text-xs">
            <a href="/biro/dashboard" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg"><span>📊</span>Dashboard</a>
            <div><button onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)} className="w-full flex items-center justify-between px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg text-left"><span>🎓 Data Beasiswa</span><span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span></button>{isBeasiswaOpen && <div className="ml-6 mt-1 space-y-1 border-l border-blue-400/30 pl-3"><a href="/biro/beasiswa/penerima" className="block py-1.5 px-2 text-gray-300">› Data Penerima</a><a href="/biro/beasiswa/calon" className="block py-1.5 px-2 text-gray-300">› Data Calon Penerima</a></div>}</div>
            <a href="/biro/ormawa" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">👥 Data Ormawa</a>
            <a href="/biro/pengumuman" className="flex items-center gap-3 px-3 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg">📢 Pengumuman</a>
            <a href="/biro/agenda-kegiatan" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">📅 Agenda &amp; Kegiatan</a>
            <a href="/biro/proposal" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">📄 Proposal &amp; Laporan</a>
            <a href="/biro/manajemen-akun" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">👤 Manajemen Akun</a>
            <a href="/biro/kelola-profil" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">✏️ Kelola Profil</a>
            <a href="/biro/struktur" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg">🌿 Struktur Kepengurusan</a>
          </nav>
        </div>
        <div className="pt-4 border-t border-gray-700/50"><button onClick={() => setIsLogoutModalOpen(true)} className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold">🚪 Logout</button></div>
      </aside>
      <PengelolaPengumuman isBiro />
      {isLogoutModalOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"><div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center"><h3 className="text-base font-bold text-gray-900">Konfirmasi Keluar</h3><p className="text-xs text-gray-500 my-4">Apakah Anda yakin ingin keluar dari akun Biro Kemahasiswaan?</p><div className="grid grid-cols-2 gap-3"><button onClick={() => setIsLogoutModalOpen(false)} className="py-2.5 border border-gray-300 text-gray-700 text-xs rounded-xl">Batal</button><button onClick={handleLogout} className="py-2.5 bg-red-600 text-white text-xs rounded-xl">Ya, Keluar</button></div></div></div>}
    </div>
  );
};

export default Pengumuman;
