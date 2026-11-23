import React from 'react';
import { Link } from 'react-router-dom';
import { ambilSemuaProfilBeasiswa } from '../../utils/profilStorage';

const Beasiswa: React.FC = () => {
  const daftarBeasiswa = ambilSemuaProfilBeasiswa();

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo.jpg" alt="Logo Kampus" className="w-9 h-9 object-contain rounded-lg border border-gray-100" />
            <div><span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">UNIVERSITAS</span><span className="text-sm font-extrabold text-[#0B1E36]">PORTAL KEMAHASISWAAN</span></div>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold">
            <Link to="/" className="text-gray-600 hover:text-blue-600">Beranda</Link>
            <Link to="/beasiswa" className="text-blue-600 font-bold">Beasiswa</Link>
            <Link to="/ormawa" className="text-gray-600 hover:text-blue-600">Ormawa</Link>
            <Link to="/kegiatan-agenda" className="text-gray-600 hover:text-blue-600">Agenda &amp; Kegiatan</Link>
          </nav>
          <div className="flex items-center gap-2"><Link to="/ormawa/login" className="px-3 py-2 text-xs font-bold text-gray-500 hover:text-blue-700">Login Ormawa</Link><Link to="/biro/login" className="px-3 py-2 text-xs font-bold text-gray-500 hover:text-blue-700">Login Biro</Link></div>
        </div>
      </header>

      <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-3"><span className="text-xs font-bold uppercase tracking-wider text-amber-300">Informasi Beasiswa</span><h1 className="text-3xl sm:text-4xl font-black">Temukan Program Beasiswa</h1><p className="text-sm text-gray-200 max-w-2xl">Informasi program beasiswa yang dikelola dan diperbarui oleh Biro Kemahasiswaan.</p></div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        <div className="flex items-center justify-between mb-6"><h2 className="text-xl font-bold text-gray-900">Daftar Program Beasiswa ({daftarBeasiswa.length})</h2></div>
        {daftarBeasiswa.length === 0 ? <div className="bg-white rounded-2xl border p-8 text-center text-sm text-gray-500">Belum ada profil beasiswa yang tersedia.</div> :
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarBeasiswa.map((item) => <article key={item.id} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex flex-col justify-between gap-5">
              <div>
                <div className="flex justify-end mb-3"><span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${item.statusPendaftaran === 'Dibuka' ? 'bg-emerald-100 text-emerald-700' : item.statusPendaftaran === 'Belum Dibuka' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>{item.statusPendaftaran}</span></div>
                <h3 className="text-base font-bold text-gray-900 mb-2">{item.nama}</h3><p className="text-[11px] text-gray-400 font-medium mb-3">Penyelenggara: {item.penyelenggara}</p><p className="text-xs text-gray-600 leading-relaxed line-clamp-4">{item.tentang}</p>
              </div>
              <Link to={`/beasiswa/detail?id=${encodeURIComponent(item.id)}`} className="block text-center py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold transition">Lihat Profil Beasiswa</Link>
            </article>)}
          </div>}
      </main>
      <footer className="mt-auto bg-white border-t border-gray-200"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-xs text-gray-500 flex flex-col sm:flex-row justify-between gap-3"><span><strong className="text-gray-900">SI-BEO</strong> · Sistem Informasi Beasiswa &amp; Ormawa</span><span>© 2026 SI-BEO</span></div></footer>
    </div>
  );
};

export default Beasiswa;
