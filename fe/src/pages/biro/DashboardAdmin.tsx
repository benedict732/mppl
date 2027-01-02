import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  CalendarCheck2,
  FileClock,
  FileCheck2,
  ArrowUpRight,
  Calendar,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import {
  ambilRingkasanBiroDashboard,
  type RingkasanBiroDashboard,
} from '../../utils/dashboardStorage';
import {
  listScholarshipRecipients,
  EVENT_SCHOLARSHIP_UPDATED,
  type ScholarshipRecipient,
} from '../../services/backend/scholarshipService';
import {
  listActivityAgendas,
  listActivityDocuments,
} from '../../services/backend/documentService';
import type { AgendaKegiatan, DokumenItem } from '../../types/dokumen';
import {
  ambilDaftarTahunPeriode,
  ambilPeriodeAktif,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
} from '../../utils/periodeStorage';
import { endSession } from '../../utils/authStorage';

const ambilStatePeriodeBiro = (): { daftar: string[]; aktif: string } => {
  const daftar = ambilDaftarTahunPeriode('biro');
  const aktifServer = ambilPeriodeAktif('biro');
  const aktif = daftar.includes(aktifServer)
    ? aktifServer
    : daftar[0] ?? aktifServer ?? '';
  return { daftar, aktif };
};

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
  const navigate = useNavigate();
  const userPickedPeriodeRef = useRef(false);

  const periodeAwal = useMemo(() => ambilStatePeriodeBiro(), []);

  const [daftarTahun, setDaftarTahun] = useState<string[]>(periodeAwal.daftar);
  const [tahunAkademik, setTahunAkademik] = useState<string>(periodeAwal.aktif);

  const [penerimaRaw, setPenerimaRaw] = useState<ScholarshipRecipient[]>([]);
  const [dokumenRaw, setDokumenRaw] = useState<DokumenItem[]>([]);
  const [agendaRaw, setAgendaRaw] = useState<AgendaKegiatan[]>([]);

  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [errorDashboard, setErrorDashboard] = useState('');
  const [sumberGagal, setSumberGagal] = useState({
    beasiswa: false,
    kegiatan: false,
    dokumen: false,
  });

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeBiro();
    setDaftarTahun(daftar);
    setTahunAkademik((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  const muatDataBackend = useCallback(async () => {
    setErrorDashboard('');

    const [hasilPeriode, hasilBeasiswa, hasilDokumen, hasilAgenda] =
      await Promise.allSettled([
        fetchPeriodeDariServer('biro'),
        listScholarshipRecipients(),
        listActivityDocuments(),
        listActivityAgendas(),
      ]);

    if (hasilPeriode.status === 'rejected') {
      console.error(
        'Gagal memuat daftar periode akademik dashboard:',
        hasilPeriode.reason
      );
    }
    terapkanPeriodeDariCache();

    const gagal = {
      beasiswa: hasilBeasiswa.status === 'rejected',
      dokumen: hasilDokumen.status === 'rejected',
      kegiatan: hasilAgenda.status === 'rejected',
    };
    setSumberGagal(gagal);

    if (hasilBeasiswa.status === 'fulfilled') {
      setPenerimaRaw(hasilBeasiswa.value);
    } else {
      console.error('Gagal memuat data beasiswa dashboard:', hasilBeasiswa.reason);
    }

    if (hasilDokumen.status === 'fulfilled') {
      setDokumenRaw(hasilDokumen.value);
    } else {
      console.error('Gagal memuat data proposal/laporan dashboard:', hasilDokumen.reason);
    }

    if (hasilAgenda.status === 'fulfilled') {
      setAgendaRaw(hasilAgenda.value);
    } else {
      console.error('Gagal memuat data agenda kegiatan dashboard:', hasilAgenda.reason);
    }

    const bagianGagal: string[] = [];
    if (hasilPeriode.status === 'rejected') bagianGagal.push('periode akademik');
    if (gagal.beasiswa) bagianGagal.push('penerima beasiswa');
    if (gagal.dokumen) bagianGagal.push('proposal & laporan');
    if (gagal.kegiatan) bagianGagal.push('kegiatan Ormawa');

    if (bagianGagal.length > 0) {
      setErrorDashboard(
        `Beberapa ringkasan (${bagianGagal.join(', ')}) belum dapat dimuat dari server. Silakan coba beberapa saat lagi.`
      );
    }

    setIsLoadingDashboard(false);
  }, [terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatDataBackend();

    const handleStorageOrFocus = () => {
      void muatDataBackend();
    };

    const berhentiUpdatePeriode = berlanggananUpdatePeriode(() => {
      terapkanPeriodeDariCache();
    });

    window.addEventListener('storage', handleStorageOrFocus);
    window.addEventListener('focus', handleStorageOrFocus);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, handleStorageOrFocus);

    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleStorageOrFocus);
      window.removeEventListener('focus', handleStorageOrFocus);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, handleStorageOrFocus);
    };
  }, [muatDataBackend, terapkanPeriodeDariCache]);

  const penerimaDashboard = useMemo(
    () =>
      penerimaRaw.map((item) => ({
        nim: item.nim,
        beasiswa: item.beasiswa,
        status: item.status,
        periode: item.periode,
      })),
    [penerimaRaw]
  );

  const ringkasan: RingkasanBiroDashboard = useMemo(
    () =>
      ambilRingkasanBiroDashboard(
        tahunAkademik,
        penerimaDashboard,
        dokumenRaw,
        agendaRaw
      ),
    [tahunAkademik, penerimaDashboard, dokumenRaw, agendaRaw]
  );

  const jumlahRevisiDokumen = useMemo(
    () =>
      dokumenRaw.filter(
        (d) => d.tahunAkademik === tahunAkademik && d.statusBiro === 'Revisi'
      ).length,
    [dokumenRaw, tahunAkademik]
  );

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  const handleBukaPenerimaProgram = (kodeBeasiswa?: string) => {
    navigate('/biro/beasiswa/penerima', {
      state: {
        beasiswa: kodeBeasiswa ?? '',
        periode: tahunAkademik,
      },
    });
  };

  const handleBukaCalonPenerima = () => {
    navigate('/biro/beasiswa/calon', {
      state: {
        periode: tahunAkademik,
      },
    });
  };

  const handleBukaDokumen = (options?: {
    jenis?: 'Proposal' | 'Laporan' | 'Semua';
    status?: string;
    selectedId?: number;
  }) => {
    navigate('/biro/proposal', {
      state: {
        jenis: options?.jenis ?? 'Semua',
        status: options?.status ?? 'Semua',
        tahunAkademik,
        selectedId: options?.selectedId,
      },
    });
  };

  const programBeasiswa = useMemo(
    () => [
      {
        kode: 'KIP Kuliah',
        nama: 'Kartu Indonesia Pintar Kuliah',
        jumlah: ringkasan.penerimaKip,
      },
      {
        kode: 'VDMI',
        nama: 'Van Deventer-Maas Indonesia',
        jumlah: ringkasan.penerimaVdmi,
      },
      {
        kode: 'Kebanksentralan',
        nama: 'Beasiswa Bank Indonesia (GenBI)',
        jumlah: ringkasan.penerimaKebanksentralan,
      },
    ],
    [ringkasan.penerimaKip, ringkasan.penerimaVdmi, ringkasan.penerimaKebanksentralan]
  );

  const dokumenTerbaru = ringkasan.dokumenTerbaru;

  const adaProposalMenunggu =
    !isLoadingDashboard && !sumberGagal.dokumen && ringkasan.proposalMenunggu > 0;
  const adaLaporanMenunggu =
    !isLoadingDashboard && !sumberGagal.dokumen && ringkasan.laporanMenunggu > 0;

  return (
    <div className="min-h-screen bg-[#EDF1F6] flex flex-col font-sans text-slate-800">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.99);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      <div className="flex flex-1">
        <SidebarBiro currentMenu="dashboard" onLogout={handleLogout} />

        <main className="flex-1 min-w-0 p-6 lg:p-8 flex flex-col">
          <header
            style={{ animationDelay: '0ms' }}
            className="animate-card-enter bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_4px_12px_-2px_rgba(15,23,42,0.05)] px-5 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
          >
            <div className="min-w-0 flex items-start gap-3">
              <span
                className="hidden sm:block w-1 h-11 rounded-full bg-[#0B1E36] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
                >
                  <span>Biro Kemahasiswaan</span>
                  <span className="text-slate-300">/</span>
                  <span className="text-slate-700 font-semibold">Dasbor</span>
                </nav>
                <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                  Ringkasan Layanan Kemahasiswaan
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rekapitulasi penerima beasiswa, pelaksanaan kegiatan Ormawa, serta antrean verifikasi dokumen.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 hover:border-slate-400 rounded-lg px-3 transition-colors">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <label
                  htmlFor="filter-tahun-biro"
                  className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
                >
                  Tahun Akademik:
                </label>
                <select
                  id="filter-tahun-biro"
                  value={tahunAkademik}
                  disabled={daftarTahun.length === 0}
                  onChange={(e) => {
                    userPickedPeriodeRef.current = true;
                    setTahunAkademik(e.target.value);
                  }}
                  className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-1 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  {daftarTahun.length > 0 ? (
                    daftarTahun.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        {tahun}
                      </option>
                    ))
                  ) : (
                    <option value="">Memuat...</option>
                  )}
                </select>
              </div>

              <span
                className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5"
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={handleBukaCalonPenerima}
                className="h-9 inline-flex items-center px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 hover:border-slate-400 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Calon Penerima
              </button>

              <button
                type="button"
                onClick={() =>
                  handleBukaDokumen({ jenis: 'Proposal', status: 'Menunggu' })
                }
                className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-lg text-xs font-semibold shadow-[0_2px_6px_rgba(11,30,54,0.22)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Periksa Proposal</span>
                {adaProposalMenunggu && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0B1E36] text-[10px] font-bold leading-none tabular-nums">
                    {ringkasan.proposalMenunggu}
                  </span>
                )}
              </button>
            </div>
          </header>

          {errorDashboard && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              {errorDashboard}
            </div>
          )}

          <section
            style={{ animationDelay: '70ms' }}
            className="animate-card-enter grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6"
          >
            <button
              type="button"
              onClick={() => handleBukaPenerimaProgram('')}
              className="group text-left bg-white rounded-xl border border-slate-300/80 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_-4px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 p-5 transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-slate-600">
                  Penerima Beasiswa
                </span>
                <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/90 flex items-center justify-center group-hover:bg-[#0B1E36]/5 group-hover:border-[#0B1E36]/20 transition-colors shrink-0">
                  <GraduationCap className="w-4 h-4 text-slate-500 group-hover:text-[#0B1E36] transition-colors" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                  {isLoadingDashboard || sumberGagal.beasiswa ? '—' : ringkasan.totalPenerima}
                </span>
                <span className="text-xs text-slate-500">mahasiswa</span>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between w-full text-[11px]">
                <span className="text-slate-500">Periode {tahunAkademik || '—'}</span>
                <span className="font-semibold text-[#0B1E36] inline-flex items-center gap-0.5 group-hover:underline">
                  Kelola <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('/biro/agenda-kegiatan')}
              className="group text-left bg-white rounded-xl border border-slate-300/80 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_-4px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 p-5 transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-slate-600">
                  Kegiatan Ormawa
                </span>
                <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/90 flex items-center justify-center group-hover:bg-[#0B1E36]/5 group-hover:border-[#0B1E36]/20 transition-colors shrink-0">
                  <CalendarCheck2 className="w-4 h-4 text-slate-500 group-hover:text-[#0B1E36] transition-colors" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                  {isLoadingDashboard || sumberGagal.kegiatan ? '—' : ringkasan.totalKegiatan}
                </span>
                <span className="text-xs text-slate-500">terjadwal</span>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between w-full text-[11px]">
                <span className="text-emerald-700 font-semibold">
                  {isLoadingDashboard || sumberGagal.kegiatan
                    ? '—'
                    : `${ringkasan.kegiatanSelesai} selesai`}
                </span>
                <span className="font-semibold text-[#0B1E36] inline-flex items-center gap-0.5 group-hover:underline">
                  Lihat agenda <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleBukaDokumen({ jenis: 'Proposal', status: 'Menunggu' })}
              className={`group text-left bg-white rounded-xl border border-slate-300/80 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_-4px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 p-5 transition-all flex flex-col justify-between cursor-pointer ${
                adaProposalMenunggu ? 'border-t-2 border-t-amber-500' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-slate-600">
                  Verifikasi Proposal
                </span>
                <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/90 flex items-center justify-center group-hover:bg-[#0B1E36]/5 group-hover:border-[#0B1E36]/20 transition-colors shrink-0">
                  <FileClock className="w-4 h-4 text-slate-500 group-hover:text-[#0B1E36] transition-colors" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                    adaProposalMenunggu ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {isLoadingDashboard || sumberGagal.dokumen ? '—' : ringkasan.proposalMenunggu}
                </span>
                <span className="text-xs text-slate-500">menunggu</span>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between w-full text-[11px]">
                <span className="text-slate-600 font-medium">
                  {isLoadingDashboard || sumberGagal.dokumen
                    ? '—'
                    : `${ringkasan.proposalDisetujui} disetujui`}
                </span>
                <span className="font-semibold text-[#0B1E36] inline-flex items-center gap-0.5 group-hover:underline">
                  Periksa <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleBukaDokumen({ jenis: 'Laporan', status: 'Menunggu' })}
              className={`group text-left bg-white rounded-xl border border-slate-300/80 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_-4px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 p-5 transition-all flex flex-col justify-between cursor-pointer ${
                adaLaporanMenunggu ? 'border-t-2 border-t-amber-500' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-slate-600">
                  Verifikasi Laporan
                </span>
                <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/90 flex items-center justify-center group-hover:bg-[#0B1E36]/5 group-hover:border-[#0B1E36]/20 transition-colors shrink-0">
                  <FileCheck2 className="w-4 h-4 text-slate-500 group-hover:text-[#0B1E36] transition-colors" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                    adaLaporanMenunggu ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {isLoadingDashboard || sumberGagal.dokumen ? '—' : ringkasan.laporanMenunggu}
                </span>
                <span className="text-xs text-slate-500">menunggu</span>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between w-full text-[11px]">
                <span className="text-slate-600 font-medium">
                  {isLoadingDashboard || sumberGagal.dokumen
                    ? '—'
                    : `${ringkasan.laporanDisetujui} disetujui`}
                </span>
                <span className="font-semibold text-[#0B1E36] inline-flex items-center gap-0.5 group-hover:underline">
                  Periksa <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          </section>

          <div
            style={{ animationDelay: '140ms' }}
            className="animate-card-enter grid grid-cols-1 xl:grid-cols-12 gap-6 items-start mb-8"
          >
            <section className="xl:col-span-8 bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Proposal &amp; Laporan Terbaru
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pengajuan dokumen Ormawa pada tahun akademik {tahunAkademik || '—'}
                    {!isLoadingDashboard && !sumberGagal.dokumen && jumlahRevisiDokumen > 0
                      ? ` · ${jumlahRevisiDokumen} dalam revisi`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleBukaDokumen({ jenis: 'Semua', status: 'Semua' })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 transition-colors self-start sm:self-auto cursor-pointer"
                >
                  <span>Semua Dokumen</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/90 text-slate-500 font-bold text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-5">Nama Kegiatan</th>
                      <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                      <th className="py-3 px-4 whitespace-nowrap">Ormawa</th>
                      <th className="py-3 px-4 whitespace-nowrap">Jenis</th>
                      <th className="py-3 px-5 text-right whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dokumenTerbaru.length ? (
                      dokumenTerbaru.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3.5 px-5 font-semibold text-slate-900 max-w-[260px]">
                            <button
                              type="button"
                              onClick={() =>
                                handleBukaDokumen({
                                  jenis:
                                    item.dokumen === 'Proposal' || item.dokumen === 'Laporan'
                                      ? item.dokumen
                                      : 'Semua',
                                  status: 'Semua',
                                  selectedId: item.id,
                                })
                              }
                              title={item.kegiatan}
                              className="text-left truncate block w-full hover:text-[#0B1E36] hover:underline transition-colors cursor-pointer"
                            >
                              {item.kegiatan}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                            {formatTanggal(item.tanggalPengajuan)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                            {item.pengirim}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/80 text-[11px] font-medium">
                              {item.dokumen}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                                item.statusBiro === 'Menunggu'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : item.statusBiro === 'Disetujui'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : item.statusBiro === 'Revisi'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {item.statusBiro}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-12 px-5 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            Belum ada dokumen pengajuan
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Proposal maupun laporan kegiatan dari Ormawa pada periode{' '}
                            {tahunAkademik || '—'} akan muncul di sini.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-4 bg-white rounded-xl border border-slate-300/80 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Penerima per Program
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    NIM unik pada TA {tahunAkademik || '—'}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200/80 text-slate-700 text-[11px] font-bold shrink-0">
                  {sumberGagal.beasiswa || isLoadingDashboard
                    ? '—'
                    : `${ringkasan.totalPenerima} mhs`}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {programBeasiswa.map((program) => (
                  <button
                    key={program.kode}
                    type="button"
                    onClick={() => handleBukaPenerimaProgram(program.kode)}
                    className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B1E36]/30 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-[#0B1E36] transition-colors">
                        {program.kode}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {program.nama}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-extrabold text-slate-900 tabular-nums">
                        {isLoadingDashboard || sumberGagal.beasiswa
                          ? '—'
                          : program.jumlah}
                      </span>
                      <span className="text-[11px] text-slate-400">mhs</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0B1E36] transition-colors" />
                    </div>
                  </button>
                ))}
              </div>

              <div className="p-4 bg-slate-50/80 border-t border-slate-200/80 space-y-3">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Mencakup seluruh status penerima (aktif, selesai, maupun diberhentikan) dalam satu periode akademik.
                </p>

                <button
                  type="button"
                  onClick={() => handleBukaPenerimaProgram('')}
                  className="block w-full text-center py-2 px-3 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Lihat Rincian Penerima
                </button>
              </div>
            </section>
          </div>

          <footer className="mt-auto pt-4 border-t border-slate-300/70 text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2">
            <span>© 2026 SI-BEO · Satu Akses.</span>
            <span>Biro Kemahasiswaan · Universitas Katolik De La Salle Manado</span>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default DashboardAdmin;