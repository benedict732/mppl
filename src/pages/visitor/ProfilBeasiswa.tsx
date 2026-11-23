import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ambilSemuaProfilBeasiswa } from '../../utils/profilStorage';

const ProfilBeasiswa: React.FC = () => {
  const [searchParams] = useSearchParams();
  const daftar = ambilSemuaProfilBeasiswa();
  const id = searchParams.get('id');
  const legacyTab = searchParams.get('tab');
  const legacyId = legacyTab === 'KIP Kuliah' ? 'beasiswa-kip-kuliah' : legacyTab === 'VDMI' ? 'beasiswa-vdmi' : legacyTab === 'Bank Indonesia' ? 'beasiswa-kebanksentralan' : undefined;
  // Jika URL membawa ID, hanya tampilkan profil dengan ID tersebut. Jangan diam-diam
  // mengalihkan pengunjung ke profil pertama ketika ID tidak dikenal.
  const current = id
    ? daftar.find((item) => item.id === id)
    : (legacyId ? daftar.find((item) => item.id === legacyId) : undefined)
      ?? (legacyTab ? daftar.find((item) => item.nama.toLowerCase().includes(legacyTab.toLowerCase())) : undefined)
      ?? daftar[0];

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <header className="bg-white border-b border-gray-200"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center"><Link to="/" className="font-extrabold text-sm text-[#0B1E36]">SI-BEO · PORTAL KEMAHASISWAAN</Link></div></header>
      {current ? <>
        <section className="bg-gradient-to-r from-[#0B1E36] via-[#12365F] to-[#1B437C] text-white py-10 px-4"><div className="max-w-7xl mx-auto space-y-3"><div className="text-xs text-amber-300 font-bold"><Link to="/beasiswa">Beasiswa</Link> / Detail Profil</div><h1 className="text-2xl sm:text-3xl font-black">{current.nama}</h1><p className="text-sm text-gray-200">Penyelenggara: <strong>{current.penyelenggara}</strong></p><span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${current.statusPendaftaran === 'Dibuka' ? 'bg-emerald-100 text-emerald-800' : current.statusPendaftaran === 'Belum Dibuka' ? 'bg-amber-100 text-amber-900' : 'bg-white/15 text-white'}`}>Pendaftaran {current.statusPendaftaran}</span></div></section>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1"><Link to="/beasiswa" className="inline-block mb-6 px-4 py-2 bg-white border rounded-xl text-xs font-bold text-gray-600 hover:text-blue-700">← Kembali ke Daftar Beasiswa</Link><div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"><div className="lg:col-span-2 space-y-6"><section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm"><h2 className="font-bold text-gray-900 mb-3">Tentang Beasiswa</h2><p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{current.tentang || 'Informasi belum tersedia.'}</p></section><section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm"><h2 className="font-bold text-gray-900 mb-3">Persyaratan Umum</h2>{current.persyaratan.length ? <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600">{current.persyaratan.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="text-sm text-gray-500">Informasi persyaratan belum tersedia.</p>}</section><section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm"><h2 className="font-bold text-gray-900 mb-3">Benefit</h2><p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{current.benefit || 'Informasi benefit belum tersedia.'}</p></section></div><aside className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4"><h2 className="font-bold text-gray-900">Informasi Pendaftaran</h2><div><span className="block text-[10px] uppercase font-bold text-gray-400 mb-1">Status</span><span className="text-sm font-semibold">{current.statusPendaftaran}</span></div><a href={current.tautanResmi} target="_blank" rel="noreferrer" className="block text-center bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl py-3 text-xs font-bold">Kunjungi Situs Resmi ↗</a></aside></div></main>
      </> : <main className="max-w-3xl mx-auto p-10 text-center flex-1"><h1 className="font-bold text-xl">Profil beasiswa tidak ditemukan</h1><p className="text-sm text-gray-500 mt-2">Silakan kembali ke daftar program beasiswa.</p><Link to="/beasiswa" className="inline-block mt-5 text-blue-700 font-bold text-sm">Kembali ke Beasiswa</Link></main>}
      <footer className="bg-white border-t p-6 text-center text-xs text-gray-500">© 2026 SI-BEO · Sistem Informasi Beasiswa &amp; Ormawa</footer>
    </div>
  );
};

export default ProfilBeasiswa;
