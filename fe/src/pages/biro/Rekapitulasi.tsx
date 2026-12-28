import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ChevronDown, FileDown, Search } from 'lucide-react';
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

const badgeStatusBeasiswaClass = (status: string): string => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'penerima') return 'bg-emerald-50 border-emerald-200 text-emerald-800';
  if (s.includes('calon') || s.includes('menunggu') || s.includes('proses')) {
    return 'bg-amber-50 border-amber-200 text-amber-800';
  }
  if (s.includes('tolak') || s.includes('cabut') || s.includes('tidak aktif')) {
    return 'bg-rose-50 border-rose-200 text-rose-800';
  }
  return 'bg-slate-100 border-slate-300 text-slate-700';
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
    ? 'bg-[#0B1E36]/[0.05] border-[#0B1E36]/20 text-[#0B1E36]'
    : 'bg-slate-50 border-slate-300 text-slate-700';

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.04)]';

const selectFieldClass =
  'appearance-none rounded-md border border-slate-300 bg-white pl-2.5 pr-7 py-1.5 text-xs font-medium text-slate-800 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';

export const Rekapitulasi: React.FC = () => {
  const [jenisRekap, setJenisRekap] = useState<JenisRekap>('beasiswa');
  const [periodeAktif, setPeriodeAktif] = useState('2026/2027');
  const [kataKunci, setKataKunci] = useState('');

  const [semuaDokumen, setSemuaDokumen] = useState<DokumenItem[]>([]);
  const [daftarPenerima, setDaftarPenerima] = useState<ScholarshipRecipient[]>([]);
  const [daftarCalon, setDaftarCalon] = useState<ScholarshipApplicant[]>([]);
  const [isLoadingDokumen, setIsLoadingDokumen] = useState(true);
  const [isLoadingBeasiswa, setIsLoadingBeasiswa] = useState(true);
  const [errorDokumen, setErrorDokumen] = useState('');
  const [errorBeasiswa, setErrorBeasiswa] = useState('');

  useEffect(() => {
    const muatDokumen = async () => {
      try {
        setErrorDokumen('');
        setSemuaDokumen(await listActivityDocuments());
      } catch (error) {
        console.error('Gagal memuat rekap dokumen:', error);
        setErrorDokumen(
          error instanceof Error ? error.message : 'Gagal memuat data dokumen kegiatan.'
        );
      } finally {
        setIsLoadingDokumen(false);
      }
    };

    const muatBeasiswa = async () => {
      try {
        setErrorBeasiswa('');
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

  const gantiJenisRekap = (next: JenisRekap) => {
    setJenisRekap(next);
    setKataKunci('');
  };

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
      new Set([...periodeDasar, ...dariDokumen, ...dariPenerima, ...dariCalon])
    ).sort((a, b) => b.localeCompare(a));

    return [...gabungan, 'Semua periode'];
  }, [semuaDokumen, daftarPenerima, daftarCalon]);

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
      <SidebarBiro currentMenu="rekapitulasi" />

      {/* KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto px-5 py-4 lg:px-7 lg:py-5 flex flex-col">
        {/* Header Terpadu + Sakelar Jenis + Filter Tahun + Unduh PDF */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-3.5 mb-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-10 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-slate-400 tracking-[0.04em]">
                KEPALA BIRO / REKAPITULASI
              </p>
              <h1 className="text-lg sm:text-[20px] font-bold text-slate-900 tracking-[-0.02em] leading-tight mt-0.5">
                {jenisRekap === 'beasiswa'
                  ? 'Rekapitulasi Beasiswa'
                  : 'Rekapitulasi Kegiatan Ormawa'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {jenisRekap === 'beasiswa'
                  ? 'Pantau perkembangan data penerima dan pendaftar beasiswa per tahun akademik.'
                  : 'Pantau kegiatan per tahun akademik dan kelengkapan laporan berdasarkan data dokumen.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t lg:border-t-0 border-slate-200 pt-2.5 lg:pt-0 shrink-0">
            <div
              role="tablist"
              aria-label="Jenis Rekapitulasi"
              className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={jenisRekap === 'beasiswa'}
                onClick={() => gantiJenisRekap('beasiswa')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  jenisRekap === 'beasiswa'
                    ? 'bg-[#0B1E36] text-white shadow-[0_1px_1px_rgba(11,30,54,0.18)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Beasiswa
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={jenisRekap === 'ormawa'}
                onClick={() => gantiJenisRekap('ormawa')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  jenisRekap === 'ormawa'
                    ? 'bg-[#0B1E36] text-white shadow-[0_1px_1px_rgba(11,30,54,0.18)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ormawa
              </button>
            </div>

            <div className="relative">
              <select
                aria-label="Filter Tahun Akademik"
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
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={handleUnduhPdf}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </header>

        {errorAktif && (
          <div className="mb-3.5 px-3.5 py-2.5 rounded-md border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50/80 text-xs font-medium text-rose-800 shrink-0">
            {errorAktif}
          </div>
        )}

        {/* ================= REKAPITULASI BEASISWA ================= */}
        {jenisRekap === 'beasiswa' && (
          <div className="space-y-3.5 mb-6 shrink-0">
            {/* Strip Metrik Satu Baris */}
            <div
              style={{ animationDelay: '50ms' }}
              className={`animate-card-enter ${cardClass} grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-slate-200 tabular-nums`}
            >
              <div className="px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                  Total Penerima
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-bold text-slate-900">
                    {rekapBeasiswa.totalPenerima}
                  </span>
                  <span className="text-[11px] text-slate-500">NIM unik</span>
                </div>
              </div>

              <div className="px-4 py-3 border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                  Total Pendaftar
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-bold text-slate-900">
                    {rekapBeasiswa.totalPendaftar}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {rekapBeasiswa.totalCalon} calon + {rekapBeasiswa.totalPenerima} penerima
                  </span>
                </div>
              </div>

              <div className="px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-emerald-700/85">
                  Penerima Aktif
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-bold text-emerald-700">
                    {rekapBeasiswa.totalAktif}
                  </span>
                  <span className="text-[11px] text-slate-500">Status: Penerima</span>
                </div>
              </div>

              <div className="px-4 py-3 border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-amber-700/85">
                  Calon Penerima
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-bold text-amber-700">
                    {rekapBeasiswa.totalCalon}
                  </span>
                  <span className="text-[11px] text-slate-500">Belum ditetapkan</span>
                </div>
              </div>
            </div>

            {/* Jumlah Penerima per Kategori (Tanpa Persen / Progress Bar) */}
            <section
              style={{ animationDelay: '90ms' }}
              className={`animate-card-enter ${cardClass} overflow-hidden`}
            >
              <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-900">
                  Penerima Aktif per Kategori Beasiswa
                </h2>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  Periode {periodeAktif}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                {rekapBeasiswa.perKategori.map((kat) => (
                  <div
                    key={kat.namaBeasiswa}
                    className="px-4 py-3 flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="min-w-0">
                      <p
                        className="text-xs font-semibold text-slate-800 truncate"
                        title={kat.namaBeasiswa}
                      >
                        {kat.namaBeasiswa}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        Total tercatat: {kat.jumlahTotal} mahasiswa
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-lg font-bold text-slate-900 leading-none block">
                        {kat.jumlahAktif}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400">aktif</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Tabel Daftar Penerima Beasiswa (Lebar Penuh) */}
            <section
              style={{ animationDelay: '130ms' }}
              className={`animate-card-enter ${cardClass} overflow-hidden`}
            >
              <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="text-xs font-bold text-slate-900">
                    Daftar Penerima Beasiswa
                  </h2>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {penerimaTampil.length} dari {rekapBeasiswa.penerimaPeriode.length} mahasiswa ·{' '}
                    {periodeAktif}
                  </span>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={kataKunci}
                    onChange={(e) => setKataKunci(e.target.value)}
                    placeholder="Cari NIM, nama, prodi, beasiswa..."
                    className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-[0.05em] border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4 w-10 text-center">No</th>
                      <th className="py-2 px-4">NIM</th>
                      <th className="py-2 px-4">Nama Mahasiswa</th>
                      <th className="py-2 px-4">Program Studi</th>
                      <th className="py-2 px-4">Beasiswa</th>
                      <th className="py-2 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {isLoadingAktif ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                          Memuat data penerima beasiswa...
                        </td>
                      </tr>
                    ) : penerimaTampil.length > 0 ? (
                      penerimaTampil.map((mhs, idx) => (
                        <tr key={mhs.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-4 text-center text-slate-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11.5px] font-semibold text-slate-600 tabular-nums">
                            {mhs.nim}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-900">
                            {mhs.nama}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{mhs.prodi || '-'}</td>
                          <td className="py-2.5 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded border border-slate-300 bg-slate-50 text-[10.5px] font-semibold text-slate-700">
                              {mhs.beasiswa}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${badgeStatusBeasiswaClass(
                                mhs.status
                              )}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${dotStatusBeasiswaClass(
                                  mhs.status
                                )}`}
                                aria-hidden="true"
                              />
                              {mhs.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            {kataKunci.trim()
                              ? 'Tidak ada mahasiswa yang sesuai pencarian'
                              : 'Belum ada data penerima beasiswa'}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {kataKunci.trim()
                              ? 'Ubah kata kunci pencarian di atas untuk melihat seluruh data.'
                              : `Data penerima beasiswa untuk tahun akademik ${periodeAktif} akan ditampilkan di sini.`}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ================= REKAPITULASI ORMAWA ================= */}
        {jenisRekap === 'ormawa' && (
          <div className="space-y-3.5 mb-6 shrink-0">
            {/* Strip Metrik Satu Baris */}
            <div
              style={{ animationDelay: '50ms' }}
              className={`animate-card-enter ${cardClass} grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 tabular-nums`}
            >
              <div className="px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                  Total Proposal
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-bold text-slate-900">
                    {rekapOrmawa.totalKegiatan}
                  </span>
                  <span className="text-[11px] text-slate-500">kegiatan</span>
                </div>
              </div>

              <div className="px-4 py-3 border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                  Laporan Terkumpul
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-bold text-slate-900">
                    {rekapOrmawa.laporanTerkumpul}
                  </span>
                  <span className="text-[11px] text-slate-500">berkas</span>
                </div>
              </div>

              <div className="px-4 py-3 sm:border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-emerald-700/85">
                  Disetujui Biro
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-bold text-emerald-700">
                    {rekapOrmawa.laporanDisetujui}
                  </span>
                  <span className="text-[11px] text-slate-500">berkas</span>
                </div>
              </div>

              <div className="px-4 py-3 border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-rose-700/85">
                  Belum Dikumpulkan
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-bold text-rose-700">
                    {rekapOrmawa.belumDikumpulkan}
                  </span>
                  <span className="text-[11px] text-slate-500">kegiatan</span>
                </div>
              </div>

              <div className="px-4 py-3 col-span-2 sm:col-span-1 border-l-0 sm:border-l lg:border-l-0 border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-amber-700/85">
                  Menunggu / Revisi
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-bold text-amber-700">
                    {rekapOrmawa.menungguVerifikasi}
                  </span>
                  <span className="text-[11px] text-slate-500">berkas</span>
                </div>
              </div>
            </div>

            {/* Rekap Angka Asli per Organisasi (Tanpa Persen / Progress Bar) */}
            <section
              style={{ animationDelay: '90ms' }}
              className={`animate-card-enter ${cardClass} overflow-hidden`}
            >
              <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-900">
                  Rekap Laporan per Organisasi
                </h2>
                <span className="text-[11px] text-slate-500">
                  Jumlah dokumen per organisasi ({periodeAktif})
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-[0.05em] border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4">Organisasi</th>
                      <th className="py-2 px-4 text-center">Proposal</th>
                      <th className="py-2 px-4 text-center">Laporan Terkumpul</th>
                      <th className="py-2 px-4 text-center">Disetujui Biro</th>
                      <th className="py-2 px-4 text-center">Belum Lapor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 tabular-nums">
                    {rekapOrmawa.perOrmawa.map((row) => (
                      <tr key={row.ormawa} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold tracking-[0.02em] ${badgeOrganisasiClass(
                              row.ormawa
                            )}`}
                          >
                            {row.ormawa}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-center font-semibold text-slate-800">
                          {row.proposal}
                        </td>
                        <td className="py-2 px-4 text-center font-semibold text-slate-800">
                          {row.laporanTerkumpul}
                        </td>
                        <td className="py-2 px-4 text-center font-semibold text-emerald-700">
                          {row.laporanDisetujui}
                        </td>
                        <td className="py-2 px-4 text-center">
                          <span
                            className={
                              row.belumLapor > 0
                                ? 'font-bold text-rose-700'
                                : 'font-medium text-slate-400'
                            }
                          >
                            {row.belumLapor}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Tabel Kegiatan Belum Mengumpulkan Laporan (Lebar Penuh) */}
            <section
              style={{ animationDelay: '130ms' }}
              className={`animate-card-enter ${cardClass} overflow-hidden`}
            >
              <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="text-xs font-bold text-slate-900">
                    Kegiatan Belum Mengumpulkan Laporan
                  </h2>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {belumLaporTampil.length} dari {rekapOrmawa.belumMengumpulkanList.length}{' '}
                    kegiatan · {periodeAktif}
                  </span>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={kataKunci}
                    onChange={(e) => setKataKunci(e.target.value)}
                    placeholder="Cari nama kegiatan atau organisasi..."
                    className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-[0.05em] border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4 w-10 text-center">No</th>
                      <th className="py-2 px-4">Kegiatan</th>
                      <th className="py-2 px-4">Organisasi</th>
                      <th className="py-2 px-4">Tanggal Pelaksanaan</th>
                      <th className="py-2 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {isLoadingAktif ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center text-xs text-slate-500">
                          Memuat data rekapitulasi kegiatan...
                        </td>
                      </tr>
                    ) : belumLaporTampil.length > 0 ? (
                      belumLaporTampil.map((prop, idx) => {
                        const pengirimTeks = String(prop.pengirim ?? '').trim();
                        return (
                          <tr key={prop.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-4 text-center text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td
                              className="py-2.5 px-4 font-semibold text-slate-900 max-w-[360px] truncate"
                              title={prop.kegiatan}
                            >
                              {prop.kegiatan}
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold tracking-[0.02em] ${badgeOrganisasiClass(
                                  pengirimTeks
                                )}`}
                              >
                                {pengirimTeks}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 tabular-nums">
                              {formatTanggalID(prop.tanggalPelaksanaan)}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800 text-[10.5px] font-semibold">
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-rose-600"
                                  aria-hidden="true"
                                />
                                Belum dikumpulkan
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            {kataKunci.trim()
                              ? 'Tidak ada kegiatan yang sesuai pencarian'
                              : 'Tidak ada tunggakan laporan'}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {kataKunci.trim()
                              ? 'Ubah kata kunci pencarian di atas untuk melihat seluruh data.'
                              : 'Semua kegiatan pada tahun akademik ini sudah mengumpulkan laporan atau belum ada data proposal.'}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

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
    </div>
  );
};

export default Rekapitulasi;