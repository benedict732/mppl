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
  Upload,
  FilePenLine,
  Lock,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { AgendaKegiatan, DokumenItem, RolePengirim } from '../../types/dokumen';
import { listActivityAgendas, listActivityDocuments, updateDocumentAgendaStatus } from '../../services/backend/documentService';

type StatusLaporan = 'Belum Dikirim' | 'Menunggu' | 'Revisi' | 'Disetujui' | 'Ditolak';

const SUBPATH_PENGUMPULAN_KEGIATAN = 'pengumpulan';
const SUBPATH_REVISI_DOKUMEN = 'revisi';

const getRoleAktif = (): RolePengirim => {
  const prefix = window.location.pathname.split('/')[1];
  return prefix === 'bpm' ? 'BPM' : prefix === 'mpm' ? 'MPM' : 'BEM';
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
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-gray-100 text-gray-600';
  }
};

const inputFieldClass =
  'w-full pl-10 pr-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 transition-colors';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

export const AgendaKegiatanOrmawa: React.FC = () => {
  const navigate = useNavigate();
  const prefix = window.location.pathname.split('/')[1] || 'ormawa';
  const roleAktif = getRoleAktif();
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [filterTahunAkademik, setFilterTahunAkademik] = useState('Semua');
  const [filterStatusKegiatan, setFilterStatusKegiatan] = useState('Semua');
  const [filterLaporan, setFilterLaporan] = useState('Semua');
  const [pencarian, setPencarian] = useState('');
  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaKegiatan | null>(null);
  const [agendaUntukDiselesaikan, setAgendaUntukDiselesaikan] = useState<AgendaKegiatan | null>(null);

  const muatData = useCallback(async () => {
    try {
      const [agendas, documents] = await Promise.all([listActivityAgendas(), listActivityDocuments()]);
      setDaftarAgenda(agendas.filter((agenda) => agenda.pengirim === roleAktif));
      setDaftarDokumen(documents.filter((dokumen) => dokumen.pengirim === roleAktif));
    } catch (error) { console.error('Gagal memuat agenda Ormawa:', error); }
  }, [roleAktif]);

  useEffect(() => {
    muatData();
    window.addEventListener('storage', muatData);
    return () => window.removeEventListener('storage', muatData);
  }, [muatData]);

  const periodeOtomatis = useAcademicPeriods();
  const pilihanTahunAkademik = useMemo(() => {
    const tahunDariAgenda = daftarAgenda
      .map((item) => item.tahunAkademik?.trim())
      .filter((tahun): tahun is string => Boolean(tahun));
    return Array.from(new Set([...periodeOtomatis, ...tahunDariAgenda])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [daftarAgenda, periodeOtomatis]);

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
          filterTahunAkademik === 'Semua' || cocokPeriodeAkademik(agenda, filterTahunAkademik);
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

  const hitungBelumSelesai = agendaTerfilter.filter(
    (agenda) => agenda.statusKegiatan === 'Belum Selesai'
  ).length;
  const hitungSelesai = agendaTerfilter.filter(
    (agenda) => agenda.statusKegiatan === 'Selesai'
  ).length;

  const kartuStatistik = [
    {
      label: 'Total Kegiatan',
      value: agendaTerfilter.length,
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      label: 'Belum Selesai',
      value: hitungBelumSelesai,
      icon: <Clock className="w-5 h-5" />,
    },
    {
      label: 'Selesai',
      value: hitungSelesai,
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
  ];

  const handleTandaiSelesai = async () => {
    if (!agendaUntukDiselesaikan) return;
    try {
      await updateDocumentAgendaStatus(agendaUntukDiselesaikan.id, 'Selesai');
      const diperbarui: AgendaKegiatan = { ...agendaUntukDiselesaikan, statusKegiatan: 'Selesai', tanggalDiperbarui: new Date().toISOString() };
      setAgendaUntukDiselesaikan(null);
      muatData();
      if (agendaTerpilih?.id === agendaUntukDiselesaikan.id) {
        setAgendaTerpilih(diperbarui);
      }
      alert('Status kegiatan berhasil diubah menjadi Selesai.');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal memperbarui status kegiatan.');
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

  const handleKeKirimLaporan = (agenda: AgendaKegiatan) => {
    if (agenda.statusKegiatan !== 'Selesai' || agenda.terkunci) return;
    setAgendaTerpilih(null);
    navigate(`/${prefix}/${SUBPATH_PENGUMPULAN_KEGIATAN}?jenis=Laporan&agendaId=${encodeURIComponent(agenda.id)}`);
  };

  const handleKeRevisiDokumen = (dokumen: DokumenItem) => {
    setAgendaTerpilih(null);
    navigate(`/${prefix}/${SUBPATH_REVISI_DOKUMEN}?docId=${encodeURIComponent(String(dokumen.id))}`);
  };

  const renderDokumen = (judul: string, dokumen?: DokumenItem, agenda?: AgendaKegiatan) => {
    const adalahLaporan = judul === 'Laporan Kegiatan';

    return (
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
                  {adalahLaporan
                    ? agenda?.statusKegiatan === 'Selesai'
                      ? 'Kegiatan sudah selesai, laporan kegiatan belum dikirim.'
                      : 'Laporan terkunci. Selesaikan kegiatan terlebih dahulu sebelum mengirim laporan.'
                    : 'Data proposal tidak ditemukan.'}
                </p>
              )}
            </div>
          </div>

          {dokumen && (
            <button
              type="button"
              onClick={() => bukaFile(dokumen)}
              className="shrink-0 px-3.5 py-2 rounded-xl bg-[#1B5299] hover:bg-[#143E75] text-white text-xs font-semibold cursor-pointer shadow-sm transition"
            >
              Lihat file
            </button>
          )}
        </div>
      </div>
    );
  };

  const proposalTerpilih = agendaTerpilih
    ? dokumenById.get(agendaTerpilih.proposalDokumenId)
    : undefined;
  const laporanTerpilih = agendaTerpilih?.laporanDokumenId
    ? dokumenById.get(agendaTerpilih.laporanDokumenId)
    : undefined;

  const kegiatanSudahSelesai = agendaTerpilih?.statusKegiatan === 'Selesai';
  const laporanBelumTerkirim = Boolean(agendaTerpilih && !laporanTerpilih && !agendaTerpilih.terkunci);
  const laporanPerluRevisi = Boolean(
    agendaTerpilih &&
      laporanTerpilih &&
      !laporanTerpilih.terkunci &&
      !agendaTerpilih.terkunci &&
      laporanTerpilih.statusBiro === 'Revisi'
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
      <SidebarAdmin currentMenu="agenda-kegiatan" />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Filter Tahun Akademik */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              {roleAktif} / KEGIATAN
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Kegiatan {roleAktif}</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Daftar kegiatan {roleAktif} yang telah disetujui oleh Biro Kemahasiswaan.
            </p>
          </div>

          <div className="shrink-0">
            <label htmlFor="filter-tahun-akademik-ormawa" className="sr-only">
              Tahun Akademik
            </label>
            <div className="relative">
              <select
                id="filter-tahun-akademik-ormawa"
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

        {/* Kartu Ringkasan Statistik */}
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
            <div className="md:col-span-6">
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Cari kegiatan
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={pencarian}
                  onChange={(event) => setPencarian(event.target.value)}
                  placeholder="Nama kegiatan atau lokasi..."
                  className={inputFieldClass}
                />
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
                  {daftarAgenda.some((item) => {
                    const lap = item.laporanDokumenId
                      ? dokumenById.get(item.laporanDokumenId)
                      : undefined;
                    return statusLaporanDokumen(lap) === 'Ditolak';
                  }) && <option value="Ditolak">Ditolak (data lama)</option>}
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
                Kegiatan dibuat otomatis setelah proposal disetujui Biro
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Kegiatan: <span className="text-[#1B5299]">{agendaTerfilter.length} Kegiatan</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">NAMA KEGIATAN</th>
                  <th className="p-3.5">TANGGAL &amp; WAKTU</th>
                  <th className="p-3.5">LOKASI</th>
                  <th className="p-3.5 text-center">STATUS KEGIATAN</th>
                  <th className="p-3.5 text-center">STATUS LAPORAN</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {agendaTerfilter.length > 0 ? (
                  agendaTerfilter.map((agenda) => {
                    const laporan = agenda.laporanDokumenId
                      ? dokumenById.get(agenda.laporanDokumenId)
                      : undefined;
                    const statusLap = statusLaporanDokumen(laporan);

                    return (
                      <tr key={agenda.id} className="align-top">
                        <td className="p-3.5">
                          <p className="font-bold text-gray-900">{agenda.kegiatan}</p>
                          <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                            {agenda.pengirim}
                          </span>
                        </td>
                        <td className="p-3.5 text-gray-700 whitespace-nowrap">
                          <p className="font-medium">{formatTanggal(agenda.tanggalPelaksanaan)}</p>
                          <p className="text-[11px] text-gray-500 mt-1">
                            {agenda.waktuMulai && agenda.waktuSelesai
                              ? `${agenda.waktuMulai}–${agenda.waktuSelesai} WITA`
                              : 'Waktu belum tersedia'}
                          </p>
                        </td>
                        <td className="p-3.5 text-gray-600">{agenda.lokasi || '-'}</td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusKegiatan(
                              agenda.statusKegiatan
                            )}`}
                          >
                            {agenda.statusKegiatan}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusLaporan(
                              statusLap
                            )}`}
                          >
                            {statusLap}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="inline-flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAgendaTerpilih(agenda)}
                              className="px-3 py-1.5 border border-gray-200 text-gray-700 rounded-lg font-semibold text-xs cursor-pointer"
                            >
                              Detail
                            </button>
                            {agenda.statusKegiatan === 'Belum Selesai' && !agenda.terkunci && (
                              <button
                                type="button"
                                onClick={() => setAgendaUntukDiselesaikan(agenda)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs cursor-pointer"
                              >
                                Selesaikan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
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
                          ? 'Kegiatan akan muncul setelah proposal disetujui Biro.'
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
                    {agendaTerpilih.kegiatan}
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
                  <p className="font-bold text-gray-800">{agendaTerpilih.pengirim}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Tahun Akademik</p>
                  <p className="font-bold text-gray-800">{agendaTerpilih.tahunAkademik}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Tanggal Pelaksanaan</p>
                  <p className="font-bold text-gray-800">
                    {formatTanggal(agendaTerpilih.tanggalPelaksanaan)}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Waktu Pelaksanaan</p>
                  <p className="font-bold text-gray-800">
                    {agendaTerpilih.waktuMulai && agendaTerpilih.waktuSelesai
                      ? `${agendaTerpilih.waktuMulai}–${agendaTerpilih.waktuSelesai} WITA`
                      : 'Belum tersedia'}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 sm:col-span-2">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Lokasi</p>
                  <p className="font-bold text-gray-800">{agendaTerpilih.lokasi || '-'}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Status Kegiatan</p>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatusKegiatan(
                      agendaTerpilih.statusKegiatan
                    )}`}
                  >
                    {agendaTerpilih.statusKegiatan}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Status Laporan</p>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatusLaporan(
                      statusLaporanDokumen(laporanTerpilih)
                    )}`}
                  >
                    {statusLaporanDokumen(laporanTerpilih)}
                  </span>
                </div>
              </div>

              <div className="border-t border-gray-200/80 pt-5 space-y-3">
                {renderDokumen('Proposal yang Disetujui Biro', proposalTerpilih, agendaTerpilih)}
                {renderDokumen('Laporan Kegiatan', laporanTerpilih, agendaTerpilih)}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-4 mt-6 border-t border-gray-200/80">
                {laporanBelumTerkirim && (
                  <button
                    type="button"
                    disabled={!kegiatanSudahSelesai}
                    onClick={() => handleKeKirimLaporan(agendaTerpilih)}
                    title={
                      kegiatanSudahSelesai
                        ? 'Kirim laporan kegiatan'
                        : 'Terkunci: selesaikan kegiatan terlebih dahulu'
                    }
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition ${
                      kegiatanSudahSelesai
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                        : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    {kegiatanSudahSelesai ? (
                      <Upload className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {kegiatanSudahSelesai
                        ? 'Kirim Laporan Kegiatan'
                        : 'Kirim Laporan (Terkunci)'}
                    </span>
                  </button>
                )}

                {laporanPerluRevisi && laporanTerpilih && (
                  <button
                    type="button"
                    onClick={() => handleKeRevisiDokumen(laporanTerpilih)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold cursor-pointer shadow-sm transition"
                  >
                    <FilePenLine className="w-3.5 h-3.5" />
                    <span>Revisi Laporan</span>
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

      {/* MODAL KONFIRMASI SELESAIKAN KEGIATAN */}
      {agendaUntukDiselesaikan && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAgendaUntukDiselesaikan(null)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200/80 overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <h2 className="text-sm font-bold text-gray-900">Tandai Kegiatan Selesai?</h2>
            </div>
            <div className="p-6">
              <p className="text-xs text-gray-600">
                Apakah kegiatan <strong>{agendaUntukDiselesaikan.kegiatan}</strong> sudah selesai dilaksanakan? Status ini tidak dapat dikembalikan menjadi Belum Selesai.
              </p>
              <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={() => setAgendaUntukDiselesaikan(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleTandaiSelesai}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer shadow-sm"
                >
                  Ya, Selesaikan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgendaKegiatanOrmawa;