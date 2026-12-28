import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  CalendarDays,
  Clock,
  CheckCircle2,
  X,
  FileText,
} from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import type {
  AgendaKegiatan as AgendaKegiatanData,
  DokumenItem,
  RolePengirim,
} from '../../types/dokumen';
import { listActivityAgendas, listActivityDocuments } from '../../services/backend/documentService';

type StatusLaporan = 'Belum Dikirim' | 'Menunggu' | 'Revisi' | 'Disetujui' | 'Ditolak';

type AgendaDenganDokumen = {
  agenda: AgendaKegiatanData;
  proposal?: DokumenItem;
  laporan?: DokumenItem;
  statusLaporan: StatusLaporan;
};

const buatTahunAkademikBawaan = (sekarang: Date = new Date()): string[] => {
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

const formatTanggal = (tanggal: string): string => {
  if (!tanggal) return '-';
  const parsed = new Date(tanggal);
  if (Number.isNaN(parsed.getTime())) return tanggal;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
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

const badgeStatusKegiatan = (status: string): string =>
  status === 'Selesai'
    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border border-amber-200 bg-amber-50 text-amber-800';

const badgeStatusLaporan = (status: StatusLaporan): string => {
  switch (status) {
    case 'Disetujui':
      return 'border border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'Menunggu':
      return 'border border-amber-200 bg-amber-50 text-amber-800';
    case 'Revisi':
      return 'border border-orange-200 bg-orange-50 text-orange-800';
    case 'Ditolak':
      return 'border border-rose-200 bg-rose-50 text-rose-800'; // Kompatibilitas data laporan lama.
    default:
      return 'border border-slate-200 bg-slate-100 text-slate-600';
  }
};

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.05)]';

const labelClass = 'mb-1.5 block text-[11px] font-semibold tracking-[0.01em] text-slate-700';

const inputFieldClass =
  'w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20';

const selectFieldClass =
  'w-full appearance-none rounded-md border border-slate-300 bg-white pl-3 pr-9 py-2 text-xs font-medium text-slate-900 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';

const aksenStatistik = [
  'border-l-[#0B1E36]',
  'border-l-amber-500',
  'border-l-emerald-600',
];

const AgendaKegiatan: React.FC = () => {
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatanData[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [filterTahunAkademik, setFilterTahunAkademik] = useState('Semua');
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterStatusKegiatan, setFilterStatusKegiatan] = useState('Semua');
  const [filterLaporan, setFilterLaporan] = useState('Semua');
  const [pencarian, setPencarian] = useState('');
  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaDenganDokumen | null>(null);

  const muatData = useCallback(async () => {
    try {
      const [agendas, documents] = await Promise.all([listActivityAgendas(), listActivityDocuments()]);
      setDaftarAgenda(agendas);
      setDaftarDokumen(documents);
    } catch (error) { console.error('Gagal memuat agenda dari Supabase:', error); }
  }, []);

  useEffect(() => {
    muatData();
    window.addEventListener('storage', muatData);
    return () => window.removeEventListener('storage', muatData);
  }, [muatData]);

  const pilihanTahunAkademik = useMemo(() => {
    const tahunAkademikBawaan = buatTahunAkademikBawaan();
    const tahunDariAgenda = daftarAgenda
      .map((item) => item.tahunAkademik?.trim())
      .filter((tahun): tahun is string => Boolean(tahun));
    return Array.from(new Set([...tahunAkademikBawaan, ...tahunDariAgenda])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [daftarAgenda]);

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

  const agendaTerfilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();
    return daftarAgendaDenganDokumen
      .filter(({ agenda, statusLaporan }) => {
        const cocokTahun =
          filterTahunAkademik === 'Semua' || agenda.tahunAkademik === filterTahunAkademik;
        const cocokOrmawa = filterOrmawa === 'Semua' || agenda.pengirim === filterOrmawa;
        const cocokStatusKegiatan =
          filterStatusKegiatan === 'Semua' || agenda.statusKegiatan === filterStatusKegiatan;
        const cocokLaporan = filterLaporan === 'Semua' || statusLaporan === filterLaporan;
        const cocokCari =
          !kata ||
          agenda.kegiatan.toLowerCase().includes(kata) ||
          agenda.lokasi.toLowerCase().includes(kata) ||
          agenda.pengirim.toLowerCase().includes(kata);
        return (
          cocokTahun &&
          cocokOrmawa &&
          cocokStatusKegiatan &&
          cocokLaporan &&
          cocokCari
        );
      })
      .sort((a, b) => a.agenda.tanggalPelaksanaan.localeCompare(b.agenda.tanggalPelaksanaan));
  }, [
    daftarAgendaDenganDokumen,
    filterTahunAkademik,
    filterOrmawa,
    filterStatusKegiatan,
    filterLaporan,
    pencarian,
  ]);

  const kartuStatistik = [
    {
      label: 'Total Kegiatan',
      value: daftarAgenda.length,
      icon: <CalendarDays className="w-[18px] h-[18px]" />,
    },
    {
      label: 'Belum Selesai',
      value: daftarAgenda.filter((item) => item.statusKegiatan === 'Belum Selesai').length,
      icon: <Clock className="w-[18px] h-[18px]" />,
    },
    {
      label: 'Selesai',
      value: daftarAgenda.filter((item) => item.statusKegiatan === 'Selesai').length,
      icon: <CheckCircle2 className="w-[18px] h-[18px]" />,
    },
  ];

  const bukaDetail = (item: AgendaDenganDokumen) => setAgendaTerpilih(item);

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
    <div className="rounded-md border border-slate-300 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex items-start gap-3">
          <div className="w-8 h-8 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center text-[#0B1E36] shrink-0 mt-0.5">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900">{judul}</h3>
            {dokumen ? (
              <>
                <p className="text-xs text-slate-700 mt-1 break-all font-medium">
                  {namaFileDokumen(dokumen)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Versi {dokumen.versiAktif} · Status Biro: {dokumen.statusBiro}
                </p>
                {dokumen.catatanBiro && (
                  <p className="text-[11px] text-slate-600 mt-2 pt-2 border-t border-slate-200/80 leading-relaxed">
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
            className="shrink-0 cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors"
          >
            Lihat file
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="agenda-kegiatan" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Terpadu & Filter Tahun Akademik */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-4 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-400 tracking-[0.02em]">
                JADWAL &amp; ACARA
              </p>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Kegiatan Ormawa
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar kegiatan yang terbentuk dari proposal Ormawa yang telah disetujui Biro.
              </p>
            </div>
          </div>

          <div className="shrink-0 self-start sm:self-auto">
            <label htmlFor="filter-tahun-akademik" className="sr-only">
              Tahun Akademik
            </label>
            <div className="relative">
              <select
                id="filter-tahun-akademik"
                value={filterTahunAkademik}
                onChange={(event) => setFilterTahunAkademik(event.target.value)}
                className="min-w-[196px] appearance-none rounded-md border border-slate-300 bg-white pl-3.5 pr-9 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer"
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </header>

        {/* Kartu Ringkasan Statistik */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
          {kartuStatistik.map((item, idx) => (
            <div
              key={item.label}
              style={{ animationDelay: `${45 + idx * 35}ms` }}
              className={`animate-card-enter ${cardClass} border-l-[3px] ${aksenStatistik[idx]} px-5 py-4 flex items-center justify-between gap-3`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.01em] text-slate-500">
                  {item.label}
                </p>
                <p className="text-[26px] leading-tight font-bold mt-1 text-slate-900 tabular-nums tracking-[-0.02em]">
                  {item.value}
                </p>
              </div>
              <div className="w-9 h-9 rounded-md border border-slate-200 bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
            </div>
          ))}
        </div>

        {/* Kartu Filter & Tabel Daftar Kegiatan */}
        <section
          style={{ animationDelay: '150ms' }}
          className={`animate-card-enter ${cardClass} overflow-hidden mb-12 shrink-0`}
        >
          <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-3">
              <label className={labelClass}>Cari kegiatan</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={pencarian}
                  onChange={(event) => setPencarian(event.target.value)}
                  placeholder="Nama kegiatan atau Ormawa..."
                  className={inputFieldClass}
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className={labelClass}>Ormawa</label>
              <div className="relative">
                <select
                  value={filterOrmawa}
                  onChange={(event) => setFilterOrmawa(event.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Ormawa</option>
                 {(['BEM', 'BPM', 'MPM', 'UKM'] as RolePengirim[]).map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className={labelClass}>Status kegiatan</label>
              <div className="relative">
                <select
                  value={filterStatusKegiatan}
                  onChange={(event) => setFilterStatusKegiatan(event.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Belum Selesai">Belum Selesai</option>
                  <option value="Selesai">Selesai</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className={labelClass}>Status laporan</label>
              <div className="relative">
                <select
                  value={filterLaporan}
                  onChange={(event) => setFilterLaporan(event.target.value)}
                  className={selectFieldClass}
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
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="px-5 py-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
            <div>
              <h2 className="text-[14px] font-bold text-slate-900 tracking-[-0.015em]">
                Daftar Kegiatan &amp; Status Laporan
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan kegiatan ormawa beserta kelengkapan laporannya
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 self-start sm:self-auto tabular-nums">
              Total Kegiatan:
              <span className="text-[#0B1E36] font-bold">
                {agendaTerfilter.length} Kegiatan
              </span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-[0.06em]">
                <tr>
                  <th className="px-5 py-3">KEGIATAN</th>
                  <th className="px-5 py-3">TANGGAL &amp; WAKTU</th>
                  <th className="px-5 py-3">LOKASI</th>
                  <th className="px-5 py-3 text-center">STATUS KEGIATAN</th>
                  <th className="px-5 py-3 text-center">STATUS LAPORAN</th>
                  <th className="px-5 py-3 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {agendaTerfilter.length > 0 ? (
                  agendaTerfilter.map((item) => (
                    <tr
                      key={item.agenda.id}
                      className="align-top transition-colors hover:bg-slate-50/75"
                    >
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900 leading-snug">
                          {item.agenda.kegiatan}
                        </p>
                        <span className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded border border-slate-300 bg-slate-50 text-[10px] font-bold tracking-[0.04em] text-slate-700">
                          {item.agenda.pengirim}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-700 whitespace-nowrap tabular-nums">
                        <p className="font-semibold text-slate-800">
                          {formatTanggal(item.agenda.tanggalPelaksanaan)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {item.agenda.waktuMulai && item.agenda.waktuSelesai
                            ? `${item.agenda.waktuMulai}–${item.agenda.waktuSelesai} WITA`
                            : 'Waktu belum tersedia'}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-600 leading-snug">
                        {item.agenda.lokasi || '-'}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-semibold tracking-[0.01em] whitespace-nowrap ${badgeStatusKegiatan(
                            item.agenda.statusKegiatan
                          )}`}
                        >
                          {item.agenda.statusKegiatan}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-semibold tracking-[0.01em] whitespace-nowrap ${badgeStatusLaporan(
                            item.statusLaporan
                          )}`}
                        >
                          {item.statusLaporan}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => bukaDetail(item)}
                          className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition-colors hover:border-[#0B1E36] hover:bg-[#0B1E36] hover:text-white"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        {daftarAgenda.length === 0
                          ? 'Belum ada kegiatan'
                          : 'Tidak ada kegiatan yang sesuai dengan filter'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {daftarAgenda.length === 0
                          ? 'Kegiatan akan muncul secara otomatis setelah proposal Ormawa disetujui Biro.'
                          : 'Coba ubah kata kunci pencarian atau kriteria filter di atas.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-md bg-white p-0.5 border border-slate-300"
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

      {/* MODAL DETAIL KEGIATAN */}
      {agendaTerpilih && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1E36]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setAgendaTerpilih(null)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-lg border border-slate-300 shadow-[0_12px_36px_-8px_rgba(11,30,54,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-[#0B1E36] text-white flex items-center justify-center shadow-[0_1px_2px_rgba(11,30,54,0.22)] shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.07em] text-slate-400 font-bold">
                    Detail Kegiatan
                  </p>
                  <h2 className="text-sm font-bold text-slate-900 truncate tracking-[-0.01em]">
                    {agendaTerpilih.agenda.kegiatan}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="w-8 h-8 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
              <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-xs">
                <div className="pb-3 border-b border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1">
                    Penyelenggara
                  </p>
                  <p className="font-semibold text-slate-900">{agendaTerpilih.agenda.pengirim}</p>
                </div>
                <div className="pb-3 border-b border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1">
                    Tahun Akademik
                  </p>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {agendaTerpilih.agenda.tahunAkademik}
                  </p>
                </div>
                <div className="pb-3 border-b border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1">
                    Tanggal Pelaksanaan
                  </p>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {formatTanggal(agendaTerpilih.agenda.tanggalPelaksanaan)}
                  </p>
                </div>
                <div className="pb-3 border-b border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1">
                    Waktu Pelaksanaan
                  </p>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {agendaTerpilih.agenda.waktuMulai && agendaTerpilih.agenda.waktuSelesai
                      ? `${agendaTerpilih.agenda.waktuMulai}–${agendaTerpilih.agenda.waktuSelesai} WITA`
                      : 'Belum tersedia'}
                  </p>
                </div>
                <div className="pb-3 border-b border-slate-200/70 sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1">
                    Lokasi
                  </p>
                  <p className="font-semibold text-slate-900">
                    {agendaTerpilih.agenda.lokasi || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1.5">
                    Status Kegiatan
                  </p>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-semibold tracking-[0.01em] ${badgeStatusKegiatan(
                      agendaTerpilih.agenda.statusKegiatan
                    )}`}
                  >
                    {agendaTerpilih.agenda.statusKegiatan}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 mb-1.5">
                    Status Laporan
                  </p>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-semibold tracking-[0.01em] ${badgeStatusLaporan(
                      agendaTerpilih.statusLaporan
                    )}`}
                  >
                    {agendaTerpilih.statusLaporan}
                  </span>
                </div>
              </div>

              <div className="px-6 py-5 bg-slate-50/45 space-y-3">
                {renderDokumen('Proposal yang Disetujui Biro', agendaTerpilih.proposal)}
                {renderDokumen('Laporan Kegiatan', agendaTerpilih.laporan)}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors"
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