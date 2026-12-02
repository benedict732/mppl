import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import { ambilRingkasanOrmawaDashboard, type RingkasanOrmawaDashboard } from '../../utils/dashboardStorage';
import { EVENT_ANGGOTA_UPDATED } from '../../utils/anggotaStorage';
import { endSession } from '../../utils/authStorage';

interface AnggotaDashboardItem {
  id?: number | string;
  nim?: string;
  nama?: string;
  status?: string;
  ormawa?: string;
  periode?: string;
}

const STORAGE_KEY_ANGGOTA_DASHBOARD = 'sibeo_anggota_ormawa_real';

const NIM_DUMMY_DASHBOARD = new Set([
  '22041001',
  '23021005',
  '22031012',
  '22041022',
  '23021088',
  '24041015',
  '23011044',
  '24011009',
  '21061003',
]);

const hitungStatistikAnggotaLangsung = (
  ormawa: 'BEM' | 'BPM' | 'MPM',
  periode: string
) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ANGGOTA_DASHBOARD);
    if (!raw) {
      return { totalAnggota: 0, anggotaAktif: 0, anggotaTidakAktif: 0 };
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { totalAnggota: 0, anggotaAktif: 0, anggotaTidakAktif: 0 };
    }

    const anggotaTersaring = (parsed as AnggotaDashboardItem[]).filter((item) => {
      if (!item || NIM_DUMMY_DASHBOARD.has(String(item.nim || '').trim())) {
        return false;
      }
      const itemOrmawa =
        item.ormawa === 'BPM' || item.ormawa === 'MPM' ? item.ormawa : 'BEM';
      const itemPeriode = String(item.periode || '2026/2027').trim();
      return itemOrmawa === ormawa && itemPeriode === periode.trim();
    });

    const anggotaAktif = anggotaTersaring.filter(
      (item) => String(item.status || 'AKTIF').toUpperCase() === 'AKTIF'
    ).length;

    const totalAnggota = anggotaTersaring.length;
    const anggotaTidakAktif = Math.max(0, totalAnggota - anggotaAktif);

    return { totalAnggota, anggotaAktif, anggotaTidakAktif };
  } catch {
    return { totalAnggota: 0, anggotaAktif: 0, anggotaTidakAktif: 0 };
  }
};

