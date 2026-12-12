import { useAcademicPeriods } from '../../hooks/useAcademicPeriods';
import { cocokPeriodeAkademik } from '../../utils/periodeStorage';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  CalendarDays,
  Clock,
  CheckCircle2,
  X,
  FileText,
  FileCheck2,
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
    ? 'bg-emerald-100 text-emerald-700'
    : 'bg-amber-100 text-amber-800';

const badgeStatusLaporan = (status: StatusLaporan): string => {
  switch (status) {
    case 'Disetujui':
      return 'bg-emerald-100 text-emerald-700';
    case 'Menunggu':
      return 'bg-amber-100 text-amber-800';
    case 'Revisi':
      return 'bg-orange-100 text-orange-700';
    case 'Ditolak':
      return 'bg-red-100 text-red-700'; // Kompatibilitas data laporan lama.
    default:
      return 'bg-gray-100 text-gray-600';
  }
};

const inputFieldClass =
  'w-full pl-10 pr-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

const AgendaKegiatan: React.FC = () => {
  const navigate = useNavigate();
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

  const tahunAkademikBawaan = useAcademicPeriods();
  const pilihanTahunAkademik = useMemo(() => {
    const tahunDariAgenda = daftarAgenda
      .map((item) => item.tahunAkademik?.trim())
      .filter((tahun): tahun is string => Boolean(tahun));
    return Array.from(new Set([...tahunAkademikBawaan, ...tahunDariAgenda])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [daftarAgenda, tahunAkademikBawaan]);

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
          filterTahunAkademik === 'Semua' || cocokPeriodeAkademik(agenda, filterTahunAkademik);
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
      value: agendaTerfilter.length,
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      label: 'Belum Selesai',
      value: agendaTerfilter.filter((item) => item.agenda.statusKegiatan === 'Belum Selesai').length,
      icon: <Clock className="w-5 h-5" />,
    },
    {
      label: 'Selesai',
      value: agendaTerfilter.filter((item) => item.agenda.statusKegiatan === 'Selesai').length,
      icon: <CheckCircle2 className="w-5 h-5" />,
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

  const handleKeKeputusanLaporan = (laporan: DokumenItem) => {
    setAgendaTerpilih(null);
    navigate(`/biro/proposal?docId=${encodeURIComponent(String(laporan.id))}`);
  };

  const renderDokumen = (judul: string, dokumen?: DokumenItem) => (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#1B5299] shrink-0 mt-0.5">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-gray-900">{judul}</h3>
            {dokumen ? (
              <>
                <p className="text-xs text-gray-700 mt-1 break-all">{namaFileDokumen(dokumen)}</p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Versi {dokumen.versiAktif} · Status Biro: {dokumen.statusBiro}
                </p>
                {dokumen.catatanBiro && (
                  <p className="text-[11px] text-gray-600 mt-2">
                    Catatan Biro: {dokumen.catatanBiro}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-gray-500 mt-1">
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
            className="shrink-0 px-3.5 py-2 rounded-xl bg-[#1B5299] text-white text-xs font-semibold cursor-pointer shadow-sm"
          >
            Lihat file
          </button>
        )}
      </div>
    </div>
  );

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

      {/* SIDEBAR KIRI */}
      <SidebarBiro currentMenu="agenda-kegiatan" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Filter Tahun Akademik */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              JADWAL &amp; ACARA
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Kegiatan Ormawa</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Daftar kegiatan yang terbentuk dari proposal Ormawa yang telah disetujui Biro.
            </p>
          </div>

          <div className="shrink-0">
            <label htmlFor="filter-tahun-akademik" className="sr-only">
              Tahun Akademik
            </label>
            <div className="relative">
              <select
                id="filter-tahun-akademik"
                value={filterTahunAkademik}
                onChange={(event) => setFilterTahunAkademik(event.target.value)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-gray-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer"
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Kartu Ringkasan Statistik (Konsisten dengan KPI Dashboard) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {kartuStatistik.map((item, idx) => (
            <div
              key={item.label}
              style={{ animationDelay: `${80 + idx * 70}ms` }}
              className="animate-card-enter bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs text-gray-500 font-semibold">{item.label}</p>
                <p className="text-3xl font-extrabold mt-2 text-gray-900">{item.value}</p>
              </div>
              <div className="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
            </div>
          ))}
        </div>

        {/* Kartu Filter & Tabel Daftar Kegiatan */}
        <section
          style={{ animationDelay: '280ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm mb-24"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-6">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Cari kegiatan
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={pencarian}
                  onChange={(event) => setPencarian(event.target.value)}
                  placeholder="Nama kegiatan atau Ormawa..."
                  className={inputFieldClass}
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Ormawa
              </label>
              <div className="relative">
                <select
                  value={filterOrmawa}
                  onChange={(event) => setFilterOrmawa(event.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Ormawa</option>
                  {(['BEM', 'BPM', 'MPM'] as RolePengirim[]).map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Status kegiatan
              </label>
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
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Status laporan
              </label>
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
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Daftar Kegiatan &amp; Status Laporan
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Menampilkan kegiatan ormawa beserta kelengkapan laporannya
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Kegiatan: <span className="text-[#1B5299]">{agendaTerfilter.length} Kegiatan</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">KEGIATAN</th>
                  <th className="p-3.5">TANGGAL &amp; WAKTU</th>
                  <th className="p-3.5">LOKASI</th>
                  <th className="p-3.5 text-center">STATUS KEGIATAN</th>
                  <th className="p-3.5 text-center">STATUS LAPORAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {agendaTerfilter.length > 0 ? (
                  agendaTerfilter.map((item) => (
                    <tr key={item.agenda.id} className="align-top">
                      <td className="p-3.5">
                        <p className="font-bold text-gray-900">{item.agenda.kegiatan}</p>
                        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                          {item.agenda.pengirim}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-700 whitespace-nowrap">
                        <p className="font-medium">{formatTanggal(item.agenda.tanggalPelaksanaan)}</p>
                        <p className="text-[11px] text-gray-500 mt-1">
                          {item.agenda.waktuMulai && item.agenda.waktuSelesai
                            ? `${item.agenda.waktuMulai}–${item.agenda.waktuSelesai} WITA`
                            : 'Waktu belum tersedia'}
                        </p>
                      </td>
                      <td className="p-3.5 text-gray-600">{item.agenda.lokasi || '-'}</td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusKegiatan(
                            item.agenda.statusKegiatan
                          )}`}
                        >
                          {item.agenda.statusKegiatan}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusLaporan(
                            item.statusLaporan
                          )}`}
                        >
                          {item.statusLaporan}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => bukaDetail(item)}
                          className="px-3 py-1.5 border border-gray-200 text-gray-700 rounded-lg font-semibold text-xs cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-10 text-center">
                      <p className="text-xs font-semibold text-gray-500">
                        {daftarAgenda.length === 0
                          ? 'Belum ada kegiatan'
                          : 'Tidak ada kegiatan yang sesuai dengan filter'}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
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

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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

      {/* MODAL DETAIL KEGIATAN */}
      {agendaTerpilih && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAgendaTerpilih(null)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-gray-200/80"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                    Detail Kegiatan
                  </p>
                  <h2 className="text-sm font-bold text-gray-900 truncate">
                    {agendaTerpilih.agenda.kegiatan}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-6">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Penyelenggara</p>
                  <p className="font-bold text-gray-800">{agendaTerpilih.agenda.pengirim}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Tahun Akademik</p>
                  <p className="font-bold text-gray-800">{agendaTerpilih.agenda.tahunAkademik}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Tanggal Pelaksanaan</p>
                  <p className="font-bold text-gray-800">
                    {formatTanggal(agendaTerpilih.agenda.tanggalPelaksanaan)}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Waktu Pelaksanaan</p>
                  <p className="font-bold text-gray-800">
                    {agendaTerpilih.agenda.waktuMulai && agendaTerpilih.agenda.waktuSelesai
                      ? `${agendaTerpilih.agenda.waktuMulai}–${agendaTerpilih.agenda.waktuSelesai} WITA`
                      : 'Belum tersedia'}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 sm:col-span-2">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Lokasi</p>
                  <p className="font-bold text-gray-800">{agendaTerpilih.agenda.lokasi || '-'}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Status Kegiatan</p>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatusKegiatan(
                      agendaTerpilih.agenda.statusKegiatan
                    )}`}
                  >
                    {agendaTerpilih.agenda.statusKegiatan}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Status Laporan</p>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatusLaporan(
                      agendaTerpilih.statusLaporan
                    )}`}
                  >
                    {agendaTerpilih.statusLaporan}
                  </span>
                </div>
              </div>

              <div className="border-t border-gray-200/80 pt-5 space-y-3">
                {renderDokumen('Proposal yang Disetujui Biro', agendaTerpilih.proposal)}
                {renderDokumen('Laporan Kegiatan', agendaTerpilih.laporan)}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-4 mt-6 border-t border-gray-200/80">
                {agendaTerpilih.laporan && (
                  <button
                    type="button"
                    onClick={() => handleKeKeputusanLaporan(agendaTerpilih.laporan!)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-sm transition"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Periksa Laporan</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAgendaTerpilih(null)}
                  className="px-5 py-2.5 rounded-xl bg-[#1B5299] text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgendaKegiatan;