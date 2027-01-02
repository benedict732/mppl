import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  Calendar,
  CalendarDays,
  Clock,
  CheckCircle2,
  X,
  FileText,
  MapPin,
  ExternalLink,
  RotateCcw,
  Eye,
  AlertCircle,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { AgendaKegiatan, DokumenItem, RolePengirim } from '../../types/dokumen';
import {
  listActivityAgendas,
  listActivityDocuments,
  updateDocumentAgendaStatus,
} from '../../services/backend/documentService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

type StatusLaporan = 'Belum Dikirim' | 'Menunggu' | 'Revisi' | 'Disetujui' | 'Ditolak';

const getRoleAktif = (): RolePengirim => {
  const prefix = window.location.pathname.split('/')[1];
  return prefix === 'bpm' ? 'BPM' : prefix === 'mpm' ? 'MPM' : prefix === 'ukm' ? 'UKM' : 'BEM';
};

const formatTanggal = (tanggal: string): string => {
  if (!tanggal) return '-';
  const parsed = new Date(tanggal.includes('T') ? tanggal : `${tanggal}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return tanggal;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const namaFileDokumen = (dokumen?: DokumenItem): string => {
  if (!dokumen) return 'File belum tersedia';
  const versiAktif = dokumen.riwayatVersi?.find((versi) => versi.versi === dokumen.versiAktif);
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

const badgeStatusKegiatan = (status: string): string =>
  status === 'Selesai'
    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
    : 'bg-amber-50 text-amber-800 border border-amber-200';

const badgeStatusLaporan = (status: StatusLaporan): string => {
  switch (status) {
    case 'Disetujui':
      return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    case 'Menunggu':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Revisi':
      return 'bg-orange-50 text-orange-800 border border-orange-200';
    case 'Ditolak':
      return 'bg-rose-50 text-rose-800 border border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
};

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const toolbarLabelClass =
  'block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5';

const inputFieldClass =
  'w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none hover:border-slate-400 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors';

const selectFieldClass =
  'w-full h-9 appearance-none pl-3 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors';

export const AgendaKegiatanOrmawa: React.FC = () => {
  const roleAktif = getRoleAktif();
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(
    () => ambilStatePeriodeModul('ormawa').daftar
  );
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [filterTahunAkademik, setFilterTahunAkademik] = useState('Semua');
  const [filterStatusKegiatan, setFilterStatusKegiatan] = useState('Semua');
  const [filterLaporan, setFilterLaporan] = useState('Semua');
  const [pencarian, setPencarian] = useState('');
  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaKegiatan | null>(null);
  const [agendaUntukDiselesaikan, setAgendaUntukDiselesaikan] = useState<AgendaKegiatan | null>(
    null
  );
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [loadError, setLoadError] = useState('');

  const terapkanPeriodeDariCache = useCallback(() => {
    setDaftarPeriodeMaster(ambilStatePeriodeModul('ormawa').daftar);
  }, []);

  const muatData = useCallback(async () => {
    try {
      const [hasilPeriode, agendas, documents] = await Promise.all([
        fetchPeriodeDariServer('ormawa').catch((err) => {
          console.error('Gagal memuat periode agenda Ormawa:', err);
          return null;
        }),
        listActivityAgendas(),
        listActivityDocuments(),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setDaftarAgenda(agendas.filter((agenda) => agenda.pengirim === roleAktif));
      setDaftarDokumen(documents.filter((dokumen) => dokumen.pengirim === roleAktif));
      setLoadError('');
    } catch (error) {
      console.error('Gagal memuat agenda Ormawa:', error);
      setLoadError(
        error instanceof Error ? error.message : 'Gagal memuat daftar kegiatan dari server.'
      );
    }
  }, [roleAktif, terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatData();
    const handleStorage = () => {
      terapkanPeriodeDariCache();
      void muatData();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('storage', handleStorage);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleStorage);
    };
  }, [muatData, terapkanPeriodeDariCache]);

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

  const agendaTerfilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();
    return [...daftarAgenda]
      .filter((agenda) => {
        const laporan = agenda.laporanDokumenId
          ? dokumenById.get(agenda.laporanDokumenId)
          : undefined;
        const statusLap = statusLaporanDokumen(laporan);

        const cocokTahun =
          filterTahunAkademik === 'Semua' || agenda.tahunAkademik === filterTahunAkademik;
        const cocokStatusKegiatan =
          filterStatusKegiatan === 'Semua' || agenda.statusKegiatan === filterStatusKegiatan;
        const cocokLaporan = filterLaporan === 'Semua' || statusLap === filterLaporan;
        const cocokCari =
          !kata ||
          agenda.kegiatan.toLowerCase().includes(kata) ||
          agenda.lokasi.toLowerCase().includes(kata);

        return cocokTahun && cocokStatusKegiatan && cocokLaporan && cocokCari;
      })
      .sort((a, b) => a.tanggalPelaksanaan.localeCompare(b.tanggalPelaksanaan));
  }, [
    daftarAgenda,
    dokumenById,
    filterTahunAkademik,
    filterStatusKegiatan,
    filterLaporan,
    pencarian,
  ]);

  const adaFilterAktif =
    filterTahunAkademik !== 'Semua' ||
    filterStatusKegiatan !== 'Semua' ||
    filterLaporan !== 'Semua' ||
    pencarian.trim() !== '';

  const handleResetFilter = () => {
    setFilterTahunAkademik('Semua');
    setFilterStatusKegiatan('Semua');
    setFilterLaporan('Semua');
    setPencarian('');
  };

  const hitungBelumSelesai = daftarAgenda.filter(
    (agenda) => agenda.statusKegiatan === 'Belum Selesai'
  ).length;
  const hitungSelesai = daftarAgenda.filter(
    (agenda) => agenda.statusKegiatan === 'Selesai'
  ).length;

  const kartuStatistik = [
    {
      label: 'Total Kegiatan',
      value: daftarAgenda.length,
      icon: <CalendarDays className="w-4 h-4" />,
    },
    {
      label: 'Belum Selesai',
      value: hitungBelumSelesai,
      icon: <Clock className="w-4 h-4" />,
    },
    {
      label: 'Selesai',
      value: hitungSelesai,
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
  ];

  const handleTandaiSelesai = async () => {
    if (!agendaUntukDiselesaikan || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      await updateDocumentAgendaStatus(agendaUntukDiselesaikan.id, 'Selesai');
      const diperbarui: AgendaKegiatan = {
        ...agendaUntukDiselesaikan,
        statusKegiatan: 'Selesai',
        tanggalDiperbarui: new Date().toISOString(),
      };
      setAgendaUntukDiselesaikan(null);
      await muatData();
      if (agendaTerpilih?.id === agendaUntukDiselesaikan.id) {
        setAgendaTerpilih(diperbarui);
      }
      alert('Status kegiatan berhasil diubah menjadi Selesai.');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal memperbarui status kegiatan.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const bukaFile = (dokumen?: DokumenItem) => {
    const url = urlFileDokumen(dokumen);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    alert(
      `File tersimpan dengan nama: ${namaFileDokumen(
        dokumen
      )}. Lokasi file belum berupa URL yang dapat dibuka.`
    );
  };

  const renderDokumen = (judul: string, dokumen?: DokumenItem) => (
    <div className="rounded-[4px] border border-slate-300 bg-slate-50/70 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex items-start gap-3">
          <div className="w-8 h-8 rounded-[4px] bg-white border border-slate-300 flex items-center justify-center text-[#0B1E36] shrink-0 mt-0.5">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[#0B1E36]">{judul}</h3>
            {dokumen ? (
              <>
                <p className="text-xs font-medium text-slate-800 mt-1 break-all">
                  {namaFileDokumen(dokumen)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Versi {dokumen.versiAktif} · Status Biro:{' '}
                  <strong className="font-semibold text-slate-700">{dokumen.statusBiro}</strong>
                </p>
                {dokumen.catatanBiro && (
                  <p className="text-[11px] text-slate-700 mt-2 px-2.5 py-1.5 rounded-[3px] bg-white border border-slate-200 border-l-[3px] border-l-[#0B1E36]">
                    Catatan Biro: {dokumen.catatanBiro}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500 mt-1">
                {judul === 'Laporan Kegiatan'
                  ? 'Laporan belum dikirim.'
                  : 'Data proposal tidak ditemukan.'}
              </p>
            )}
          </div>
        </div>
        {dokumen && (
          <button
            type="button"
            onClick={() => bukaFile(dokumen)}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold cursor-pointer shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
          >
            <span>Lihat file</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const proposalTerpilih = agendaTerpilih
    ? dokumenById.get(agendaTerpilih.proposalDokumenId)
    : undefined;
  const laporanTerpilih = agendaTerpilih?.laporanDokumenId
    ? dokumenById.get(agendaTerpilih.laporanDokumenId)
    : undefined;

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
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

      {/* SIDEBAR KIRI */}
      <SidebarAdmin currentMenu="agenda-kegiatan" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Panel */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                  {roleAktif} / KEGIATAN
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">SI-BEO Kemahasiswaan</span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Kegiatan {roleAktif}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar kegiatan {roleAktif} yang telah disetujui oleh Biro Kemahasiswaan.
              </p>
            </div>

            <div className="shrink-0 w-full sm:w-56">
              <label htmlFor="filter-tahun-akademik-ormawa" className="sr-only">
                Tahun Akademik
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="filter-tahun-akademik-ormawa"
                  value={filterTahunAkademik}
                  onChange={(event) => setFilterTahunAkademik(event.target.value)}
                  className="w-full h-9 appearance-none pl-9 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer tabular-nums transition-colors"
                >
                  <option value="Semua">Semua Tahun Akademik</option>
                  {pilihanTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </header>

        {/* Banner Error Muat Data */}
        {loadError && (
          <div className="animate-panel-enter mb-4 px-4 py-2.5 bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-[4px] text-xs font-medium text-rose-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="truncate">{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError('')}
              className="w-6 h-6 rounded-[3px] text-rose-500 hover:bg-rose-100 hover:text-rose-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Tutup pesan error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Kartu Ringkasan Statistik */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 shrink-0">
          {kartuStatistik.map((item, idx) => (
            <div
              key={item.label}
              style={{ animationDelay: `${40 + idx * 35}ms` }}
              className="animate-panel-enter"
            >
              <div
                className={`group relative overflow-hidden h-full ${panelClass} p-4 flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1E36] hover:shadow-[0_6px_16px_-4px_rgba(11,30,54,0.14)]`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#0B1E36] origin-left scale-x-0 transition-transform duration-200 group-hover:scale-x-100"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 transition-colors duration-200 group-hover:text-[#0B1E36]">
                    {item.label}
                  </p>
                  <p className="text-2xl font-extrabold mt-1 tracking-tight tabular-nums text-slate-900 transition-colors duration-200 group-hover:text-[#0B1E36]">
                    {item.value}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-[4px] border border-slate-200 bg-slate-50 text-slate-500 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
                  {item.icon}
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Panel Filter & Tabel Daftar Kegiatan */}
        <section
          style={{ animationDelay: '130ms' }}
          className={`animate-panel-enter ${panelClass} overflow-hidden mb-8 shrink-0`}
        >
          {/* Header Seksi Tabel */}
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-2.5">
            <div>
              <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                Daftar Kegiatan &amp; Status Laporan
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Kegiatan dibuat otomatis setelah proposal disetujui Biro
              </p>
            </div>
            <span className="h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-600 tabular-nums inline-flex items-center self-start sm:self-auto shrink-0">
              Total Kegiatan:{' '}
              <strong className="text-[#0B1E36] ml-1">{agendaTerfilter.length} Kegiatan</strong>
            </span>
          </div>

          {/* Toolbar Filter */}
          <div className="px-5 py-4 bg-slate-50/75 border-b border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="cari-kegiatan-ormawa" className={toolbarLabelClass}>
                  Cari kegiatan
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cari-kegiatan-ormawa"
                    type="search"
                    value={pencarian}
                    onChange={(event) => setPencarian(event.target.value)}
                    placeholder="Nama kegiatan atau lokasi..."
                    className={inputFieldClass}
                  />
                </div>
              </div>

              <div className="w-full sm:w-48 shrink-0">
                <label htmlFor="filter-status-kegiatan-ormawa" className={toolbarLabelClass}>
                  Status kegiatan
                </label>
                <div className="relative">
                  <select
                    id="filter-status-kegiatan-ormawa"
                    value={filterStatusKegiatan}
                    onChange={(event) => setFilterStatusKegiatan(event.target.value)}
                    className={selectFieldClass}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Belum Selesai">Belum Selesai</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="w-full sm:w-48 shrink-0">
                <label htmlFor="filter-status-laporan-ormawa" className={toolbarLabelClass}>
                  Status laporan
                </label>
                <div className="relative">
                  <select
                    id="filter-status-laporan-ormawa"
                    value={filterLaporan}
                    onChange={(event) => setFilterLaporan(event.target.value)}
                    className={selectFieldClass}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Belum Dikirim">Belum Dikirim</option>
                    <option value="Menunggu">Menunggu</option>
                    <option value="Revisi">Revisi</option>
                    <option value="Disetujui">Disetujui</option>
                    {daftarAgenda.some((item) => {
                      const lap = item.laporanDokumenId
                        ? dokumenById.get(item.laporanDokumenId)
                        : undefined;
                      return statusLaporanDokumen(lap) === 'Ditolak';
                    }) && <option value="Ditolak">Ditolak (data lama)</option>}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {adaFilterAktif && (
                <button
                  type="button"
                  onClick={handleResetFilter}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[4px] border border-slate-300 bg-white hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-slate-700 cursor-pointer transition-colors shrink-0 self-start lg:self-end"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Tabel Data */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs border-collapse">
              <thead className="bg-slate-100/90 border-b border-slate-300 text-slate-600 font-bold uppercase text-[10px] tracking-[0.06em]">
                <tr>
                  <th className="px-5 py-3">NAMA KEGIATAN</th>
                  <th className="px-4 py-3">TANGGAL &amp; WAKTU</th>
                  <th className="px-4 py-3">LOKASI</th>
                  <th className="px-4 py-3 text-center">STATUS KEGIATAN</th>
                  <th className="px-4 py-3 text-center">STATUS LAPORAN</th>
                  <th className="px-5 py-3 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {agendaTerfilter.length > 0 ? (
                  agendaTerfilter.map((agenda) => {
                    const laporan = agenda.laporanDokumenId
                      ? dokumenById.get(agenda.laporanDokumenId)
                      : undefined;
                    const statusLap = statusLaporanDokumen(laporan);

                    return (
                      <tr
                        key={agenda.id}
                        className="align-top hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-[#0B1E36] leading-snug">{agenda.kegiatan}</p>
                          <span className="inline-block mt-1.5 px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.03em] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 text-[#0B1E36]">
                            {agenda.pengirim}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-800 whitespace-nowrap tabular-nums">
                          <p className="font-semibold">{formatTanggal(agenda.tanggalPelaksanaan)}</p>
                          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              {agenda.waktuMulai && agenda.waktuSelesai
                                ? `${agenda.waktuMulai}–${agenda.waktuSelesai} WITA`
                                : 'Waktu belum tersedia'}
                            </span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          <div className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span>{agenda.lokasi || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] whitespace-nowrap ${badgeStatusKegiatan(
                              agenda.statusKegiatan
                            )}`}
                          >
                            {agenda.statusKegiatan}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] whitespace-nowrap ${badgeStatusLaporan(
                              statusLap
                            )}`}
                          >
                            {statusLap}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAgendaTerpilih(agenda)}
                              className="inline-flex items-center gap-1 h-7 px-2.5 border border-slate-300 bg-white hover:border-[#0B1E36] hover:bg-[#0B1E36] text-slate-700 hover:text-white rounded-[4px] font-semibold text-[11px] cursor-pointer transition-colors"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Detail</span>
                            </button>
                            {agenda.statusKegiatan === 'Belum Selesai' && !agenda.terkunci && (
                              <button
                                type="button"
                                onClick={() => setAgendaUntukDiselesaikan(agenda)}
                                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[4px] border border-emerald-200 bg-emerald-50 hover:border-emerald-600 hover:bg-emerald-600 text-emerald-800 hover:text-white font-semibold text-[11px] cursor-pointer transition-colors"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Selesaikan</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-14 px-6 text-center">
                      <div className="w-10 h-10 rounded-[4px] border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                        <CalendarDays className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        {daftarAgenda.length === 0
                          ? 'Belum ada kegiatan'
                          : 'Tidak ada kegiatan yang sesuai dengan filter'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                        {daftarAgenda.length === 0
                          ? 'Kegiatan akan muncul setelah proposal disetujui Biro.'
                          : 'Coba ubah kata kunci pencarian atau kriteria filter di atas.'}
                      </p>
                      {daftarAgenda.length > 0 && adaFilterAktif && (
                        <button
                          type="button"
                          onClick={handleResetFilter}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:text-[#0B1E36] text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset filter</span>
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Footer SI-BEO */}
        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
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

      {/* ================= MODAL DETAIL KEGIATAN ================= */}
      {agendaTerpilih && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setAgendaTerpilih(null)}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[4px] shadow-2xl border border-slate-300 border-t-[3px] border-t-[#0B1E36] overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400 font-bold">
                    Detail Kegiatan
                  </p>
                  <h2 className="text-sm font-bold text-[#0B1E36] truncate mt-0.5">
                    {agendaTerpilih.kegiatan}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-5">
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                    Penyelenggara
                  </p>
                  <p className="font-bold text-slate-900">{agendaTerpilih.pengirim}</p>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                    Tahun Akademik
                  </p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {agendaTerpilih.tahunAkademik}
                  </p>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                    Tanggal Pelaksanaan
                  </p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {formatTanggal(agendaTerpilih.tanggalPelaksanaan)}
                  </p>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                    Waktu Pelaksanaan
                  </p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {agendaTerpilih.waktuMulai && agendaTerpilih.waktuSelesai
                      ? `${agendaTerpilih.waktuMulai}–${agendaTerpilih.waktuSelesai} WITA`
                      : 'Belum tersedia'}
                  </p>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75 sm:col-span-2">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                    Lokasi
                  </p>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0B1E36] shrink-0" />
                    <span>{agendaTerpilih.lokasi || '-'}</span>
                  </p>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1.5">
                    Status Kegiatan
                  </p>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] ${badgeStatusKegiatan(
                      agendaTerpilih.statusKegiatan
                    )}`}
                  >
                    {agendaTerpilih.statusKegiatan}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1.5">
                    Status Laporan
                  </p>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] ${badgeStatusLaporan(
                      statusLaporanDokumen(laporanTerpilih)
                    )}`}
                  >
                    {statusLaporanDokumen(laporanTerpilih)}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Dokumen Terkait
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                </div>
                {renderDokumen('Proposal yang Disetujui Biro', proposalTerpilih)}
                {renderDokumen('Laporan Kegiatan', laporanTerpilih)}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
              {agendaTerpilih.statusKegiatan === 'Belum Selesai' && !agendaTerpilih.terkunci && (
                <button
                  type="button"
                  onClick={() => setAgendaUntukDiselesaikan(agendaTerpilih)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[4px] border border-emerald-200 bg-emerald-50 hover:border-emerald-600 hover:bg-emerald-600 text-emerald-800 hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Tandai Selesai</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="h-9 px-5 rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold cursor-pointer shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI SELESAIKAN KEGIATAN ================= */}
      {agendaUntukDiselesaikan && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!isUpdatingStatus) setAgendaUntukDiselesaikan(null);
          }}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] shadow-2xl border border-slate-300 border-t-[3px] border-t-emerald-600 p-6 text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>
            <h2 className="text-sm font-bold text-slate-900 mt-3 mb-1.5">
              Tandai Kegiatan Selesai?
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed mb-5">
              Apakah kegiatan{' '}
              <strong className="text-slate-800">{agendaUntukDiselesaikan.kegiatan}</strong> sudah
              selesai dilaksanakan? Status ini tidak dapat dikembalikan menjadi Belum Selesai.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => setAgendaUntukDiselesaikan(null)}
                className="py-2 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleTandaiSelesai}
                className="py-2 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 border border-emerald-600 hover:border-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                {isUpdatingStatus ? 'Memproses...' : 'Ya, Selesaikan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgendaKegiatanOrmawa;