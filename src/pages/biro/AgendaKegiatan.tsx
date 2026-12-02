import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AgendaKegiatan as AgendaKegiatanData,
  DokumenItem,
  RolePengirim,
} from '../../types/dokumen';
import { ambilSemuaAgenda, ambilSemuaDokumen } from '../../utils/dokumenStorage';

type StatusLaporan = 'Belum Dikirim' | 'Menunggu' | 'Revisi' | 'Disetujui' | 'Ditolak';

type AgendaDenganDokumen = {
  agenda: AgendaKegiatanData;
  proposal?: DokumenItem;
  laporan?: DokumenItem;
  statusLaporan: StatusLaporan;
};

const TAHUN_AKADEMIK_BAWAAN = ['2026/2027', '2025/2026', '2024/2025'];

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

const AgendaKegiatan: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatanData[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [filterTahunAkademik, setFilterTahunAkademik] = useState('Semua');
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterStatusKegiatan, setFilterStatusKegiatan] = useState('Semua');
  const [filterLaporan, setFilterLaporan] = useState('Semua');
  const [pencarian, setPencarian] = useState('');
  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaDenganDokumen | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatData = useCallback(() => {
    setDaftarAgenda(ambilSemuaAgenda());
    setDaftarDokumen(ambilSemuaDokumen());
  }, []);

  useEffect(() => {
    muatData();
    window.addEventListener('storage', muatData);
    return () => window.removeEventListener('storage', muatData);
  }, [muatData]);

  const pilihanTahunAkademik = useMemo(() => {
    const tahunDariAgenda = daftarAgenda
      .map((item) => item.tahunAkademik?.trim())
      .filter((tahun): tahun is string => Boolean(tahun));
    return Array.from(new Set([...TAHUN_AKADEMIK_BAWAAN, ...tahunDariAgenda])).sort((a, b) =>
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

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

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
    <div className="rounded-xl border border-gray-200 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
        {dokumen && (
          <button
            type="button"
            onClick={() => bukaFile(dokumen)}
            className="shrink-0 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition cursor-pointer"
          >
            Lihat file
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <div className="flex flex-1">
        {/* SIDEBAR KIRI */}
        <aside className="w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 sticky top-0 h-screen overflow-y-auto">
          <div>
            {/* LOGO KAMPUS DI ATAS SIDEBAR */}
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
                <span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span>
              </div>
            </div>

            <nav className="space-y-1 text-xs">
              <a
                href="/biro/dashboard"
                className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
              >
                Dashboard
              </a>

              {/* ACCORDION DATA BEASISWA */}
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
                className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition"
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
                className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition"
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
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              <span>Logout</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 p-6 md:p-8 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
                JADWAL &amp; ACARA
              </p>
              <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Kegiatan Ormawa</h1>
              <p className="text-xs text-gray-500 mt-1">
                Daftar agenda yang terbentuk dari proposal Ormawa yang telah disetujui Biro.
              </p>
            </div>

            <div className="shrink-0">
              <label htmlFor="filter-tahun-akademik" className="sr-only">
                Tahun Akademik
              </label>
              <select
                id="filter-tahun-akademik"
                value={filterTahunAkademik}
                onChange={(event) => setFilterTahunAkademik(event.target.value)}
                className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 shadow-sm outline-none focus:ring-2 focus:ring-blue-200 cursor-pointer"
              >
                <option value="Semua">Semua Tahun Akademik</option>
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
              <p className="text-xs text-gray-500">Total Agenda</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{daftarAgenda.length}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
              <p className="text-xs text-gray-500">Belum Selesai</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {daftarAgenda.filter((item) => item.statusKegiatan === 'Belum Selesai').length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
              <p className="text-xs text-gray-500">Selesai</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {daftarAgenda.filter((item) => item.statusKegiatan === 'Selesai').length}
              </p>
            </div>
          </div>

          <section className="bg-white/80 p-5 md:p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-5">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Cari kegiatan
                </label>
                <input
                  value={pencarian}
                  onChange={(event) => setPencarian(event.target.value)}
                  placeholder="Nama kegiatan atau Ormawa..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Ormawa
                </label>
                <select
                  value={filterOrmawa}
                  onChange={(event) => setFilterOrmawa(event.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs bg-white"
                >
                  <option value="Semua">Semua Ormawa</option>
                  {(['BEM', 'BPM', 'MPM'] as RolePengirim[]).map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Status kegiatan
                </label>
                <select
                  value={filterStatusKegiatan}
                  onChange={(event) => setFilterStatusKegiatan(event.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs bg-white"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Belum Selesai">Belum Selesai</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Status laporan
                </label>
                <select
                  value={filterLaporan}
                  onChange={(event) => setFilterLaporan(event.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs bg-white"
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
              </div>
            </div>

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-900">
                Daftar Agenda &amp; Status Laporan ({agendaTerfilter.length})
              </h2>
            </div>

            <div className="overflow-x-auto border border-gray-100 rounded-xl">
              <table className="w-full min-w-[850px] text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-3">KEGIATAN</th>
                    <th className="p-3">TANGGAL &amp; WAKTU</th>
                    <th className="p-3">LOKASI</th>
                    <th className="p-3">STATUS KEGIATAN</th>
                    <th className="p-3">STATUS LAPORAN</th>
                    <th className="p-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {agendaTerfilter.length > 0 ? (
                    agendaTerfilter.map((item) => (
                      <tr key={item.agenda.id} className="hover:bg-gray-50/70 align-top">
                        <td className="p-3">
                          <p className="font-bold text-gray-900">{item.agenda.kegiatan}</p>
                          <p className="text-[11px] text-gray-500 mt-1">{item.agenda.pengirim}</p>
                        </td>
                        <td className="p-3 text-gray-700 whitespace-nowrap">
                          <p>{formatTanggal(item.agenda.tanggalPelaksanaan)}</p>
                          <p className="text-[11px] text-gray-500 mt-1">
                            {item.agenda.waktuMulai && item.agenda.waktuSelesai
                              ? `${item.agenda.waktuMulai}–${item.agenda.waktuSelesai} WITA`
                              : 'Waktu belum tersedia'}
                          </p>
                        </td>
                        <td className="p-3 text-gray-600">{item.agenda.lokasi || '-'}</td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusKegiatan(
                              item.agenda.statusKegiatan
                            )}`}
                          >
                            {item.agenda.statusKegiatan}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${badgeStatusLaporan(
                              item.statusLaporan
                            )}`}
                          >
                            {item.statusLaporan}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => bukaDetail(item)}
                            className="text-blue-700 hover:underline font-semibold cursor-pointer"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-xs text-gray-500">
                        {daftarAgenda.length === 0
                          ? 'Belum ada agenda. Agenda akan muncul setelah proposal Ormawa disetujui Biro.'
                          : 'Tidak ada agenda yang sesuai dengan filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="pt-6 mt-8 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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

      {agendaTerpilih && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAgendaTerpilih(null)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">
                  Detail Agenda
                </p>
                <h2 className="text-lg font-bold text-gray-900 mt-1">
                  {agendaTerpilih.agenda.kegiatan}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="text-gray-400 hover:text-gray-700 text-xl cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mb-6">
              <div>
                <p className="text-gray-400 mb-1">Penyelenggara</p>
                <p className="font-semibold">{agendaTerpilih.agenda.pengirim}</p>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Tanggal Pelaksanaan</p>
                <p className="font-semibold">
                  {formatTanggal(agendaTerpilih.agenda.tanggalPelaksanaan)}
                </p>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Waktu Pelaksanaan</p>
                <p className="font-semibold">
                  {agendaTerpilih.agenda.waktuMulai && agendaTerpilih.agenda.waktuSelesai
                    ? `${agendaTerpilih.agenda.waktuMulai}–${agendaTerpilih.agenda.waktuSelesai} WITA`
                    : 'Belum tersedia'}
                </p>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Lokasi</p>
                <p className="font-semibold">{agendaTerpilih.agenda.lokasi || '-'}</p>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Tahun Akademik</p>
                <p className="font-semibold">{agendaTerpilih.agenda.tahunAkademik}</p>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Status Kegiatan</p>
                <span
                  className={`inline-block px-3 py-1 rounded-full font-semibold ${badgeStatusKegiatan(
                    agendaTerpilih.agenda.statusKegiatan
                  )}`}
                >
                  {agendaTerpilih.agenda.statusKegiatan}
                </span>
              </div>
              <div>
                <p className="text-gray-400 mb-1">Status Laporan</p>
                <span
                  className={`inline-block px-3 py-1 rounded-full font-semibold ${badgeStatusLaporan(
                    agendaTerpilih.statusLaporan
                  )}`}
                >
                  {agendaTerpilih.statusLaporan}
                </span>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-5 space-y-4">
              {renderDokumen('Proposal yang Disetujui Biro', agendaTerpilih.proposal)}
              {renderDokumen('Laporan Kegiatan', agendaTerpilih.laporan)}
            </div>
            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={() => setAgendaTerpilih(null)}
                className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200 transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {isLogoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setIsLogoutModalOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin{' '}
              <strong className="text-gray-800">Biro Kemahasiswaan SI-BEO</strong>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow transition cursor-pointer"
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

export default AgendaKegiatan;