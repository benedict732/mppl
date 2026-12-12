import { useAcademicPeriods } from '../../hooks/useAcademicPeriods';
import { cocokPeriodeAkademik } from '../../utils/periodeStorage';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  Calendar,
  Clock,
  FileText,
  FileCheck,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { type RingkasanOrmawaDashboard } from '../../utils/dashboardStorage';
import { getOrmawaDashboardSummary } from '../../services/backend/dashboardService';
import { listActivityAgendas, listActivityDocuments } from '../../services/backend/documentService';
import { EVENT_ANGGOTA_UPDATED } from '../../utils/anggotaStorage';
import { endSession } from '../../utils/authStorage';
import type { AgendaKegiatan, DokumenItem } from '../../types/dokumen';

const SEMUA_PERIODE = 'Semua Periode';

type RincianStatistikDashboard = {
  totalAnggota: number;
  anggotaAktif: number;
  anggotaTidakAktif: number;
  totalKegiatan: number;
  kegiatanBelumSelesai: number;
  kegiatanSelesai: number;
  totalProposal: number;
  totalLaporanKegiatan: number;
  proposalMenungguRevisi: number;
  proposalDisetujui: number;
  proposalDitolak: number;
  laporanMenungguRevisi: number;
  laporanDisetujui: number;
  totalDokumen: number;
};

const rincianKosong: RincianStatistikDashboard = {
  totalAnggota: 0,
  anggotaAktif: 0,
  anggotaTidakAktif: 0,
  totalKegiatan: 0,
  kegiatanBelumSelesai: 0,
  kegiatanSelesai: 0,
  totalProposal: 0,
  totalLaporanKegiatan: 0,
  proposalMenungguRevisi: 0,
  proposalDisetujui: 0,
  proposalDitolak: 0,
  laporanMenungguRevisi: 0,
  laporanDisetujui: 0,
  totalDokumen: 0,
};

