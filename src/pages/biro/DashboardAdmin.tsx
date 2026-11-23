import React, { useMemo, useState } from 'react';
import { ambilRingkasanBiroDashboard } from '../../utils/dashboardStorage';

export const DashboardAdmin: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');
  const ringkasan = useMemo(() => ambilRingkasanBiroDashboard(tahunAkademik), [tahunAkademik]);
  
  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <div className="flex flex-1">
        
        {/* SIDEBAR KIRI */}
        <aside className="w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0">
          <div>
            {/* LOGO KAMPUS DI ATAS SIDEBAR */}
            <div className="flex items-center gap-3 mb-6 px-2 pt-2">
              <img 
                src="/logo.jpg" 
                alt="Logo Kampus" 
                className="w-9 h-9 object-contain rounded-lg shrink-0 bg-white p-0.5 shadow"
              />
              <div>
                <span className="text-[10px] font-bold text-blue-300 tracking-wider uppercase block">
                  KEMAHASISWAAN
                </span>
                <span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span>
              </div>
            </div>

            <nav className="space-y-1 text-xs">
              <a href="/biro/dashboard" className="flex items-center gap-3 px-3 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg">
                <span>📊</span>
                <span>Dashboard</span>
              </a>

              {/* ACCORDION DATA BEASISWA */}
              <div>
                <button
                  onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg text-left transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span>🎓</span>
                    <span>Data Beasiswa</span>
                  </div>
                  <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
                </button>

                {isBeasiswaOpen && (
                  <div className="ml-6 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                    <a href="/biro/beasiswa/penerima" className="block py-1.5 px-2 text-xs text-gray-300 hover:text-white transition">
                      › Data Penerima
                    </a>
                    <a href="/biro/beasiswa/calon" className="block py-1.5 px-2 text-xs text-gray-300 hover:text-white transition">
                      › Data Calon Penerima
                    </a>
                  </div>
                )}
              </div>

              <a href="/biro/ormawa" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>👥</span>
                <span>Data Ormawa</span>
              </a>
              <a href="/biro/pengumuman" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📢</span>
                <span>Pengumuman</span>
              </a>

              {/* MENU AGENDA & KEGIATAN */}
              <a href="/biro/agenda-kegiatan" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📅</span>
                <span>Agenda & Kegiatan</span>
              </a>

              <a href="/biro/proposal" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>📄</span>
                <span>Proposal & Laporan</span>
              </a>

              <a href="/biro/manajemen-akun" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>👤</span>
                <span>Manajemen Akun</span>
              </a>
              <a href="/biro/kelola-profil" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>✏️</span>
                <span>Kelola Profil</span>
              </a>
              <a href="/biro/struktur" className="flex items-center gap-3 px-3 py-2.5 text-gray-300 hover:bg-white/5 rounded-lg transition">
                <span>🌿</span>
                <span>Struktur Kepengurusan</span>
              </a>
            </nav>
          </div>

          <div className="pt-4 border-t border-gray-700/50">
            <button 
              onClick={() => setIsLogoutModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              <span>🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* KONTEN UTAMA DASHBOARD */}
        <main className="flex-1 p-8 overflow-y-auto">
          
          {/* HEADER UTAMA */}
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">PORTAL / DASHBOARD</p>
              <h1 className="text-xl font-bold text-gray-900">Dashboard Staf Biro</h1>
            </div>
          </div>

          {/* SUBTITLE & FILTER TAHUN AKADEMIK DIBAWAHNYA */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
            <div>
              <h2 className="text-xl font-extrabold text-gray-900">Selamat datang, Staff Biro Kemahasiswaan</h2>
              <p className="text-xs text-gray-500 mt-0.5">Kelola data beasiswa, ormawa, pengumuman, dan laporan kegiatan.</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-gray-500">Tahun Akademik:</span>
              <select
                value={tahunAkademik}
                onChange={(e) => setTahunAkademik(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-700 outline-none shadow-sm cursor-pointer"
              >
                <option value="2026/2027">2026/2027</option>
                <option value="2025/2026">2025/2026</option>
              </select>
            </div>
          </div>

          {/* 4 KARTU METRIK UTAMA */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            
            {/* KARTU 1: TOTAL ORMAWA */}
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm border-l-4 border-l-blue-600 flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-gray-500 font-medium">Total Ormawa</p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">{ringkasan.jumlahOrmawa}</p>
              </div>
              <p className="text-[10px] text-blue-600 font-semibold mt-3 pt-2 border-t border-gray-50">Profil organisasi terdaftar</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm border-l-4 border-l-emerald-600 flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-gray-500 font-medium">Total Program Beasiswa</p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">{ringkasan.profilBeasiswa.length}</p>
              </div>
              <p className="text-[10px] text-emerald-600 font-semibold mt-3 pt-2 border-t border-gray-50">
                Profil program beasiswa terdaftar
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm border-l-4 border-l-amber-500 flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-gray-500 font-medium">Proposal & Laporan menunggu</p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">{ringkasan.dokumenMenunggu}</p>
              </div>
              <p className="text-[10px] text-amber-600 font-semibold mt-3 pt-2 border-t border-gray-50">
                Perlu diperiksa
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm border-l-4 border-l-blue-400 flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-gray-500 font-medium">Kegiatan Beasiswa & Ormawa</p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">{ringkasan.agendaAktif}</p>
              </div>
              <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-50">
                Agenda berstatus Belum Selesai
              </p>
            </div>
          </div>

          {/* STATISTIK STATUS PROGRAM BEASISWA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
            <div className="lg:col-span-12 bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Status Program Beasiswa</h3>
                  <p className="text-[11px] text-gray-400 mt-0.5">Status pendaftaran berdasarkan profil beasiswa yang dikelola Biro.</p>
                </div>
                <span className="text-xs bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-lg">
                  Total: {ringkasan.profilBeasiswa.length} Program
                </span>
              </div>
              <div className="space-y-4 py-2 px-2">
                {ringkasan.profilBeasiswa.map((item) => {
                  const warna = item.statusPendaftaran === 'Dibuka' ? { teks: 'text-emerald-600', bar: 'bg-emerald-500' } : item.statusPendaftaran === 'Ditutup' ? { teks: 'text-rose-600', bar: 'bg-rose-500' } : { teks: 'text-amber-600', bar: 'bg-amber-500' };
                  return (
                    <div key={item.id}>
                      <div className="flex justify-between text-xs font-bold text-gray-700 mb-1">
                        <span>{item.nama}</span>
                        <span className={warna.teks}>{item.statusPendaftaran}</span>
                      </div>
                      <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden p-0.5">
                        <div className={`${warna.bar} h-full rounded-full`} style={{ width: item.statusPendaftaran === 'Dibuka' ? '100%' : item.statusPendaftaran === 'Ditutup' ? '35%' : '65%' }} />
                      </div>
                    </div>
                  );
                })}
                {ringkasan.profilBeasiswa.length === 0 && <p className="text-xs text-gray-400 text-center py-6">Belum ada profil beasiswa.</p>}
              </div>
            </div>
          </div>

          {/* TABEL PROPOSAL & LAPORAN TERBARU (DENGAN LINK KE HALAMAN PROPOSAL) */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm mb-8">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Proposal & laporan terbaru</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">Dokumen kegiatan yang membutuhkan tindak lanjut</p>
              </div>
              <a 
                href="/biro/proposal"
                className="px-4 py-1.5 border border-gray-200 hover:bg-gray-50 rounded-lg text-xs font-semibold text-gray-700 transition cursor-pointer inline-block"
              >
                Lihat semua
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-3">KEGIATAN</th>
                    <th className="p-3">TANGGAL</th>
                    <th className="p-3">ORMAWA</th>
                    <th className="p-3">JENIS</th>
                    <th className="p-3 text-center">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ringkasan.dokumenTerbaru.length > 0 ? ringkasan.dokumenTerbaru.map((item) => {
                    const status = item.statusBiro === 'Menunggu' ? 'Menunggu' : item.statusBiro;
                    const statusClass = status === 'Disetujui' ? 'bg-emerald-100 text-emerald-700' : status === 'Revisi' ? 'bg-blue-100 text-blue-700' : status === 'Ditolak' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700';
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 transition">
                        <td className="p-3 font-semibold text-gray-900"><a href="/biro/proposal" className="underline hover:text-blue-600 transition">{item.kegiatan}</a></td>
                        <td className="p-3 text-gray-600">{new Date(`${item.tanggalPelaksanaan}T00:00:00`).toLocaleDateString('id-ID')}</td>
                        <td className="p-3 text-gray-600">{item.pengirim}</td>
                        <td className="p-3 text-gray-600">{item.dokumen}</td>
                        <td className="p-3 text-center"><span className={`px-3 py-1 ${statusClass} rounded-full text-[10px] font-semibold`}>{status}</span></td>
                      </tr>
                    );
                  }) : <tr><td colSpan={5} className="p-6 text-center text-xs text-gray-400">Belum ada dokumen pada tahun akademik {tahunAkademik}.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {/* FOOTER BAWAH LENGKAP */}
          <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <img 
                src="/logo sibeo.jpeg" 
                alt="Logo SI-BEO" 
                className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
              />
              <div>
                <span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span>
                <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
              </div>
            </div>

            <div className="text-center md:text-right text-xs text-gray-400">
              <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
            </div>
          </footer>

        </main>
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
              <span className="font-bold text-gray-800">Biro Kemahasiswaan SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => setIsLogoutModalOpen(false)} 
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer transition"
              >
                Batal
              </button>
              <button 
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

export default DashboardAdmin;