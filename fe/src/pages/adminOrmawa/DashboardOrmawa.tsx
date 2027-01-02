import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  LogOut,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { type RingkasanOrmawaDashboard } from '../../utils/dashboardStorage';
import { getOrmawaDashboardSummary } from '../../services/backend/dashboardService';
import { EVENT_ANGGOTA_UPDATED } from '../../utils/anggotaStorage';
import { endSession } from '../../utils/authStorage';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
} from '../../utils/periodeStorage';

const ringkasanKosong: RingkasanOrmawaDashboard = {
  totalAnggota: 0,
  anggotaAktif: 0,
  anggotaTidakAktif: 0,
  totalAgenda: 0,
  kegiatanSelesai: 0,
  totalProposalLaporan: 0,
  dokumenDisetujui: 0,
  dokumenMenunggu: 0,
  dokumenRevisi: 0,
  dokumenDitolak: 0,
};

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const DashboardOrmawa: React.FC = () => {
  const location = useLocation();
  const role = location.pathname.startsWith('/mpm')
    ? 'MPM'
    : location.pathname.startsWith('/bpm')
    ? 'BPM'
    : location.pathname.startsWith('/bem')
    ? 'BEM'
    : location.pathname.startsWith('/ukm')
    ? 'UKM'
    : 'ORMAWA';
  const roleStorage: 'BEM' | 'BPM' | 'MPM' | 'UKM' =
    role === 'BEM' || role === 'BPM' || role === 'MPM' || role === 'UKM' ? role : 'BEM';
  const prefix = `/${roleStorage.toLowerCase()}`;

  const menuAnggotaPath =
    roleStorage === 'BEM'
      ? `${prefix}/data-anggota-bem`
      : roleStorage === 'BPM'
      ? `${prefix}/data-anggota-bpm`
      : roleStorage === 'MPM'
      ? `${prefix}/data-anggota-mpm`
      : `${prefix}/data-anggota-ukm`;

  const userPickedPeriodeRef = useRef(false);
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('ormawa'), []);

  const [daftarPeriode, setDaftarPeriode] = useState<string[]>(periodeAwal.daftar);
  const [periodeDraft, setPeriodeDraft] = useState(periodeAwal.aktif);
  const [periodeAktif, setPeriodeAktif] = useState(periodeAwal.aktif);

  const [ringkasan, setRingkasan] = useState<RingkasanOrmawaDashboard>(ringkasanKosong);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('ormawa');
    setDaftarPeriode(daftar);
    setPeriodeAktif((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
    setPeriodeDraft((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      return aktif;
    });
  }, []);

  const muatRingkasan = useCallback(async () => {
    try {
      const [hasilPeriode, data] = await Promise.all([
        fetchPeriodeDariServer('ormawa').catch((err) => {
          console.error('Gagal memuat periode dasbor Ormawa:', err);
          return null;
        }),
        getOrmawaDashboardSummary(roleStorage, periodeAktif),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setRingkasan(data);
    } catch (error) {
      console.error('Gagal memuat ringkasan dasbor Ormawa:', error);
    }
  }, [roleStorage, periodeAktif, terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatRingkasan();
    const refresh = () => {
      terapkanPeriodeDariCache();
      void muatRingkasan();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener(EVENT_ANGGOTA_UPDATED, refresh);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, refresh);
    };
  }, [muatRingkasan, terapkanPeriodeDariCache]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const namaOrganisasiLengkap =
    role === 'MPM'
      ? 'Majelis Permusyawaratan Mahasiswa (MPM)'
      : role === 'BEM'
      ? 'Badan Eksekutif Mahasiswa (BEM)'
      : role === 'BPM'
      ? 'Badan Perwakilan Mahasiswa (BPM)'
      : role === 'UKM'
      ? 'Unit Kegiatan Mahasiswa (UKM)'
      : 'Organisasi Mahasiswa';

  const periodeBerubah = periodeDraft !== periodeAktif;
  const kegiatanBelumSelesai = Math.max(ringkasan.totalAgenda - ringkasan.kegiatanSelesai, 0);

  const kpiCards = [
    {
      label: 'Total Anggota',
      value: ringkasan.totalAnggota,
      detail: `${ringkasan.anggotaAktif} aktif · ${ringkasan.anggotaTidakAktif} tidak aktif`,
      href: menuAnggotaPath,
      icon: Users,
    },
    {
      label: 'Agenda Kegiatan',
      value: ringkasan.totalAgenda,
      detail: `${ringkasan.kegiatanSelesai} selesai · ${kegiatanBelumSelesai} berjalan`,
      href: `${prefix}/agenda-kegiatan`,
      icon: Calendar,
    },
    {
      label: 'Proposal & Laporan',
      value: ringkasan.totalProposalLaporan,
      detail: `${ringkasan.dokumenMenunggu} menunggu pemeriksaan`,
      href: `${prefix}/proposal`,
      icon: FileText,
    },
    {
      label: 'Dokumen Disetujui',
      value: ringkasan.dokumenDisetujui,
      detail: `${ringkasan.dokumenRevisi} revisi · ${ringkasan.dokumenDitolak} ditolak`,
      href: `${prefix}/proposal`,
      icon: CheckCircle2,
    },
  ];

  const statusDokumen = [
    {
      label: 'Menunggu',
      deskripsi: 'Sedang menunggu pemeriksaan',
      value: ringkasan.dokumenMenunggu,
      icon: Clock,
      textClass: 'text-amber-700',
    },
    {
      label: 'Disetujui',
      deskripsi: 'Dokumen telah disetujui',
      value: ringkasan.dokumenDisetujui,
      icon: CheckCircle2,
      textClass: 'text-emerald-800',
    },
    {
      label: 'Revisi',
      deskripsi: 'Perlu perbaikan dokumen',
      value: ringkasan.dokumenRevisi,
      icon: RotateCcw,
      textClass: 'text-sky-800',
    },
    {
      label: 'Ditolak',
      deskripsi: 'Dokumen tidak disetujui',
      value: ringkasan.dokumenDitolak,
      icon: XCircle,
      textClass: 'text-rose-700',
    },
  ];

  const aksesCepat = [
    {
      label: 'Proposal & Laporan',
      deskripsi: 'Unggah dokumen, pantau status, dan tindak lanjuti revisi.',
      href: `${prefix}/proposal`,
      icon: FileText,
    },
    {
      label: 'Kelola Kegiatan',
      deskripsi: 'Atur agenda pelaksanaan serta perbarui status selesai.',
      href: `${prefix}/agenda-kegiatan`,
      icon: Calendar,
    },
    {
      label: `Data Anggota ${role}`,
      deskripsi: 'Kelola biodata pengurus, jabatan, dan keaktifan anggota.',
      href: menuAnggotaPath,
      icon: Users,
    },
  ];

  return (
    <div className="min-h-screen bg-[#EDF1F6] flex flex-col font-sans text-slate-800">
      <style>{`
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      <div className="flex flex-1">
        <SidebarAdmin
          currentMenu="dashboard"
          onLogoutClick={() => setIsLogoutModalOpen(true)}
        />

        <main className="flex-1 min-w-0 p-6 lg:p-8 flex flex-col">
          {/* Header & Toolbar Operasional */}
          <header
            className={`${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 animate-panel-enter`}
            style={{ animationDelay: '0ms' }}
          >
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                    {role} / DASBOR
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-slate-500">
                    SI-BEO Kemahasiswaan
                  </span>
                </div>
                <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                  Dasbor {namaOrganisasiLengkap}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ringkasan keanggotaan, pelaksanaan kegiatan, dan status administrasi dokumen {role}.
                </p>
              </div>

              {/* Tombol Input / Aksi Utama */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to={`${prefix}/proposal`}
                  className="group inline-flex items-center gap-2 h-9 px-3.5 rounded-[4px] border border-slate-300 bg-white text-slate-800 text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.05)] transition-all duration-150 ease-out hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_10px_rgba(11,30,54,0.16)] active:translate-y-0 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-500 transition-colors duration-150 group-hover:text-white" />
                  <span>Proposal &amp; Laporan</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 transition-all duration-150 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>

                <Link
                  to={`${prefix}/agenda-kegiatan`}
                  className="group inline-flex items-center gap-2 h-9 px-3.5 rounded-[4px] border border-[#0B1E36] bg-[#0B1E36] text-white text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-all duration-150 ease-out hover:bg-[#173A68] hover:border-[#173A68] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/40 whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-200 transition-colors duration-150 group-hover:text-white" />
                  <span>Kelola Kegiatan</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 transition-all duration-150 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </div>
            </div>

            {/* Bar Periode Aktif */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <span className="w-2 h-2 rounded-[1px] bg-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Menampilkan data pengurus <strong className="text-slate-900">{role}</strong> untuk
                  periode aktif{' '}
                  <strong className="text-[#0B1E36] tabular-nums">{periodeAktif}</strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {periodeBerubah && (
                  <span className="text-[11px] font-medium text-amber-800">
                    Klik Terapkan untuk memuat
                  </span>
                )}
                <div className="relative inline-flex items-center h-8 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-[4px] px-2.5 transition-colors">
                  <label
                    htmlFor="periode-dashboard-ormawa"
                    className="text-[11px] font-medium text-slate-500 mr-2 whitespace-nowrap"
                  >
                    Periode
                  </label>
                  <select
                    id="periode-dashboard-ormawa"
                    value={periodeDraft}
                    onChange={(e) => setPeriodeDraft(e.target.value)}
                    className="appearance-none bg-transparent pr-5 text-xs font-bold text-[#0B1E36] tabular-nums outline-none cursor-pointer"
                  >
                    {daftarPeriode.map((periode) => (
                      <option key={periode} value={periode}>
                        {periode}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    userPickedPeriodeRef.current = true;
                    setPeriodeAktif(periodeDraft);
                  }}
                  className={`h-8 px-3 rounded-[4px] border text-[11px] font-semibold transition-all duration-150 ease-out cursor-pointer active:translate-y-0 ${
                    periodeBerubah
                      ? 'bg-[#0B1E36] border-[#0B1E36] text-white hover:bg-[#173A68] hover:border-[#173A68] hover:shadow-[0_2px_8px_rgba(11,30,54,0.2)]'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white'
                  }`}
                >
                  Terapkan
                </button>
              </div>
            </div>
          </header>

          {/* Baris 1: 4 Kartu KPI Utama */}
          <div
            key={`kpi-${periodeAktif}`}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mb-4"
          >
            {kpiCards.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.href}
                  style={{ animationDelay: `${30 + idx * 25}ms` }}
                  className={`animate-panel-enter group relative overflow-hidden ${panelClass} p-4 flex flex-col justify-between transition-all duration-150 ease-out hover:border-[#0B1E36] hover:bg-slate-50/70 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.09)] active:translate-y-0`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#0B1E36] scale-x-0 origin-left transition-transform duration-200 ease-out group-hover:scale-x-100"
                  />
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-500 transition-colors group-hover:text-[#0B1E36]">
                      {item.label}
                    </span>
                    <Icon className="w-4 h-4 text-slate-400 shrink-0 transition-colors group-hover:text-[#0B1E36]" />
                  </div>

                  <p className="text-[28px] font-bold text-[#0B1E36] leading-none tracking-[-0.025em] tabular-nums mt-3">
                    {item.value}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 tabular-nums truncate">
                      {item.detail}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0 transition-all duration-150 group-hover:text-[#0B1E36] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Baris 2: Split Panel Analitik */}
          <div
            key={`analitik-${periodeAktif}`}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4"
          >
            {/* Kolom Kiri: Keanggotaan & Realisasi Kegiatan */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Panel Keanggotaan */}
              <section
                style={{ animationDelay: '70ms' }}
                className={`animate-panel-enter ${panelClass} flex flex-col`}
              >
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                      Keanggotaan {role}
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Status keaktifan anggota periode {periodeAktif}
                    </p>
                  </div>
                  <Link
                    to={menuAnggotaPath}
                    className="group inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white shrink-0"
                  >
                    <span>Kelola</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>

                <div className="p-5">
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200 text-xs">
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="font-medium text-slate-700">Anggota Aktif</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {ringkasan.anggotaAktif}
                      </span>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserX className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="font-medium text-slate-700">Anggota Tidak Aktif</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {ringkasan.anggotaTidakAktif}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Total seluruh anggota</span>
                    <strong className="text-[#0B1E36] tabular-nums">
                      {ringkasan.totalAnggota} mahasiswa
                    </strong>
                  </div>
                </div>
              </section>

              {/* Panel Realisasi Kegiatan */}
              <section
                style={{ animationDelay: '95ms' }}
                className={`animate-panel-enter ${panelClass} flex-1 flex flex-col`}
              >
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                      Realisasi Kegiatan
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Ringkasan pelaksanaan agenda periode {periodeAktif}
                    </p>
                  </div>
                  <Link
                    to={`${prefix}/agenda-kegiatan`}
                    className="group inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white shrink-0"
                  >
                    <span>Agenda</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="grid grid-cols-3 border border-slate-200 divide-x divide-slate-200 rounded-[4px] bg-slate-50/70">
                    <div className="px-3.5 py-3.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                        Total
                      </span>
                      <span className="block text-xl font-bold text-[#0B1E36] tabular-nums mt-1">
                        {ringkasan.totalAgenda}
                      </span>
                    </div>
                    <div className="px-3.5 py-3.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-emerald-800">
                        Selesai
                      </span>
                      <span className="block text-xl font-bold text-emerald-800 tabular-nums mt-1">
                        {ringkasan.kegiatanSelesai}
                      </span>
                    </div>
                    <div className="px-3.5 py-3.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                        Berjalan
                      </span>
                      <span className="block text-xl font-bold text-slate-800 tabular-nums mt-1">
                        {kegiatanBelumSelesai}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Periode pelaksanaan</span>
                    <strong className="text-[#0B1E36] tabular-nums">{periodeAktif}</strong>
                  </div>
                </div>
              </section>
            </div>

            {/* Kolom Kanan: Tabel Status Proposal & Laporan */}
            <section
              style={{ animationDelay: '85ms' }}
              className={`lg:col-span-7 animate-panel-enter ${panelClass} flex flex-col`}
            >
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                    Status Proposal &amp; Laporan Kegiatan
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Rincian pemeriksaan dokumen administrasi pada periode {periodeAktif}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-700 tabular-nums">
                  Total: <strong className="text-[#0B1E36]">{ringkasan.totalProposalLaporan}</strong> dokumen
                </span>
              </div>

              {/* Header Ledger */}
              <div className="grid grid-cols-12 items-center gap-3 px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                <span className="col-span-6 sm:col-span-3">Status</span>
                <span className="hidden sm:block sm:col-span-6">Keterangan</span>
                <span className="col-span-4 sm:col-span-2 text-right">Jumlah</span>
                <span className="col-span-2 sm:col-span-1" aria-hidden="true" />
              </div>

              {/* Baris Ledger */}
              <div className="divide-y divide-slate-200 flex-1 flex flex-col">
                {statusDokumen.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      to={`${prefix}/proposal`}
                      className="group grid grid-cols-12 items-center gap-3 px-5 py-4 border-l-2 border-l-transparent transition-colors duration-150 hover:bg-slate-50/90 hover:border-l-[#0B1E36] flex-1"
                    >
                      <div className="col-span-6 sm:col-span-3 flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${item.textClass}`} />
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {item.label}
                        </span>
                      </div>

                      <p className="hidden sm:block sm:col-span-6 text-[11px] text-slate-500 truncate">
                        {item.deskripsi}
                      </p>

                      <div className="col-span-4 sm:col-span-2 text-right">
                        <span className="text-sm font-bold text-[#0B1E36] tabular-nums">
                          {item.value}
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 transition-all duration-150 group-hover:text-[#0B1E36] group-hover:translate-x-0.5" />
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Footer Panel */}
              <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500">
                  Klik salah satu status untuk membuka daftar dokumen terkait.
                </span>
                <Link
                  to={`${prefix}/proposal`}
                  className="group inline-flex items-center gap-1 font-semibold text-[#0B1E36] hover:underline underline-offset-2 shrink-0"
                >
                  <span>Kelola dokumen</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </section>
          </div>

          {/* Baris 3: Akses Cepat Pengurus */}
          <section
            style={{ animationDelay: '110ms' }}
            className="animate-panel-enter mb-8"
          >
            <h2 className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 mb-2">
              Akses Cepat
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {aksesCepat.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    className={`group ${panelClass} p-4 flex items-start gap-3.5 transition-all duration-150 ease-out hover:border-[#0B1E36] hover:bg-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.09)] active:translate-y-0`}
                  >
                    <div className="w-9 h-9 rounded-[4px] border border-slate-200 bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 transition-colors duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 group-hover:text-[#0B1E36] transition-colors">
                          {item.label}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0 transition-all duration-150 group-hover:text-[#0B1E36] group-hover:translate-x-0.5" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {item.deskripsi}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-8 h-8 object-contain rounded-[4px] bg-white p-0.5 border border-slate-300"
              />
              <div>
                <span className="font-extrabold text-xs text-[#0B1E36] tracking-tight block">
                  SI-BEO
                </span>
                <span className="text-[10px] text-slate-500">
                  Sistem Informasi Beasiswa &amp; Ormawa
                </span>
              </div>
            </div>
            <div className="text-center md:text-right text-xs text-slate-500">
              <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
            </div>
          </footer>
        </main>
      </div>

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 shadow-xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <LogOut className="w-5 h-5" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-slate-500 mb-5 px-2 leading-relaxed">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-slate-900">{role} SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-white text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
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