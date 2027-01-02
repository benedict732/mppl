import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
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
  DokumenItem,
  KeputusanLaporanBiro,
  KeputusanProposalBiro,
} from '../../types/dokumen';

import {
  listActivityDocuments,
  updateDocumentFromReview,
} from '../../services/backend/documentService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

interface NavigasiDokumenState {
  jenis?: 'Proposal' | 'Laporan' | 'Semua';
  status?: string;
  tahunAkademik?: string;
}

const ITEM_PER_HALAMAN = 10;

const formatTanggalID = (value?: string): string => {
  if (!value) return 'Belum tersedia';
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const isPengirimUkm = (pengirim: string): boolean => /^UKM(\b|[-_\s])/i.test(pengirim.trim());

const namaFileAktifDokumen = (dokumen: DokumenItem): string | undefined =>
  dokumen.riwayatVersi?.find((versi) => versi.versi === dokumen.versiAktif)?.namaFile;

const badgeStatusClass = (status: string): string => {
  switch (status) {
    case 'Menunggu':
      return 'border-amber-300/80 bg-amber-50 text-amber-800';
    case 'Disetujui':
      return 'border-emerald-300/80 bg-emerald-50 text-emerald-800';
    case 'Revisi':
      return 'border-orange-300/80 bg-orange-50 text-orange-800';
    case 'Ditolak':
      return 'border-rose-300/80 bg-rose-50 text-rose-800';
    case 'Diterima':
      return 'border-slate-300 bg-slate-100 text-slate-700';
    default:
      return 'border-slate-300 bg-slate-100 text-slate-600';
  }
};

const dotStatusClass = (status: string): string => {
  switch (status) {
    case 'Menunggu':
      return 'bg-amber-500';
    case 'Disetujui':
      return 'bg-emerald-600';
    case 'Revisi':
      return 'bg-orange-500';
    case 'Ditolak':
      return 'bg-rose-600';
    default:
      return 'bg-slate-500';
  }
};

const badgeOrganisasiClass = (pengirim: string): string =>
  isPengirimUkm(pengirim)
    ? 'border-[#0B1E36]/30 bg-[#0B1E36]/[0.06] text-[#0B1E36]'
    : 'border-slate-300 bg-slate-50 text-[#0B1E36]';

const filterLabelClass =
  'mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500';

const selectFilterClass =
  'w-full h-10 appearance-none rounded-[2px] border border-slate-300 bg-white pl-3.5 pr-9 text-xs font-medium text-slate-800 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer';

const textareaFieldClass =
  'w-full rounded-[2px] border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-[#0B1E36] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 resize-y disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed';

export const ProposalLaporan: React.FC = () => {
  const location = useLocation();
  const stateNavigasi = (location.state as NavigasiDokumenState | null) ?? null;
  const userPickedPeriodeRef = useRef(Boolean(stateNavigasi?.tahunAkademik));

  const periodeAwal = useMemo(() => ambilStatePeriodeModul('biro'), []);
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);
  const [periodeAktifBiro, setPeriodeAktifBiro] = useState<string>(periodeAwal.aktif);

  const [tahunAkademik, setTahunAkademik] = useState<string>(
    () => stateNavigasi?.tahunAkademik || periodeAwal.aktif
  );
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterJenis, setFilterJenis] = useState<string>(
    () => stateNavigasi?.jenis || 'Semua'
  );
  const [filterStatus, setFilterStatus] = useState<string>(
    () => stateNavigasi?.status || 'Semua'
  );
  const [kataKunci, setKataKunci] = useState('');
  const [halamanAktif, setHalamanAktif] = useState(1);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedDokumen, setSelectedDokumen] = useState<DokumenItem | null>(null);
  const [catatanPemeriksa, setCatatanPemeriksa] = useState('');

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('biro');
    setDaftarPeriodeMaster(daftar);
    setPeriodeAktifBiro(aktif);
    setTahunAkademik((prev) => {
      if (prev === 'Semua') return 'Semua';
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  useEffect(() => {
    if (!stateNavigasi) return;
    if (stateNavigasi.jenis) setFilterJenis(stateNavigasi.jenis);
    if (stateNavigasi.status) setFilterStatus(stateNavigasi.status);
    if (stateNavigasi.tahunAkademik) {
      userPickedPeriodeRef.current = true;
      setTahunAkademik(stateNavigasi.tahunAkademik);
    }
  }, [stateNavigasi]);

  const muatDokumen = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setLoadError('');

    try {
      const [hasilPeriode, semuaDokumen] = await Promise.all([
        fetchPeriodeDariServer('biro').catch((err) => {
          console.error('Gagal memuat periode dokumen Biro:', err);
          return null;
        }),
        listActivityDocuments(),
      ]);
      if (hasilPeriode) {
        terapkanPeriodeDariCache();
      }
      setDaftarDokumen(semuaDokumen.filter((item) => item.statusBiro !== 'Belum Dikirim'));
    } catch (error) {
      console.error('Gagal memuat antrean Biro:', error);
      setLoadError(
        error instanceof Error ? error.message : 'Gagal memuat daftar dokumen dari server.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [terapkanPeriodeDariCache]);

  useEffect(() => {
    void muatDokumen('initial');
    const handleStorage = () => {
      terapkanPeriodeDariCache();
      void muatDokumen('refresh');
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    window.addEventListener('storage', handleStorage);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleStorage);
    };
  }, [muatDokumen, terapkanPeriodeDariCache]);

  useEffect(() => {
    if (!isDetailModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        setIsDetailModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDetailModalOpen, isSubmitting]);

  const opsiTahunAkademik = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(daftarPeriodeMaster, [
        ...daftarDokumen.map((item) => item.tahunAkademik),
        stateNavigasi?.tahunAkademik,
      ]),
    [daftarPeriodeMaster, daftarDokumen, stateNavigasi?.tahunAkademik]
  );

  // Deteksi otomatis nama UKM spesifik jika backend menyimpan nilai seperti "UKM Basket", dst.
  const daftarUkmSpesifik = useMemo(() => {
    const ditemukan = new Set<string>();
    daftarDokumen.forEach((item) => {
      const nama = String(item.pengirim ?? '').trim();
      if (nama && isPengirimUkm(nama) && nama.toUpperCase() !== 'UKM') {
        ditemukan.add(nama);
      }
    });
    return Array.from(ditemukan).sort((a, b) => a.localeCompare(b));
  }, [daftarDokumen]);

  const dokumenTahunIni = useMemo(
    () =>
      daftarDokumen.filter(
        (item) => tahunAkademik === 'Semua' || item.tahunAkademik === tahunAkademik
      ),
    [daftarDokumen, tahunAkademik]
  );

  const ringkasan = useMemo(
    () => ({
      total: dokumenTahunIni.length,
      menunggu: dokumenTahunIni.filter((item) => item.statusBiro === 'Menunggu').length,
      revisi: dokumenTahunIni.filter((item) => item.statusBiro === 'Revisi').length,
      disetujui: dokumenTahunIni.filter((item) => item.statusBiro === 'Disetujui').length,
    }),
    [dokumenTahunIni]
  );

  const dokumenTerfilter = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return dokumenTahunIni.filter((item) => {
      const pengirimTeks = String(item.pengirim ?? '').trim();
      const cocokOrmawa =
        filterOrmawa === 'Semua' ||
        pengirimTeks === filterOrmawa ||
        (filterOrmawa === 'UKM' && isPengirimUkm(pengirimTeks));

      const cocokJenis = filterJenis === 'Semua' || item.dokumen === filterJenis;
      const cocokStatus = filterStatus === 'Semua' || item.statusBiro === filterStatus;
      const cocokCari =
        !q ||
        item.kegiatan.toLowerCase().includes(q) ||
        pengirimTeks.toLowerCase().includes(q) ||
        item.dokumen.toLowerCase().includes(q);

      return cocokOrmawa && cocokJenis && cocokStatus && cocokCari;
    });
  }, [dokumenTahunIni, filterOrmawa, filterJenis, filterStatus, kataKunci]);

  useEffect(() => {
    setHalamanAktif(1);
  }, [tahunAkademik, filterOrmawa, filterJenis, filterStatus, kataKunci]);

  const totalHalaman = Math.max(1, Math.ceil(dokumenTerfilter.length / ITEM_PER_HALAMAN));
  const halamanAman = Math.min(halamanAktif, totalHalaman);
  const indeksMulai = (halamanAman - 1) * ITEM_PER_HALAMAN;

  useEffect(() => {
    if (halamanAktif > totalHalaman) {
      setHalamanAktif(totalHalaman);
    }
  }, [halamanAktif, totalHalaman]);

  const dokumenHalamanIni = useMemo(
    () => dokumenTerfilter.slice(indeksMulai, indeksMulai + ITEM_PER_HALAMAN),
    [dokumenTerfilter, indeksMulai]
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
    kataKunci.trim() !== '' ||
    filterOrmawa !== 'Semua' ||
    filterJenis !== 'Semua' ||
    filterStatus !== 'Semua' ||
    tahunAkademik !== periodeAktifBiro;

  const resetFilter = () => {
    userPickedPeriodeRef.current = false;
    setTahunAkademik(periodeAktifBiro);
    setFilterOrmawa('Semua');
    setFilterJenis('Semua');
    setFilterStatus('Semua');
    setKataKunci('');
  };

  const toggleStatusCepat = (status: string) => {
    setFilterStatus((prev) => (prev === status ? 'Semua' : status));
  };

  const labelPeriode =
    tahunAkademik === 'Semua' ? 'Seluruh tahun akademik' : `TA ${tahunAkademik}`;

  const kartuStatistik = [
    {
      label: 'Total Dokumen',
      value: ringkasan.total,
      keterangan: labelPeriode,
      statusTarget: 'Semua',
      aktif: filterStatus === 'Semua',
      onClick: () => setFilterStatus('Semua'),
      icon: FileText,
    },
    {
      label: 'Menunggu',
      value: ringkasan.menunggu,
      keterangan:
        ringkasan.menunggu === 0
          ? 'Tidak ada antrean baru'
          : 'Menunggu pemeriksaan Biro',
      statusTarget: 'Menunggu',
      aktif: filterStatus === 'Menunggu',
      onClick: () => toggleStatusCepat('Menunggu'),
      icon: Clock,
    },
    {
      label: 'Revisi',
      value: ringkasan.revisi,
      keterangan:
        ringkasan.revisi === 0
          ? 'Tidak ada dokumen revisi'
          : 'Menunggu perbaikan pengirim',
      statusTarget: 'Revisi',
      aktif: filterStatus === 'Revisi',
      onClick: () => toggleStatusCepat('Revisi'),
      icon: AlertCircle,
    },
    {
      label: 'Disetujui',
      value: ringkasan.disetujui,
      keterangan: 'Dokumen telah disetujui Biro',
      statusTarget: 'Disetujui',
      aktif: filterStatus === 'Disetujui',
      onClick: () => toggleStatusCepat('Disetujui'),
      icon: CheckCircle2,
    },
  ];

  const handleAksiStatus = async (
    tindakan: KeputusanProposalBiro | KeputusanLaporanBiro
  ) => {
    if (!selectedDokumen || isSubmitting) return;

    // Laporan pertanggungjawaban tidak dapat ditolak; hanya Disetujui atau Revisi.
    if (selectedDokumen.dokumen === 'Laporan' && tindakan === 'Ditolak') {
      alert('Laporan kegiatan hanya dapat Disetujui atau diminta Revisi.');
      return;
    }

    // Proposal dan laporan sama-sama wajib memiliki catatan ketika diminta revisi.
    if (tindakan === 'Revisi' || tindakan === 'Ditolak') {
      if (!catatanPemeriksa.trim()) {
        alert('Catatan wajib diisi untuk revisi atau penolakan.');
        return;
      }
    }

    const catatan = catatanPemeriksa.trim();

    try {
      setIsSubmitting(true);
      await updateDocumentFromReview(selectedDokumen, tindakan, catatan);
      const semuaDokumen = await listActivityDocuments();
      setDaftarDokumen(semuaDokumen.filter((item) => item.statusBiro !== 'Belum Dikirim'));
      const dokumenTerkini =
        semuaDokumen.find((item) => item.id === selectedDokumen.id) ?? selectedDokumen;
      setSelectedDokumen(dokumenTerkini);
      setIsDetailModalOpen(false);
      setCatatanPemeriksa('');
      alert(
        dokumenTerkini.dokumen === 'Proposal' && tindakan === 'Disetujui'
          ? 'Proposal berhasil disetujui dan Agenda & Kegiatan berhasil dibuat.'
          : `Dokumen berhasil diberi status: ${tindakan}.`
      );
    } catch (error) {
      console.error('Gagal memproses keputusan Biro:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menyimpan keputusan Biro.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDetailClick = (item: DokumenItem) => {
    setSelectedDokumen(item);
    setCatatanPemeriksa('');
    setIsDetailModalOpen(true);
  };

  const tutupDetailModal = () => {
    if (isSubmitting) return;
    setIsDetailModalOpen(false);
  };

  const handleUnduhFile = (dokumen: DokumenItem) => {
    if (!dokumen.fileUrl) {
      alert('Berkas dokumen tidak tersedia.');
      return;
    }

    const namaFileAktif =
      namaFileAktifDokumen(dokumen) ||
      dokumen.fileUrl.split('/').pop() ||
      `${dokumen.dokumen}-${dokumen.kegiatan}.pdf`;

    const link = document.createElement('a');
    link.href = dokumen.fileUrl;
    link.download = namaFileAktif;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderBadgeStatus = (status: string) => (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[10.5px] font-bold tracking-[0.02em] whitespace-nowrap ${badgeStatusClass(
        status
      )}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${dotStatusClass(status)}`}
        aria-hidden="true"
      />
      <span>{status}</span>
    </span>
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
      <SidebarBiro currentMenu="proposal" />

      {/* AREA KONTEN UTAMA */}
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
                  Biro Kemahasiswaan · Proposal &amp; Laporan
                </p>
                <h1 className="text-xl sm:text-[26px] font-bold text-white tracking-[-0.02em] mt-1.5 leading-tight">
                  Proposal &amp; Laporan Kegiatan
                </h1>
                <p className="text-xs sm:text-[13px] text-slate-300/90 mt-1 max-w-2xl leading-relaxed">
                  Periksa dokumen yang dikirim Ormawa dan UKM serta pantau status pengumpulan.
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
                    value={tahunAkademik}
                    onChange={(event) => {
                      userPickedPeriodeRef.current = true;
                      setTahunAkademik(event.target.value);
                    }}
                    className="h-10 min-w-[218px] appearance-none rounded-[2px] border border-white bg-white pl-10 pr-9 text-xs font-semibold text-[#0B1E36] outline-none transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] focus:ring-2 focus:ring-white/40 cursor-pointer tabular-nums"
                  >
                    <option value="Semua">Semua Tahun Akademik</option>
                    {opsiTahunAkademik.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        TA {tahun}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#0B1E36] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={() => void muatDokumen('refresh')}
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

          {/* 4 Kartu Ringkasan Statistik (Tajam, Monokrom, Klik untuk Filter Cepat) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5 shrink-0">
            {kartuStatistik.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  aria-pressed={item.aktif}
                  style={{ animationDelay: `${45 + idx * 35}ms` }}
                  className={`animate-fade-up group text-left bg-white rounded-[2px] border border-t-[3px] p-5 shadow-[0_1px_2px_rgba(11,30,54,0.05)] cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between ${
                    item.aktif
                      ? 'border-[#0B1E36] border-t-[#0B1E36] shadow-[0_10px_22px_-12px_rgba(11,30,54,0.22)]'
                      : 'border-slate-300 border-t-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="min-w-0">
                      <p
                        className={`text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 ${
                          item.aktif
                            ? 'text-[#0B1E36]'
                            : 'text-slate-500 group-hover:text-[#0B1E36]'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="text-[30px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-3">
                        {isLoading ? '—' : item.value}
                      </p>
                    </div>
                    <div
                      className={`w-10 h-10 rounded-[2px] border flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105 ${
                        item.aktif
                          ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                          : 'bg-slate-50 border-slate-300 text-[#0B1E36]'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 mt-4 pt-3 border-t border-slate-200 w-full truncate">
                    {item.keterangan}
                  </p>
                </button>
              );
            })}
          </section>

          {/* Error Banner */}
          {loadError && (
            <div
              role="alert"
              className="animate-fade-up mb-5 px-4 py-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void muatDokumen('refresh')}
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-[2px] bg-white border border-rose-300 hover:bg-rose-600 hover:border-rose-600 hover:text-white text-xs font-semibold text-rose-700 cursor-pointer transition-colors"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Panel Utama Daftar Proposal & Laporan */}
          <section
            style={{ animationDelay: '185ms' }}
            className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden mb-8 shrink-0"
          >
            {/* Header Panel */}
            <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                  Daftar Proposal &amp; Laporan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik baris atau tombol detail untuk memeriksa berkas, mengunduh dokumen, dan memberikan keputusan.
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
                  {dokumenTerfilter.length} Berkas
                </span>
              </div>
            </div>

            {/* Strip Filter */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50 border-y border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
              <div className="sm:col-span-2 lg:col-span-5">
                <label htmlFor="cari-dokumen" className={filterLabelClass}>
                  Cari Dokumen
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cari-dokumen"
                    type="text"
                    value={kataKunci}
                    onChange={(event) => setKataKunci(event.target.value)}
                    placeholder="Nama kegiatan, pengirim, atau jenis dokumen..."
                    className="w-full h-10 rounded-[2px] border border-slate-300 bg-white pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-[#0B1E36] hover:shadow-[0_2px_8px_rgba(11,30,54,0.08)] focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15"
                  />
                  {kataKunci && (
                    <button
                      type="button"
                      onClick={() => setKataKunci('')}
                      className="w-6 h-6 rounded-[2px] text-slate-500 hover:text-white hover:bg-[#0B1E36] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-ormawa" className={filterLabelClass}>
                  Ormawa / UKM
                </label>
                <div className="relative">
                  <select
                    id="filter-ormawa"
                    value={filterOrmawa}
                    onChange={(event) => setFilterOrmawa(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Ormawa &amp; UKM</option>
                    <optgroup label="Ormawa">
                      <option value="BEM">BEM</option>
                      <option value="BPM">BPM</option>
                      <option value="MPM">MPM</option>
                    </optgroup>
                    <optgroup label="UKM">
                      <option value="UKM">Semua UKM</option>
                      {daftarUkmSpesifik.map((ukm) => (
                        <option key={ukm} value={ukm}>
                          {ukm}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="filter-jenis" className={filterLabelClass}>
                  Jenis Dokumen
                </label>
                <div className="relative">
                  <select
                    id="filter-jenis"
                    value={filterJenis}
                    onChange={(event) => setFilterJenis(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Jenis</option>
                    <option value="Proposal">Proposal</option>
                    <option value="Laporan">Laporan</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="filter-status" className={filterLabelClass}>
                  Status
                </label>
                <div className="relative">
                  <select
                    id="filter-status"
                    value={filterStatus}
                    onChange={(event) => setFilterStatus(event.target.value)}
                    className={selectFilterClass}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Menunggu">Menunggu</option>
                    <option value="Revisi">Revisi</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Diterima">Diterima</option>
                    <option value="Ditolak">Ditolak</option>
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
            ) : dokumenTerfilter.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="w-12 h-12 rounded-[2px] bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center mx-auto mb-3.5">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#0B1E36]">
                  {daftarDokumen.length === 0
                    ? 'Belum ada dokumen masuk'
                    : 'Tidak ada dokumen yang sesuai filter'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  {daftarDokumen.length === 0
                    ? 'Dokumen proposal dan laporan dari Ormawa maupun UKM akan muncul di sini setelah dikirim.'
                    : 'Ubah kata kunci pencarian, tahun akademik, organisasi (Ormawa/UKM), jenis dokumen, atau status.'}
                </p>
                {adaFilterAktif && (
                  <button
                    type="button"
                    onClick={resetFilter}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tampilkan Semua Dokumen</span>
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
                        <th className="px-5 py-3.5">Organisasi</th>
                        <th className="px-5 py-3.5">Dokumen</th>
                        <th className="px-5 py-3.5 text-center">Tahun Akademik</th>
                        <th className="px-5 py-3.5 text-center">Status</th>
                        <th className="px-6 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dokumenHalamanIni.map((item) => {
                        const pengirimTeks = String(item.pengirim ?? '').trim();
                        const namaFile = namaFileAktifDokumen(item);
                        const isProposal = item.dokumen === 'Proposal';
                        return (
                          <tr
                            key={item.id}
                            onClick={() => handleDetailClick(item)}
                            className="group cursor-pointer bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.045] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                          >
                            <td className="px-6 py-4 max-w-[360px]">
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-10 h-10 rounded-[2px] border border-slate-300 bg-slate-50 text-[#0B1E36] flex items-center justify-center shrink-0 transition-all duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
                                  {isProposal ? (
                                    <FileText className="w-[18px] h-[18px]" />
                                  ) : (
                                    <FileCheck2 className="w-[18px] h-[18px]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p
                                    className="font-bold text-[13px] text-[#0B1E36] leading-snug truncate transition-transform duration-150 group-hover:translate-x-0.5"
                                    title={item.kegiatan}
                                  >
                                    {item.kegiatan}
                                  </p>
                                  {namaFile && (
                                    <p
                                      className="text-[11px] text-slate-500 truncate mt-1"
                                      title={namaFile}
                                    >
                                      {namaFile}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border text-[10.5px] font-bold tracking-[0.04em] transition-colors duration-150 group-hover:border-[#0B1E36]/40 group-hover:bg-white ${badgeOrganisasiClass(
                                  pengirimTeks
                                )}`}
                              >
                                {pengirimTeks}
                              </span>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <span
                                  className={`font-semibold ${
                                    isProposal ? 'text-[#0B1E36]' : 'text-slate-700'
                                  }`}
                                >
                                  {item.dokumen}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 tabular-nums">
                                  v{item.versiAktif}
                                </span>
                              </div>
                            </td>

                            <td className="px-5 py-4 text-center whitespace-nowrap text-slate-700 font-semibold tabular-nums">
                              {item.tahunAkademik}
                            </td>

                            <td className="px-5 py-4 text-center whitespace-nowrap">
                              {renderBadgeStatus(item.statusBiro)}
                            </td>

                            <td className="px-6 py-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleDetailClick(item);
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
                      {indeksMulai + 1}–
                      {Math.min(indeksMulai + ITEM_PER_HALAMAN, dokumenTerfilter.length)}
                    </span>{' '}
                    dari{' '}
                    <span className="font-bold text-[#0B1E36]">{dokumenTerfilter.length}</span>{' '}
                    berkas
                    {tahunAkademik !== 'Semua' && (
                      <span className="text-slate-500"> · TA {tahunAkademik}</span>
                    )}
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
                        onClick={() =>
                          setHalamanAktif((prev) => Math.min(totalHalaman, prev + 1))
                        }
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

      {/* MODAL DETAIL PROPOSAL / LAPORAN */}
      {isDetailModalOpen && selectedDokumen && (
        <div
          className="fixed inset-0 z-50 bg-[#07162A]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={tutupDetailModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-detail-dokumen-judul"
        >
          <div
            className="animate-modal-in bg-white w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-[2px] border border-slate-300 shadow-[0_24px_56px_-12px_rgba(7,22,42,0.5)]"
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
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">
                    Detail {selectedDokumen.dokumen} Kegiatan
                  </p>
                  <h2
                    id="modal-detail-dokumen-judul"
                    className="text-base sm:text-lg font-bold text-white leading-snug mt-0.5 break-words"
                  >
                    {selectedDokumen.kegiatan}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-white/10 border border-white/20 text-[10px] font-bold text-white tracking-[0.04em]">
                      {selectedDokumen.pengirim}
                    </span>
                    <span className="text-[11px] text-slate-300 tabular-nums">
                      {selectedDokumen.dokumen} v{selectedDokumen.versiAktif} · TA{' '}
                      {selectedDokumen.tahunAkademik}
                    </span>
                    {renderBadgeStatus(selectedDokumen.statusBiro)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={tutupDetailModal}
                disabled={isSubmitting}
                className="relative z-10 w-8 h-8 rounded-[2px] border border-white/20 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white shrink-0 disabled:opacity-50"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal 2 Kolom */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Kolom Kiri: Info Dokumen & Keputusan */}
              <div className="lg:col-span-7 p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                    <Building2 className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Organisasi Pengirim
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {selectedDokumen.pengirim}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                    <FileText className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                        Jenis &amp; Versi
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedDokumen.dokumen} · v{selectedDokumen.versiAktif}
                      </p>
                    </div>
                  </div>

                  {selectedDokumen.dokumen === 'Proposal' && (
                    <>
                      <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                        <Calendar className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                            Tanggal Pelaksanaan
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {formatTanggalID(selectedDokumen.tanggalPelaksanaan)}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                        <Clock className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                            Waktu Pelaksanaan
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {selectedDokumen.waktuMulai && selectedDokumen.waktuSelesai
                              ? `${selectedDokumen.waktuMulai}–${selectedDokumen.waktuSelesai} WITA`
                              : 'Belum tersedia'}
                          </p>
                        </div>
                      </div>

                      <div className="sm:col-span-2 rounded-[2px] border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                        <MapPin className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                            Lokasi
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5 break-words">
                            {selectedDokumen.lokasi || 'Belum tersedia'}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Kartu File Dokumen */}
                <div className="group rounded-[2px] border border-slate-300 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all duration-150 hover:border-[#0B1E36]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-colors duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
                      <FileText className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-[#0B1E36] break-all leading-snug">
                        {namaFileAktifDokumen(selectedDokumen) || 'Dokumen'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {selectedDokumen.dokumen} · Versi {selectedDokumen.versiAktif}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnduhFile(selectedDokumen)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#0B1E36] border border-[#0B1E36] hover:bg-[#173A68] hover:border-[#173A68] text-white text-xs font-semibold transition-all duration-150 cursor-pointer shrink-0 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.35)] active:translate-y-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                </div>

                {/* Catatan Pemeriksa */}
                <div>
                  <label
                    htmlFor="catatan-pemeriksa"
                    className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 mb-1.5"
                  >
                    Catatan Pemeriksa
                    <span className="font-medium normal-case tracking-normal text-slate-400">
                      {' '}
                      (wajib untuk revisi / tolak)
                    </span>
                  </label>
                  <textarea
                    id="catatan-pemeriksa"
                    rows={3}
                    value={catatanPemeriksa}
                    onChange={(event) => setCatatanPemeriksa(event.target.value)}
                    disabled={selectedDokumen.statusBiro !== 'Menunggu' || isSubmitting}
                    placeholder="Isi alasan penolakan atau catatan revisi jika diperlukan."
                    className={textareaFieldClass}
                  />
                </div>

                {/* Aksi Keputusan */}
                {selectedDokumen.statusBiro === 'Menunggu' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAksiStatus('Disetujui')}
                      className="px-4 py-2 rounded-[2px] bg-emerald-700 hover:bg-emerald-800 border border-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Terima
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAksiStatus('Revisi')}
                      className="px-4 py-2 rounded-[2px] bg-orange-600 hover:bg-orange-700 border border-orange-600 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Minta Revisi
                    </button>

                    {selectedDokumen.dokumen === 'Proposal' && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleAksiStatus('Ditolak')}
                        className="px-4 py-2 rounded-[2px] bg-rose-700 hover:bg-rose-800 border border-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        Tolak
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[2px] border border-slate-300 border-l-[3px] border-l-[#0B1E36] bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                    Keputusan Biro untuk versi ini sudah tercatat sebagai{' '}
                    <strong className="text-[#0B1E36]">{selectedDokumen.statusBiro}</strong>.
                    {selectedDokumen.statusBiro === 'Revisi'
                      ? ' Menunggu versi baru dari organisasi pengirim sebelum dapat diperiksa kembali.'
                      : ' Keputusan ini bersifat final dan tidak dapat diubah.'}
                  </div>
                )}
              </div>

              {/* Kolom Kanan: Status & Riwayat Pemeriksaan */}
              <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50 p-6 space-y-5">
                <div className="rounded-[2px] border border-slate-300 bg-white px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500">
                    Status Biro
                  </span>
                  {renderBadgeStatus(selectedDokumen.statusBiro)}
                </div>

                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.08em] mb-3.5">
                    Riwayat Pemeriksaan
                  </p>

                  {selectedDokumen.riwayatPemeriksaan.length === 0 ? (
                    <div className="rounded-[2px] border border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500">
                      Belum ada riwayat pemeriksaan.
                    </div>
                  ) : (
                    <div className="relative pl-4 border-l border-slate-300 space-y-3.5">
                      {[...selectedDokumen.riwayatPemeriksaan].reverse().map((riwayat) => (
                        <div key={riwayat.id} className="relative">
                          <span
                            className={`w-2 h-2 rounded-full absolute -left-[20.5px] top-1.5 ring-2 ring-slate-50 ${dotStatusClass(
                              riwayat.tindakan
                            )}`}
                            aria-hidden="true"
                          />
                          <div className="rounded-[2px] border border-slate-200 bg-white p-3">
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-xs font-bold text-[#0B1E36]">
                                {riwayat.pemeriksa}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-[2px] border text-[10px] font-bold ${badgeStatusClass(
                                  riwayat.tindakan
                                )}`}
                              >
                                {riwayat.tindakan}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 mt-1 tabular-nums">
                              {riwayat.tanggal} · Versi {riwayat.versiDokumen}
                            </p>
                            {riwayat.catatan && (
                              <p className="text-xs text-slate-700 mt-2 leading-relaxed bg-slate-50 border border-slate-200 border-l-[2px] border-l-[#0B1E36] rounded-[2px] px-2.5 py-2">
                                {riwayat.catatan}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-4 bg-white border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={tutupDetailModal}
                disabled={isSubmitting}
                className="cursor-pointer rounded-[2px] bg-[#0B1E36] border border-[#0B1E36] px-5 py-2.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#173A68] hover:border-[#173A68] hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.35)] active:translate-y-0 disabled:opacity-50"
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

export default ProposalLaporan;