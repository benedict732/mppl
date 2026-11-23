import React, { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import { ambilRingkasanOrmawaDashboard } from '../../utils/dashboardStorage';
import type { RolePengirim } from '../../types/dokumen';

export const DashboardOrmawa: React.FC = () => {
const location = useLocation();
const isMpm = location.pathname.startsWith('/mpm');
const role = location.pathname.startsWith('/mpm') ? 'MPM' : location.pathname.startsWith('/bpm') ? 'BPM' : location.pathname.startsWith('/bem') ? 'BEM' : 'ORMAWA';
const [tahunAkademik, setTahunAkademik] = useState('');
const [pilihanTahunAkademik, setPilihanTahunAkademik] = useState('');
const ringkasan = useMemo(() => ambilRingkasanOrmawaDashboard((role === 'BEM' || role === 'BPM' || role === 'MPM' ? role : 'BEM') as RolePengirim, tahunAkademik), [role, tahunAkademik]);

// Daftar Tahun Akademik
const tahunAwal = 2026;
const tahunSekarang = new Date().getFullYear();
const jumlahPeriode = Math.max(6, tahunSekarang - tahunAwal + 6);

const daftarPeriode = Array.from({ length: jumlahPeriode }, (_, index) => {
  const tahun = tahunAwal + index;
  return `${tahun}/${tahun + 1}`;
});

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 relative">
      <div className="flex flex-1">
        
        {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
        <SidebarAdmin currentMenu="dashboard" />

        {/* ================= KONTEN UTAMA ================= */}
        <main className="flex-1 p-8 overflow-y-auto space-y-6">
          
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              {role} / DASHBOARD
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              {isMpm
                ? 'Dashboard Majelis Permusyawaratan Mahasiswa (MPM)'
                : role === 'BEM'
                  ? 'Dashboard Badan Eksekutif Mahasiswa (BEM)'
                  : role === 'BPM'
                    ? 'Dashboard Badan Perwakilan Mahasiswa (BPM)'
                    : `Dashboard ${role}`}
              </h1>
          </div>

          {/* Selamat Datang & Filter (GLASSMORPHISM) */}
          <div className="w-fit bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Selamat Datang</h2>
              <p className="text-xs text-gray-500">Kelola Data Ormawa</p>
            </div>
            <div className="flex items-end gap-4">
              <div className="w-64">
                <label className="block text-[11px] font-bold text-gray-700 mb-1">PERIODE DATA ORMAWA</label>
                <select value={pilihanTahunAkademik} onChange={(event) => setPilihanTahunAkademik(event.target.value)} className="w-full p-2.5 bg-white/90 border border-gray-200/80 rounded-xl text-xs font-medium text-gray-700 outline-none cursor-pointer">
                  <option value="">Semua periode</option>

                  {daftarPeriode.map((periode) => (
                    <option key={periode} value={periode}>
                      {periode}
                    </option>
                  ))}
                </select>
              </div>
              <button onClick={() => setTahunAkademik(pilihanTahunAkademik)} className="px-5 py-2.5 bg-[#1B437C] text-white rounded-xl text-xs font-bold hover:bg-blue-900 cursor-pointer shadow-sm transition">
                Terapkan
              </button>
            </div>
          </div>

          
          {/* 6 Kotak Statistik Atas (GLASSMORPHISM) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* Total Seluruh Anggota */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-blue-600">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Total Seluruh Anggota</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">—</p>
              <p className="text-[10px] text-gray-400">Sumber data anggota belum terintegrasi</p>
            </div>

            {/* Anggota Aktif */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-emerald-600">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Anggota Aktif</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">—</p>
              <p className="text-[10px] text-gray-400">Menunggu integrasi data anggota</p>
            </div>

            {/* Anggota Tidak Aktif */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-rose-500">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Anggota Tidak Aktif</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">—</p>
              <p className="text-[10px] text-gray-400">Menunggu integrasi data anggota</p>
            </div>

            {/* Agenda & Kegiatan */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-amber-500">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Agenda & Kegiatan</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">{ringkasan.totalAgenda}</p>
              <p className="text-[10px] text-gray-400">Total agenda pada periode terpilih</p>
            </div>

            {/* Proposal & Laporan Kegiatan */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-purple-600">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Proposal & Laporan Kegiatan</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">{ringkasan.totalDokumen}</p>
              <p className="text-[10px] text-gray-400">Total proposal dan laporan</p>
            </div>

            {/* Proposal & Laporan Kegiatan Diterima */}
            <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-cyan-600">
              <p className="text-[11px] text-gray-500 font-bold mb-1">Proposal & Laporan Kegiatan Disetujui</p>
              <p className="text-2xl font-extrabold text-gray-900 mb-2">{ringkasan.dokumenDisetujui}</p>
              <p className="text-[10px] text-gray-400">Proposal dan laporan disetujui Biro</p>
            </div>
          </div>


          {/* Grafik Anggota Aktif dan Tidak Aktif (GLASSMORPHISM) */}
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">

            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Statistik Keanggotaan Ormawa
              </h3>
              <p className="text-[11px] text-gray-500">
                Perbandingan jumlah anggota aktif dan tidak aktif.
              </p>
            </div>

            {/* Grafik anggota menunggu integrasi karena halaman Data Anggota masih memakai state lokal. */}
            <div className="flex items-center justify-center h-64 pt-6 text-center text-xs text-gray-400">
              Statistik anggota akan tampil setelah Data Anggota menggunakan penyimpanan bersama.
            </div>
            {/* Grafik Batang Vertikal */}
            <div className="hidden items-end justify-center gap-12 h-64 pt-6">

              {/* Anggota Aktif */}
              <div className="flex flex-col items-center justify-end h-full gap-2">
                <span className="text-xs font-bold text-emerald-600">
                  0
                </span>

                <div className="w-16 h-0 bg-emerald-500 rounded-t-lg"></div>

                <span className="text-xs font-semibold text-gray-700">
                  Anggota Aktif
                </span>
              </div>

              {/* Anggota Tidak Aktif */}
              <div className="flex flex-col items-center justify-end h-full gap-2">
                <span className="text-xs font-bold text-rose-600">
                  0
                </span>

                <div className="w-16 h-0 bg-rose-500 rounded-t-lg"></div>

                <span className="text-xs font-semibold text-gray-700">
                  Anggota Tidak Aktif
                </span>
              </div>

            </div>

            <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
              <span className="text-xs text-gray-500 font-medium">
                Total Anggota
              </span>
              <span className="text-sm font-extrabold text-gray-900">
                0 Anggota
              </span>
            </div>

          </div>

          
        {/* Grafik Agenda & Kegiatan serta Proposal & Laporan Kegiatan */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Grafik Agenda & Kegiatan */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">

          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Statistik Agenda & Kegiatan
            </h3>
            <p className="text-[11px] text-gray-500">
              Statistik jumlah agenda dan kegiatan Ormawa.
            </p>
          </div>

          {/* Area Grafik */}
          <div className="h-56 flex items-end justify-center gap-10 border-b border-gray-200 pb-2">

            {/* Kegiatan */}
            <div className="flex flex-col items-center justify-end h-full gap-2">
              <span className="text-xs font-bold text-amber-600">{ringkasan.agendaBelumSelesai}</span>
              <div className="w-12 rounded-t-lg bg-amber-500" style={{ height: `${ringkasan.totalAgenda ? Math.max(8, (ringkasan.agendaBelumSelesai / ringkasan.totalAgenda) * 150) : 0}px` }}></div>
              <span className="text-[11px] font-semibold text-gray-600">
                Agenda & Kegiatan
              </span>
            </div>

          </div>

          <div className="pt-2 border-t border-gray-100 flex justify-between items-center">
            <span className="text-xs text-gray-500 font-medium">
              Total Agenda & Kegiatan
            </span>
            <span className="text-sm font-extrabold text-gray-900">
              {ringkasan.totalAgenda}
            </span>
          </div>

        </div>


        {/* Grafik Proposal & Laporan Kegiatan */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">

          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Statistik Proposal & Laporan Kegiatan
            </h3>
            <p className="text-[11px] text-gray-500">
              Statistik status proposal dan laporan kegiatan.
            </p>
          </div>

          {/* Area Grafik */}
          <div className="h-56 flex items-end justify-center gap-8 border-b border-gray-200 pb-2">

            {/* Menunggu */}
            <div className="flex flex-col items-center justify-end h-full gap-2">
              <span className="text-xs font-bold text-amber-600">{ringkasan.dokumenMenunggu}</span>
              <div className="w-10 rounded-t-lg bg-amber-500" style={{ height: `${ringkasan.totalDokumen ? Math.max(8, (ringkasan.dokumenMenunggu / ringkasan.totalDokumen) * 150) : 0}px` }}></div>
              <span className="text-[10px] font-semibold text-gray-600">
                Menunggu
              </span>
            </div>

            {/* Diterima */}
            <div className="flex flex-col items-center justify-end h-full gap-2">
              <span className="text-xs font-bold text-emerald-600">{ringkasan.dokumenDisetujui}</span>
              <div className="w-10 rounded-t-lg bg-emerald-500" style={{ height: `${ringkasan.totalDokumen ? Math.max(8, (ringkasan.dokumenDisetujui / ringkasan.totalDokumen) * 150) : 0}px` }}></div>
              <span className="text-[10px] font-semibold text-gray-600">
                Disetujui
              </span>
            </div>

            
            {/* Revisi */}
            <div className="flex flex-col items-center justify-end h-full gap-2">
              <span className="text-xs font-bold text-purple-600">{ringkasan.dokumenRevisi}</span>
              <div className="w-10 rounded-t-lg bg-purple-500" style={{ height: `${ringkasan.totalDokumen ? Math.max(8, (ringkasan.dokumenRevisi / ringkasan.totalDokumen) * 150) : 0}px` }}></div>
              <span className="text-[10px] font-semibold text-gray-600">
                Revisi
              </span>
            </div>

            {/* Ditolak */}
            <div className="flex flex-col items-center justify-end h-full gap-2">
              <span className="text-xs font-bold text-rose-600">{ringkasan.dokumenDitolak}</span>
              <div className="w-10 rounded-t-lg bg-rose-500" style={{ height: `${ringkasan.totalDokumen ? Math.max(8, (ringkasan.dokumenDitolak / ringkasan.totalDokumen) * 150) : 0}px` }}></div>
              <span className="text-[10px] font-semibold text-gray-600">
                Ditolak
              </span>
            </div>

          </div>

          <div className="pt-2 border-t border-gray-100 flex justify-between items-center">
            <span className="text-xs text-gray-500 font-medium">
              Total Proposal & Laporan
            </span>
            <span className="text-sm font-extrabold text-gray-900">
              {ringkasan.totalDokumen}
            </span>
          </div>

        </div>

        </div>


          {/* FOOTER BAWAH (TANPA BLOK KONTAK KAMPUS) */}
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
    </div>
  );
};

export default DashboardOrmawa;