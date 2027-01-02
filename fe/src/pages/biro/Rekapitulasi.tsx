import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileDown,
  FileText,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import type { DokumenItem } from '../../types/dokumen';
import { listActivityDocuments } from '../../services/backend/documentService';
import {
  EVENT_SCHOLARSHIP_UPDATED,
  listScholarshipApplicants,
  listScholarshipRecipients,
  type ScholarshipApplicant,
  type ScholarshipRecipient,
} from '../../services/backend/scholarshipService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

type JenisRekap = 'ormawa' | 'beasiswa';

const ITEM_PER_HALAMAN = 10;

const cocokKategoriBeasiswa = (nama: string, kategori: string): boolean => {
  const value = String(nama || '').toLowerCase();
  if (kategori === 'KIP Kuliah') return value.includes('kip') || value.includes('indonesia pintar');
  if (kategori === 'Van Deventer-Maas Indonesia') {
    return value.includes('vdmi') || value.includes('van deventer');
  }
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

const cocokkanPeriode = (
  itemPeriode: string | undefined,
  filterPeriode: string
): boolean => {
  if (filterPeriode === 'Semua periode') return true;
  if (!itemPeriode) return false;
  if (itemPeriode === filterPeriode) return true;

  // Mendukung kompatibilitas jika data lama masih menyimpan format tahun tunggal (misal '2026')
  const tahunAwal = filterPeriode.split('/')[0];
  return itemPeriode === tahunAwal || itemPeriode.startsWith(`${tahunAwal}/`);
};

const formatTanggalID = (value?: string): string => {
  if (!value) return '-';
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const isPengirimUkm = (pengirim: string): boolean => /^UKM(\b|[-_\s])/i.test(pengirim.trim());

const buatDaftarNomorHalaman = (
  totalHalaman: number,
  halamanAman: number
): (number | '...')[] => {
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
};

const badgeStatusBeasiswaClass = (status: string): string => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'penerima') return 'border-emerald-300/80 bg-emerald-50 text-emerald-800';
  if (s.includes('calon') || s.includes('menunggu') || s.includes('proses')) {
    return 'border-amber-300/80 bg-amber-50 text-amber-800';
  }
  if (s.includes('tolak') || s.includes('cabut') || s.includes('tidak aktif')) {
    return 'border-rose-300/80 bg-rose-50 text-rose-800';
  }
  return 'border-slate-300 bg-slate-100 text-slate-700';
};

const dotStatusBeasiswaClass = (status: string): string => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'penerima') return 'bg-emerald-600';
  if (s.includes('calon') || s.includes('menunggu') || s.includes('proses')) {
    return 'bg-amber-500';
  }
  if (s.includes('tolak') || s.includes('cabut') || s.includes('tidak aktif')) {
    return 'bg-rose-600';
  }
  return 'bg-slate-500';
};

const badgeOrganisasiClass = (pengirim: string): string =>
  isPengirimUkm(pengirim)
    ? 'border-[#0B1E36]/30 bg-[#0B1E36]/[0.06] text-[#0B1E36]'
    : 'border-slate-300 bg-slate-50 text-[#0B1E36]';

const filterLabelClass =
  'mb-1.5 block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500';