const hitungRincian = (
  roleStorage: 'BEM' | 'BPM' | 'MPM',
  periode: string,
  ringkasanPeriode: RingkasanOrmawaDashboard,
  semuaAgenda: AgendaKegiatan[],
  semuaDokumen: DokumenItem[]
): RincianStatistikDashboard => {
  const isSemuaPeriode = periode === SEMUA_PERIODE;

  const agendaRole = semuaAgenda.filter(
    (agenda) =>
      agenda.pengirim === roleStorage &&
      (isSemuaPeriode || cocokPeriodeAkademik(agenda, periode))
  );

  const dokumenRole = semuaDokumen.filter(
    (dok) =>
      dok.pengirim === roleStorage &&
      (isSemuaPeriode || cocokPeriodeAkademik(dok, periode))
  );

  const proposals = dokumenRole.filter((dok) => dok.dokumen !== 'Laporan');
  const laporans = dokumenRole.filter((dok) => dok.dokumen === 'Laporan');

  const proposalMenungguRevisi = proposals.filter((dok) => {
    const status = dok.statusBiro === 'Belum Dikirim' ? dok.statusMPM : dok.statusBiro;
    return status === 'Menunggu' || status === 'Revisi' || dok.statusBiro === 'Revisi';
  }).length;

  const proposalDisetujui = proposals.filter((dok) => dok.statusBiro === 'Disetujui').length;
  const proposalDitolak = proposals.filter((dok) => dok.statusBiro === 'Ditolak').length;

  const laporanMenungguRevisi = laporans.filter(
    (dok) => dok.statusBiro === 'Menunggu' || dok.statusBiro === 'Revisi' || dok.statusBiro === 'Belum Dikirim'
  ).length;
  const laporanDisetujui = laporans.filter((dok) => dok.statusBiro === 'Disetujui').length;

  const totalKegiatan = isSemuaPeriode ? agendaRole.length : ringkasanPeriode.totalAgenda;
  const kegiatanSelesai = isSemuaPeriode
    ? agendaRole.filter((a) => a.statusKegiatan === 'Selesai').length
    : ringkasanPeriode.kegiatanSelesai;
  const kegiatanBelumSelesai = Math.max(totalKegiatan - kegiatanSelesai, 0);

  return {
    totalAnggota: ringkasanPeriode.totalAnggota,
    anggotaAktif: ringkasanPeriode.anggotaAktif,
    anggotaTidakAktif: ringkasanPeriode.anggotaTidakAktif,
    totalKegiatan,
    kegiatanBelumSelesai,
    kegiatanSelesai,
    totalProposal: proposals.length,
    totalLaporanKegiatan: laporans.length,
    proposalMenungguRevisi,
    proposalDisetujui,
    proposalDitolak,
    laporanMenungguRevisi,
    laporanDisetujui,
    totalDokumen: dokumenRole.length,
  };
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

  const daftarPeriode = useAcademicPeriods();
  const pilihanPeriode = React.useMemo(() => {
    const unik = Array.from(new Set([SEMUA_PERIODE, ...daftarPeriode]));
    return unik;
  }, [daftarPeriode]);

  const [periodeAktif, setPeriodeAktif] = useState(SEMUA_PERIODE);
  const [rincian, setRincian] = useState<RincianStatistikDashboard>(rincianKosong);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatRingkasan = useCallback(async () => {
    try {
      const [agendas, documents] = await Promise.all([
        listActivityAgendas(),
        listActivityDocuments(),
      ]);

      if (periodeAktif === SEMUA_PERIODE) {
        const periodeList = daftarPeriode.length > 0 ? daftarPeriode : [''];
        const ringkasanPerPeriode = await Promise.all(
          periodeList.map((p) => getOrmawaDashboardSummary(roleStorage, p))
        );

        const sumberAnggota =
          [...ringkasanPerPeriode]
            .reverse()
            .find((item) => item.totalAnggota > 0 || item.anggotaAktif > 0 || item.anggotaTidakAktif > 0) ??
          ringkasanPerPeriode[0];

        const gabunganAnggota: RingkasanOrmawaDashboard = {
          totalAnggota: sumberAnggota?.totalAnggota ?? 0,
          anggotaAktif: sumberAnggota?.anggotaAktif ?? 0,
          anggotaTidakAktif: sumberAnggota?.anggotaTidakAktif ?? 0,
          totalAgenda: ringkasanPerPeriode.reduce((acc, item) => acc + item.totalAgenda, 0),
          kegiatanSelesai: ringkasanPerPeriode.reduce((acc, item) => acc + item.kegiatanSelesai, 0),
          totalProposalLaporan: ringkasanPerPeriode.reduce(
            (acc, item) => acc + item.totalProposalLaporan,
            0
          ),
          dokumenDisetujui: ringkasanPerPeriode.reduce(
            (acc, item) => acc + item.dokumenDisetujui,
            0
          ),
          dokumenMenunggu: ringkasanPerPeriode.reduce((acc, item) => acc + item.dokumenMenunggu, 0),
          dokumenRevisi: ringkasanPerPeriode.reduce((acc, item) => acc + item.dokumenRevisi, 0),
          dokumenDitolak: ringkasanPerPeriode.reduce((acc, item) => acc + item.dokumenDitolak, 0),
        };

        setRincian(
          hitungRincian(roleStorage, SEMUA_PERIODE, gabunganAnggota, agendas, documents)
        );
      } else {
        const data = await getOrmawaDashboardSummary(roleStorage, periodeAktif);
        setRincian(hitungRincian(roleStorage, periodeAktif, data, agendas, documents));
      }
    } catch (error) {
      console.error('Gagal memuat ringkasan dasbor Ormawa:', error);
    }
  }, [roleStorage, periodeAktif, daftarPeriode]);

  useEffect(() => {
    void muatRingkasan();
    const refresh = () => { void muatRingkasan(); };
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener(EVENT_ANGGOTA_UPDATED, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(EVENT_ANGGOTA_UPDATED, refresh);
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
      label: 'Total Anggota',
      value: rincian.totalAnggota,
      href: menuAnggotaPath,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: 'Total Kegiatan',
      value: rincian.totalKegiatan,
      href: `${prefix}/agenda-kegiatan`,
      icon: <Calendar className="w-5 h-5" />,
    },
    {
      label: 'Total Proposal',
      value: rincian.totalProposal,
      href: `${prefix}/proposal`,
      icon: <FileText className="w-5 h-5" />,
    },
    {
      label: 'Total Laporan Kegiatan',
      value: rincian.totalLaporanKegiatan,
      href: `${prefix}/laporan-kegiatan`,
      icon: <FileCheck className="w-5 h-5" />,
    },
  ];

  const cardKeanggotaan = [
    {
      badge: 'Anggota Aktif',
      value: rincian.anggotaAktif,
      deskripsi: 'Pengurus & anggota aktif terdaftar',
      icon: UserCheck,
    },
    {
      badge: 'Anggota Tidak Aktif',
      value: rincian.anggotaTidakAktif,
      deskripsi: 'Anggota non-aktif / demisioner',
      icon: UserX,
    },
  ];

  const cardKegiatan = [
    {
      badge: 'Kegiatan Belum Selesai',
      value: rincian.kegiatanBelumSelesai,
      deskripsi: 'Kegiatan terjadwal & berjalan',
      icon: Clock,
    },
    {
      badge: 'Kegiatan Selesai',
      value: rincian.kegiatanSelesai,
      deskripsi: 'Kegiatan telah terlaksana',
      icon: CheckCircle2,
    },
  ];

  const cardProposalLaporan = [
    {
      label: 'Proposal Menunggu/Revisi',
      deskripsi: 'Proposal menunggu diperiksa atau revisi',
      value: rincian.proposalMenungguRevisi,
      totalBasis: rincian.totalProposal,
      icon: RotateCcw,
    },
    {
      label: 'Proposal Disetujui',
      deskripsi: 'Proposal yang telah disetujui',
      value: rincian.proposalDisetujui,
      totalBasis: rincian.totalProposal,
      icon: CheckCircle2,
    },
    {
      label: 'Proposal Ditolak',
      deskripsi: 'Proposal yang tidak disetujui',
      value: rincian.proposalDitolak,
      totalBasis: rincian.totalProposal,
      icon: XCircle,
    },
    {
      label: 'Laporan Kegiatan Menunggu/Revisi',
      deskripsi: 'Laporan menunggu diperiksa atau revisi',
      value: rincian.laporanMenungguRevisi,
      totalBasis: rincian.totalLaporanKegiatan,
      icon: Clock,
    },
    {
      label: 'Laporan Kegiatan Disetujui',
      deskripsi: 'Laporan kegiatan yang telah disetujui',
      value: rincian.laporanDisetujui,
      totalBasis: rincian.totalLaporanKegiatan,
      icon: FileCheck,
    },
  ];

  const labelPeriodeTeks =
    periodeAktif === SEMUA_PERIODE ? 'semua periode' : `periode ${periodeAktif}`;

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
                  value={periodeAktif}
                  onChange={(e) => setPeriodeAktif(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer [&>option]:text-gray-900"
                >
                  {pilihanPeriode.map((periode) => (
                    <option key={periode} value={periode}>
                      {periode}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 4 Card Ringkasan Utama */}
          <div key={`kpi-utama-${periodeAktif}`} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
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

          {/* Statistik Keanggotaan & Statistik Kegiatan */}
          <div key={`statistik-atas-${periodeAktif}`} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <section
              style={{ animationDelay: '400ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Statistik Keanggotaan {role}</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Perbandingan anggota aktif dan tidak aktif pada {labelPeriodeTeks}.
                    </p>
                  </div>
                  <Link
                    to={menuAnggotaPath}
                    className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
                  >
                    Total Anggota: {rincian.totalAnggota}
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {cardKeanggotaan.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.badge}
                        to={menuAnggotaPath}
                        className="group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-4 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] transition-colors">
                            {item.badge}
                          </span>
                          <Icon className="w-4 h-4 text-gray-400 group-hover:text-[#1B5299] transition-colors" />
                        </div>
                        <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                          {item.value}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-1">{item.deskripsi}</p>
                      </Link>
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
              style={{ animationDelay: '470ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Statistik Kegiatan</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Ringkasan kegiatan dan status penyelesaiannya pada {labelPeriodeTeks}.
                    </p>
                  </div>
                  <Link
                    to={`${prefix}/agenda-kegiatan`}
                    className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
                  >
                    Total Kegiatan: {rincian.totalKegiatan}
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {cardKegiatan.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.badge}
                        to={`${prefix}/agenda-kegiatan`}
                        className="group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-4 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] transition-colors">
                            {item.badge}
                          </span>
                          <Icon className="w-4 h-4 text-gray-400 group-hover:text-[#1B5299] transition-colors" />
                        </div>
                        <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                          {item.value}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-1">{item.deskripsi}</p>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 mt-5 border-t border-gray-100 flex justify-between items-center text-xs">
                <span className="text-gray-500">Tingkat Penyelesaian</span>
                <strong className="text-gray-900">
                  {rincian.totalKegiatan > 0
                    ? `${Math.round((rincian.kegiatanSelesai / rincian.totalKegiatan) * 100)}%`
                    : '0%'}
                </strong>
              </div>
            </section>
          </div>

          {/* Statistik Proposal & Laporan Kegiatan */}
          <section
            key={`dokumen-${periodeAktif}`}
            style={{ animationDelay: '540ms' }}
            className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm mb-8"
          >
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Statistik Proposal &amp; Laporan Kegiatan</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Rincian status pemeriksaan proposal dan laporan kegiatan pada {labelPeriodeTeks}.
                </p>
              </div>
              <Link
                to={`${prefix}/proposal`}
                className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
              >
                Total: {rincian.totalDokumen} dokumen
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {cardProposalLaporan.map((item, idx) => {
                const Icon = item.icon;
                const persentase =
                  item.totalBasis > 0
                    ? Math.round((item.value / item.totalBasis) * 100)
                    : 0;

                return (
                  <Link
                    key={item.label}
                    to={`${prefix}/proposal`}
                    style={{ animationDelay: `${600 + idx * 65}ms` }}
                    className="animate-card-enter group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out p-5 flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] leading-snug transition-colors">
                          {item.label}
                        </span>
                        <Icon className="w-4 h-4 text-gray-400 group-hover:text-[#1B5299] shrink-0 mt-0.5 transition-colors" />
                      </div>
                      <p className="text-[11px] text-gray-400 group-hover:text-gray-600 mt-2 transition-colors">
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