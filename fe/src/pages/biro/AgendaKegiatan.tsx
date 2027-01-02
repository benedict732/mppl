import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import type {
  AgendaKegiatan as AgendaKegiatanData,
  DokumenItem,
  RolePengirim,
} from '../../types/dokumen';
import { listActivityAgendas, listActivityDocuments } from '../../services/backend/documentService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

type StatusLaporan = 'Belum Dikirim' | 'Menunggu' | 'Revisi' | 'Disetujui' | 'Ditolak';

type AgendaDenganDokumen = {
  agenda: AgendaKegiatanData;
  proposal?: DokumenItem;
  laporan?: DokumenItem;
  statusLaporan: StatusLaporan;
};

const ITEM_PER_HALAMAN = 10;

const parseTanggalAman = (tanggal: string): Date | null => {
  if (!tanggal) return null;
  const parsed = new Date(tanggal.includes('T') ? tanggal : `${tanggal}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatTanggal = (tanggal: string): string => {
  if (!tanggal) return '-';
  const parsed = parseTanggalAman(tanggal);
  if (!parsed) return tanggal;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const formatTanggalDenganHari = (tanggal: string): string => {
  if (!tanggal) return '-';
  const parsed = parseTanggalAman(tanggal);
  if (!parsed) return tanggal;
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const parseBagianTanggal = (
  tanggal: string
): { hari: string; bulan: string } | null => {
  const parsed = parseTanggalAman(tanggal);
  if (!parsed) return null;
  return {
    hari: parsed.toLocaleDateString('id-ID', { day: '2-digit' }),
    bulan: parsed.toLocaleDateString('id-ID', { month: 'short' }).replace('.', '').toUpperCase(),
  };
};

const namaFileDokumen = (dokumen?: DokumenItem): string => {
  if (!dokumen) return 'File belum tersedia';
  const versiAktif = dokumen.riwayatVersi?.find(
    (versi) => versi.versi === dokumen.versiAktif
  );
  return versiAktif?.namaFile || dokumen.fileUrl || 'Nama file tidak tersedia';
};

const urlFileDokumen = (dokumen?: DokumenItem): string | undefined => {
  if (!dokumen?.fileUrl) return undefined;
  return /^(https?:|blob:|data:)/i.test(dokumen.fileUrl) ? dokumen.fileUrl : undefined;
};

const statusLaporanDokumen = (laporan?: DokumenItem): StatusLaporan => {
  if (!laporan) return 'Belum Dikirim';
  if (laporan.statusBiro === 'Belum Dikirim') return 'Menunggu';
  return laporan.statusBiro;
};

const styleStatusKegiatan = (status: string): string =>
  status === 'Selesai'
    ? 'border-emerald-300/80 bg-emerald-50 text-emerald-800'
    : 'border-amber-300/80 bg-amber-50 text-amber-800';

const styleStatusLaporan = (status: StatusLaporan): string => {
  switch (status) {
    case 'Disetujui':
      return 'border-emerald-300/80 bg-emerald-50 text-emerald-800';
    case 'Menunggu':
      return 'border-amber-300/80 bg-amber-50 text-amber-800';
    case 'Revisi':
      return 'border-orange-300/80 bg-orange-50 text-orange-800';
    case 'Ditolak':
      return 'border-rose-300/80 bg-rose-50 text-rose-800';
    default:
      return 'border-slate-300 bg-slate-100 text-slate-600';
  }
};

const filterLabelClass =
  'mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500';

const selectFilterClass =
  'w-full h-10 appearance-none rounded-[2px] border border-slate-300 bg-white pl-3.5 pr-9 text-xs font-medium text-slate-800 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer';

const AgendaKegiatan: React.FC = () => {
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(
    () => ambilStatePeriodeModul('biro').daftar
  );
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatanData[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMuat, setErrorMuat] = useState('');

  const [filterTahunAkademik, setFilterTahunAkademik] = useState('Semua');
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterStatusKegiatan, setFilterStatusKegiatan] = useState('Semua');
  const [filterLaporan, setFilterLaporan] = useState('Semua');
  const [pencarian, setPencarian] = useState('');
  const [halamanAktif, setHalamanAktif] = useState(1);

  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaDenganDokumen | null>(null);
  const [pesanFile, setPesanFile] = useState('');

  const terapkanPeriodeDariCache = useCallback(() => {
    setDaftarPeriodeMaster(ambilStatePeriodeModul('biro').daftar);
  }, []);

  const muatData = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setErrorMuat('');

    try {
      const [hasilPeriode, agendas, documents] = await Promise.all([
        fetchPeriodeDariServer('biro').catch((err) => {
          console.error('Gagal memuat periode agenda Biro:', err);
          return null;
        }),
        listActivityAgendas(),
        listActivityDocuments(),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setDaftarAgenda(agendas);
      setDaftarDokumen(documents);
    } catch (error) {
      console.error('Gagal memuat agenda dari Supabase:', error);
      setErrorMuat('Gagal memuat data kegiatan dari server. Silakan coba muat ulang.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatData('initial');
    const handleStorage = () => {
      terapkanPeriodeDariCache();
      void muatData('refresh');
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('storage', handleStorage);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleStorage);
    };
  }, [muatData, terapkanPeriodeDariCache]);

  useEffect(() => {
    if (!agendaTerpilih) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAgendaTerpilih(null);
        setPesanFile('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [agendaTerpilih]);

  const pilihanTahunAkademik = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(
        daftarPeriodeMaster,
        daftarAgenda.map((item) => item.tahunAkademik)
      ),
    [daftarPeriodeMaster, daftarAgenda]
  );

  const dokumenById = useMemo(
    () => new Map(daftarDokumen.map((dokumen) => [dokumen.id, dokumen])),
    [daftarDokumen]
  );

  const daftarAgendaDenganDokumen = useMemo<AgendaDenganDokumen[]>(() => {
    return daftarAgenda.map((agenda) => {
      const proposal = dokumenById.get(agenda.proposalDokumenId);
      const laporan =
        agenda.laporanDokumenId !== undefined
          ? dokumenById.get(agenda.laporanDokumenId)
          : undefined;
      return {
        agenda,
        proposal,
        laporan,
        statusLaporan: statusLaporanDokumen(laporan),
      };
    });
  }, [daftarAgenda, dokumenById]);

  const agendaPeriodeAktif = useMemo(
    () =>
      filterTahunAkademik === 'Semua'
        ? daftarAgendaDenganDokumen
        : daftarAgendaDenganDokumen.filter(
            ({ agenda }) => agenda.tahunAkademik === filterTahunAkademik
          ),
    [daftarAgendaDenganDokumen, filterTahunAkademik]
  );

  const agendaTerfilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();
    return agendaPeriodeAktif
      .filter(({ agenda, statusLaporan }) => {
        const cocokOrmawa = filterOrmawa === 'Semua' || agenda.pengirim === filterOrmawa;
        const cocokStatusKegiatan =
          filterStatusKegiatan === 'Semua' || agenda.statusKegiatan === filterStatusKegiatan;
        const cocokLaporan = filterLaporan === 'Semua' || statusLaporan === filterLaporan;
        const cocokCari =
          !kata ||
          agenda.kegiatan.toLowerCase().includes(kata) ||
          (agenda.lokasi ?? '').toLowerCase().includes(kata) ||
          agenda.pengirim.toLowerCase().includes(kata);
        return cocokOrmawa && cocokStatusKegiatan && cocokLaporan && cocokCari;
      })
      .sort((a, b) => a.agenda.tanggalPelaksanaan.localeCompare(b.agenda.tanggalPelaksanaan));
  }, [agendaPeriodeAktif, filterOrmawa, filterStatusKegiatan, filterLaporan, pencarian]);

  useEffect(() => {
    setHalamanAktif(1);
  }, [filterTahunAkademik, filterOrmawa, filterStatusKegiatan, filterLaporan, pencarian]);

  const totalHalaman = Math.max(1, Math.ceil(agendaTerfilter.length / ITEM_PER_HALAMAN));
  const halamanAman = Math.min(halamanAktif, totalHalaman);
  const indeksMulai = (halamanAman - 1) * ITEM_PER_HALAMAN;

  useEffect(() => {
    if (halamanAktif > totalHalaman) {
      setHalamanAktif(totalHalaman);
    }
  }, [halamanAktif, totalHalaman]);

  const agendaHalamanIni = useMemo(
    () => agendaTerfilter.slice(indeksMulai, indeksMulai + ITEM_PER_HALAMAN),
    [agendaTerfilter, indeksMulai]
  );

  const daftarNomorHalaman = useMemo<(number | '...')[]>(() => {
    if (totalHalaman <= 5) {
      return Array.from({ length: totalHalaman }, (_, idx) => idx + 1);
    }
    if (halamanAman <= 3) {
      return [1, 2, 3, 4, '...', totalHalaman];
    }
    if (halamanAman >= totalHalaman - 2) {
      return [1, '...', totalHalaman - 3, totalHalaman - 2, totalHalaman - 1, totalHalaman];
    }
    return [1, '...', halamanAman - 1, halamanAman, halamanAman + 1, '...', totalHalaman];
  }, [totalHalaman, halamanAman]);

  const adaFilterAktif =
    filterTahunAkademik !== 'Semua' ||
    filterOrmawa !== 'Semua' ||
    filterStatusKegiatan !== 'Semua' ||
    filterLaporan !== 'Semua' ||
    pencarian.trim() !== '';

  const resetFilter = () => {
    setFilterTahunAkademik('Semua');
    setFilterOrmawa('Semua');
    setFilterStatusKegiatan('Semua');
    setFilterLaporan('Semua');
    setPencarian('');
  };

  const totalPeriode = agendaPeriodeAktif.length;
  const totalBelumSelesai = agendaPeriodeAktif.filter(
    ({ agenda }) => agenda.statusKegiatan === 'Belum Selesai'
  ).length;
  const totalSelesai = agendaPeriodeAktif.filter(
    ({ agenda }) => agenda.statusKegiatan === 'Selesai'
  ).length;
  const totalLaporanDisetujui = agendaPeriodeAktif.filter(
    ({ statusLaporan }) => statusLaporan === 'Disetujui'
  ).length;

  const labelPeriode =
    filterTahunAkademik === 'Semua' ? 'Seluruh tahun akademik' : `TA ${filterTahunAkademik}`;

  const kartuStatistik = [
    {
      label: 'Total Kegiatan',
      value: totalPeriode,
      keterangan: labelPeriode,
      icon: CalendarDays,
    },
    {
      label: 'Belum Selesai',
      value: totalBelumSelesai,
      keterangan:
        totalBelumSelesai === 0
          ? 'Tidak ada agenda tertunda'
          : 'Menunggu pelaksanaan selesai',
      icon: Clock,
    },
    {
      label: 'Kegiatan Selesai',
      value: totalSelesai,
      keterangan: 'Agenda telah terlaksana',
      icon: CheckCircle2,
    },
    {
      label: 'Laporan Disetujui',
      value: totalLaporanDisetujui,
      keterangan: 'Telah disetujui Biro',
      icon: FileCheck2,
    },
  ];

  const bukaDetail = (item: AgendaDenganDokumen) => {
    setPesanFile('');
    setAgendaTerpilih(item);
  };

  const tutupDetail = () => {
    setAgendaTerpilih(null);
    setPesanFile('');
  };

  const bukaFile = (dokumen?: DokumenItem) => {
    setPesanFile('');
    const url = urlFileDokumen(dokumen);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setPesanFile(
      `File tersimpan dengan nama "${namaFileDokumen(
        dokumen
      )}". Lokasi file belum berupa URL yang dapat dibuka langsung.`
    );
  };

  const renderBadgeStatus = (label: string, styleClass: string) => (
    <span
      className={`inline-flex items-center rounded-[2px] border px-2.5 py-1 text-[10.5px] font-bold tracking-[0.02em] whitespace-nowrap ${styleClass}`}
    >
      {label}
    </span>
  );

  const renderDokumen = (judul: string, dokumen?: DokumenItem) => (
    <div className="group rounded-[2px] border border-slate-300 bg-white p-4 transition-all duration-150 hover:border-[#0B1E36] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(11,30,54,0.22)]">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5">
        <div className="min-w-0 flex items-start gap-3">
          <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-colors duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
            <FileText className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-bold text-[#0B1E36]">{judul}</h3>
              {dokumen &&
                renderBadgeStatus(
                  dokumen.statusBiro,
                  styleStatusLaporan(statusLaporanDokumen(dokumen))
                )}
            </div>

            {dokumen ? (
              <>
                <p className="text-xs text-slate-700 mt-1.5 break-all font-medium leading-relaxed">
                  {namaFileDokumen(dokumen)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Versi aktif:{' '}
                  <span className="font-semibold text-[#0B1E36]">v{dokumen.versiAktif}</span>
                </p>
                {dokumen.catatanBiro && (
                  <div className="mt-2.5 rounded-[2px] border border-slate-200 border-l-[3px] border-l-[#0B1E36] bg-slate-50 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-0.5">
                      Catatan Biro
                    </p>
                    <p className="text-[11.5px] text-slate-700 leading-relaxed">
                      {dokumen.catatanBiro}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500 mt-1.5">
                {judul === 'Laporan Kegiatan'
                  ? 'Laporan kegiatan belum dikirim oleh Ormawa.'
                  : 'Data proposal belum ditemukan.'}
              </p>
            )}
          </div>
        </div>

        {dokumen && (
          <button
            type="button"
            onClick={() => bukaFile(dokumen)}
            className="inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer rounded-[2px] bg-[#0B1E36] border border-[#0B1E36] px-3.5 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#173A68] hover:border-[#173A68] hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.35)] active:translate-y-0"
          >
            <span>Lihat File</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-screen bg-[#EEF2F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoFadeUp {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoModalIn {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-fade-up {
          opacity: 0;
          animation: sibeoFadeUp 0.26s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-modal-in {
          animation: sibeoModalIn 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="agenda-kegiatan" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-5 sm:p-6 lg:p-8 flex flex-col">
        <div className="w-full max-w-[1440px] mx-auto flex flex-col flex-1">
          {/* Hero Header Midnight Navy (Tajam & Monokrom) */}
          <header
            style={{
              animationDelay: '0ms',
              background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 65%, #132D50 100%)',
            }}
            className="animate-fade-up relative overflow-hidden rounded-[2px] border border-[#0B1E36] px-6 py-6 sm:px-7 sm:py-6 mb-5 shadow-[0_12px_28px_-14px_rgba(7,22,42,0.55)] shrink-0"
          >
            {/* Aksen Garis Geometris Halus */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-72 border-l border-white/[0.06] bg-white/[0.015]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 right-24 w-px bg-white/[0.05]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-white/15"
            />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-300">
                  Biro Kemahasiswaan · Jadwal &amp; Acara
                </p>
                <h1 className="text-xl sm:text-[26px] font-bold text-white tracking-[-0.02em] mt-1.5 leading-tight">
                  Kegiatan Ormawa
                </h1>
                <p className="text-xs sm:text-[13px] text-slate-300/90 mt-1 max-w-2xl leading-relaxed">
                  Pantau pelaksanaan kegiatan dan kelengkapan laporan dari proposal Ormawa yang telah disetujui Biro.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-auto">
                <div className="relative">
                  <label htmlFor="filter-tahun-akademik" className="sr-only">
                    Tahun Akademik
                  </label>
                  <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="filter-tahun-akademik"
                    value={filterTahunAkademik}
                    onChange={(event) => setFilterTahunAkademik(event.target.value)}
                    className="h-10 min-w-[218px] appearance-none rounded-[2px] border border-white bg-white pl-10 pr-9 text-xs font-semibold text-[#0B1E36] outline-none transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] focus:ring-2 focus:ring-white/40 cursor-pointer tabular-nums"
                  >
                    <option value="Semua">Semua Tahun Akademik</option>
                    {pilihanTahunAkademik.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        TA {tahun}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#0B1E36] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={() => void muatData('refresh')}
                  disabled={isRefreshing || isLoading}
                  className="w-10 h-10 rounded-[2px] border border-white/25 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-all duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 shrink-0"
                  title="Muat ulang data"
                  aria-label="Muat ulang data"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </header>

          {/* 4 Kartu Ringkasan Statistik (Tajam, Monokrom, Tanpa Persen) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5 shrink-0">
            {kartuStatistik.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  style={{ animationDelay: `${45 + idx * 35}ms` }}
                  className="animate-fade-up group bg-white rounded-[2px] border border-slate-300 border-t-[3px] border-t-slate-300 p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 transition-colors duration-200 group-hover:text-[#0B1E36]">
                        {item.label}
                      </p>
                      <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                        {isLoading ? '—' : item.value}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105">
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 truncate">
                    {item.keterangan}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Error Banner */}
          {errorMuat && (
            <div
              role="alert"
              className="animate-fade-up mb-5 px-4 py-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">{errorMuat}</span>
              </div>
              <button
                type="button"
                onClick={() => void muatData('refresh')}
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-[2px] bg-white border border-rose-300 hover:bg-rose-600 hover:border-rose-600 hover:text-white text-xs font-semibold text-rose-700 cursor-pointer transition-colors"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Panel Utama Daftar Kegiatan */}
          <section
            style={{ animationDelay: '185ms' }}
            className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden mb-8 shrink-0"
          >
            {/* Header Panel */}
            <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                  Daftar Kegiatan &amp; Status Laporan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik baris atau tombol detail untuk melihat informasi lengkap beserta proposal dan laporan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {adaFilterAktif && (
                  <button
                    type="button"
                    onClick={resetFilter}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-300 bg-white text-[11px] font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-4px_rgba(11,30,54,0.28)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Filter</span>
                  </button>
                )}

                <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums">
                  {agendaTerfilter.length} Kegiatan
                </span>
              </div>
            </div>

            {/* Strip Filter */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50 border-y border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
              <div className="sm:col-span-2 lg:col-span-4">
                <label htmlFor="cari-kegiatan" className={filterLabelClass}>
                  Cari Kegiatan
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cari-kegiatan"
                    value={pencarian}
                    onChange={(event) => setPencarian(event.target.value)}
                    placeholder="Nama kegiatan, lokasi, atau Ormawa..."
                    className="w-full h-10 rounded-[2px] border border-slate-300 bg-white pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15"
                  />
                  {pencarian && (
                    <button
                      type="button"
                      onClick={() => setPencarian('')}
                      className="w-6 h-6 rounded-[2px] text-slate-500 hover:text-white hover:bg-[#0B1E36] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="filter-ormawa" className={filterLabelClass}>
                  Ormawa
                </label>
                <div className="relative">
                  <select
                    id="filter-ormawa"
                    value={filterOrmawa}
                    onChange={(event) => setFilterOrmawa(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Ormawa</option>
                    {(['BEM', 'BPM', 'MPM', 'UKM'] as RolePengirim[]).map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-status-kegiatan" className={filterLabelClass}>
                  Status Kegiatan
                </label>
                <div className="relative">
                  <select
                    id="filter-status-kegiatan"
                    value={filterStatusKegiatan}
                    onChange={(event) => setFilterStatusKegiatan(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Belum Selesai">Belum Selesai</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-status-laporan" className={filterLabelClass}>
                  Status Laporan
                </label>
                <div className="relative">
                  <select
                    id="filter-status-laporan"
                    value={filterLaporan}
                    onChange={(event) => setFilterLaporan(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Belum Dikirim">Belum Dikirim</option>
                    <option value="Menunggu">Menunggu</option>
                    <option value="Revisi">Revisi</option>
                    <option value="Disetujui">Disetujui</option>
                    {daftarAgendaDenganDokumen.some(
                      (item) => item.statusLaporan === 'Ditolak'
                    ) && <option value="Ditolak">Ditolak (data lama)</option>}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Konten: Loading / Empty / Tabel */}
            {isLoading ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-16 rounded-[2px] bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : agendaTerfilter.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="w-12 h-12 rounded-[2px] bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center mx-auto mb-3.5">
                  <CalendarDays className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#0B1E36]">
                  {daftarAgenda.length === 0
                    ? 'Belum ada kegiatan terdaftar'
                    : 'Tidak ada kegiatan yang sesuai filter'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  {daftarAgenda.length === 0
                    ? 'Kegiatan akan muncul secara otomatis setelah proposal Ormawa disetujui oleh Biro Kemahasiswaan.'
                    : 'Coba ubah kata kunci pencarian atau atur ulang kriteria filter untuk melihat kegiatan lainnya.'}
                </p>
                {adaFilterAktif && (
                  <button
                    type="button"
                    onClick={resetFilter}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tampilkan Semua Kegiatan</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] text-left text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-300 text-slate-500 font-bold uppercase text-[10px] tracking-[0.08em]">
                      <tr>
                        <th className="px-6 py-3.5">Kegiatan</th>
                        <th className="px-5 py-3.5">Tanggal &amp; Waktu</th>
                        <th className="px-5 py-3.5">Lokasi</th>
                        <th className="px-5 py-3.5 text-center">Status Kegiatan</th>
                        <th className="px-5 py-3.5 text-center">Status Laporan</th>
                        <th className="px-6 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {agendaHalamanIni.map((item) => {
                        const bagianTgl = parseBagianTanggal(item.agenda.tanggalPelaksanaan);
                        return (
                          <tr
                            key={item.agenda.id}
                            onClick={() => bukaDetail(item)}
                            className="group cursor-pointer bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.045] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-11 h-12 rounded-[2px] border border-slate-300 bg-slate-50 flex flex-col items-center justify-center shrink-0 transition-all duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36]">
                                  <span className="text-[14px] font-bold leading-none text-[#0B1E36] tabular-nums transition-colors duration-150 group-hover:text-white">
                                    {bagianTgl?.hari || '--'}
                                  </span>
                                  <span className="text-[9px] font-bold tracking-[0.06em] text-slate-500 mt-1 transition-colors duration-150 group-hover:text-slate-300">
                                    {bagianTgl?.bulan || 'TGL'}
                                  </span>
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-[13px] text-[#0B1E36] leading-snug transition-transform duration-150 group-hover:translate-x-0.5">
                                    {item.agenda.kegiatan}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] border border-slate-300 bg-slate-50 text-[10px] font-bold tracking-[0.04em] text-[#0B1E36] transition-colors duration-150 group-hover:border-[#0B1E36]/40 group-hover:bg-white">
                                      {item.agenda.pengirim}
                                    </span>
                                    {item.agenda.tahunAkademik && (
                                      <span className="text-[11px] text-slate-500 tabular-nums">
                                        TA {item.agenda.tahunAkademik}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap tabular-nums">
                              <p className="font-semibold text-slate-900">
                                {formatTanggal(item.agenda.tanggalPelaksanaan)}
                              </p>
                              <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 mt-1">
                                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>
                                  {item.agenda.waktuMulai && item.agenda.waktuSelesai
                                    ? `${item.agenda.waktuMulai}–${item.agenda.waktuSelesai} WITA`
                                    : 'Waktu belum tersedia'}
                                </span>
                              </p>
                            </td>

                            <td className="px-5 py-4">
                              <div className="inline-flex items-start gap-1.5 text-slate-700 max-w-[220px]">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                <span className="leading-snug">{item.agenda.lokasi || '-'}</span>
                              </div>
                            </td>

                            <td className="px-5 py-4 text-center">
                              {renderBadgeStatus(
                                item.agenda.statusKegiatan,
                                styleStatusKegiatan(item.agenda.statusKegiatan)
                              )}
                            </td>

                            <td className="px-5 py-4 text-center">
                              {renderBadgeStatus(
                                item.statusLaporan,
                                styleStatusLaporan(item.statusLaporan)
                              )}
                            </td>

                            <td className="px-6 py-4 text-right">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  bukaDetail(item);
                                }}
                                className="inline-flex items-center gap-1 cursor-pointer rounded-[2px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1E36] transition-all duration-150 group-hover:border-[#0B1E36] group-hover:bg-[#0B1E36] group-hover:text-white group-hover:shadow-[0_4px_12px_-4px_rgba(11,30,54,0.35)] hover:!bg-[#173A68] hover:!border-[#173A68]"
                              >
                                <span>Detail</span>
                                <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Footer & Navigasi Halaman Tabel (10 Baris per Halaman) */}
                <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 tabular-nums">
                    Menampilkan{' '}
                    <span className="font-bold text-[#0B1E36]">
                      {indeksMulai + 1}–{Math.min(indeksMulai + ITEM_PER_HALAMAN, agendaTerfilter.length)}
                    </span>{' '}
                    dari <span className="font-bold text-[#0B1E36]">{agendaTerfilter.length}</span> kegiatan
                  </p>

                  {totalHalaman > 1 && (
                    <nav
                      className="flex items-center gap-1.5 self-start sm:self-auto"
                      aria-label="Navigasi halaman tabel"
                    >
                      <button
                        type="button"
                        onClick={() => setHalamanAktif((prev) => Math.max(1, prev - 1))}
                        disabled={halamanAman === 1}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] border border-slate-300 bg-white text-xs font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Sebelumnya</span>
                      </button>

                      <div className="flex items-center gap-1">
                        {daftarNomorHalaman.map((nomor, idx) =>
                          nomor === '...' ? (
                            <span
                              key={`ellipsis-${idx}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-xs font-semibold text-slate-400 select-none"
                            >
                              ...
                            </span>
                          ) : (
                            <button
                              key={nomor}
                              type="button"
                              onClick={() => setHalamanAktif(nomor)}
                              aria-current={halamanAman === nomor ? 'page' : undefined}
                              className={`w-8 h-8 rounded-[2px] border text-xs font-bold tabular-nums cursor-pointer transition-all duration-150 ${
                                halamanAman === nomor
                                  ? 'bg-[#0B1E36] border-[#0B1E36] text-white shadow-[0_2px_6px_rgba(11,30,54,0.25)]'
                                  : 'bg-white border-slate-300 text-[#0B1E36] hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white'
                              }`}
                            >
                              {nomor}
                            </button>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setHalamanAktif((prev) => Math.min(totalHalaman, prev + 1))}
                        disabled={halamanAman === totalHalaman}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] border border-slate-300 bg-white text-xs font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </nav>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Footer */}
          <footer className="mt-auto pt-5 pb-1 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <img
                src="/logo sibeo.jpeg"
                alt="Logo SI-BEO"
                className="w-8 h-8 object-contain rounded-[2px] bg-white p-0.5 border border-slate-300"
              />
              <div>
                <span className="font-bold text-xs text-[#0B1E36] tracking-tight block">
                  SI-BEO
                </span>
                <span className="text-[10.5px] text-slate-500">
                  Sistem Informasi Beasiswa &amp; Ormawa
                </span>
              </div>
            </div>
            <p className="text-center sm:text-right text-xs text-slate-500">
              © 2026 SI-BEO · Satu Akses, Beragam Peluang.
            </p>
          </footer>
        </div>
      </main>

      {/* MODAL DETAIL KEGIATAN */}
      {agendaTerpilih && (
        <div
          className="fixed inset-0 z-50 bg-[#07162A]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={tutupDetail}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-detail-kegiatan-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-[2px] border border-slate-300 shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header Modal Midnight Navy */}
            <div
              style={{
                background: 'linear-gradient(125deg, #07162A 0%, #0B1E36 100%)',
              }}
              className="relative overflow-hidden px-6 py-5 flex items-start justify-between gap-4 shrink-0 border-b border-white/10"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 right-16 w-px bg-white/[0.06]"
              />
              <div className="relative z-10 flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[2px] bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">
                    Detail Kegiatan Ormawa
                  </p>
                  <h2
                    id="modal-detail-kegiatan-judul"
                    className="text-base sm:text-lg font-bold text-white leading-snug mt-0.5"
                  >
                    {agendaTerpilih.agenda.kegiatan}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-white/10 border border-white/20 text-[10px] font-bold text-white tracking-[0.04em]">
                      {agendaTerpilih.agenda.pengirim}
                    </span>
                    <span className="text-[11px] text-slate-300 tabular-nums">
                      Tahun Akademik {agendaTerpilih.agenda.tahunAkademik || '-'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={tutupDetail}
                className="relative z-10 w-8 h-8 rounded-[2px] border border-white/20 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white shrink-0"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Isi Modal */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {/* Metadata Pelaksanaan */}
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3 transition-colors hover:border-[#0B1E36]/40 hover:bg-white">
                    <Building2 className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Penyelenggara
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {agendaTerpilih.agenda.pengirim}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3 transition-colors hover:border-[#0B1E36]/40 hover:bg-white">
                    <Calendar className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Tanggal Pelaksanaan
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {formatTanggalDenganHari(agendaTerpilih.agenda.tanggalPelaksanaan)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3 transition-colors hover:border-[#0B1E36]/40 hover:bg-white">
                    <Clock className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Waktu Pelaksanaan
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {agendaTerpilih.agenda.waktuMulai && agendaTerpilih.agenda.waktuSelesai
                          ? `${agendaTerpilih.agenda.waktuMulai}–${agendaTerpilih.agenda.waktuSelesai} WITA`
                          : 'Belum tersedia'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3 transition-colors hover:border-[#0B1E36]/40 hover:bg-white">
                    <MapPin className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Lokasi
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 break-words">
                        {agendaTerpilih.agenda.lokasi || '-'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bar Status */}
                <div className="rounded-[2px] border border-slate-300 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Status Kegiatan:
                    </span>
                    {renderBadgeStatus(
                      agendaTerpilih.agenda.statusKegiatan,
                      styleStatusKegiatan(agendaTerpilih.agenda.statusKegiatan)
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Status Laporan:
                    </span>
                    {renderBadgeStatus(
                      agendaTerpilih.statusLaporan,
                      styleStatusLaporan(agendaTerpilih.statusLaporan)
                    )}
                  </div>
                </div>
              </div>

              {/* Dokumen Terkait */}
              <div className="p-6 bg-slate-50 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  Dokumen Terkait
                </p>

                {pesanFile && (
                  <div
                    role="status"
                    className="rounded-[2px] border border-slate-300 border-l-[3px] border-l-[#0B1E36] bg-white px-3.5 py-2.5 text-xs text-slate-700 flex items-start justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{pesanFile}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPesanFile('')}
                      className="text-slate-500 hover:text-[#0B1E36] cursor-pointer shrink-0"
                      aria-label="Tutup pemberitahuan"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {renderDokumen('Proposal yang Disetujui Biro', agendaTerpilih.proposal)}
                {renderDokumen('Laporan Kegiatan', agendaTerpilih.laporan)}
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-4 bg-white border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={tutupDetail}
                className="cursor-pointer rounded-[2px] bg-[#0B1E36] border border-[#0B1E36] px-5 py-2.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#173A68] hover:border-[#173A68] hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.35)] active:translate-y-0"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgendaKegiatan;