import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  Calendar,
  FileText,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
} from 'lucide-react';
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

const buatDaftarPeriode = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunTerakhirMinimum = 2030;
  // Tahun akademik dianggap berjalan mulai Agustus; sebelum Agustus masih di tahun akademik tahun sebelumnya
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunTerakhirMinimum, tahunAkademikBerjalan);

  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
};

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
  const prefix = `/${roleStorage.toLowerCase()}`;

  const menuAnggotaPath =
    roleStorage === 'BEM'
      ? `${prefix}/data-anggota-bem`
      : roleStorage === 'BPM'
      ? `${prefix}/data-anggota-bpm`
      : `${prefix}/data-anggota-mpm`;

  const daftarPeriode = useMemo(() => buatDaftarPeriode(), []);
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

  const namaOrganisasiLengkap = isMpm
    ? 'Majelis Permusyawaratan Mahasiswa (MPM)'
    : role === 'BEM'
    ? 'Badan Eksekutif Mahasiswa (BEM)'
    : role === 'BPM'
    ? 'Badan Perwakilan Mahasiswa (BPM)'
    : role;

  const kpiUtama = [
    {
      label: 'Total Seluruh Anggota',
      value: ringkasan.totalAnggota,
      href: menuAnggotaPath,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: 'Kegiatan',
      value: ringkasan.totalAgenda,
      href: `${prefix}/agenda-kegiatan`,
      icon: <Calendar className="w-5 h-5" />,
    },
    {
      label: 'Proposal & Laporan Disetujui',
      value: ringkasan.dokumenDisetujui,
      href: `${prefix}/proposal`,
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
  ];

  const kpiKeanggotaanDokumen = [
    {
      label: 'Anggota Aktif',
      value: ringkasan.anggotaAktif,
      href: menuAnggotaPath,
      icon: <UserCheck className="w-4 h-4" />,
    },
    {
      label: 'Anggota Tidak Aktif',
      value: ringkasan.anggotaTidakAktif,
      href: menuAnggotaPath,
      icon: <UserX className="w-4 h-4" />,
    },
    {
      label: 'Proposal & Laporan Kegiatan',
      value: ringkasan.totalProposalLaporan,
      href: `${prefix}/proposal`,
      icon: <FileText className="w-4 h-4" />,
    },
    {
      label: 'Kegiatan Selesai',
      value: ringkasan.kegiatanSelesai,
      href: `${prefix}/agenda-kegiatan`,
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
  ];

  const statusDokumen = [
    {
      label: 'Menunggu',
      deskripsi: 'Sedang menunggu pemeriksaan',
      value: ringkasan.dokumenMenunggu,
      icon: Clock,
    },
    {
      label: 'Disetujui',
      deskripsi: 'Dokumen telah disetujui',
      value: ringkasan.dokumenDisetujui,
      icon: CheckCircle2,
    },
    {
      label: 'Revisi',
      deskripsi: 'Perlu perbaikan dokumen',
      value: ringkasan.dokumenRevisi,
      icon: RotateCcw,
    },
    {
      label: 'Ditolak',
      deskripsi: 'Dokumen tidak disetujui',
      value: ringkasan.dokumenDitolak,
      icon: XCircle,
    },
  ];

  const maxAnggota = Math.max(ringkasan.anggotaAktif, ringkasan.anggotaTidakAktif, 1);

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      <div className="flex flex-1">
        <SidebarAdmin
          currentMenu="dashboard"
          onLogoutClick={() => setIsLogoutModalOpen(true)}
        />

        <main className="flex-1 min-w-0 p-8 flex flex-col">
          {/* Header Breadcrumb */}
          <div
            className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 animate-card-enter"
            style={{ animationDelay: '0ms' }}
          >
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
                {role} / DASBOR
              </p>
              <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
                Dasbor {namaOrganisasiLengkap}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`${prefix}/proposal`}
                className="px-3.5 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-semibold shadow-sm transition"
              >
                Proposal &amp; Laporan
              </Link>
              <Link
                to={`${prefix}/agenda-kegiatan`}
                className="px-3.5 py-2 bg-[#0B2545] hover:bg-[#133763] text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                Kelola Kegiatan
              </Link>
            </div>
          </div>

          {/* Hero Welcome Banner */}
          <div
            className="relative overflow-hidden bg-gradient-to-r from-[#0B1E36] via-[#102E52] to-[#1B5299] text-white p-6 rounded-2xl shadow-md mb-6 animate-card-enter"
            style={{ animationDelay: '60ms' }}
          >
            <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-blue-200 text-[10px] font-semibold tracking-wide uppercase mb-2">
                  Sistem Informasi Beasiswa &amp; Ormawa
                </span>
                <h2 className="text-xl md:text-2xl font-extrabold tracking-tight">
                  Selamat datang, Pengurus {role}
                </h2>
                <p className="text-xs text-blue-100/85 mt-1">
                  Pantau keanggotaan, kegiatan, serta status proposal dan laporan {namaOrganisasiLengkap} secara terpusat.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-2 rounded-xl shrink-0">
                <label htmlFor="periode-dashboard-ormawa" className="text-xs font-semibold text-blue-100">
                  Periode:
                </label>
                <select
                  id="periode-dashboard-ormawa"
                  value={periodeDraft}
                  onChange={(e) => setPeriodeDraft(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer [&>option]:text-gray-900"
                >
                  {daftarPeriode.map((periode) => (
                    <option key={periode} value={periode}>
                      {periode}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPeriodeAktif(periodeDraft)}
                  className="ml-1 px-3 py-1 bg-white/20 hover:bg-white/30 text-white rounded-lg text-[11px] font-bold cursor-pointer transition"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>

          {/* Baris 1: 3 KPI Utama */}
          <div key={`kpi-utama-${periodeAktif}`} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {kpiUtama.map((item, idx) => (
              <Link
                key={item.label}
                to={item.href}
                style={{ animationDelay: `${120 + idx * 70}ms` }}
                className="animate-card-enter group bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-500 group-hover:text-gray-800 font-semibold transition-colors">
                      {item.label}
                    </p>
                    <p className="text-3xl font-extrabold mt-2 text-gray-900 group-hover:text-[#1B5299] transition-colors">
                      {item.value}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 group-hover:border-[#1B5299] group-hover:text-[#1B5299] flex items-center justify-center shrink-0 group-hover:scale-110 transition-all duration-300">
                    {item.icon}
                  </div>
                </div>
                <div className="flex items-center justify-end text-[11px] mt-3">
                  <span className="text-[#1B5299] font-bold opacity-0 translate-x-[-6px] group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    Detail →
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Baris 2: 4 KPI Ringkasan Anggota & Dokumen */}
          <div key={`kpi-sub-${periodeAktif}`} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            {kpiKeanggotaanDokumen.map((item, idx) => (
              <Link
                key={item.label}
                to={item.href}
                style={{ animationDelay: `${330 + idx * 65}ms` }}
                className="animate-card-enter group bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-gray-500 group-hover:text-gray-800 font-semibold transition-colors">
                      {item.label}
                    </p>
                    <p className="text-2xl font-extrabold mt-1.5 text-gray-900 group-hover:text-[#1B5299] transition-colors">
                      {item.value}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl border border-gray-200 text-gray-500 group-hover:border-[#1B5299] group-hover:text-[#1B5299] flex items-center justify-center shrink-0 group-hover:scale-110 transition-all duration-300">
                    {item.icon}
                  </div>
                </div>
                <div className="flex items-center justify-end text-[11px] mt-2.5">
                  <span className="text-[#1B5299] font-bold opacity-0 translate-x-[-6px] group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    Detail →
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Section: Keanggotaan & Kegiatan */}
          <div key={`statistik-atas-${periodeAktif}`} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <section
              style={{ animationDelay: '580ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Statistik Keanggotaan {role}</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Perbandingan anggota aktif dan tidak aktif pada periode {periodeAktif}.
                    </p>
                  </div>
                  <Link
                    to={menuAnggotaPath}
                    className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
                  >
                    Total: {ringkasan.totalAnggota} anggota
                  </Link>
                </div>

                <div className="space-y-4">
                  {[
                    {
                      label: 'Anggota Aktif',
                      value: ringkasan.anggotaAktif,
                      barClass: 'bg-emerald-600 group-hover:bg-[#1B5299]',
                    },
                    {
                      label: 'Anggota Tidak Aktif',
                      value: ringkasan.anggotaTidakAktif,
                      barClass: 'bg-rose-500 group-hover:bg-[#1B5299]',
                    },
                  ].map((item) => {
                    const persentase = Math.round((item.value / maxAnggota) * 100);
                    return (
                      <div key={item.label} className="group">
                        <div className="flex justify-between text-xs font-semibold mb-1.5">
                          <span className="text-gray-700">{item.label}</span>
                          <span className="font-extrabold text-gray-900">{item.value}</span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ease-out ${item.barClass}`}
                            style={{ width: `${persentase}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 mt-5 border-t border-gray-100 flex justify-between items-center text-xs">
                <span className="text-gray-500">Periode Aktif</span>
                <strong className="text-gray-900">{periodeAktif}</strong>
              </div>
            </section>

            <section
              style={{ animationDelay: '650ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Statistik Kegiatan</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Ringkasan kegiatan dan status penyelesaiannya pada periode {periodeAktif}.
                    </p>
                  </div>
                  <Link
                    to={`${prefix}/agenda-kegiatan`}
                    className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
                  >
                    Lihat kegiatan
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Link
                    to={`${prefix}/agenda-kegiatan`}
                    className="group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-4 flex flex-col justify-between"
                  >
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] self-start transition-colors">
                      Total Kegiatan
                    </span>
                    <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                      {ringkasan.totalAgenda}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">Kegiatan terjadwal &amp; berjalan</p>
                  </Link>

                  <Link
                    to={`${prefix}/agenda-kegiatan`}
                    className="group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-4 flex flex-col justify-between"
                  >
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] self-start transition-colors">
                      Kegiatan Selesai
                    </span>
                    <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                      {ringkasan.kegiatanSelesai}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">Kegiatan telah terlaksana</p>
                  </Link>
                </div>
              </div>

              <div className="pt-4 mt-5 border-t border-gray-100 flex justify-between items-center text-xs">
                <span className="text-gray-500">Tingkat Penyelesaian</span>
                <strong className="text-gray-900">
                  {ringkasan.totalAgenda > 0
                    ? `${Math.round((ringkasan.kegiatanSelesai / ringkasan.totalAgenda) * 100)}%`
                    : '0%'}
                </strong>
              </div>
            </section>
          </div>

          {/* Section: Status Proposal & Laporan Kegiatan */}
          <section
            key={`dokumen-${periodeAktif}`}
            style={{ animationDelay: '720ms' }}
            className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm mb-8"
          >
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Statistik Proposal &amp; Laporan Kegiatan</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Rincian status pemeriksaan dokumen pada periode {periodeAktif}.
                </p>
              </div>
              <Link
                to={`${prefix}/proposal`}
                className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
              >
                Total: {ringkasan.totalProposalLaporan} dokumen
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {statusDokumen.map((item, idx) => {
                const Icon = item.icon;
                const persentase =
                  ringkasan.totalProposalLaporan > 0
                    ? Math.round((item.value / ringkasan.totalProposalLaporan) * 100)
                    : 0;

                return (
                  <Link
                    key={item.label}
                    to={`${prefix}/proposal`}
                    style={{ animationDelay: `${780 + idx * 65}ms` }}
                    className="animate-card-enter group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out p-5 flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] transition-colors">
                          {item.label}
                        </span>
                        <Icon className="w-4 h-4 text-gray-400 group-hover:text-[#1B5299] transition-colors" />
                      </div>
                      <p className="text-[11px] text-gray-400 group-hover:text-gray-600 mt-1.5 transition-colors">
                        {item.deskripsi}
                      </p>
                      <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                        {item.value}
                      </p>
                    </div>

                    <div className="mt-4">
                      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gray-800 group-hover:bg-[#1B5299] rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${persentase}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2 text-[11px]">
                        <span className="text-gray-400 font-semibold">{persentase}%</span>
                        <span className="font-bold text-[#1B5299] opacity-0 translate-x-[-6px] group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                          Lihat detail →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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