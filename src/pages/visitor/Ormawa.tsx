import React from 'react';
import { Link } from 'react-router-dom';
import { ambilSemuaProfilOrmawa } from '../../utils/profilStorage';

const Ormawa: React.FC = () => {
  const daftarOrmawa = ambilSemuaProfilOrmawa();
  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between"><Link to="/" className="font-extrabold text-sm text-[#0B1E36]">SI-BEO · PORTAL KEMAHASISWAAN</Link><nav className="hidden md:flex gap-7 text-xs font-semibold"><Link to="/">Beranda</Link><Link to="/beasiswa">Beasiswa</Link><Link to="/ormawa" className="text-blue-600">Ormawa</Link><Link to="/kegiatan-agenda">Agenda &amp; Kegiatan</Link></nav><div className="flex gap-3 text-xs font-bold"><Link to="/ormawa/login">Login Ormawa</Link><Link to="/biro/login">Login Biro</Link></div></div></header>
      <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-12 px-4"><div className="max-w-7xl mx-auto space-y-3"><span className="text-xs font-bold uppercase tracking-wider text-amber-300">Organisasi Kemahasiswaan</span><h1 className="text-3xl sm:text-4xl font-black">Kenali Organisasi Mahasiswa</h1><p className="text-sm text-gray-200 max-w-2xl">Profil organisasi, visi dan misi, struktur kepengurusan, serta informasi kontak Ormawa.</p></div></section>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1"><h2 className="text-xl font-bold text-gray-900 mb-6">Daftar Organisasi ({daftarOrmawa.length})</h2>{daftarOrmawa.length === 0 ? <div className="bg-white rounded-2xl border p-8 text-center text-sm text-gray-500">Belum ada profil organisasi yang tersedia.</div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{daftarOrmawa.map((item) => <article key={item.id} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex flex-col gap-4"><div className="flex items-center gap-4">{item.logoUrl ? <img src={item.logoUrl} alt={`Logo ${item.nama}`} className="w-16 h-16 rounded-xl object-contain border border-gray-100 bg-white" /> : <div className="w-16 h-16 rounded-xl bg-blue-50 text-blue-800 flex items-center justify-center text-xl font-black">{item.pemilikRole.toUpperCase()}</div>}<div><h3 className="font-bold text-gray-900">{item.nama}</h3><span className="text-[10px] uppercase font-bold text-gray-400">{item.pemilikRole}</span></div></div><p className="text-xs text-gray-600 leading-relaxed flex-1">{item.deskripsi || 'Deskripsi organisasi belum tersedia.'}</p><Link to={`/ormawa/profil?id=${encodeURIComponent(item.id)}`} className="block text-center py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold">Lihat Profil Organisasi</Link></article>)}</div>}</main>
      <footer className="mt-auto bg-white border-t border-gray-200 p-6 text-center text-xs text-gray-500">© 2026 SI-BEO · Sistem Informasi Beasiswa &amp; Ormawa</footer>
    </div>
  );
};
export default Ormawa;