export const Rekapitulasi: React.FC = () => {
  const userPickedPeriodeRef = useRef(false);
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('biro'), []);
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);

  const [jenisRekap, setJenisRekap] = useState<JenisRekap>('beasiswa');
  const [periodeAktif, setPeriodeAktif] = useState(periodeAwal.aktif);
  const [kataKunci, setKataKunci] = useState('');
  const [halamanAktif, setHalamanAktif] = useState(1);

  const [semuaDokumen, setSemuaDokumen] = useState<DokumenItem[]>([]);
  const [daftarPenerima, setDaftarPenerima] = useState<ScholarshipRecipient[]>([]);
  const [daftarCalon, setDaftarCalon] = useState<ScholarshipApplicant[]>([]);
  const [isLoadingDokumen, setIsLoadingDokumen] = useState(true);
  const [isLoadingBeasiswa, setIsLoadingBeasiswa] = useState(true);
  const [isRefreshingDokumen, setIsRefreshingDokumen] = useState(false);
  const [isRefreshingBeasiswa, setIsRefreshingBeasiswa] = useState(false);
  const [errorDokumen, setErrorDokumen] = useState('');
  const [errorBeasiswa, setErrorBeasiswa] = useState('');

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('biro');
    setDaftarPeriodeMaster(daftar);
    setPeriodeAktif((prev) => {
      if (prev === 'Semua periode') return 'Semua periode';
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  const muatDokumen = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') {
      setIsLoadingDokumen(true);
    } else {
      setIsRefreshingDokumen(true);
    }
    setErrorDokumen('');

    try {
      setSemuaDokumen(await listActivityDocuments());
    } catch (error) {
      console.error('Gagal memuat rekap dokumen:', error);
      setErrorDokumen(
        error instanceof Error ? error.message : 'Gagal memuat data dokumen kegiatan.'
      );
    } finally {
      setIsLoadingDokumen(false);
      setIsRefreshingDokumen(false);
    }
  }, []);

  const muatBeasiswa = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') {
      setIsLoadingBeasiswa(true);
    } else {
      setIsRefreshingBeasiswa(true);
    }
    setErrorBeasiswa('');

    try {
      const [penerima, calon] = await Promise.all([
        listScholarshipRecipients(),
        listScholarshipApplicants(),
      ]);
      setDaftarPenerima(penerima);
      setDaftarCalon(calon);
    } catch (error) {
      console.error('Gagal memuat rekap beasiswa:', error);
      setErrorBeasiswa(
        error instanceof Error ? error.message : 'Gagal memuat data rekapitulasi beasiswa.'
      );
    } finally {
      setIsLoadingBeasiswa(false);
      setIsRefreshingBeasiswa(false);
    }
  }, []);

  useEffect(() => {
    void fetchPeriodeDariServer('biro')
      .then(() => terapkanPeriodeDariCache())
      .catch((err) => console.error('Gagal memuat periode rekapitulasi:', err));
    void muatDokumen('initial');
    void muatBeasiswa('initial');

    const handleRefreshDokumen = () => {
      void fetchPeriodeDariServer('biro')
        .then(() => terapkanPeriodeDariCache())
        .catch(() => {});
      void muatDokumen('refresh');
    };
    const handleRefreshBeasiswa = () => {
      void muatBeasiswa('refresh');
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);

    window.addEventListener('storage', handleRefreshDokumen);
    window.addEventListener('focus', handleRefreshDokumen);
    window.addEventListener('focus', handleRefreshBeasiswa);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, handleRefreshBeasiswa);

    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', handleRefreshDokumen);
      window.removeEventListener('focus', handleRefreshDokumen);
      window.removeEventListener('focus', handleRefreshBeasiswa);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, handleRefreshBeasiswa);
    };
  }, [muatDokumen, muatBeasiswa, terapkanPeriodeDariCache]);

  const handleMuatUlang = () => {
    void Promise.all([
      fetchPeriodeDariServer('biro')
        .then(() => terapkanPeriodeDariCache())
        .catch(() => {}),
      muatDokumen('refresh'),
      muatBeasiswa('refresh'),
    ]);
  };

  const gantiJenisRekap = (next: JenisRekap) => {
    setJenisRekap(next);
    setKataKunci('');
    setHalamanAktif(1);
  };

  const pilihanTahunAkademik = useMemo(() => {
    const dariDokumen = semuaDokumen.map((d) => d.tahunAkademik);
    const dariPenerima = daftarPenerima
      .map((p) => p.periode?.trim())
      .filter((t): t is string => Boolean(t && t.includes('/')));
    const dariCalon = daftarCalon
      .map((c) => c.periode?.trim())
      .filter((t): t is string => Boolean(t && t.includes('/')));

    const gabungan = gabungDanUrutkanTahunPeriode(daftarPeriodeMaster, [
      ...dariDokumen,
      ...dariPenerima,
      ...dariCalon,
    ]);

    return [...gabungan, 'Semua periode'];
  }, [daftarPeriodeMaster, semuaDokumen, daftarPenerima, daftarCalon]);

  // ================= REKAPITULASI ORMAWA =================
  const rekapOrmawa = useMemo(() => {
    const dokumenPeriode =
      periodeAktif === 'Semua periode'
        ? semuaDokumen
        : semuaDokumen.filter((d) => cocokkanPeriode(d.tahunAkademik, periodeAktif));

    const proposalList = dokumenPeriode.filter((d) => d.dokumen === 'Proposal');
    const laporanList = dokumenPeriode.filter((d) => d.dokumen === 'Laporan');

    const totalKegiatan = proposalList.length;
    const laporanTerkumpul = laporanList.length;
    const laporanDisetujui = laporanList.filter((l) => l.statusBiro === 'Disetujui').length;
    const menungguVerifikasi = laporanList.filter(
      (l) => l.statusBiro === 'Menunggu' || l.statusBiro === 'Revisi'
    ).length;

    const kegiatanPunyaLaporan = new Set(
      laporanList.map((l) => String(l.kegiatan || '').trim().toLowerCase())
    );

    const belumMengumpulkanList = proposalList.filter(
      (p) => !kegiatanPunyaLaporan.has(String(p.kegiatan || '').trim().toLowerCase())
    );

    const ukmDitemukan = Array.from(
      new Set(
        dokumenPeriode
          .map((d) => String(d.pengirim ?? '').trim())
          .filter((nama) => nama && isPengirimUkm(nama))
      )
    ).sort((a, b) => a.localeCompare(b));

    const daftarOrganisasi = ['MPM', 'BPM', 'BEM', ...ukmDitemukan];
    const perOrmawa = daftarOrganisasi.map((ormawa) => {
      const proposalOrg = proposalList.filter(
        (p) => String(p.pengirim ?? '').trim() === ormawa
      );
      const laporanOrg = laporanList.filter(
        (l) => String(l.pengirim ?? '').trim() === ormawa
      );
      const laporanDisetujuiOrg = laporanOrg.filter(
        (l) => l.statusBiro === 'Disetujui'
      ).length;
      const belumLaporOrg = proposalOrg.filter(
        (p) => !kegiatanPunyaLaporan.has(String(p.kegiatan || '').trim().toLowerCase())
      ).length;

      return {
        ormawa,
        proposal: proposalOrg.length,
        laporanTerkumpul: laporanOrg.length,
        laporanDisetujui: laporanDisetujuiOrg,
        belumLapor: belumLaporOrg,
      };
    });

    return {
      totalKegiatan,
      laporanTerkumpul,
      laporanDisetujui,
      belumDikumpulkan: belumMengumpulkanList.length,
      menungguVerifikasi,
      perOrmawa,
      belumMengumpulkanList,
    };
  }, [semuaDokumen, periodeAktif]);

  // ================= REKAPITULASI BEASISWA =================
  const rekapBeasiswa = useMemo(() => {
    const penerimaPeriode = daftarPenerima.filter((item) =>
      cocokkanPeriode(item.periode, periodeAktif)
    );

    const calonPeriode = daftarCalon.filter(
      (item) =>
        String(item.status || '').trim().toLowerCase() !== 'penerima' &&
        (item.periode ? cocokkanPeriode(item.periode, periodeAktif) : true)
    );

    const nimPenerimaUnik = new Set(penerimaPeriode.map((p) => p.nim));
    const penerimaAktifList = penerimaPeriode.filter((p) => p.status === 'Penerima');
    const nimAktifUnik = new Set(penerimaAktifList.map((p) => p.nim));

    const totalPenerima = nimPenerimaUnik.size;
    const totalAktif = nimAktifUnik.size;
    const totalCalon = calonPeriode.length;
    const totalPendaftar = totalCalon + totalPenerima;

    const kategoriUtama = [
      'KIP Kuliah',
      'Van Deventer-Maas Indonesia',
      'Program Bantuan Kebanksentralan',
    ];
    const perKategori = kategoriUtama.map((namaBeasiswa) => {
      const daftarKat = penerimaPeriode.filter((p) =>
        cocokKategoriBeasiswa(p.beasiswa, namaBeasiswa)
      );
      const jumlahAktif = daftarKat.filter((p) => p.status === 'Penerima').length;
      return {
        namaBeasiswa,
        jumlahAktif,
        jumlahTotal: daftarKat.length,
      };
    });

    return {
      totalPenerima,
      totalPendaftar,
      totalAktif,
      totalCalon,
      perKategori,
      penerimaPeriode,
    };
  }, [daftarPenerima, daftarCalon, periodeAktif]);

  const penerimaTampil = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return rekapBeasiswa.penerimaPeriode;
    return rekapBeasiswa.penerimaPeriode.filter(
      (mhs) =>
        String(mhs.nim ?? '').toLowerCase().includes(q) ||
        String(mhs.nama ?? '').toLowerCase().includes(q) ||
        String(mhs.prodi ?? '').toLowerCase().includes(q) ||
        String(mhs.beasiswa ?? '').toLowerCase().includes(q) ||
        String(mhs.status ?? '').toLowerCase().includes(q)
    );
  }, [rekapBeasiswa.penerimaPeriode, kataKunci]);

  const belumLaporTampil = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return rekapOrmawa.belumMengumpulkanList;
    return rekapOrmawa.belumMengumpulkanList.filter(
      (prop) =>
        String(prop.kegiatan ?? '').toLowerCase().includes(q) ||
        String(prop.pengirim ?? '').toLowerCase().includes(q)
    );
  }, [rekapOrmawa.belumMengumpulkanList, kataKunci]);

  useEffect(() => {
    setHalamanAktif(1);
  }, [jenisRekap, periodeAktif, kataKunci]);

  const jumlahDataTabelAktif =
    jenisRekap === 'beasiswa' ? penerimaTampil.length : belumLaporTampil.length;
  const totalHalaman = Math.max(1, Math.ceil(jumlahDataTabelAktif / ITEM_PER_HALAMAN));
  const halamanAman = Math.min(halamanAktif, totalHalaman);
  const indeksMulai = (halamanAman - 1) * ITEM_PER_HALAMAN;

  useEffect(() => {
    if (halamanAktif > totalHalaman) {
      setHalamanAktif(totalHalaman);
    }
  }, [halamanAktif, totalHalaman]);

  const penerimaHalamanIni = useMemo(
    () => penerimaTampil.slice(indeksMulai, indeksMulai + ITEM_PER_HALAMAN),
    [penerimaTampil, indeksMulai]
  );

  const belumLaporHalamanIni = useMemo(
    () => belumLaporTampil.slice(indeksMulai, indeksMulai + ITEM_PER_HALAMAN),
    [belumLaporTampil, indeksMulai]
  );

  const daftarNomorHalaman = useMemo(
    () => buatDaftarNomorHalaman(totalHalaman, halamanAman),
    [totalHalaman, halamanAman]
  );

  const labelPeriode =
    periodeAktif === 'Semua periode' ? 'Seluruh tahun akademik' : `TA ${periodeAktif}`;

  const kartuStatistikBeasiswa = [
    {
      label: 'Total Penerima',
      value: rekapBeasiswa.totalPenerima,
      keterangan: 'NIM unik tercatat',
      icon: GraduationCap,
    },
    {
      label: 'Total Pendaftar',
      value: rekapBeasiswa.totalPendaftar,
      keterangan: `${rekapBeasiswa.totalCalon} calon + ${rekapBeasiswa.totalPenerima} penerima`,
      icon: Users,
    },
    {
      label: 'Penerima Aktif',
      value: rekapBeasiswa.totalAktif,
      keterangan: 'Status: Penerima',
      icon: CheckCircle2,
    },
    {
      label: 'Calon Penerima',
      value: rekapBeasiswa.totalCalon,
      keterangan: 'Belum ditetapkan',
      icon: Clock,
    },
  ];

  const kartuStatistikOrmawa = [
    {
      label: 'Total Proposal',
      value: rekapOrmawa.totalKegiatan,
      keterangan: 'Kegiatan terdaftar',
      icon: FileText,
    },
    {
      label: 'Laporan Terkumpul',
      value: rekapOrmawa.laporanTerkumpul,
      keterangan: 'Berkas masuk',
      icon: FileCheck2,
    },
    {
      label: 'Disetujui Biro',
      value: rekapOrmawa.laporanDisetujui,
      keterangan: 'Berkas terverifikasi',
      icon: CheckCircle2,
    },
    {
      label: 'Belum Dikumpulkan',
      value: rekapOrmawa.belumDikumpulkan,
      keterangan: 'Kegiatan belum lapor',
      icon: AlertCircle,
    },
    {
      label: 'Menunggu / Revisi',
      value: rekapOrmawa.menungguVerifikasi,
      keterangan: 'Dalam pemeriksaan',
      icon: Clock,
    },
  ];

  // ================= UNDUH PDF LANGSUNG =================
  const handleUnduhPdf = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 40;
    const contentWidth = pageWidth - marginX * 2;

    const judul =
      jenisRekap === 'beasiswa'
        ? 'LAPORAN REKAPITULASI BEASISWA'
        : 'LAPORAN REKAPITULASI KEGIATAN ORMAWA';

    const tanggalCetak = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Kop Dokumen Resmi
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(27, 82, 153);
    doc.text('SI-BEO · SISTEM INFORMASI BEASISWA & ORMAWA', marginX, 40);

    doc.setFontSize(11);
    doc.setTextColor(11, 30, 54);
    doc.text('BIRO KEMAHASISWAAN', marginX, 55);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(1);
    doc.line(marginX, 64, pageWidth - marginX, 64);

    // Judul & Metadata Periode
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(judul, marginX, 86);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Tahun Akademik: ${periodeAktif}`, marginX, 102);
    doc.text(`Tanggal Cetak: ${tanggalCetak}`, pageWidth - marginX, 102, {
      align: 'right',
    });

    const getLastY = (fallback: number) => {
      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } })
        .lastAutoTable?.finalY;
      return finalY ? finalY + 20 : fallback;
    };

    const gambarSubjudul = (teks: string, y: number) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(teks, marginX, y);
      return y + 8;
    };

    if (jenisRekap === 'beasiswa') {
      let currentY = gambarSubjudul('1. Ringkasan Statistik Beasiswa', 124);

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Metrik', 'Jumlah']],
        body: [
          ['Total Penerima Beasiswa', `${rekapBeasiswa.totalPenerima} Mahasiswa`],
          ['Total Pendaftar', `${rekapBeasiswa.totalPendaftar} Mahasiswa`],
          ['Total Penerima Beasiswa Aktif', `${rekapBeasiswa.totalAktif} Mahasiswa`],
          ['Calon Penerima', `${rekapBeasiswa.totalCalon} Mahasiswa`],
        ],
        theme: 'grid',
        headStyles: {
          fillColor: [11, 30, 54],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 9,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [30, 41, 59],
          cellPadding: 7,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: contentWidth - 140, halign: 'left' },
          1: { cellWidth: 140, halign: 'right', fontStyle: 'bold' },
        },
      });

      currentY = gambarSubjudul('2. Penerima Aktif per Kategori Beasiswa', getLastY(235));

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Kategori Beasiswa', 'Penerima Aktif', 'Total Tercatat']],
        body: rekapBeasiswa.perKategori.map((k) => [
          k.namaBeasiswa,
          `${k.jumlahAktif} Mahasiswa`,
          `${k.jumlahTotal} Mahasiswa`,
        ]),
        theme: 'grid',
        headStyles: {
          fillColor: [27, 82, 153],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 9,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [30, 41, 59],
          cellPadding: 7,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: contentWidth - 200, halign: 'left' },
          1: { cellWidth: 100, halign: 'right', fontStyle: 'bold' },
          2: { cellWidth: 100, halign: 'right' },
        },
      });

      currentY = gambarSubjudul('3. Daftar Penerima Beasiswa', getLastY(345));

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['No', 'NIM', 'Nama Mahasiswa', 'Program Studi', 'Beasiswa', 'Status']],
        body:
          rekapBeasiswa.penerimaPeriode.length > 0
            ? rekapBeasiswa.penerimaPeriode.map((m, idx) => [
                String(idx + 1),
                m.nim,
                m.nama,
                m.prodi,
                m.beasiswa,
                m.status,
              ])
            : [
                [
                  {
                    content: `Belum ada data penerima beasiswa untuk tahun akademik ${periodeAktif}.`,
                    colSpan: 6,
                    styles: {
                      halign: 'center',
                      textColor: [100, 116, 139],
                      fontStyle: 'italic',
                      cellPadding: 14,
                    },
                  },
                ],
              ],
        theme: 'grid',
        headStyles: {
          fillColor: [27, 82, 153],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 8.5,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [30, 41, 59],
          cellPadding: 6.5,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 28, halign: 'center' },
          1: { cellWidth: 72, halign: 'left' },
          2: { cellWidth: 'auto', halign: 'left' },
          3: { cellWidth: 105, halign: 'left' },
          4: { cellWidth: 90, halign: 'left' },
          5: { cellWidth: 68, halign: 'center' },
        },
      });
    } else {
      let currentY = gambarSubjudul('1. Ringkasan Kegiatan & Laporan', 124);

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Metrik', 'Jumlah']],
        body: [
          ['Total Kegiatan (Proposal)', `${rekapOrmawa.totalKegiatan} Kegiatan`],
          ['Laporan Terkumpul', `${rekapOrmawa.laporanTerkumpul} Berkas`],
          ['Disetujui Biro', `${rekapOrmawa.laporanDisetujui} Berkas`],
          ['Belum Dikumpulkan', `${rekapOrmawa.belumDikumpulkan} Kegiatan`],
          ['Menunggu / Revisi', `${rekapOrmawa.menungguVerifikasi} Berkas`],
        ],
        theme: 'grid',
        headStyles: {
          fillColor: [11, 30, 54],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 9,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [30, 41, 59],
          cellPadding: 7,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: contentWidth - 140, halign: 'left' },
          1: { cellWidth: 140, halign: 'right', fontStyle: 'bold' },
        },
      });

      currentY = gambarSubjudul('2. Rekap Laporan per Organisasi', getLastY(255));

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Organisasi', 'Proposal', 'Laporan Terkumpul', 'Disetujui Biro', 'Belum Lapor']],
        body: rekapOrmawa.perOrmawa.map((r) => [
          r.ormawa,
          String(r.proposal),
          String(r.laporanTerkumpul),
          String(r.laporanDisetujui),
          String(r.belumLapor),
        ]),
        theme: 'grid',
        headStyles: {
          fillColor: [27, 82, 153],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 9,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [30, 41, 59],
          cellPadding: 7,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 'auto', halign: 'left', fontStyle: 'bold' },
          1: { cellWidth: 85, halign: 'center' },
          2: { cellWidth: 105, halign: 'center' },
          3: { cellWidth: 90, halign: 'center' },
          4: { cellWidth: 85, halign: 'center', fontStyle: 'bold' },
        },
      });

      currentY = gambarSubjudul(
        '3. Kegiatan yang Belum Mengumpulkan Laporan',
        getLastY(375)
      );

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['No', 'Nama Kegiatan', 'Organisasi', 'Tanggal Pelaksanaan', 'Status']],
        body:
          rekapOrmawa.belumMengumpulkanList.length > 0
            ? rekapOrmawa.belumMengumpulkanList.map((p, idx) => [
                String(idx + 1),
                p.kegiatan,
                p.pengirim,
                formatTanggalID(p.tanggalPelaksanaan),
                'Belum dikumpulkan',
              ])
            : [
                [
                  {
                    content:
                      'Semua kegiatan pada tahun akademik ini sudah mengumpulkan laporan atau belum ada data proposal.',
                    colSpan: 5,
                    styles: {
                      halign: 'center',
                      textColor: [100, 116, 139],
                      fontStyle: 'italic',
                      cellPadding: 14,
                    },
                  },
                ],
              ],
        theme: 'grid',
        headStyles: {
          fillColor: [27, 82, 153],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 8.5,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [30, 41, 59],
          cellPadding: 6.5,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 28, halign: 'center' },
          1: { cellWidth: 'auto', halign: 'left' },
          2: { cellWidth: 72, halign: 'center' },
          3: { cellWidth: 108, halign: 'center' },
          4: { cellWidth: 100, halign: 'center' },
        },
      });
    }

    // Footer & Nomor Halaman di setiap halaman
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i += 1) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('© 2026 SI-BEO · Biro Kemahasiswaan', marginX, pageHeight - 22);
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
        align: 'right',
      });
    }

    const periodeSlug = periodeAktif.replace(/[^a-zA-Z0-9_-]+/g, '-');
    doc.save(`rekapitulasi-${jenisRekap}-${periodeSlug}.pdf`);
  };

  const errorAktif = jenisRekap === 'beasiswa' ? errorBeasiswa : errorDokumen;
  const isLoadingAktif = jenisRekap === 'beasiswa' ? isLoadingBeasiswa : isLoadingDokumen;
  const isRefreshingAktif =
    jenisRekap === 'beasiswa' ? isRefreshingBeasiswa : isRefreshingDokumen;

  const renderFooterPagination = (totalData: number, labelSatuan: string) => (
    <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-xs text-slate-600 tabular-nums">
        Menampilkan{' '}
        <span className="font-bold text-[#0B1E36]">
          {indeksMulai + 1}–{Math.min(indeksMulai + ITEM_PER_HALAMAN, totalData)}
        </span>{' '}
        dari <span className="font-bold text-[#0B1E36]">{totalData}</span> {labelSatuan}
        <span className="text-slate-500"> · {labelPeriode}</span>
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
        .animate-fade-up {
          opacity: 0;
          animation: sibeoFadeUp 0.26s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="rekapitulasi" />

      {/* KONTEN UTAMA */}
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

            <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-300">
                  Kepala Biro · Rekapitulasi
                </p>
                <h1 className="text-xl sm:text-[26px] font-bold text-white tracking-[-0.02em] mt-1.5 leading-tight">
                  {jenisRekap === 'beasiswa'
                    ? 'Rekapitulasi Beasiswa'
                    : 'Rekapitulasi Kegiatan Ormawa'}
                </h1>
                <p className="text-xs sm:text-[13px] text-slate-300/90 mt-1 max-w-2xl leading-relaxed">
                  {jenisRekap === 'beasiswa'
                    ? 'Pantau perkembangan data penerima dan pendaftar beasiswa per tahun akademik.'
                    : 'Pantau kegiatan per tahun akademik dan kelengkapan laporan berdasarkan data dokumen.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start xl:self-auto">
                {/* Sakelar Jenis Rekapitulasi */}
                <div
                  role="tablist"
                  aria-label="Jenis Rekapitulasi"
                  className="inline-flex h-10 items-center rounded-[2px] border border-white/25 bg-white/10 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={jenisRekap === 'beasiswa'}
                    onClick={() => gantiJenisRekap('beasiswa')}
                    className={`h-full px-3.5 rounded-[2px] text-xs font-bold transition-all duration-150 cursor-pointer ${
                      jenisRekap === 'beasiswa'
                        ? 'bg-white text-[#0B1E36] shadow-[0_2px_6px_rgba(0,0,0,0.2)]'
                        : 'text-slate-200 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    Beasiswa
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={jenisRekap === 'ormawa'}
                    onClick={() => gantiJenisRekap('ormawa')}
                    className={`h-full px-3.5 rounded-[2px] text-xs font-bold transition-all duration-150 cursor-pointer ${
                      jenisRekap === 'ormawa'
                        ? 'bg-white text-[#0B1E36] shadow-[0_2px_6px_rgba(0,0,0,0.2)]'
                        : 'text-slate-200 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    Ormawa
                  </button>
                </div>

                {/* Filter Tahun Akademik */}
                <div className="relative">
                  <label htmlFor="filter-periode-rekap" className="sr-only">
                    Tahun Akademik
                  </label>
                  <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="filter-periode-rekap"
                    value={periodeAktif}
                    onChange={(event) => {
                      userPickedPeriodeRef.current = true;
                      setPeriodeAktif(event.target.value);
                    }}
                    className="h-10 min-w-[178px] appearance-none rounded-[2px] border border-white bg-white pl-10 pr-9 text-xs font-semibold text-[#0B1E36] outline-none transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] focus:ring-2 focus:ring-white/40 cursor-pointer tabular-nums"
                  >
                    {pilihanTahunAkademik.map((tahun) => (
                      <option key={tahun} value={tahun}>
                        {tahun === 'Semua periode' ? 'Semua Periode' : `TA ${tahun}`}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#0B1E36] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Tombol Unduh PDF */}
                <button
                  type="button"
                  onClick={handleUnduhPdf}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[2px] border border-white/30 bg-white/10 text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 shrink-0"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Unduh PDF</span>
                </button>

                {/* Tombol Muat Ulang */}
                <button
                  type="button"
                  onClick={handleMuatUlang}
                  disabled={isRefreshingAktif || isLoadingAktif}
                  className="w-10 h-10 rounded-[2px] border border-white/25 bg-white/10 text-white flex items-center justify-center cursor-pointer transition-all duration-150 hover:bg-white hover:text-[#0B1E36] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 shrink-0"
                  title="Muat ulang data"
                  aria-label="Muat ulang data"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshingAktif ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </header>

          {/* Error Banner */}
          {errorAktif && (
            <div
              role="alert"
              className="animate-fade-up mb-5 px-4 py-3 rounded-[2px] bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">{errorAktif}</span>
              </div>
              <button
                type="button"
                onClick={handleMuatUlang}
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-[2px] bg-white border border-rose-300 hover:bg-rose-600 hover:border-rose-600 hover:text-white text-xs font-semibold text-rose-700 cursor-pointer transition-colors"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* ================= REKAPITULASI BEASISWA ================= */}
          {jenisRekap === 'beasiswa' && (
            <div className="space-y-5 mb-8 shrink-0">
              {/* 4 Kartu Ringkasan Statistik */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {kartuStatistikBeasiswa.map((item, idx) => {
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
                            {isLoadingAktif ? '—' : item.value}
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

              {/* Panel Penerima Aktif per Kategori Beasiswa (Tanpa Persen / Progress Bar) */}
              <section
                style={{ animationDelay: '185ms' }}
                className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                      Penerima Aktif per Kategori Beasiswa
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Distribusi penerima aktif dibandingkan total mahasiswa tercatat per program.
                    </p>
                  </div>
                  <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums self-start sm:self-auto shrink-0">
                    {labelPeriode}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                  {rekapBeasiswa.perKategori.map((kat) => (
                    <div
                      key={kat.namaBeasiswa}
                      className="group px-5 sm:px-6 py-4 flex items-center justify-between gap-4 min-w-0 bg-white transition-colors duration-150 hover:bg-[#0B1E36]/[0.03]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-colors duration-150 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white">
                          <Award className="w-[18px] h-[18px]" />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="text-[13px] font-bold text-[#0B1E36] truncate"
                            title={kat.namaBeasiswa}
                          >
                            {kat.namaBeasiswa}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            Total tercatat: {isLoadingAktif ? '—' : kat.jumlahTotal} mahasiswa
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="text-[24px] font-bold text-[#0B1E36] leading-none block">
                          {isLoadingAktif ? '—' : kat.jumlahAktif}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mt-1 block">
                          aktif
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Panel Tabel Daftar Penerima Beasiswa */}
              <section
                style={{ animationDelay: '225ms' }}
                className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                      Daftar Penerima Beasiswa
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Seluruh data mahasiswa penerima beasiswa sesuai tahun akademik yang dipilih.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {kataKunci.trim() && (
                      <button
                        type="button"
                        onClick={() => setKataKunci('')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-300 bg-white text-[11px] font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-4px_rgba(11,30,54,0.28)]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Pencarian</span>
                      </button>
                    )}

                    <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums">
                      {penerimaTampil.length} Mahasiswa
                    </span>
                  </div>
                </div>

                {/* Strip Pencarian */}
                <div className="px-5 sm:px-6 py-4 bg-slate-50 border-y border-slate-200">
                  <div className="max-w-md">
                    <label htmlFor="cari-penerima-beasiswa" className={filterLabelClass}>
                      Cari Mahasiswa
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="cari-penerima-beasiswa"
                        type="text"
                        value={kataKunci}
                        onChange={(event) => setKataKunci(event.target.value)}
                        placeholder="NIM, nama, program studi, beasiswa, atau status..."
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
                </div>

                {isLoadingAktif ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="h-14 rounded-[2px] bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : penerimaTampil.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="w-12 h-12 rounded-[2px] bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center mx-auto mb-3.5">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-[#0B1E36]">
                      {kataKunci.trim()
                        ? 'Tidak ada mahasiswa yang sesuai pencarian'
                        : 'Belum ada data penerima beasiswa'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                      {kataKunci.trim()
                        ? 'Ubah kata kunci pencarian di atas untuk melihat seluruh data penerima.'
                        : `Data penerima beasiswa untuk tahun akademik ${periodeAktif} akan ditampilkan di sini.`}
                    </p>
                    {kataKunci.trim() && (
                      <button
                        type="button"
                        onClick={() => setKataKunci('')}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#0B1E36] hover:bg-[#173A68] text-white text-xs font-semibold cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_14px_-4px_rgba(11,30,54,0.3)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Tampilkan Semua Penerima</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="bg-slate-50/70 border-b border-slate-300 text-slate-500 font-bold uppercase text-[10px] tracking-[0.08em]">
                          <tr>
                            <th className="px-5 py-3.5 w-14 text-center">No</th>
                            <th className="px-5 py-3.5">NIM</th>
                            <th className="px-5 py-3.5">Nama Mahasiswa</th>
                            <th className="px-5 py-3.5">Program Studi</th>
                            <th className="px-5 py-3.5">Beasiswa</th>
                            <th className="px-6 py-3.5 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {penerimaHalamanIni.map((mhs, idx) => (
                            <tr
                              key={mhs.id}
                              className="bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.04] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                            >
                              <td className="px-5 py-3.5 text-center font-semibold text-slate-500 tabular-nums">
                                {indeksMulai + idx + 1}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-[11.5px] font-bold text-[#0B1E36] tabular-nums whitespace-nowrap">
                                {mhs.nim}
                              </td>
                              <td className="px-5 py-3.5 font-bold text-[13px] text-[#0B1E36]">
                                {mhs.nama}
                              </td>
                              <td className="px-5 py-3.5 text-slate-700 font-medium">
                                {mhs.prodi || '-'}
                              </td>
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                <span className="inline-flex items-center px-2.5 py-1 rounded-[2px] border border-slate-300 bg-slate-50 text-[10.5px] font-bold text-[#0B1E36]">
                                  {mhs.beasiswa}
                                </span>
                              </td>
                              <td className="px-6 py-3.5 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border text-[10.5px] font-bold tracking-[0.02em] ${badgeStatusBeasiswaClass(
                                    mhs.status
                                  )}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${dotStatusBeasiswaClass(
                                      mhs.status
                                    )}`}
                                    aria-hidden="true"
                                  />
                                  <span>{mhs.status}</span>
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {renderFooterPagination(penerimaTampil.length, 'mahasiswa')}
                  </>
                )}
              </section>
            </div>
          )}

          {/* ================= REKAPITULASI ORMAWA ================= */}
          {jenisRekap === 'ormawa' && (
            <div className="space-y-5 mb-8 shrink-0">
              {/* 5 Kartu Ringkasan Statistik */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {kartuStatistikOrmawa.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      style={{ animationDelay: `${45 + idx * 35}ms` }}
                      className="animate-fade-up group bg-white rounded-[2px] border border-slate-300 border-t-[3px] border-t-slate-300 p-4 shadow-[0_1px_2px_rgba(11,30,54,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#0B1E36] hover:border-t-[#0B1E36] hover:shadow-[0_14px_28px_-10px_rgba(11,30,54,0.24)] flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-slate-500 transition-colors duration-200 group-hover:text-[#0B1E36]">
                            {item.label}
                          </p>
                          <p className="text-[28px] leading-none font-bold text-[#0B1E36] tabular-nums tracking-[-0.025em] mt-2.5">
                            {isLoadingAktif ? '—' : item.value}
                          </p>
                        </div>
                        <div className="w-9 h-9 rounded-[2px] bg-slate-50 border border-slate-300 text-[#0B1E36] flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white group-hover:scale-105">
                          <Icon className="w-[17px] h-[17px]" />
                        </div>
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 mt-3.5 pt-2.5 border-t border-slate-200 truncate">
                        {item.keterangan}
                      </p>
                    </div>
                  );
                })}
              </section>

              {/* Tabel Rekap Laporan per Organisasi */}
              <section
                style={{ animationDelay: '215ms' }}
                className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                      Rekap Laporan per Organisasi
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ringkasan jumlah proposal dan status pelaporan setiap Ormawa dan UKM.
                    </p>
                  </div>
                  <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums self-start sm:self-auto shrink-0">
                    {labelPeriode}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-300 text-slate-500 font-bold uppercase text-[10px] tracking-[0.08em]">
                      <tr>
                        <th className="px-6 py-3.5">Organisasi</th>
                        <th className="px-5 py-3.5 text-center">Proposal</th>
                        <th className="px-5 py-3.5 text-center">Laporan Terkumpul</th>
                        <th className="px-5 py-3.5 text-center">Disetujui Biro</th>
                        <th className="px-6 py-3.5 text-center">Belum Lapor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {rekapOrmawa.perOrmawa.map((row) => (
                        <tr
                          key={row.ormawa}
                          className="bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.04] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                        >
                          <td className="px-6 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border text-[10.5px] font-bold tracking-[0.04em] ${badgeOrganisasiClass(
                                row.ormawa
                              )}`}
                            >
                              {row.ormawa}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-center font-bold text-[#0B1E36]">
                            {isLoadingAktif ? '—' : row.proposal}
                          </td>
                          <td className="px-5 py-3.5 text-center font-bold text-[#0B1E36]">
                            {isLoadingAktif ? '—' : row.laporanTerkumpul}
                          </td>
                          <td className="px-5 py-3.5 text-center font-bold text-emerald-700">
                            {isLoadingAktif ? '—' : row.laporanDisetujui}
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            {isLoadingAktif ? (
                              <span className="font-semibold text-slate-400">—</span>
                            ) : row.belumLapor > 0 ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] border border-rose-300/80 bg-rose-50 text-rose-800 text-[11px] font-bold">
                                {row.belumLapor}
                              </span>
                            ) : (
                              <span className="font-semibold text-slate-400">0</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Panel Tabel Kegiatan Belum Mengumpulkan Laporan */}
              <section
                style={{ animationDelay: '255ms' }}
                className="animate-fade-up bg-white rounded-[2px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.06)] overflow-hidden"
              >
                <div className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#0B1E36] tracking-[-0.015em]">
                      Kegiatan Belum Mengumpulkan Laporan
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Daftar kegiatan yang proposalnya sudah tercatat namun belum memiliki berkas laporan.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {kataKunci.trim() && (
                      <button
                        type="button"
                        onClick={() => setKataKunci('')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[2px] border border-slate-300 bg-white text-[11px] font-semibold text-[#0B1E36] cursor-pointer transition-all duration-150 hover:bg-[#0B1E36] hover:border-[#0B1E36] hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-4px_rgba(11,30,54,0.28)]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Pencarian</span>
                      </button>
                    )}

                    <span className="inline-flex items-center h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-bold text-[#0B1E36] tabular-nums">
                      {belumLaporTampil.length} Kegiatan
                    </span>
                  </div>
                </div>

                {/* Strip Pencarian */}
                <div className="px-5 sm:px-6 py-4 bg-slate-50 border-y border-slate-200">
                  <div className="max-w-md">
                    <label htmlFor="cari-belum-lapor" className={filterLabelClass}>
                      Cari Kegiatan
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="cari-belum-lapor"
                        type="text"
                        value={kataKunci}
                        onChange={(event) => setKataKunci(event.target.value)}
                        placeholder="Nama kegiatan atau organisasi..."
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
                </div>

                {isLoadingAktif ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="h-14 rounded-[2px] bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : belumLaporTampil.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="w-12 h-12 rounded-[2px] bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center mx-auto mb-3.5">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-[#0B1E36]">
                      {kataKunci.trim()
                        ? 'Tidak ada kegiatan yang sesuai pencarian'
                        : 'Tidak ada tunggakan laporan'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                      {kataKunci.trim()
                        ? 'Ubah kata kunci pencarian di atas untuk melihat seluruh kegiatan.'
                        : 'Semua kegiatan pada tahun akademik ini sudah mengumpulkan laporan atau belum ada data proposal.'}
                    </p>
                    {kataKunci.trim() && (
                      <button
                        type="button"
                        onClick={() => setKataKunci('')}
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
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="bg-slate-50/70 border-b border-slate-300 text-slate-500 font-bold uppercase text-[10px] tracking-[0.08em]">
                          <tr>
                            <th className="px-5 py-3.5 w-14 text-center">No</th>
                            <th className="px-5 py-3.5">Kegiatan</th>
                            <th className="px-5 py-3.5">Organisasi</th>
                            <th className="px-5 py-3.5">Tanggal Pelaksanaan</th>
                            <th className="px-6 py-3.5 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {belumLaporHalamanIni.map((prop, idx) => {
                            const pengirimTeks = String(prop.pengirim ?? '').trim();
                            return (
                              <tr
                                key={prop.id}
                                className="bg-white transition-all duration-150 hover:bg-[#0B1E36]/[0.04] hover:shadow-[inset_3px_0_0_0_#0B1E36]"
                              >
                                <td className="px-5 py-3.5 text-center font-semibold text-slate-500 tabular-nums">
                                  {indeksMulai + idx + 1}
                                </td>
                                <td
                                  className="px-5 py-3.5 font-bold text-[13px] text-[#0B1E36] max-w-[380px] truncate"
                                  title={prop.kegiatan}
                                >
                                  {prop.kegiatan}
                                </td>
                                <td className="px-5 py-3.5 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border text-[10.5px] font-bold tracking-[0.04em] ${badgeOrganisasiClass(
                                      pengirimTeks
                                    )}`}
                                  >
                                    {pengirimTeks}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                                  {formatTanggalID(prop.tanggalPelaksanaan)}
                                </td>
                                <td className="px-6 py-3.5 text-center whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border border-rose-300/80 bg-rose-50 text-rose-800 text-[10.5px] font-bold tracking-[0.02em]">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-rose-600"
                                      aria-hidden="true"
                                    />
                                    <span>Belum dikumpulkan</span>
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {renderFooterPagination(belumLaporTampil.length, 'kegiatan')}
                  </>
                )}
              </section>
            </div>
          )}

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
    </div>
  );
};

export default Rekapitulasi;