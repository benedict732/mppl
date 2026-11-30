import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { AgendaKegiatan, DokumenItem, RolePengirim } from '../../types/dokumen';
import {
  ambilSemuaAgenda,
  ambilSemuaDokumen,
  perbaruiAgenda,
} from '../../utils/dokumenStorage';
import { endSession } from '../../utils/authStorage';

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

const badgeStatus = (status: string): string => {
  switch (status) {
    case 'Selesai':
    case 'Disetujui':
      return 'bg-emerald-100 text-emerald-700';
    case 'Belum Selesai':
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

const statusLaporan = (laporan?: DokumenItem): string => {
  if (!laporan) return 'Belum Dikirim';
  if (laporan.statusBiro === 'Belum Dikirim') return 'Menunggu';
  return laporan.statusBiro;
};

export const AgendaKegiatanOrmawa: React.FC = () => {
  const roleAktif = getRoleAktif();
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [pencarian, setPencarian] = useState('');
  const [agendaTerpilih, setAgendaTerpilih] = useState<AgendaKegiatan | null>(null);
  const [agendaUntukDiselesaikan, setAgendaUntukDiselesaikan] = useState<AgendaKegiatan | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatData = useCallback(() => {
    setDaftarAgenda(ambilSemuaAgenda().filter((agenda) => agenda.pengirim === roleAktif));
    setDaftarDokumen(ambilSemuaDokumen().filter((dokumen) => dokumen.pengirim === roleAktif));
  }, [roleAktif]);

  useEffect(() => {
    muatData();
    window.addEventListener('storage', muatData);
    return () => window.removeEventListener('storage', muatData);
  }, [muatData]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const dokumenById = useMemo(
    () => new Map(daftarDokumen.map((dokumen) => [dokumen.id, dokumen])),
    [daftarDokumen]
  );

  const agendaTerfilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();
    return [...daftarAgenda]
      .filter((agenda) =>
        !kata ||
        agenda.kegiatan.toLowerCase().includes(kata) ||
        agenda.lokasi.toLowerCase().includes(kata)
      )
      .sort((a, b) => a.tanggalPelaksanaan.localeCompare(b.tanggalPelaksanaan));
  }, [daftarAgenda, pencarian]);

  const hitungBelumSelesai = daftarAgenda.filter(
    (agenda) => agenda.statusKegiatan === 'Belum Selesai'
  ).length;
  const hitungSelesai = daftarAgenda.filter(
    (agenda) => agenda.statusKegiatan === 'Selesai'
  ).length;

  const handleTandaiSelesai = () => {
    if (!agendaUntukDiselesaikan) return;
    try {
      perbaruiAgenda({
        ...agendaUntukDiselesaikan,
        statusKegiatan: 'Selesai',
        tanggalDiperbarui: new Date().toISOString(),
      });
      setAgendaUntukDiselesaikan(null);
      muatData();
      if (agendaTerpilih?.id === agendaUntukDiselesaikan.id) {
        setAgendaTerpilih({
          ...agendaUntukDiselesaikan,
          statusKegiatan: 'Selesai',
          tanggalDiperbarui: new Date().toISOString(),
        });
      }
      alert('Status kegiatan berhasil diubah menjadi Selesai.');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal memperbarui status kegiatan.');
    }
  };

  const proposalTerpilih = agendaTerpilih
    ? dokumenById.get(agendaTerpilih.proposalDokumenId)
    : undefined;
  const laporanTerpilih = agendaTerpilih?.laporanDokumenId
    ? dokumenById.get(agendaTerpilih.laporanDokumenId)
    : undefined;

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <SidebarAdmin
        currentMenu="agenda-kegiatan"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        <div className="mb-6 shrink-0">
          <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
            PENGELOLAAN / KEGIATAN
          </p>
          <h1 className="text-xl font-bold text-gray-900">Kegiatan</h1>
          <p className="text-xs text-gray-500 mt-1">
            Daftar kegiatan {roleAktif} yang telah disetujui oleh Biro Kemahasiswaan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 shrink-0">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-xs text-gray-500">Total Kegiatan</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{daftarAgenda.length}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-xs text-gray-500">Belum Selesai</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{hitungBelumSelesai}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-xs text-gray-500">Selesai</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{hitungSelesai}</p>
          </div>
        </div>

        <section className="bg-white p-5 md:p-6 rounded-2xl border border-gray-100 shadow-sm mb-20 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Daftar Kegiatan</h2>
              <p className="text-xs text-gray-500 mt-1">Kegiatan dibuat otomatis setelah proposal disetujui Biro.</p>
            </div>
            <input
              type="search"
              value={pencarian}
              onChange={(event) => setPencarian(event.target.value)}
              placeholder="Cari kegiatan atau lokasi..."
              className="w-full sm:w-64 px-4 py-2.5 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>

          <div className="overflow-x-auto border border-gray-100 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-gray-50 text-[10px] text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Nama Kegiatan</th>
                  <th className="py-3 px-4">Tanggal &amp; Waktu</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-center">Status Kegiatan</th>
                  <th className="py-3 px-4 text-center">Status Laporan</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {agendaTerfilter.length > 0 ? agendaTerfilter.map((agenda) => {
                  const laporan = agenda.laporanDokumenId
                    ? dokumenById.get(agenda.laporanDokumenId)
                    : undefined;
                  const status = statusLaporan(laporan);
                  return (
                    <tr key={agenda.id} className="hover:bg-gray-50/70">
                      <td className="py-4 px-4 font-semibold text-gray-900">{agenda.kegiatan}</td>
                      <td className="py-4 px-4 text-gray-600">
                        <p>{formatTanggal(agenda.tanggalPelaksanaan)}</p>
                        <p className="text-[11px] text-gray-500 mt-1">
                          {agenda.waktuMulai && agenda.waktuSelesai ? `${agenda.waktuMulai}–${agenda.waktuSelesai} WITA` : 'Waktu belum tersedia'}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-gray-600">{agenda.lokasi || '-'}</td>
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatus(agenda.statusKegiatan)}`}>
                          {agenda.statusKegiatan}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${badgeStatus(status)}`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAgendaTerpilih(agenda)}
                            className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold cursor-pointer"
                          >
                            Detail
                          </button>
                          {agenda.statusKegiatan === 'Belum Selesai' && !agenda.terkunci && (
                            <button
                              type="button"
                              onClick={() => setAgendaUntukDiselesaikan(agenda)}
                              className="px-3 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
                            >
                              Selesaikan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={6} className="py-12 px-4 text-center text-gray-500">
                      {pencarian
                        ? 'Tidak ada kegiatan yang sesuai dengan pencarian.'
                        : 'Belum ada kegiatan. Kegiatan akan muncul setelah proposal disetujui Biro.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100" />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span>
              <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {agendaTerpilih && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setAgendaTerpilih(null)}>
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Detail Kegiatan</p>
                <h2 className="text-lg font-bold text-gray-900 mt-1">{agendaTerpilih.kegiatan}</h2>
              </div>
              <button type="button" onClick={() => setAgendaTerpilih(null)} className="text-gray-400 hover:text-gray-700 text-xl cursor-pointer">×</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mb-6">
              <div><p className="text-gray-400 mb-1">Penyelenggara</p><p className="font-semibold">{agendaTerpilih.pengirim}</p></div>
              <div><p className="text-gray-400 mb-1">Tanggal Pelaksanaan</p><p className="font-semibold">{formatTanggal(agendaTerpilih.tanggalPelaksanaan)}</p></div>
              <div><p className="text-gray-400 mb-1">Waktu Pelaksanaan</p><p className="font-semibold">{agendaTerpilih.waktuMulai && agendaTerpilih.waktuSelesai ? `${agendaTerpilih.waktuMulai}–${agendaTerpilih.waktuSelesai} WITA` : 'Belum tersedia'}</p></div>
              <div><p className="text-gray-400 mb-1">Lokasi</p><p className="font-semibold">{agendaTerpilih.lokasi || '-'}</p></div>
              <div><p className="text-gray-400 mb-1">Tahun Akademik</p><p className="font-semibold">{agendaTerpilih.tahunAkademik}</p></div>
              <div><p className="text-gray-400 mb-1">Status Kegiatan</p><span className={`inline-block px-3 py-1 rounded-full font-semibold ${badgeStatus(agendaTerpilih.statusKegiatan)}`}>{agendaTerpilih.statusKegiatan}</span></div>
              <div><p className="text-gray-400 mb-1">Status Laporan</p><span className={`inline-block px-3 py-1 rounded-full font-semibold ${badgeStatus(statusLaporan(laporanTerpilih))}`}>{statusLaporan(laporanTerpilih)}</span></div>
            </div>

            <div className="border-t border-gray-100 pt-5 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-gray-900 mb-2">Proposal yang Disetujui Biro</h3>
                {proposalTerpilih ? (
                  <div className="bg-gray-50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">{proposalTerpilih.kegiatan}</p>
                      <p className="text-gray-500 mt-1">Versi {proposalTerpilih.versiAktif} · Status {proposalTerpilih.statusBiro}</p>
                    </div>
                    {proposalTerpilih.fileUrl && (
                      <a href={proposalTerpilih.fileUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-blue-700 hover:underline">Buka file proposal</a>
                    )}
                  </div>
                ) : <p className="text-xs text-gray-500">Data proposal tidak ditemukan.</p>}
              </div>

              <div>
                <h3 className="text-xs font-bold text-gray-900 mb-2">Laporan Kegiatan</h3>
                {laporanTerpilih ? (
                  <div className="bg-gray-50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">{laporanTerpilih.kegiatan}</p>
                      <p className="text-gray-500 mt-1">Versi {laporanTerpilih.versiAktif} · Status {laporanTerpilih.statusBiro}</p>
                    </div>
                    {laporanTerpilih.fileUrl && (
                      <a href={laporanTerpilih.fileUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-blue-700 hover:underline">Buka file laporan</a>
                    )}
                  </div>
                ) : <p className="text-xs text-gray-500">Laporan belum dikirim.</p>}
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button type="button" onClick={() => setAgendaTerpilih(null)} className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200 cursor-pointer">Tutup</button>
            </div>
          </div>
        </div>
      )}

      {agendaUntukDiselesaikan && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setAgendaUntukDiselesaikan(null)}>
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl p-6" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-base font-bold text-gray-900">Tandai Kegiatan Selesai?</h2>
            <p className="text-xs text-gray-600 mt-2">
              Apakah kegiatan <strong>{agendaUntukDiselesaikan.kegiatan}</strong> sudah selesai dilaksanakan? Status ini tidak dapat dikembalikan menjadi Belum Selesai.
            </p>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" onClick={() => setAgendaUntukDiselesaikan(null)} className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="button" onClick={handleTandaiSelesai} className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer">Ya, Selesaikan</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">{roleAktif} SI-BEO</span>?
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

export default AgendaKegiatanOrmawa;