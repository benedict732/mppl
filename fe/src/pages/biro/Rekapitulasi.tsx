import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ChevronDown,
  FileDown,
  GraduationCap,
  Users,
  UserCheck,
  CalendarDays,
  FileCheck2,
  FileClock,
  Clock,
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

type JenisRekap = 'ormawa' | 'beasiswa';

const buatPeriodeDasarTahunAkademik = (sekarang: Date = new Date()): string[] => {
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

const cocokKategoriBeasiswa = (nama: string, kategori: string): boolean => {
  const value = String(nama || '').toLowerCase();
  if (kategori === 'KIP Kuliah') return value.includes('kip') || value.includes('indonesia pintar');
  if (kategori === 'Van Deventer-Maas Indonesia') return value.includes('vdmi') || value.includes('van deventer');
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

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

export const Rekapitulasi: React.FC = () => {
  const [jenisRekap, setJenisRekap] = useState<JenisRekap>('beasiswa');
  const [periodeAktif, setPeriodeAktif] = useState('2026/2027');

  const [semuaDokumen, setSemuDokumen] = useState<DokumenItem[]>([]);
  const [daftarPenerima, setDaftarPenerima] = useState<ScholarshipRecipient[]>([]);
  const [daftarCalon, setDaftarCalon] = useState<ScholarshipApplicant[]>([]);

  useEffect(() => {
    const muatDokumen = async () => { try { setSemuDokumen(await listActivityDocuments()); } catch (error) { console.error('Gagal memuat rekap dokumen:', error); } };
    const muatBeasiswa = async () => {
      try {
        const [penerima, calon] = await Promise.all([
          listScholarshipRecipients(),
          listScholarshipApplicants(),
        ]);
        setDaftarPenerima(penerima);
        setDaftarCalon(calon);
      } catch (error) {
        console.error('Gagal memuat rekap beasiswa:', error);
      }
    };

    void muatDokumen();
    void muatBeasiswa();

    window.addEventListener('storage', muatDokumen);
    window.addEventListener('focus', muatDokumen);
    window.addEventListener('focus', muatBeasiswa);
    window.addEventListener(EVENT_SCHOLARSHIP_UPDATED, muatBeasiswa);

    return () => {
      window.removeEventListener('storage', muatDokumen);
      window.removeEventListener('focus', muatDokumen);
      window.removeEventListener('focus', muatBeasiswa);
      window.removeEventListener(EVENT_SCHOLARSHIP_UPDATED, muatBeasiswa);
    };
  }, []);

  const pilihanTahunAkademik = useMemo(() => {
    const periodeDasar = buatPeriodeDasarTahunAkademik();
    const dariDokumen = semuaDokumen
      .map((d) => d.tahunAkademik?.trim())
      .filter((t): t is string => Boolean(t));
    const dariPenerima = daftarPenerima
      .map((p) => p.periode?.trim())
      .filter((t): t is string => Boolean(t && t.includes('/')));
    const dariCalon = daftarCalon
      .map((c) => c.periode?.trim())
      .filter((t): t is string => Boolean(t && t.includes('/')));

    const gabungan = Array.from(
      new Set([
        ...periodeDasar,
        ...dariDokumen,
        ...dariPenerima,
        ...dariCalon,
      ])
    ).sort((a, b) => b.localeCompare(a));

    return [...gabungan, 'Semua periode'];
  }, [semuaDokumen, daftarPenerima, daftarCalon]);

  // ================= REKAPITULASI ORMAWA =================
  const rekapOrmawa = useMemo(() => {
    const dokumenPeriode =
      periodeAktif === 'Semua periode'
        ? semuaDokumen
        : semuaDokumen.filter((d) =>
            cocokkanPeriode(d.tahunAkademik, periodeAktif)
          );

    const proposalList = dokumenPeriode.filter((d) => d.dokumen === 'Proposal');
    const laporanList = dokumenPeriode.filter((d) => d.dokumen === 'Laporan');

    const totalKegiatan = proposalList.length;
    const laporanTerkumpul = laporanList.length;
    const laporanDisetujui = laporanList.filter(
      (l) => l.statusBiro === 'Disetujui'
    ).length;
    const menungguVerifikasi = laporanList.filter(
      (l) => l.statusBiro === 'Menunggu' || l.statusBiro === 'Revisi'
    ).length;

    const kegiatanPunyaLaporan = new Set(
      laporanList.map((l) => l.kegiatan.trim().toLowerCase())
    );

    const belumMengumpulkanList = proposalList.filter(
      (p) => !kegiatanPunyaLaporan.has(p.kegiatan.trim().toLowerCase())
    );

    const daftarOrmawa: Array<'MPM' | 'BPM' | 'BEM'> = ['MPM', 'BPM', 'BEM'];
    const perOrmawa = daftarOrmawa.map((ormawa) => {
      const totalKegOrmawa = proposalList.filter(
        (p) => p.pengirim === ormawa
      ).length;
      const terkumpulOrmawa = laporanList.filter(
        (l) => l.pengirim === ormawa
      ).length;
      const persen =
        totalKegOrmawa > 0
          ? Math.min(100, Math.round((terkumpulOrmawa / totalKegOrmawa) * 100))
          : 0;

      return {
        ormawa,
        terkumpul: terkumpulOrmawa,
        total: totalKegOrmawa,
        persen,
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

    const calonPeriode = daftarCalon.filter((item) =>
      item.periode ? cocokkanPeriode(item.periode, periodeAktif) : true
    );

    const nimPenerimaUnik = new Set(penerimaPeriode.map((p) => p.nim));
    const penerimaAktifList = penerimaPeriode.filter(
      (p) => p.status === 'Penerima'
    );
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
      const jumlah = penerimaPeriode.filter(
        (p) => cocokKategoriBeasiswa(p.beasiswa, namaBeasiswa) && p.status === 'Penerima'
      ).length;
      return {
        namaBeasiswa,
        jumlah,
      };
    });

    const maxKategori = Math.max(1, ...perKategori.map((k) => k.jumlah));

    return {
      totalPenerima,
      totalPendaftar,
      totalAktif,
      totalCalon,
      perKategori: perKategori.map((k) => ({
        ...k,
        persen: Math.min(100, Math.round((k.jumlah / maxKategori) * 100)),
      })),
      penerimaPeriode,
    };
  }, [daftarPenerima, daftarCalon, periodeAktif]);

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
          [
            'Total Penerima Beasiswa',
            `${rekapBeasiswa.totalPenerima} Mahasiswa`,
          ],
          ['Total Pendaftar', `${rekapBeasiswa.totalPendaftar} Mahasiswa`],
          [
            'Total Penerima Beasiswa Aktif',
            `${rekapBeasiswa.totalAktif} Mahasiswa`,
          ],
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

      currentY = gambarSubjudul(
        '2. Penerima Aktif per Kategori Beasiswa',
        getLastY(220)
      );

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Kategori Beasiswa', 'Penerima Aktif']],
        body: rekapBeasiswa.perKategori.map((k) => [
          k.namaBeasiswa,
          `${k.jumlah} Mahasiswa`,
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
          0: { cellWidth: contentWidth - 140, halign: 'left' },
          1: { cellWidth: 140, halign: 'right', fontStyle: 'bold' },
        },
      });

      currentY = gambarSubjudul(
        '3. Daftar Penerima Beasiswa',
        getLastY(330)
      );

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

      currentY = gambarSubjudul(
        '2. Kelengkapan Laporan per Ormawa',
        getLastY(240)
      );

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['Ormawa', 'Laporan Terkumpul', 'Total Proposal', 'Persentase']],
        body: rekapOrmawa.perOrmawa.map((r) => [
          r.ormawa,
          String(r.terkumpul),
          String(r.total),
          `${r.persen}%`,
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
          1: { cellWidth: 110, halign: 'center' },
          2: { cellWidth: 100, halign: 'center' },
          3: { cellWidth: 85, halign: 'right', fontStyle: 'bold' },
        },
      });

      currentY = gambarSubjudul(
        '3. Kegiatan yang Belum Mengumpulkan Laporan',
        getLastY(360)
      );

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        head: [['No', 'Nama Kegiatan', 'Ormawa', 'Tanggal Pelaksanaan', 'Status']],
        body:
          rekapOrmawa.belumMengumpulkanList.length > 0
            ? rekapOrmawa.belumMengumpulkanList.map((p, idx) => [
                String(idx + 1),
                p.kegiatan,
                p.pengirim,
                p.tanggalPelaksanaan || '-',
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
          2: { cellWidth: 65, halign: 'center' },
          3: { cellWidth: 110, halign: 'center' },
          4: { cellWidth: 105, halign: 'center' },
        },
      });
    }

    // Footer & Nomor Halaman di setiap halaman
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        '© 2026 SI-BEO · Biro Kemahasiswaan',
        marginX,
        pageHeight - 22
      );
      doc.text(
        `Halaman ${i} dari ${totalPages}`,
        pageWidth - marginX,
        pageHeight - 22,
        { align: 'right' }
      );
    }

    const periodeSlug = periodeAktif.replace(/[^a-zA-Z0-9_-]+/g, '-');
    doc.save(`rekapitulasi-${jenisRekap}-${periodeSlug}.pdf`);
  };

  const kpiBeasiswa = [
    {
      label: 'Total penerima beasiswa',
      value: rekapBeasiswa.totalPenerima,
      sublabel: 'Mahasiswa (NIM unik)',
      icon: <GraduationCap className="w-5 h-5" />,
    },
    {
      label: 'Total pendaftar',
      value: rekapBeasiswa.totalPendaftar,
      sublabel: `Calon (${rekapBeasiswa.totalCalon}) + Penerima (${rekapBeasiswa.totalPenerima})`,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: 'Total penerima beasiswa aktif',
      value: rekapBeasiswa.totalAktif,
      sublabel: 'Status: Penerima',
      icon: <UserCheck className="w-5 h-5" />,
    },
  ];

  const kpiOrmawa = [
    {
      label: 'Total kegiatan (Proposal)',
      value: rekapOrmawa.totalKegiatan,
      icon: <CalendarDays className="w-4 h-4" />,
    },
    {
      label: 'Laporan terkumpul',
      value: rekapOrmawa.laporanTerkumpul,
      icon: <FileCheck2 className="w-4 h-4" />,
    },
    {
      label: 'Belum dikumpulkan',
      value: rekapOrmawa.belumDikumpulkan,
      icon: <FileClock className="w-4 h-4" />,
    },
    {
      label: 'Menunggu / Revisi',
      value: rekapOrmawa.menungguVerifikasi,
      icon: <Clock className="w-4 h-4" />,
    },
  ];

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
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

      {/* ================= SIDEBAR KIRI ================= */}
      <SidebarBiro currentMenu="rekapitulasi" />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Jenis Rekap */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              KEPALA BIRO / REKAPITULASI
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              {jenisRekap === 'beasiswa'
                ? 'Rekapitulasi Beasiswa'
                : 'Rekapitulasi Kegiatan Ormawa'}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {jenisRekap === 'beasiswa'
                ? 'Pantau perkembangan data penerima dan pendaftar beasiswa per tahun akademik.'
                : 'Pantau kegiatan per tahun akademik dan kelengkapan laporan berdasarkan data dokumen.'}
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white px-3.5 py-2 border border-gray-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] shrink-0">
            <span className="text-xs font-bold text-gray-500 leading-none shrink-0">
              Jenis Rekap:
            </span>
            <div className="relative inline-flex items-center">
              <select
                value={jenisRekap}
                onChange={(e) => setJenisRekap(e.target.value as JenisRekap)}
                className="appearance-none bg-transparent py-1 pr-6 text-xs font-bold leading-none text-[#1B5299] outline-none cursor-pointer"
              >
                <option value="beasiswa">Rekapitulasi Beasiswa</option>
                <option value="ormawa">Rekapitulasi Ormawa</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#1B5299] absolute right-0.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Filter Tahun Akademik & Tombol Unduh PDF */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6 shrink-0"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-[220px]">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Tahun Akademik
              </label>
              <div className="relative">
                <select
                  value={periodeAktif}
                  onChange={(e) => setPeriodeAktif(e.target.value)}
                  className={selectFieldClass}
                >
                  {pilihanTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleUnduhPdf}
              className="px-4 py-2.5 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <FileDown className="w-4 h-4" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>

        {/* ================= REKAPITULASI BEASISWA ================= */}
        {jenisRekap === 'beasiswa' && (
          <div className="space-y-6 mb-24 shrink-0">
            {/* 3 KPI Utama (Seragam dengan Dashboard) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {kpiBeasiswa.map((item, idx) => (
                <div
                  key={item.label}
                  style={{ animationDelay: `${140 + idx * 70}ms` }}
                  className="animate-card-enter bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-gray-500 font-semibold">
                      {item.label}
                    </p>
                    <p className="text-3xl font-extrabold mt-2 text-gray-900">
                      {item.value}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1.5">
                      {item.sublabel}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{ animationDelay: '340ms' }}
              className="animate-card-enter grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm">
                <h2 className="text-sm font-bold text-gray-900 mb-0.5">
                  Penerima Aktif per Kategori Beasiswa
                </h2>
                <p className="text-[11px] text-gray-400 mb-6">
                  Berdasarkan data penerima aktif pada tahun akademik {periodeAktif}
                </p>
                <div className="space-y-5 text-xs">
                  {rekapBeasiswa.perKategori.map((kat) => (
                    <div key={kat.namaBeasiswa}>
                      <div className="flex justify-between font-semibold mb-1.5">
                        <span className="text-gray-800">
                          {kat.namaBeasiswa}
                        </span>
                        <span className="text-gray-600 font-bold">
                          {kat.jumlah} Mahasiswa
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B5299] rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${kat.persen}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-3">
                <div className="mb-3">
                  <h2 className="text-sm font-bold text-gray-900">
                    Ringkasan Data
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Ikhtisar angka periode {periodeAktif}
                  </p>
                </div>
                <div className="p-4 bg-[#0B1E36] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold text-blue-100">Total penerima</span>
                  <span className="text-xl font-extrabold">
                    {rekapBeasiswa.totalPenerima}
                  </span>
                </div>
                <div className="p-4 bg-[#1B5299] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold text-blue-100">Total pendaftar</span>
                  <span className="text-xl font-extrabold">
                    {rekapBeasiswa.totalPendaftar}
                  </span>
                </div>
                <div className="p-4 bg-slate-100 border border-slate-200 text-gray-900 rounded-xl flex justify-between items-center">
                  <span className="text-xs font-semibold text-gray-700">Penerima aktif</span>
                  <span className="text-xl font-extrabold text-[#1B5299]">
                    {rekapBeasiswa.totalAktif}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{ animationDelay: '420ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Daftar Penerima Beasiswa ({periodeAktif})
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Rekapitulasi mahasiswa penerima beasiswa pada periode terpilih
                  </p>
                </div>
                <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
                  Total Data: <span className="text-[#1B5299]">{rekapBeasiswa.penerimaPeriode.length} Mahasiswa</span>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3.5 rounded-l-xl">NIM</th>
                      <th className="p-3.5">NAMA</th>
                      <th className="p-3.5">BEASISWA</th>
                      <th className="p-3.5 text-center rounded-r-xl">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rekapBeasiswa.penerimaPeriode.length > 0 ? (
                      rekapBeasiswa.penerimaPeriode.map((mhs) => (
                        <tr key={mhs.id}>
                          <td className="p-3.5 font-mono text-gray-600 font-semibold">
                            {mhs.nim}
                          </td>
                          <td className="p-3.5 font-bold text-gray-900">
                            {mhs.nama}
                          </td>
                          <td className="p-3.5">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                              {mhs.beasiswa}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-semibold">
                              {mhs.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-10 text-center">
                          <p className="text-xs font-semibold text-gray-500">
                            Belum ada data penerima beasiswa
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Data penerima beasiswa untuk tahun akademik {periodeAktif} akan ditampilkan di sini.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= REKAPITULASI ORMAWA ================= */}
        {jenisRekap === 'ormawa' && (
          <div className="space-y-6 mb-24 shrink-0">
            {/* 4 KPI Administrasi (Seragam dengan Dashboard) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {kpiOrmawa.map((item, idx) => (
                <div
                  key={item.label}
                  style={{ animationDelay: `${140 + idx * 65}ms` }}
                  className="animate-card-enter bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-[11px] text-gray-500 font-semibold">
                      {item.label}
                    </p>
                    <p className="text-2xl font-extrabold mt-1.5 text-gray-900">
                      {item.value}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl border border-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{ animationDelay: '380ms' }}
              className="animate-card-enter grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm">
                <h2 className="text-sm font-bold text-gray-900 mb-0.5">
                  Kelengkapan laporan per ormawa
                </h2>
                <p className="text-[11px] text-gray-400 mb-6">
                  Jumlah laporan terkumpul dibanding jumlah proposal
                </p>
                <div className="space-y-5 text-xs">
                  {rekapOrmawa.perOrmawa.map((row) => (
                    <div key={row.ormawa}>
                      <div className="flex justify-between font-semibold mb-1.5">
                        <span className="text-gray-800">{row.ormawa}</span>
                        <span className="text-gray-600 font-bold">
                          {row.terkumpul}/{row.total}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B5299] rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${row.persen}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-3">
                <div className="mb-3">
                  <h2 className="text-sm font-bold text-gray-900">
                    Ringkasan Laporan
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Status laporan kegiatan Ormawa
                  </p>
                </div>
                <div className="p-4 bg-[#0B1E36] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold text-blue-100">Disetujui Biro</span>
                  <span className="text-xl font-extrabold">
                    {rekapOrmawa.laporanDisetujui}
                  </span>
                </div>
                <div className="p-4 bg-[#1B5299] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold text-blue-100">
                    Belum dikumpulkan
                  </span>
                  <span className="text-xl font-extrabold">
                    {rekapOrmawa.belumDikumpulkan}
                  </span>
                </div>
                <div className="p-4 bg-slate-100 border border-slate-200 text-gray-900 rounded-xl flex justify-between items-center">
                  <span className="text-xs font-semibold text-gray-700">
                    Menunggu / Revisi
                  </span>
                  <span className="text-xl font-extrabold text-[#1B5299]">
                    {rekapOrmawa.menungguVerifikasi}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{ animationDelay: '460ms' }}
              className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Kegiatan yang belum mengumpulkan laporan
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Daftar proposal yang belum memiliki berkas laporan kegiatan
                  </p>
                </div>
                <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
                  Total Belum Lapor: <span className="text-[#1B5299]">{rekapOrmawa.belumMengumpulkanList.length} Kegiatan</span>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3.5 rounded-l-xl">KEGIATAN</th>
                      <th className="p-3.5">ORMAWA</th>
                      <th className="p-3.5">TANGGAL PELAKSANAAN</th>
                      <th className="p-3.5 text-center rounded-r-xl">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rekapOrmawa.belumMengumpulkanList.length > 0 ? (
                      rekapOrmawa.belumMengumpulkanList.map((prop) => (
                        <tr key={prop.id}>
                          <td className="p-3.5 font-bold text-gray-900">
                            {prop.kegiatan}
                          </td>
                          <td className="p-3.5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                              {prop.pengirim}
                            </span>
                          </td>
                          <td className="p-3.5 text-gray-600 font-medium">
                            {prop.tanggalPelaksanaan || '-'}
                          </td>
                          <td className="p-3.5 text-center">
                            <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-[10px] font-semibold">
                              Belum dikumpulkan
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-10 text-center">
                          <p className="text-xs font-semibold text-gray-500">
                            Tidak ada tunggakan laporan
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Semua kegiatan pada tahun akademik ini sudah mengumpulkan laporan atau belum ada data proposal.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= FOOTER BAWAH ================= */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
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
  );
};

export default Rekapitulasi;