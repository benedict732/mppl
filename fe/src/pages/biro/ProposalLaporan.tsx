import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Download,
  FileCheck2,
  FileText,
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

interface NavigasiDokumenState {
  jenis?: 'Proposal' | 'Laporan' | 'Semua';
  status?: string;
  tahunAkademik?: string;
}

const DEFAULT_TAHUN_AKADEMIK = '2026/2027';

const buatOpsiTahunAkademik = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunMulaiTerakhirMinimum = 2030;
  // Tahun akademik dianggap berjalan mulai Agustus; sebelum Agustus masih di tahun akademik tahun sebelumnya
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunMulaiTerakhirMinimum, tahunAkademikBerjalan);

  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
};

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

const badgeStatusClass = (status: string): string => {
  switch (status) {
    case 'Menunggu':
      return 'bg-amber-50 border-amber-200 text-amber-800';
    case 'Disetujui':
      return 'bg-emerald-50 border-emerald-200 text-emerald-800';
    case 'Revisi':
      return 'bg-sky-50 border-sky-200 text-sky-800';
    case 'Ditolak':
      return 'bg-rose-50 border-rose-200 text-rose-800';
    case 'Diterima':
      return 'bg-slate-100 border-slate-300 text-slate-700';
    default:
      return 'bg-slate-100 border-slate-200 text-slate-700';
  }
};

const dotStatusClass = (status: string): string => {
  switch (status) {
    case 'Menunggu':
      return 'bg-amber-500';
    case 'Disetujui':
      return 'bg-emerald-600';
    case 'Revisi':
      return 'bg-sky-600';
    case 'Ditolak':
      return 'bg-rose-600';
    default:
      return 'bg-slate-500';
  }
};

const badgeOrganisasiClass = (pengirim: string): string =>
  isPengirimUkm(pengirim)
    ? 'bg-[#0B1E36]/[0.05] border-[#0B1E36]/20 text-[#0B1E36]'
    : 'bg-slate-50 border-slate-300 text-slate-700';

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.04)]';

const selectFieldClass =
  'w-full appearance-none rounded-md border border-slate-300 bg-white pl-2.5 pr-7 py-1.5 text-xs font-medium text-slate-800 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';

const textareaFieldClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 resize-y disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

