import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DokumenItem } from '../../types/dokumen';
import { ambilSemuaDokumen } from '../../utils/dokumenStorage';
import {
  ambilSemuaPenerimaBeasiswa,
  EVENT_PENERIMA_UPDATED,
  type PenerimaBeasiswaItem,
} from '../../utils/penerimaBeasiswaStorage';

type JenisRekap = 'ormawa' | 'beasiswa';

interface CalonBeasiswaStorageItem {
  nim?: string;
  nama?: string;
  beasiswa?: string;
  mendaftarBeasiswa?: string;
  status?: string;
  periode?: string;
}

const OPSI_TAHUN_AKADEMIK = [
  '2026/2027',
  '2025/2026',
  '2024/2025',
  '2023/2024',
  'Semua periode',
];

const bacaCalonPenerimaStorage = (): CalonBeasiswaStorageItem[] => {
  const kandidatKeys = [
    'sibeo_calon_penerima_beasiswa',
    'calon_penerima_beasiswa',
    'sibeo_calon_beasiswa',
  ];

  for (const key of kandidatKeys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as CalonBeasiswaStorageItem[];
        }
      }
    } catch {
      // Abaikan jika bukan array JSON valid
    }
  }

  return [];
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

export const Rekapitulasi: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [jenisRekap, setJenisRekap] = useState<JenisRekap>('beasiswa');
  const [periodeAktif, setPeriodeAktif] = useState('2026/2027');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [semuaDokumen, setSemuDokumen] = useState<DokumenItem[]>([]);
  const [daftarPenerima, setDaftarPenerima] = useState<PenerimaBeasiswaItem[]>(
    () => ambilSemuaPenerimaBeasiswa()
  );
  const [daftarCalon, setDaftarCalon] = useState<CalonBeasiswaStorageItem[]>(
    () => bacaCalonPenerimaStorage()
  );

  useEffect(() => {
    const muatDokumen = () => setSemuDokumen(ambilSemuaDokumen());
    const muatBeasiswa = () => {
      setDaftarPenerima(ambilSemuaPenerimaBeasiswa());
      setDaftarCalon(bacaCalonPenerimaStorage());
    };

    muatDokumen();
    muatBeasiswa();

    window.addEventListener('storage', muatDokumen);
    window.addEventListener('storage', muatBeasiswa);
    window.addEventListener(EVENT_PENERIMA_UPDATED, muatBeasiswa);

    return () => {
      window.removeEventListener('storage', muatDokumen);
      window.removeEventListener('storage', muatBeasiswa);
      window.removeEventListener(EVENT_PENERIMA_UPDATED, muatBeasiswa);
    };
  }, []);

  const pilihanTahunAkademik = useMemo(() => {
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
        ...OPSI_TAHUN_AKADEMIK.filter((t) => t !== 'Semua periode'),
        ...dariDokumen,
        ...dariPenerima,
        ...dariCalon,
      ])
    ).sort((a, b) => b.localeCompare(a));

    return [...gabungan, 'Semua periode'];
  }, [semuaDokumen, daftarPenerima, daftarCalon]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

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

    const daftarOrmawa: Array<'BEM' | 'BPM' | 'MPM'> = ['BEM', 'BPM', 'MPM'];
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

    const kategoriUtama = ['KIP Kuliah', 'VDMI', 'Kebanksentralan'];
    const perKategori = kategoriUtama.map((namaBeasiswa) => {
      const jumlah = penerimaPeriode.filter(
        (p) => p.beasiswa === namaBeasiswa && p.status === 'Penerima'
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

    const judul =
      jenisRekap === 'beasiswa'
        ? 'Rekapitulasi Beasiswa'
        : 'Rekapitulasi Kegiatan Ormawa';

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('SI-BEO · BIRO KEMAHASISWAAN', 40, 42);

    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(judul, 40, 62);

    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`Tahun Akademik: ${periodeAktif}`, 40, 78);

    const getLastY = (fallback: number) =>
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
            .finalY + 18
        : fallback;

    if (jenisRekap === 'beasiswa') {
      autoTable(doc, {
        startY: 94,
        head: [['Metrik', 'Jumlah']],
        body: [
          [
            'Total Penerima Beasiswa (NIM Unik)',
            String(rekapBeasiswa.totalPenerima),
          ],
          ['Total Pendaftar', String(rekapBeasiswa.totalPendaftar)],
          ['Total Penerima Beasiswa Aktif', String(rekapBeasiswa.totalAktif)],
        ],
        headStyles: { fillColor: [11, 30, 54] },
        styles: { fontSize: 9 },
      });

      autoTable(doc, {
        startY: getLastY(180),
        head: [['Kategori Beasiswa', 'Penerima Aktif']],
        body: rekapBeasiswa.perKategori.map((k) => [
          k.namaBeasiswa,
          String(k.jumlah),
        ]),
        headStyles: { fillColor: [27, 67, 124] },
        styles: { fontSize: 9 },
      });

      autoTable(doc, {
        startY: getLastY(280),
        head: [['NIM', 'Nama', 'Program Studi', 'Beasiswa', 'Status']],
        body:
          rekapBeasiswa.penerimaPeriode.length > 0
            ? rekapBeasiswa.penerimaPeriode.map((m) => [
                m.nim,
                m.nama,
                m.prodi,
                m.beasiswa,
                m.status,
              ])
            : [['-', 'Tidak ada data', '-', '-', '-']],
        headStyles: { fillColor: [27, 67, 124] },
        styles: { fontSize: 9 },
      });
    } else {
      autoTable(doc, {
        startY: 94,
        head: [['Metrik', 'Jumlah']],
        body: [
          ['Total Kegiatan (Proposal)', String(rekapOrmawa.totalKegiatan)],
          ['Laporan Terkumpul', String(rekapOrmawa.laporanTerkumpul)],
          ['Belum Dikumpulkan', String(rekapOrmawa.belumDikumpulkan)],
          ['Menunggu / Revisi', String(rekapOrmawa.menungguVerifikasi)],
        ],
        headStyles: { fillColor: [11, 30, 54] },
        styles: { fontSize: 9 },
      });

      autoTable(doc, {
        startY: getLastY(200),
        head: [['Ormawa', 'Laporan Terkumpul', 'Total Proposal', 'Persentase']],
        body: rekapOrmawa.perOrmawa.map((r) => [
          r.ormawa,
          String(r.terkumpul),
          String(r.total),
          `${r.persen}%`,
        ]),
        headStyles: { fillColor: [27, 67, 124] },
        styles: { fontSize: 9 },
      });

      autoTable(doc, {
        startY: getLastY(310),
        head: [
          [
            'Kegiatan Belum Mengumpulkan Laporan',
            'Ormawa',
            'Tanggal Pelaksanaan',
            'Status',
          ],
        ],
        body:
          rekapOrmawa.belumMengumpulkanList.length > 0
            ? rekapOrmawa.belumMengumpulkanList.map((p) => [
                p.kegiatan,
                p.pengirim,
                p.tanggalPelaksanaan || '-',
                'Belum dikumpulkan',
              ])
            : [
                [
                  'Semua kegiatan sudah mengumpulkan laporan',
                  '-',
                  '-',
                  '-',
                ],
              ],
        headStyles: { fillColor: [27, 67, 124] },
        styles: { fontSize: 9 },
      });
    }

    const periodeSlug = periodeAktif.replace(/[^a-zA-Z0-9_-]+/g, '-');
    doc.save(`rekapitulasi-${jenisRekap}-${periodeSlug}.pdf`);
  };

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      {/* ================= SIDEBAR KIRI ================= */}
      <aside className="w-64 h-full bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 overflow-y-auto">
        <div>
          <div className="flex items-center gap-3 mb-6 px-2 pt-2">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-9 h-9 object-contain rounded-lg shrink-0 bg-white p-0.5 shadow"
            />
            <div>
              <span className="text-[10px] font-bold text-blue-300 tracking-wider uppercase block">
                KEMAHASISWAAN
              </span>
              <span className="text-xs text-gray-400 block mt-0.5">
                Portal Manajemen
              </span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            <a
              href="/biro/dashboard"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Dashboard
            </a>

            <div>
              <button
                type="button"
                onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                className="w-full flex items-center justify-between px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg text-left transition cursor-pointer"
              >
                <span>Data Beasiswa</span>
                <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
              </button>

              {isBeasiswaOpen && (
                <div className="ml-5 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                  <a
                    href="/biro/beasiswa/penerima"
                    className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition"
                  >
                    Data Penerima
                  </a>
                  <a
                    href="/biro/beasiswa/calon"
                    className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition"
                  >
                    Data Calon Penerima
                  </a>
                </div>
              )}
            </div>

            <a
              href="/biro/ormawa"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Data Ormawa
            </a>
            <a
              href="/biro/pengumuman"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Pengumuman
            </a>
            <a
              href="/biro/agenda-kegiatan"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Kegiatan
            </a>
            <a
              href="/biro/proposal"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Proposal &amp; Laporan
            </a>
            <a
              href="/biro/rekapitulasi"
              className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition"
            >
              Rekapitulasi
            </a>
            <a
              href="/biro/kelola-profil"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Kelola Profil
            </a>
            <a
              href="/biro/struktur"
              className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
            >
              Struktur Kepengurusan
            </a>
          </nav>
        </div>

        <div className="pt-4 border-t border-gray-700/50">
          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              KEPALA BIRO / REKAPITULASI
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              {jenisRekap === 'beasiswa'
                ? 'Rekapitulasi Beasiswa'
                : 'Rekapitulasi Kegiatan Ormawa'}
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {jenisRekap === 'beasiswa'
                ? 'Pantau perkembangan data penerima dan pendaftar beasiswa per tahun akademik.'
                : 'Pantau kegiatan per tahun akademik dan kelengkapan laporan berdasarkan data dokumen.'}
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/90 px-4 py-2.5 border border-gray-200/80 rounded-xl shadow-sm shrink-0">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
              JENIS REKAP:
            </span>
            <select
              value={jenisRekap}
              onChange={(e) => setJenisRekap(e.target.value as JenisRekap)}
              className="text-xs font-bold text-[#1B437C] outline-none bg-transparent cursor-pointer"
            >
              <option value="beasiswa">📈 Rekapitulasi Beasiswa</option>
              <option value="ormawa">📊 Rekapitulasi Ormawa</option>
            </select>
          </div>
        </div>

        {/* Filter Tahun Akademik & Tombol Unduh PDF */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm mb-6 shrink-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">
                Tahun Akademik
              </label>
              <div className="relative">
                <select
                  value={periodeAktif}
                  onChange={(e) => setPeriodeAktif(e.target.value)}
                  className="bg-white/90 border border-gray-200/80 rounded-xl px-4 py-2.5 text-xs font-medium text-gray-700 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm min-w-[210px] cursor-pointer appearance-none pr-9"
                >
                  {pilihanTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none">
                  ▼
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleUnduhPdf}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
            >
              Unduh PDF
            </button>
          </div>
        </div>

        {/* ================= REKAPITULASI BEASISWA ================= */}
        {jenisRekap === 'beasiswa' && (
          <div className="space-y-6 mb-20 shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-blue-600">
                <p className="text-[11px] text-gray-500 font-medium">
                  Total penerima beasiswa
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapBeasiswa.totalPenerima}
                </p>
                <p className="text-[10px] text-gray-400 mt-1">
                  Mahasiswa (NIM unik)
                </p>
              </div>
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-emerald-600">
                <p className="text-[11px] text-gray-500 font-medium">
                  Total pendaftar
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapBeasiswa.totalPendaftar}
                </p>
                <p className="text-[10px] text-gray-400 mt-1">
                  Calon ({rekapBeasiswa.totalCalon}) + Penerima (
                  {rekapBeasiswa.totalPenerima})
                </p>
              </div>
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-amber-500">
                <p className="text-[11px] text-gray-500 font-medium">
                  Total penerima beasiswa aktif
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapBeasiswa.totalAktif}
                </p>
                <p className="text-[10px] text-gray-400 mt-1">
                  Status: Penerima
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm">
                <h2 className="text-sm font-bold text-gray-900 mb-1">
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
                        <span className="text-gray-500 font-bold">
                          {kat.jumlah} Mahasiswa
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B437C] rounded-full transition-all"
                          style={{ width: `${kat.persen}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-gray-900 mb-4">
                  Ringkasan Data
                </h2>
                <div className="p-4 bg-[#1B65A4] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">Total penerima</span>
                  <span className="text-xl font-extrabold">
                    {rekapBeasiswa.totalPenerima}
                  </span>
                </div>
                <div className="p-4 bg-[#168553] text-white rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">Total pendaftar</span>
                  <span className="text-xl font-extrabold">
                    {rekapBeasiswa.totalPendaftar}
                  </span>
                </div>
                <div className="p-4 bg-[#E2D4A8] text-amber-900 rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">Penerima aktif</span>
                  <span className="text-xl font-extrabold">
                    {rekapBeasiswa.totalAktif}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900 mb-4">
                Daftar Penerima Beasiswa ({periodeAktif})
              </h2>
              <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white/50">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-gray-50/80 text-gray-500 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="p-3">NIM</th>
                      <th className="p-3">NAMA</th>
                      <th className="p-3">BEASISWA</th>
                      <th className="p-3 text-center">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rekapBeasiswa.penerimaPeriode.length > 0 ? (
                      rekapBeasiswa.penerimaPeriode.map((mhs) => (
                        <tr key={mhs.id} className="hover:bg-white/60 transition">
                          <td className="p-3 text-gray-600 font-medium">
                            {mhs.nim}
                          </td>
                          <td className="p-3 font-semibold text-gray-800">
                            {mhs.nama}
                          </td>
                          <td className="p-3 text-gray-600">{mhs.beasiswa}</td>
                          <td className="p-3 text-center">
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-semibold">
                              {mhs.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-gray-400">
                          Belum ada data penerima beasiswa untuk tahun akademik{' '}
                          {periodeAktif}.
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
          <div className="space-y-6 mb-20 shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-blue-600">
                <p className="text-[11px] text-gray-500 font-medium">
                  Total kegiatan (Proposal)
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapOrmawa.totalKegiatan}
                </p>
              </div>
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-emerald-600">
                <p className="text-[11px] text-gray-500 font-medium">
                  Laporan terkumpul
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapOrmawa.laporanTerkumpul}
                </p>
              </div>
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-amber-500">
                <p className="text-[11px] text-gray-500 font-medium">
                  Belum dikumpulkan
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapOrmawa.belumDikumpulkan}
                </p>
              </div>
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm border-l-4 border-l-blue-400">
                <p className="text-[11px] text-gray-500 font-medium">
                  Menunggu / Revisi
                </p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rekapOrmawa.menungguVerifikasi}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm">
                <h2 className="text-sm font-bold text-gray-900 mb-1">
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
                        <span className="text-gray-500 font-bold">
                          {row.terkumpul}/{row.total}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B437C] rounded-full transition-all"
                          style={{ width: `${row.persen}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-gray-900 mb-4">
                  Ringkasan Laporan
                </h2>
                <div className="p-4 bg-[#EAF7ED] text-emerald-900 rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">Disetujui Biro</span>
                  <span className="text-2xl font-extrabold text-emerald-800">
                    {rekapOrmawa.laporanDisetujui}
                  </span>
                </div>
                <div className="p-4 bg-[#FCE8E8] text-red-900 rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">
                    Belum dikumpulkan
                  </span>
                  <span className="text-2xl font-extrabold text-red-800">
                    {rekapOrmawa.belumDikumpulkan}
                  </span>
                </div>
                <div className="p-4 bg-[#FEF6E6] text-amber-900 rounded-xl flex justify-between items-center shadow-sm">
                  <span className="text-xs font-semibold">
                    Menunggu / Revisi
                  </span>
                  <span className="text-2xl font-extrabold text-amber-800">
                    {rekapOrmawa.menungguVerifikasi}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900 mb-4">
                Kegiatan yang belum mengumpulkan laporan
              </h2>
              <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white/50">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-gray-50/80 text-gray-500 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="p-3">KEGIATAN</th>
                      <th className="p-3">ORMAWA</th>
                      <th className="p-3">TANGGAL PELAKSANAAN</th>
                      <th className="p-3 text-center">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rekapOrmawa.belumMengumpulkanList.length > 0 ? (
                      rekapOrmawa.belumMengumpulkanList.map((prop) => (
                        <tr
                          key={prop.id}
                          className="hover:bg-white/60 transition"
                        >
                          <td className="p-3 font-semibold text-gray-800">
                            {prop.kegiatan}
                          </td>
                          <td className="p-3 text-gray-600">{prop.pengirim}</td>
                          <td className="p-3 text-gray-600">
                            {prop.tanggalPelaksanaan || '-'}
                          </td>
                          <td className="p-3 text-center">
                            <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-[10px] font-semibold">
                              Belum dikumpulkan
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-gray-400">
                          Semua kegiatan pada tahun akademik ini sudah
                          mengumpulkan laporan atau belum ada data proposal.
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

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">
                Biro Kemahasiswaan SI-BEO
              </span>
              ?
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

export default Rekapitulasi;