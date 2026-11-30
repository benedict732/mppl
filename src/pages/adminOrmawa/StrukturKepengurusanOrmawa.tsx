import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import { endSession } from '../../utils/authStorage';

export const StrukturKepengurusanOrmawa: React.FC = () => {
  const location = useLocation();
  const role = location.pathname.startsWith('/mpm')
    ? 'MPM'
    : location.pathname.startsWith('/bpm')
      ? 'BPM'
      : location.pathname.startsWith('/bem')
        ? 'BEM'
        : 'ORMAWA';

  const [showEditModal, setShowEditModal] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handleOpenEdit = (bagian: string) => {
    setModalTitle(`Edit Bagian: ${bagian}`);
    setShowEditModal(true);
  };

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">

      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="struktur"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col gap-6">

        <div className="flex justify-between items-center shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              ORMAWA
            </p>
            <h1 className="text-xl font-bold text-gray-900">Struktur Kepengurusan</h1>
          </div>
          <div className="px-4 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full text-xs font-bold shadow-sm flex items-center gap-2">
            <span>📅</span> Periode 2026/2027
          </div>
        </div>

        {/* Banner Utama */}
        <div className="bg-gradient-to-r from-[#0B1E36] via-indigo-900 to-blue-900 text-white p-8 rounded-2xl shadow-sm flex flex-col md:flex-row justify-between items-center gap-6 relative overflow-hidden shrink-0">
          <div className="space-y-2 z-10">
            <span className="text-[10px] uppercase font-bold tracking-widest text-amber-400">
              Kenali Tim Kami
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Struktur Kepengurusan</h2>
            <p className="text-xs text-blue-100 max-w-xl">
              Satu visi, banyak kolaborasi, bergerak untuk mahasiswa.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-5 rounded-2xl text-center shrink-0 z-10 w-44 shadow-sm">
            <p className="text-3xl font-extrabold text-amber-300">24</p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-200 mt-0.5">Pengurus aktif</p>
            <p className="text-[9px] text-gray-300 mt-1">T.A. 2026-2027</p>
          </div>
        </div>

        {/* Bagian Bagan Organisasi (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 md:p-8 rounded-2xl border border-white/60 shadow-sm space-y-8 mb-20 shrink-0">
          <div className="flex justify-between items-center border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Bagan Organisasi</h3>
              <p className="text-xs text-gray-500 mt-0.5">Kenali peran dan divisi yang bekerja bersama dalam satu kepengurusan.</p>
            </div>
            <button
              onClick={() => handleOpenEdit('Keseluruhan Kepengurusan')}
              className="px-4 py-2.5 bg-white/90 border border-gray-300 hover:bg-white text-gray-700 text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
            >
              <span>✏️</span> Edit Kepengurusan
            </button>
          </div>

          {/* Struktur Bagan Hirarki */}
          <div className="flex flex-col items-center space-y-6 py-4">

            {/* 1. Pembina Organisasi */}
            <div className="w-full max-w-sm bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between relative">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-blue-100 text-blue-700 rounded-xl flex items-center justify-center font-bold text-sm">
                  👤
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900">Pembina Organisasi</p>
                  <p className="text-[11px] text-gray-500">Dr. Nama Pembina, M.Si.</p>
                </div>
              </div>
              <button
                onClick={() => handleOpenEdit('Pembina Organisasi')}
                className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                title="Edit Pembina"
              >
                ✏️
              </button>
            </div>

            <div className="w-0.5 h-6 bg-gray-300"></div>

            {/* 2. Ketua Umum */}
            <div className="w-full max-w-sm bg-blue-50/70 backdrop-blur-sm border border-blue-200 rounded-xl p-4 shadow-sm flex items-center justify-between relative">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-blue-600 text-white rounded-xl flex items-center justify-center font-bold text-sm shadow">
                  ⭐
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-gray-900">Ketua Umum</p>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-md text-[9px] font-bold">LEADER</span>
                  </div>
                  <p className="text-[11px] text-gray-500">Nama Ketua Umum</p>
                </div>
              </div>
              <button
                onClick={() => handleOpenEdit('Ketua Umum')}
                className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                title="Edit Ketua Umum"
              >
                ✏️
              </button>
            </div>

            <div className="w-0.5 h-6 bg-gray-300"></div>

            {/* 3. Wakil Ketua */}
            <div className="w-full max-w-sm bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between relative">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center font-bold text-sm">
                  👥
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900">Wakil Ketua</p>
                  <p className="text-[11px] text-gray-500">Nama Wakil Ketua</p>
                </div>
              </div>
              <button
                onClick={() => handleOpenEdit('Wakil Ketua')}
                className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                title="Edit Wakil Ketua"
              >
                ✏️
              </button>
            </div>

            <div className="w-0.5 h-6 bg-gray-300"></div>

            {/* 4. Sekretaris & Bendahara */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between relative">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center font-bold text-xs">
                    📄
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">Sekretaris</p>
                    <p className="text-[11px] text-gray-500">Nama Sekretaris</p>
                  </div>
                </div>
                <button
                  onClick={() => handleOpenEdit('Sekretaris')}
                  className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                  title="Edit Sekretaris"
                >
                  ✏️
                </button>
              </div>

              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm flex items-center justify-between relative">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center font-bold text-xs">
                    💰
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">Bendahara</p>
                    <p className="text-[11px] text-gray-500">Nama Bendahara</p>
                  </div>
                </div>
                <button
                  onClick={() => handleOpenEdit('Bendahara')}
                  className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                  title="Edit Bendahara"
                >
                  ✏️
                </button>
              </div>
            </div>

            <div className="w-0.5 h-6 bg-gray-300"></div>

            {/* 5. Kartu Divisi-Divisi dengan Logo Pensil di Pojok Kanan Atas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full pt-2">

              {/* Divisi PSDM */}
              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm space-y-2 relative hover:shadow-md transition">
                <div className="flex justify-between items-start">
                  <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl text-sm font-bold">💡</span>
                  <button
                    onClick={() => handleOpenEdit('Divisi PSDM')}
                    className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                    title="Edit Divisi PSDM"
                  >
                    ✏️
                  </button>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Divisi PSDM</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5">Pengembangan sumber daya mahasiswa.</p>
                </div>
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-[9px] text-gray-400 uppercase font-bold">Koordinator</p>
                  <p className="text-[11px] font-semibold text-gray-800">Nama Koordinator</p>
                </div>
              </div>

              {/* Divisi Kominfo */}
              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm space-y-2 relative hover:shadow-md transition">
                <div className="flex justify-between items-start">
                  <span className="p-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-bold">📢</span>
                  <button
                    onClick={() => handleOpenEdit('Divisi Kominfo')}
                    className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                    title="Edit Divisi Kominfo"
                  >
                    ✏️
                  </button>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Divisi Kominfo</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5">Komunikasi, informasi, dan media.</p>
                </div>
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-[9px] text-gray-400 uppercase font-bold">Koordinator</p>
                  <p className="text-[11px] font-semibold text-gray-800">Nama Koordinator</p>
                </div>
              </div>

              {/* Divisi Minat & Bakat */}
              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm space-y-2 relative hover:shadow-md transition">
                <div className="flex justify-between items-start">
                  <span className="p-2 bg-amber-50 text-amber-600 rounded-xl text-sm font-bold">🎨</span>
                  <button
                    onClick={() => handleOpenEdit('Divisi Minat & Bakat')}
                    className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                    title="Edit Divisi Minat & Bakat"
                  >
                    ✏️
                  </button>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Divisi Minat & Bakat</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5">Wadah kreativitas dan potensi mahasiswa.</p>
                </div>
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-[9px] text-gray-400 uppercase font-bold">Koordinator</p>
                  <p className="text-[11px] font-semibold text-gray-800">Nama Koordinator</p>
                </div>
              </div>

              {/* Divisi Advokasi */}
              <div className="bg-white/90 border border-gray-200/80 rounded-xl p-4 shadow-sm space-y-2 relative hover:shadow-md transition">
                <div className="flex justify-between items-start">
                  <span className="p-2 bg-rose-50 text-rose-600 rounded-xl text-sm font-bold">⚖️</span>
                  <button
                    onClick={() => handleOpenEdit('Divisi Advokasi')}
                    className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition cursor-pointer"
                    title="Edit Divisi Advokasi"
                  >
                    ✏️
                  </button>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Divisi Advokasi</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5">Aspirasi dan kesejahteraan mahasiswa.</p>
                </div>
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-[9px] text-gray-400 uppercase font-bold">Koordinator</p>
                  <p className="text-[11px] font-semibold text-gray-800">Nama Koordinator</p>
                </div>
              </div>

            </div>

          </div>

          {/* Quote Box Bawah */}
          <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-center justify-between text-xs shadow-sm">
            <div className="flex items-center gap-3">
              <span className="text-emerald-600 font-bold text-base">✓</span>
              <div>
                <p className="font-bold text-emerald-900">Bersama, kita bertumbuh.</p>
                <p className="text-[11px] text-emerald-700">Setiap divisi punya peran penting untuk mewujudkan organisasi yang inklusif dan berdampak.</p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-emerald-800 hidden sm:block">#KolaborasiUntukMahasiswa</span>
          </div>

        </div>

        {/* ================= FOOTER BAWAH (TANPA BLOK KONTAK KAMPUS) ================= */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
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

      {/* Modal Edit */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">{modalTitle}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer">✕</button>
            </div>
            <p className="text-xs text-gray-500">Formulir untuk memperbarui nama pejabat atau pengurus di posisi ini.</p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Nama Pejabat / Pengurus</label>
                <input type="text" placeholder="Masukkan nama..." className="w-full p-2.5 border border-gray-200 rounded-xl outline-none" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-gray-200 rounded-xl font-bold text-xs cursor-pointer">Batal</button>
              <button onClick={() => { alert('Perubahan disimpan!'); setShowEditModal(false); }} className="px-5 py-2 bg-[#1B437C] text-white rounded-xl font-bold text-xs cursor-pointer shadow">Simpan</button>
            </div>
          </div>
        </div>
      )}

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

export default StrukturKepengurusanOrmawa;