export const ProposalLaporan: React.FC = () => {
  const location = useLocation();
  const stateNavigasi = (location.state as NavigasiDokumenState | null) ?? null;

  const opsiTahunAkademik = useMemo(() => buatOpsiTahunAkademik(), []);
  const [tahunAkademik, setTahunAkademik] = useState<string>(
    () => stateNavigasi?.tahunAkademik || DEFAULT_TAHUN_AKADEMIK
  );
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterJenis, setFilterJenis] = useState<string>(
    () => stateNavigasi?.jenis || 'Semua'
  );
  const [filterStatus, setFilterStatus] = useState<string>(
    () => stateNavigasi?.status || 'Semua'
  );
  const [kataKunci, setKataKunci] = useState('');

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedDokumen, setSelectedDokumen] = useState<DokumenItem | null>(null);
  const [catatanPemeriksa, setCatatanPemeriksa] = useState('');

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!stateNavigasi) return;
    if (stateNavigasi.jenis) setFilterJenis(stateNavigasi.jenis);
    if (stateNavigasi.status) setFilterStatus(stateNavigasi.status);
    if (stateNavigasi.tahunAkademik) setTahunAkademik(stateNavigasi.tahunAkademik);
  }, [stateNavigasi]);

  useEffect(() => {
    const muatDokumen = async () => {
      try {
        setLoadError('');
        const semuaDokumen = await listActivityDocuments();
        setDaftarDokumen(semuaDokumen.filter((item) => item.statusBiro !== 'Belum Dikirim'));
      } catch (error) {
        console.error('Gagal memuat antrean Biro:', error);
        setLoadError(
          error instanceof Error ? error.message : 'Gagal memuat daftar dokumen dari server.'
        );
      } finally {
        setIsLoading(false);
      }
    };

    void muatDokumen();
    window.addEventListener('storage', muatDokumen);
    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, []);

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

  const adaFilterAktif =
    kataKunci.trim() !== '' ||
    filterOrmawa !== 'Semua' ||
    filterJenis !== 'Semua' ||
    filterStatus !== 'Semua' ||
    tahunAkademik !== DEFAULT_TAHUN_AKADEMIK;

  const resetFilter = () => {
    setTahunAkademik(DEFAULT_TAHUN_AKADEMIK);
    setFilterOrmawa('Semua');
    setFilterJenis('Semua');
    setFilterStatus('Semua');
    setKataKunci('');
  };

  const toggleStatusCepat = (status: string) => {
    setFilterStatus((prev) => (prev === status ? 'Semua' : status));
  };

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

  const handleUnduhFile = (dokumen: DokumenItem) => {
    if (!dokumen.fileUrl) {
      alert('Berkas dokumen tidak tersedia.');
      return;
    }

    const namaFileAktif =
      dokumen.riwayatVersi.find((versi) => versi.versi === dokumen.versiAktif)
        ?.namaFile ||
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

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="proposal" />

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto px-5 py-5 lg:px-7 lg:py-6 flex flex-col">
        {/* Header Terpadu + Ringkasan Angka Inline */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-3.5 mb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-10 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-slate-400 tracking-[0.04em]">
                PENGELOLAAN / PROPOSAL &amp; LAPORAN
              </p>
              <h1 className="text-lg sm:text-[20px] font-bold text-slate-900 tracking-[-0.02em] leading-tight mt-0.5">
                Proposal &amp; Laporan Kegiatan
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Periksa dokumen yang dikirim Ormawa dan UKM serta pantau status pengumpulan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t lg:border-t-0 border-slate-200 pt-2.5 lg:pt-0 shrink-0 tabular-nums">
            <button
              type="button"
              onClick={() => setFilterStatus('Semua')}
              className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                filterStatus === 'Semua' ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                Total
              </span>
              <span className="text-sm font-bold text-slate-900">{ringkasan.total}</span>
            </button>
            <span className="h-6 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              onClick={() => toggleStatusCepat('Menunggu')}
              className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                filterStatus === 'Menunggu' ? 'bg-amber-50' : 'hover:bg-slate-50'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-amber-700/80">
                Menunggu
              </span>
              <span className="text-sm font-bold text-amber-700">{ringkasan.menunggu}</span>
            </button>
            <span className="h-6 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              onClick={() => toggleStatusCepat('Revisi')}
              className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                filterStatus === 'Revisi' ? 'bg-sky-50' : 'hover:bg-slate-50'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-sky-700/80">
                Revisi
              </span>
              <span className="text-sm font-bold text-sky-700">{ringkasan.revisi}</span>
            </button>
            <span className="h-6 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              onClick={() => toggleStatusCepat('Disetujui')}
              className={`text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                filterStatus === 'Disetujui' ? 'bg-emerald-50' : 'hover:bg-slate-50'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-emerald-700/80">
                Disetujui
              </span>
              <span className="text-sm font-bold text-emerald-700">{ringkasan.disetujui}</span>
            </button>
          </div>
        </header>

        {/* Panel Tunggal: Toolbar Filter + Tabel Daftar Dokumen */}
        <section
          style={{ animationDelay: '60ms' }}
          className={`animate-card-enter ${cardClass} overflow-hidden mb-6 shrink-0`}
        >
          {/* Toolbar Filter Ringkas */}
          <div className="px-4 py-3 bg-slate-50/75 border-b border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
              <div className="relative sm:col-span-2 lg:col-span-4">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={kataKunci}
                  onChange={(e) => setKataKunci(e.target.value)}
                  placeholder="Cari nama kegiatan atau pengirim..."
                  className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20"
                />
              </div>

              <div className="relative lg:col-span-2">
                <select
                  aria-label="Filter Tahun Akademik"
                  value={tahunAkademik}
                  onChange={(e) => setTahunAkademik(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Tahun</option>
                  {opsiTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative lg:col-span-2">
                <select
                  aria-label="Filter Ormawa atau UKM"
                  value={filterOrmawa}
                  onChange={(e) => setFilterOrmawa(e.target.value)}
                  className={selectFieldClass}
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
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative lg:col-span-2">
                <select
                  aria-label="Filter Jenis Dokumen"
                  value={filterJenis}
                  onChange={(e) => setFilterJenis(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Jenis</option>
                  <option value="Proposal">Proposal</option>
                  <option value="Laporan">Laporan</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative lg:col-span-2">
                <select
                  aria-label="Filter Status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Menunggu">Menunggu</option>
                  <option value="Revisi">Revisi</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Diterima">Diterima</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Info Jumlah & Reset */}
          <div className="px-4 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <p className="tabular-nums">
              Menampilkan{' '}
              <span className="font-bold text-slate-900">{dokumenTerfilter.length}</span> dari{' '}
              <span className="font-semibold text-slate-700">{dokumenTahunIni.length}</span>{' '}
              berkas
              {tahunAkademik !== 'Semua' && (
                <span className="text-slate-400"> · TA {tahunAkademik}</span>
              )}
            </p>
            {adaFilterAktif && (
              <button
                type="button"
                onClick={resetFilter}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B1E36] hover:text-[#1B5299] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset filter</span>
              </button>
            )}
          </div>

          {loadError && (
            <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-md border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50/80 text-xs font-medium text-rose-800">
              {loadError}
            </div>
          )}

          {/* Tabel Padat */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-[0.05em] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Kegiatan</th>
                  <th className="py-2.5 px-4">Organisasi</th>
                  <th className="py-2.5 px-4">Dokumen</th>
                  <th className="py-2.5 px-4 text-center">Tahun Akademik</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                      Memuat daftar dokumen...
                    </td>
                  </tr>
                ) : dokumenTerfilter.length > 0 ? (
                  dokumenTerfilter.map((item) => {
                    const pengirimTeks = String(item.pengirim ?? '').trim();
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 px-4 min-w-[200px] max-w-[340px]">
                          <p
                            className="font-semibold text-slate-900 truncate"
                            title={item.kegiatan}
                          >
                            {item.kegiatan}
                          </p>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold tracking-[0.02em] ${badgeOrganisasiClass(
                                pengirimTeks
                              )}`}
                            >
                              {pengirimTeks}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              className={`font-medium ${
                                item.dokumen === 'Proposal' ? 'text-[#0B1E36]' : 'text-slate-700'
                              }`}
                            >
                              {item.dokumen}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                              v{item.versiAktif}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-center text-slate-600 font-medium tabular-nums">
                          {item.tahunAkademik}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${badgeStatusClass(
                              item.statusBiro
                            )}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${dotStatusClass(
                                item.statusBiro
                              )}`}
                              aria-hidden="true"
                            />
                            {item.statusBiro}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDetailClick(item)}
                            className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white transition-colors cursor-pointer"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 px-4 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        Tidak ada dokumen yang sesuai dengan filter saat ini
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Ubah kata kunci pencarian, tahun akademik, organisasi (Ormawa/UKM), jenis
                        dokumen, atau status.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* FOOTER BAWAH */}
        <footer className="mt-auto pt-4 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-7 h-7 object-contain rounded-md bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-slate-900 tracking-tight block">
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

      {/* MODAL DETAIL PROPOSAL / LAPORAN */}
      {isDetailModalOpen && selectedDokumen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E36]/45 backdrop-blur-[2px] p-4">
          <div className="animate-card-enter bg-white w-full max-w-3xl max-h-[90vh] flex flex-col rounded-lg border border-slate-300 shadow-[0_12px_36px_-8px_rgba(11,30,54,0.28)] overflow-hidden">
            {/* Header Modal */}
            <div className="flex justify-between items-center gap-4 px-5 py-3.5 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-md bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {selectedDokumen.kegiatan}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeStatusClass(
                        selectedDokumen.statusBiro
                      )}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotStatusClass(
                          selectedDokumen.statusBiro
                        )}`}
                        aria-hidden="true"
                      />
                      {selectedDokumen.statusBiro}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {selectedDokumen.pengirim} · {selectedDokumen.dokumen} (v
                    {selectedDokumen.versiAktif}) · TA {selectedDokumen.tahunAkademik}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="w-7 h-7 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal 2 Kolom */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Kolom Kiri: Info Dokumen & Keputusan */}
              <div className="lg:col-span-7 p-5 space-y-4">
                {selectedDokumen.dokumen === 'Proposal' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.05em] text-slate-400">
                        Tanggal Pelaksanaan
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {formatTanggalID(selectedDokumen.tanggalPelaksanaan)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.05em] text-slate-400">
                        Waktu Pelaksanaan
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedDokumen.waktuMulai && selectedDokumen.waktuSelesai
                          ? `${selectedDokumen.waktuMulai}–${selectedDokumen.waktuSelesai} WITA`
                          : 'Belum tersedia'}
                      </p>
                    </div>
                    <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                      <p className="text-[10px] font-bold uppercase tracking-[0.05em] text-slate-400">
                        Lokasi
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {selectedDokumen.lokasi || 'Belum tersedia'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="px-3.5 py-3 border border-slate-300 bg-white rounded-md flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-rose-50 border border-rose-200 text-rose-600 rounded-md flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-slate-900 truncate">
                        {selectedDokumen.riwayatVersi.find(
                          (versi) => versi.versi === selectedDokumen.versiAktif
                        )?.namaFile || 'Dokumen'}
                      </p>
                      <p className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                        {selectedDokumen.dokumen} · Versi {selectedDokumen.versiAktif}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnduhFile(selectedDokumen)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md transition-colors cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                    Catatan pemeriksa
                    <span className="font-normal text-slate-400">
                      {' '}
                      (wajib untuk revisi / tolak)
                    </span>
                  </label>
                  <textarea
                    rows={3}
                    value={catatanPemeriksa}
                    onChange={(e) => setCatatanPemeriksa(e.target.value)}
                    disabled={selectedDokumen.statusBiro !== 'Menunggu' || isSubmitting}
                    placeholder="Isi alasan penolakan atau catatan revisi jika diperlukan."
                    className={textareaFieldClass}
                  />
                </div>

                {selectedDokumen.statusBiro === 'Menunggu' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAksiStatus('Disetujui')}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Terima
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAksiStatus('Revisi')}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Minta Revisi
                    </button>

                    {selectedDokumen.dokumen === 'Proposal' && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleAksiStatus('Ditolak')}
                        className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-md text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        Tolak
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-md border border-slate-200 border-l-[3px] border-l-amber-500 bg-amber-50/70 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
                    Keputusan Biro untuk versi ini sudah tercatat sebagai{' '}
                    <strong className="text-slate-900">{selectedDokumen.statusBiro}</strong>.
                    {selectedDokumen.statusBiro === 'Revisi'
                      ? ' Menunggu versi baru dari organisasi pengirim sebelum dapat diperiksa kembali.'
                      : ' Keputusan ini bersifat final dan tidak dapat diubah.'}
                  </div>
                )}
              </div>

              {/* Kolom Kanan: Status Alur & Riwayat Pemeriksaan */}
              <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50/70 p-5 space-y-4">
                <div className="pb-3.5 border-b border-slate-200 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.05em] text-slate-400">
                      Status Biro
                    </p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {selectedDokumen.statusBiro}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-3">
                    Riwayat Pemeriksaan
                  </p>

                  {selectedDokumen.riwayatPemeriksaan.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada riwayat pemeriksaan.</p>
                  ) : (
                    <div className="relative pl-4 border-l border-slate-300 space-y-3.5">
                      {[...selectedDokumen.riwayatPemeriksaan].reverse().map((riwayat) => (
                        <div key={riwayat.id} className="relative">
                          <span
                            className={`w-2 h-2 rounded-full absolute -left-[20.5px] top-1 ring-2 ring-slate-50 ${dotStatusClass(
                              riwayat.tindakan
                            )}`}
                            aria-hidden="true"
                          />
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {riwayat.pemeriksa}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeStatusClass(
                                riwayat.tindakan
                              )}`}
                            >
                              {riwayat.tindakan}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-400 mt-0.5 tabular-nums">
                            {riwayat.tanggal} · Versi {riwayat.versiDokumen}
                          </p>
                          {riwayat.catatan && (
                            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed bg-white border border-slate-200 rounded px-2.5 py-1.5">
                              {riwayat.catatan}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProposalLaporan;