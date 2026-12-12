import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SidebarBiro } from './components/SidebarBiro';
import { ambilRingkasanBiroDashboard, type RingkasanBiroDashboard } from '../../utils/dashboardStorage';
import { listScholarshipRecipients, EVENT_SCHOLARSHIP_UPDATED } from '../../services/backend/scholarshipService';
import { listActivityAgendas, listActivityDocuments } from '../../services/backend/documentService';
import type { AgendaKegiatan, DokumenItem } from '../../types/dokumen';
import {
  EVENT_PERIODE_UPDATED,
  ambilPeriodeAktif,
  ambilDaftarTahunPeriode,
  ambilIdPeriode,
} from '../../utils/periodeStorage';

import { endSession } from '../../utils/authStorage';

const SEMUA_PERIODE = 'Semua Periode';

const ambilDaftarPeriodeTersaring = (): string[] => ambilDaftarTahunPeriode();

const formatTanggal = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
};

export const DashboardAdmin: React.FC = () => {
  const [daftarTahunMentah, setDaftarTahunMentah] = useState<string[]>(() =>
    ambilDaftarPeriodeTersaring()
  );
  const [tahunAkademik, setTahunAkademik] = useState<string>(SEMUA_PERIODE);
  const [ringkasan, setRingkasan] = useState<RingkasanBiroDashboard>(() =>
    ambilRingkasanBiroDashboard('', [], [], [], undefined)
  );
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [errorDashboard, setErrorDashboard] = useState('');
  const [sumberGagal, setSumberGagal] = useState({
    beasiswa: false,
    kegiatan: false,
    dokumen: false,
  });

  const daftarTahun = useMemo(
    () => Array.from(new Set([SEMUA_PERIODE, ...daftarTahunMentah])),
    [daftarTahunMentah]
  );

  const isSemuaPeriode = tahunAkademik === SEMUA_PERIODE;
  const labelPeriodeTeks = isSemuaPeriode
    ? 'semua tahun akademik'
    : `tahun akademik ${tahunAkademik}`;

  const muatRingkasan = useCallback(async () => {
    const opsiTerbaru = ambilDaftarPeriodeTersaring();
    setDaftarTahunMentah(opsiTerbaru);
    setIsLoadingDashboard(true);
    setErrorDashboard('');

    const [hasilBeasiswa, hasilDokumen, hasilAgenda] = await Promise.allSettled([
      listScholarshipRecipients(),
      listActivityDocuments(),
      listActivityAgendas(),
    ]);

    const penerimaBackend = hasilBeasiswa.status === 'fulfilled' ? hasilBeasiswa.value : [];
    const dokumenBackend: DokumenItem[] =
      hasilDokumen.status === 'fulfilled' ? hasilDokumen.value : [];
    const agendaBackend: AgendaKegiatan[] =
      hasilAgenda.status === 'fulfilled' ? hasilAgenda.value : [];
    const penerimaDashboard = penerimaBackend.map((item) => ({
      nim: item.nim,
      beasiswa: item.beasiswa,
      status: item.status,
      periode: item.periode,
      periodId: item.periodId,
    }));

    const gagal = {
      beasiswa: hasilBeasiswa.status === 'rejected',
      dokumen: hasilDokumen.status === 'rejected',
      kegiatan: hasilAgenda.status === 'rejected',
    };
    setSumberGagal(gagal);

    const pesanError = [
      gagal.beasiswa
        ? `Beasiswa: ${
            hasilBeasiswa.status === 'rejected'
              ? String(hasilBeasiswa.reason?.message ?? hasilBeasiswa.reason)
              : ''
          }`
        : '',
      gagal.dokumen
        ? `Proposal/laporan: ${
            hasilDokumen.status === 'rejected'
              ? String(hasilDokumen.reason?.message ?? hasilDokumen.reason)
              : ''
          }`
        : '',
      gagal.kegiatan
        ? `Kegiatan: ${
            hasilAgenda.status === 'rejected'
              ? String(hasilAgenda.reason?.message ?? hasilAgenda.reason)
              : ''
          }`
        : '',
    ].filter(Boolean);

    if (pesanError.length) {
      console.error('Sebagian data dashboard gagal dimuat:', pesanError);
      setErrorDashboard(
        `Sebagian data dashboard tidak dapat dimuat dari server. ${pesanError.join(' | ')}`
      );
    }

    const filterTahun = isSemuaPeriode ? '' : tahunAkademik;
    const filterPeriodId = isSemuaPeriode ? undefined : ambilIdPeriode(tahunAkademik);

    setRingkasan(
      ambilRingkasanBiroDashboard(
        filterTahun,
        penerimaDashboard,
        dokumenBackend,
        agendaBackend,
        filterPeriodId
      )
    );
    setIsLoadingDashboard(false);
  }, [isSemuaPeriode, tahunAkademik]);

  useEffect(() => {
    const sinkronPeriode = () => {
      const opsiBaru = ambilDaftarPeriodeTersaring();
      setDaftarTahunMentah(opsiBaru);
      if (tahunAkademik !== SEMUA_PERIODE && !opsiBaru.includes(tahunAkademik)) {
        const aktif = ambilPeriodeAktif();
        setTahunAkademik(opsiBaru.includes(aktif) ? aktif : SEMUA_PERIODE);
      }
    };

    void muatRingkasan();
    const handleRefresh = () => {
      void muatRingkasan();
    };

    window.addEventListener('storage', handleRefresh);
    window.addEventListener('focus', handleRefresh);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, handleRefresh);
    window.addEventListener(EVENT_PERIODE_UPDATED, sinkronPeriode);
    return () => {
      window.removeEventListener('storage', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, handleRefresh);
      window.removeEventListener(EVENT_PERIODE_UPDATED, sinkronPeriode);
    };
  }, [muatRingkasan, tahunAkademik]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  // Baris 1: 3 KPI Utama (Beasiswa & Kegiatan)
  const kpiUtama = [
    {
      label: 'Total Penerima Beasiswa',
      value: ringkasan.totalPenerima,
      href: '/biro/beasiswa/penerima',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
          />
        </svg>
      ),
    },
    {
      label: 'Total Kegiatan Ormawa',
      value: ringkasan.totalKegiatan,
      href: '/biro/agenda-kegiatan',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Kegiatan Selesai',
      value: ringkasan.kegiatanSelesai,
      href: '/biro/agenda-kegiatan',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
  ];

  // Baris 2: 4 KPI Administrasi (Proposal & Laporan)
  const kpiAdministrasi = [
    {
      label: 'Proposal Menunggu',
      value: ringkasan.proposalMenunggu,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
    {
      label: 'Proposal Disetujui',
      value: ringkasan.proposalDisetujui,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Laporan Kegiatan Menunggu',
      value: ringkasan.laporanMenunggu,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      ),
    },
    {
      label: 'Laporan Kegiatan Disetujui',
      value: ringkasan.laporanDisetujui,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ),
    },
  ];

  const programBeasiswa = [
    {
      nama: 'KIP Kuliah',
      deskripsi: 'Kartu Indonesia Pintar Kuliah',
      jumlah: ringkasan.penerimaKip,
    },
    {
      nama: 'VDMI',
      deskripsi: 'Van Deventer-Maas Indonesia',
      jumlah: ringkasan.penerimaVdmi,
    },
    {
      nama: 'Kebanksentralan',
      deskripsi: 'Beasiswa Bank Indonesia (GenBI)',
      jumlah: ringkasan.penerimaKebanksentralan,
    },
  ];

  const dokumenTerbaru = ringkasan.dokumenTerbaru;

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
        <SidebarBiro currentMenu="dashboard" onLogout={handleLogout} />

        <main className="flex-1 min-w-0 p-8">
          {/* Header Breadcrumb */}
          <div
            className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 animate-card-enter"
            style={{ animationDelay: '0ms' }}
          >
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
                PORTAL / DASBOR
              </p>
              <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Dasbor Staf Biro</h1>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/biro/beasiswa/calon"
                className="px-3.5 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-semibold shadow-sm transition"
              >
                Calon Penerima
              </a>
              <a
                href="/biro/proposal"
                className="px-3.5 py-2 bg-[#0B2545] hover:bg-[#133763] text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                Periksa Proposal
              </a>
            </div>
          </div>

          {/* Hero Welcome Banner */}
          <div
            className="relative overflow-hidden bg-gradient-to-r from-[#0B1E36] via-[#102E52] to-[#1B5299] text-white p-6 rounded-2xl shadow-md mb-6 animate-card-enter"
            style={{ animationDelay: '60ms' }}
          >
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-blue-200 text-[10px] font-semibold tracking-wide uppercase mb-2">
                  Sistem Informasi Beasiswa &amp; Ormawa
                </span>
                <h2 className="text-xl md:text-2xl font-extrabold tracking-tight">
                  Selamat datang, Staf Biro Kemahasiswaan
                </h2>
                <p className="text-xs text-blue-100/85 mt-1">
                  Pantau rekapitulasi beasiswa, kegiatan Ormawa, serta status verifikasi proposal dan laporan secara terpusat.
                </p>
              </div>

              <div className="flex items-center gap-2.5 bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-2 rounded-xl shrink-0">
                <label htmlFor="filter-tahun-biro" className="text-xs font-semibold text-blue-100">
                  Tahun Akademik:
                </label>
                <select
                  id="filter-tahun-biro"
                  value={tahunAkademik}
                  onChange={(e) => setTahunAkademik(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer [&>option]:text-gray-900"
                >
                  {daftarTahun.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {errorDashboard && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              {errorDashboard}
            </div>
          )}

          {/* Baris 1: 3 KPI Utama */}
          <div key={`kpi-utama-${tahunAkademik}`} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {kpiUtama.map((item, idx) => (
              <a
                key={item.label}
                href={item.href}
                style={{ animationDelay: `${120 + idx * 70}ms` }}
                className="animate-card-enter group bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-500 group-hover:text-gray-800 font-semibold transition-colors">
                      {item.label}
                    </p>
                    <p className="text-3xl font-extrabold mt-2 text-gray-900 group-hover:text-[#1B5299] transition-colors">
                      {isLoadingDashboard
                        ? '…'
                        : item.label === 'Total Penerima Beasiswa' && sumberGagal.beasiswa
                        ? '—'
                        : ['Total Kegiatan Ormawa', 'Kegiatan Selesai'].includes(item.label) &&
                          sumberGagal.kegiatan
                        ? '—'
                        : item.value}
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
              </a>
            ))}
          </div>

          {/* Baris 2: 4 KPI Proposal & Laporan */}
          <div
            key={`kpi-admin-${tahunAkademik}`}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6"
          >
            {kpiAdministrasi.map((item, idx) => (
              <a
                key={item.label}
                href="/biro/proposal"
                style={{ animationDelay: `${330 + idx * 65}ms` }}
                className="animate-card-enter group bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-gray-500 group-hover:text-gray-800 font-semibold transition-colors">
                      {item.label}
                    </p>
                    <p className="text-2xl font-extrabold mt-1.5 text-gray-900 group-hover:text-[#1B5299] transition-colors">
                      {isLoadingDashboard ? '…' : sumberGagal.dokumen ? '—' : item.value}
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
              </a>
            ))}
          </div>

          {/* Section: Program Beasiswa */}
          <section
            key={`program-${tahunAkademik}`}
            style={{ animationDelay: '580ms' }}
            className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm mb-6"
          >
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Jumlah Penerima Berdasarkan Program Beasiswa
                </h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  NIM unik pada {labelPeriodeTeks}, termasuk mantan penerima dan penerima yang diberhentikan.
                </p>
              </div>
              <a
                href="/biro/beasiswa/penerima"
                className="text-xs border border-gray-200 hover:border-[#1B5299] text-gray-700 hover:text-[#1B5299] font-bold px-3.5 py-1.5 rounded-xl transition self-start sm:self-auto"
              >
                {sumberGagal.beasiswa
                  ? 'Data beasiswa gagal dimuat'
                  : isLoadingDashboard
                  ? 'Memuat data dashboard…'
                  : `Total: ${ringkasan.totalPenerima} mahasiswa`}
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {programBeasiswa.map((program, idx) => {
                const persentase =
                  ringkasan.totalPenerima > 0
                    ? Math.round((program.jumlah / ringkasan.totalPenerima) * 100)
                    : 0;

                return (
                  <a
                    key={program.nama}
                    href="/biro/beasiswa/penerima"
                    style={{ animationDelay: `${640 + idx * 75}ms` }}
                    className="animate-card-enter group rounded-xl border border-gray-200/80 bg-white hover:border-[#1B5299] hover:ring-4 hover:ring-[#1B5299]/10 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out p-5 flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700 group-hover:border-[#1B5299] group-hover:text-[#1B5299] transition-colors">
                          {program.nama}
                        </span>
                        <span className="text-[11px] font-bold text-gray-500 group-hover:text-[#1B5299] transition-colors">
                          {isLoadingDashboard || sumberGagal.beasiswa ? '—' : `${persentase}%`}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 group-hover:text-gray-600 mt-1.5 transition-colors">
                        {program.deskripsi}
                      </p>
                      <p className="text-3xl font-extrabold text-gray-900 group-hover:text-[#1B5299] mt-3 transition-colors">
                        {isLoadingDashboard || sumberGagal.beasiswa ? '—' : program.jumlah}
                      </p>
                    </div>

                    <div className="mt-4">
                      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gray-800 group-hover:bg-[#1B5299] rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${persentase}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-end mt-2">
                        <span className="text-[11px] font-bold text-[#1B5299] opacity-0 translate-x-[-6px] group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                          Lihat detail →
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>

          {/* Section: Proposal & Laporan Terbaru */}
          <section
            style={{ animationDelay: '780ms' }}
            className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-100 shadow-sm mb-8"
          >
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Proposal &amp; Laporan Terbaru</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Dokumen pengajuan pada {labelPeriodeTeks}
                </p>
              </div>
              <a
                href="/biro/proposal"
                className="px-4 py-1.5 border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 rounded-xl text-xs font-semibold text-gray-700 transition"
              >
                Lihat semua
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-3 rounded-l-lg">KEGIATAN</th>
                    <th className="p-3">TANGGAL</th>
                    <th className="p-3">ORMAWA</th>
                    <th className="p-3">JENIS</th>
                    <th className="p-3 text-center rounded-r-lg">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dokumenTerbaru.length ? (
                    dokumenTerbaru.map((item) => (
                      <tr key={item.id} className="hover:bg-blue-50/30 transition">
                        <td className="p-3 font-semibold text-gray-900">
                          <a
                            href="/biro/proposal"
                            className="hover:text-blue-600 hover:underline transition"
                          >
                            {item.kegiatan}
                          </a>
                        </td>
                        <td className="p-3 text-gray-500">{formatTanggal(item.tanggalPengajuan)}</td>
                        <td className="p-3 font-medium text-gray-700">{item.pengirim}</td>
                        <td className="p-3">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            {item.dokumen}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-semibold ${
                              item.statusBiro === 'Menunggu'
                                ? 'bg-amber-100 text-amber-700'
                                : item.statusBiro === 'Disetujui'
                                ? 'bg-emerald-100 text-emerald-700'
                                : item.statusBiro === 'Revisi'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {item.statusBiro}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-10 text-center">
                        <p className="text-xs font-semibold text-gray-500">
                          Belum ada dokumen pengajuan
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Proposal maupun laporan kegiatan dari Ormawa pada {labelPeriodeTeks} akan muncul di sini.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Footer */}
          <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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
    </div>
  );
};

export default DashboardAdmin;