const DashboardOrmawa: React.FC = () => {
  const location = useLocation();
  const isMpm = location.pathname.startsWith('/mpm');
  const role = location.pathname.startsWith('/mpm')
    ? 'MPM'
    : location.pathname.startsWith('/bpm')
    ? 'BPM'
    : location.pathname.startsWith('/bem')
    ? 'BEM'
    : 'ORMAWA';
  const roleStorage: 'BEM' | 'BPM' | 'MPM' =
    role === 'BEM' || role === 'BPM' || role === 'MPM' ? role : 'BEM';
  const tahunAwal = new Date().getFullYear();
  const daftarPeriode = Array.from(
    { length: 6 },
    (_, index) => `${tahunAwal - index}/${tahunAwal - index + 1}`
  );
  const [periodeDraft, setPeriodeDraft] = useState('2026/2027');
  const [periodeAktif, setPeriodeAktif] = useState('2026/2027');

  const gabungkanRingkasan = useCallback((): RingkasanOrmawaDashboard => {
    const base = ambilRingkasanOrmawaDashboard(roleStorage, periodeAktif);
    const statAnggota = hitungStatistikAnggotaLangsung(roleStorage, periodeAktif);
    return {
      ...base,
      totalAnggota: statAnggota.totalAnggota,
      anggotaAktif: statAnggota.anggotaAktif,
      anggotaTidakAktif: statAnggota.anggotaTidakAktif,
    };
  }, [roleStorage, periodeAktif]);

  const [ringkasan, setRingkasan] = useState<RingkasanOrmawaDashboard>(() =>
    gabungkanRingkasan()
  );

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatRingkasan = useCallback(() => {
    setRingkasan(gabungkanRingkasan());
  }, [gabungkanRingkasan]);

  useEffect(() => {
    muatRingkasan();
    window.addEventListener('storage', muatRingkasan);
    window.addEventListener('focus', muatRingkasan);
    window.addEventListener(EVENT_ANGGOTA_UPDATED, muatRingkasan);
    return () => {
      window.removeEventListener('storage', muatRingkasan);
      window.removeEventListener('focus', muatRingkasan);
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, muatRingkasan);
    };
  }, [muatRingkasan]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const statistik = [
    {
      label: 'Total Seluruh Anggota',
      value: ringkasan.totalAnggota,
      note: 'Anggota pada periode terpilih',
      color: 'blue',
    },
    {
      label: 'Anggota Aktif',
      value: ringkasan.anggotaAktif,
      note: 'Status keanggotaan aktif',
      color: 'emerald',
    },
    {
      label: 'Anggota Tidak Aktif',
      value: ringkasan.anggotaTidakAktif,
      note: 'Status keanggotaan tidak aktif',
      color: 'rose',
    },
    {
      label: 'Agenda & Kegiatan',
      value: ringkasan.totalAgenda,
      note: 'Agenda pada periode terpilih',
      color: 'amber',
    },
    {
      label: 'Proposal & Laporan Kegiatan',
      value: ringkasan.totalProposalLaporan,
      note: 'Total dokumen organisasi',
      color: 'purple',
    },
    {
      label: 'Proposal & Laporan Disetujui',
      value: ringkasan.dokumenDisetujui,
      note: 'Dokumen disetujui Biro',
      color: 'cyan',
    },
  ];
  const borderColors: Record<string, string> = {
    blue: 'border-l-blue-600',
    emerald: 'border-l-emerald-600',
    rose: 'border-l-rose-500',
    amber: 'border-l-amber-500',
    purple: 'border-l-purple-600',
    cyan: 'border-l-cyan-600',
  };
  const textColors: Record<string, string> = {
    blue: 'text-blue-700',
    emerald: 'text-emerald-700',
    rose: 'text-rose-700',
    amber: 'text-amber-700',
    purple: 'text-purple-700',
    cyan: 'text-cyan-700',
  };
  const maxAnggota = Math.max(ringkasan.anggotaAktif, ringkasan.anggotaTidakAktif, 1);

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <SidebarAdmin
        currentMenu="dashboard"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col gap-6">
        <div className="shrink-0">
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

        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm shrink-0">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Selamat Datang</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Ringkasan aktivitas {role} berdasarkan periode data.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div className="w-56">
              <label
                htmlFor="periode-dashboard-ormawa"
                className="block text-[11px] font-bold text-gray-700 mb-1"
              >
                PERIODE DATA ORMAWA
              </label>
              <select
                id="periode-dashboard-ormawa"
                value={periodeDraft}
                onChange={(e) => setPeriodeDraft(e.target.value)}
                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none cursor-pointer"
              >
                {daftarPeriode.map((periode) => (
                  <option key={periode} value={periode}>
                    {periode}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setPeriodeAktif(periodeDraft)}
              className="px-5 py-2.5 bg-[#1B437C] text-white rounded-xl text-xs font-bold hover:bg-blue-900 cursor-pointer shadow-sm transition"
            >
              Terapkan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 shrink-0">
          {statistik.map((item) => (
            <div
              key={item.label}
              className={`bg-white/80 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 ${
                borderColors[item.color]
              }`}
            >
              <p className="text-[11px] text-gray-500 font-bold mb-1">{item.label}</p>
              <p className={`text-2xl font-extrabold ${textColors[item.color]} mb-2`}>
                {item.value}
              </p>
              <p className="text-[10px] text-gray-400">{item.note}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-16 shrink-0">
          <section className="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Statistik Keanggotaan Ormawa
              </h3>
              <p className="text-[11px] text-gray-500">
                Perbandingan anggota aktif dan tidak aktif pada periode {periodeAktif}.
              </p>
            </div>
            <div className="space-y-4">
              {[
                {
                  label: 'Anggota Aktif',
                  value: ringkasan.anggotaAktif,
                  color: 'bg-emerald-500',
                  text: 'text-emerald-700',
                },
                {
                  label: 'Anggota Tidak Aktif',
                  value: ringkasan.anggotaTidakAktif,
                  color: 'bg-rose-500',
                  text: 'text-rose-700',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>{item.label}</span>
                    <span className={item.text}>{item.value}</span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`${item.color} h-full rounded-full`}
                      style={{ width: `${(item.value / maxAnggota) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-gray-100 flex justify-between text-xs">
              <span className="text-gray-500">Total Anggota</span>
              <strong>{ringkasan.totalAnggota} Anggota</strong>
            </div>
          </section>

          <section className="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Statistik Agenda &amp; Kegiatan
              </h3>
              <p className="text-[11px] text-gray-500">
                Agenda yang berasal dari proposal organisasi dan status penyelesaiannya.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-amber-50 p-4">
                <p className="text-[10px] font-semibold text-amber-700">Total Agenda</p>
                <p className="text-2xl font-extrabold text-amber-800 mt-1">
                  {ringkasan.totalAgenda}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-[10px] font-semibold text-emerald-700">
                  Kegiatan Selesai
                </p>
                <p className="text-2xl font-extrabold text-emerald-800 mt-1">
                  {ringkasan.kegiatanSelesai}
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5 lg:col-span-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Statistik Proposal &amp; Laporan Kegiatan
              </h3>
              <p className="text-[11px] text-gray-500">
                Status pemeriksaan dokumen pada periode {periodeAktif}.
              </p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                {
                  label: 'Menunggu',
                  value: ringkasan.dokumenMenunggu,
                  color: 'bg-amber-50 text-amber-700',
                },
                {
                  label: 'Disetujui',
                  value: ringkasan.dokumenDisetujui,
                  color: 'bg-emerald-50 text-emerald-700',
                },
                {
                  label: 'Revisi',
                  value: ringkasan.dokumenRevisi,
                  color: 'bg-purple-50 text-purple-700',
                },
                {
                  label: 'Ditolak',
                  value: ringkasan.dokumenDitolak,
                  color: 'bg-rose-50 text-rose-700',
                },
              ].map((item) => (
                <div key={item.label} className={`rounded-xl p-4 ${item.color}`}>
                  <p className="text-[10px] font-semibold">{item.label}</p>
                  <p className="text-2xl font-extrabold mt-1">{item.value}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-gray-100 flex justify-between items-center">
              <span className="text-xs text-gray-500">Total Proposal &amp; Laporan</span>
              <strong className="text-sm">{ringkasan.totalProposalLaporan}</strong>
            </div>
          </section>
        </div>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-gray-400">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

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

export default DashboardOrmawa;