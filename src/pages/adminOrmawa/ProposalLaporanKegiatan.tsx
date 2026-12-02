import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import { endSession } from '../../utils/authStorage';

import type {
  DokumenItem,
  RolePengirim,
} from '../../types/dokumen';

import { ambilSemuaDokumen } from '../../utils/dokumenStorage';

export const ProposalLaporanKegiatan: React.FC = () => {
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');

  // Menentukan Ormawa berdasarkan halaman yang sedang dibuka
  const prefix = window.location.pathname.split('/')[1] || 'bem';

  const pengirimAktif: RolePengirim =
    prefix === 'bpm'
      ? 'BPM'
      : prefix === 'mpm'
        ? 'MPM'
        : 'BEM';

  // Mengambil dokumen dari penyimpanan bersama
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  useEffect(() => {
    const muatDokumen = () => {
      // 1. Ambil data terbaru dari penyimpanan bersama
      const dokumenBersama = ambilSemuaDokumen();

      // 2. Ambil data lama sebagai cadangan/migrasi
      const prefix = window.location.pathname.split('/')[1] || 'bem';
      const storageKey = `sibeo_dokumen_${prefix}`;

      let dokumenLama: DokumenItem[] = [];

      try {
        dokumenLama = JSON.parse(
          localStorage.getItem(storageKey) || '[]'
        ) as DokumenItem[];
      } catch (error) {
        console.error('Gagal membaca data dokumen lama:', error);
      }

      // 3. Gabungkan data dengan prioritas pada penyimpanan bersama
      const dokumenGabungan = new Map<number, DokumenItem>();

      dokumenLama.forEach((item) => {
        dokumenGabungan.set(item.id, item);
      });

      dokumenBersama.forEach((item) => {
        dokumenGabungan.set(item.id, item);
      });

      // 4. Ambil hanya dokumen milik Ormawa yang sedang login
      const hasilAkhir = Array.from(dokumenGabungan.values()).filter(
        (item) => item.pengirim === pengirimAktif
      );

      setDaftarDokumen(hasilAkhir);
    };

    muatDokumen();

    // Memperbarui data jika penyimpanan berubah dari tab lain
    window.addEventListener('storage', muatDokumen);

    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, [pengirimAktif]);

  const [selectedDokumen, setSelectedDokumen] = useState<DokumenItem | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [showTambahModal, setShowTambahModal] = useState(false);
  const [jenisDokumenBaru, setJenisDokumenBaru] = useState<'Proposal' | 'Laporan' | null>(null);

  const navigate = useNavigate();

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handlePeriksa = (item: DokumenItem) => {
    setSelectedDokumen(item);
    setShowModal(true);
  };

  const handleTambahDokumen = () => {
    if (!jenisDokumenBaru) return;

    const prefix = window.location.pathname.split('/')[1] || 'ormawa';

    navigate(`/${prefix}/pengumpulan?jenis=${jenisDokumenBaru}`);

    setShowTambahModal(false);
    setJenisDokumenBaru(null);
  };

  const filteredDokumen = daftarDokumen.filter(
    (item) => item.tahunAkademik === tahunAkademik
  );

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">

      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="proposal"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header & Tombol Tambah Dokumen */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              LAPORAN / VERIFIKASI
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              Proposal &amp; Laporan Kegiatan
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Kelola dokumen kegiatan dan pantau status pemeriksaannya.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowTambahModal(true)}
            className="inline-flex items-center justify-center gap-1 px-5 py-2.5 bg-[#1B437C] hover:bg-[#15345F] text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer shrink-0"
          >
            <span className="text-base leading-none"></span>
            <span>Tambah Dokumen</span>
          </button>
        </div>

        {/* Card Filter Tahun Akademik (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-6 shrink-0">
          <label className="block text-[11px] font-bold text-gray-700 mb-2">
            Tahun akademik
          </label>
          <div className="max-w-xs">
            <select
              value={tahunAkademik}
              onChange={(e) => setTahunAkademik(e.target.value)}
              className="w-full px-4 py-2.5 bg-white/90 border border-gray-200/80 rounded-xl text-xs font-medium text-gray-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-sm transition"
            >
              <option value="2026/2027">2026/2027</option>
              <option value="2025/2026">2025/2026</option>
              <option value="2024/2025">2024/2025</option>
            </select>
          </div>
        </div>

        {/* Card Tabel Daftar Dokumen (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-20 shrink-0">
          <h2 className="text-sm font-bold text-gray-900 mb-4">
            Daftar dokumen
          </h2>

          <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white/50">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">KEGIATAN</th>
                  <th className="py-3 px-4">DOKUMEN</th>
                  <th className="py-3 px-4">TAHUN AKADEMIK</th>
                  <th className="py-3 px-4 text-center">STATUS MPM</th>
                  <th className="py-3 px-4 text-center">STATUS BIRO</th>
                  <th className="py-3 px-4 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredDokumen.length > 0 ? (
                  filteredDokumen.map((doc) => (
                    <tr key={doc.id} className="hover:bg-white/60 transition">
                      <td className="py-3.5 px-4 font-bold text-gray-900">
                        {doc.kegiatan}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">
                        {doc.dokumen}
                      </td>
                      <td className="py-3.5 px-4 text-gray-500">
                        {doc.tahunAkademik}
                      </td>
                      {/* STATUS MPM */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-[11px] font-semibold rounded-full ${
                            doc.statusMPM === 'Menunggu'
                              ? 'bg-amber-100 text-amber-800'
                              : doc.statusMPM === 'Diteruskan'
                                ? 'bg-emerald-100 text-emerald-700'
                                : doc.statusMPM === 'Revisi'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {doc.statusMPM}
                        </span>
                      </td>

                      {/* STATUS BIRO */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-[11px] font-semibold rounded-full ${
                            doc.statusBiro === 'Menunggu'
                              ? 'bg-amber-100 text-amber-800'
                              : doc.statusBiro === 'Disetujui'
                                ? 'bg-emerald-100 text-emerald-700'
                                : doc.statusBiro === 'Revisi'
                                  ? 'bg-blue-100 text-blue-700'
                                  : doc.statusBiro === 'Ditolak'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {doc.statusBiro}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handlePeriksa(doc)}
                          className="text-blue-600 hover:text-blue-800 font-bold text-xs cursor-pointer transition underline-offset-2 hover:underline"
                        >
                          Lihat Detail
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400">
                      Tidak ada dokumen untuk tahun akademik {tahunAkademik}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= FOOTER BAWAH (TANPA BLOK KONTAK KAMPUS) ================= */}
        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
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

      {/* ================= MODAL DETAIL PEMERIKSAAN DOKUMEN ================= */}
      {showModal && selectedDokumen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in duration-200 border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start gap-3 border-b border-gray-100 pb-4">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                  Detail Dokumen · {selectedDokumen.dokumen}
                </p>
                <div className="mt-1.5 rounded-xl border border-blue-200/80 bg-gradient-to-r from-blue-50 via-indigo-50/70 to-blue-50 px-3.5 py-2.5 shadow-2xs">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1B437C]">
                    Nama Kegiatan
                  </span>
                  <h3 className="mt-0.5 text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words">
                    {selectedDokumen.kegiatan}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Jenis Dokumen</span>
                  <span className="font-semibold text-gray-800">{selectedDokumen.dokumen}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Tahun Akademik</span>
                  <span className="font-semibold text-gray-800">{selectedDokumen.tahunAkademik}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Tanggal Pengajuan</span>
                  <span className="font-semibold text-gray-800">{selectedDokumen.tanggalPengajuan}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Status Pemeriksaan MPM
                  </span>
                  <span className="font-semibold text-gray-800">
                    {selectedDokumen.statusMPM}
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Status Pemeriksaan Biro
                  </span>
                  <span className="font-semibold text-gray-800">
                    {selectedDokumen.statusBiro}
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Versi Aktif
                  </span>
                  <span className="font-semibold text-gray-800">
                    v{selectedDokumen.versiAktif}
                  </span>
                </div>
              </div>

              {selectedDokumen.dokumen === 'Laporan' && (selectedDokumen.terkunci || selectedDokumen.statusBiro === 'Disetujui') && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold">
                  Laporan ini telah disetujui Biro dan dikunci. File maupun versi baru tidak dapat dikirim.
                </div>
              )}

              <div>
                <label className="block text-gray-600 font-bold mb-1">
                  Catatan Pemeriksaan MPM
                </label>
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-gray-700 leading-relaxed">
                  {selectedDokumen.catatanMPM || 'Belum ada catatan dari MPM.'}
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-bold mb-1">
                  Catatan Pemeriksaan Biro
                </label>
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-gray-700 leading-relaxed">
                  {selectedDokumen.catatanBiro || 'Belum ada catatan dari Biro.'}
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-bold mb-1">Berkas Terlampir</label>
                <div className="flex items-center justify-between p-3 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 transition">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">📄</span>
                    <span className="font-medium text-gray-800">{selectedDokumen.fileUrl}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => alert(`Mengunduh berkas: ${selectedDokumen.fileUrl}`)}
                    className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg text-[11px] transition cursor-pointer"
                  >
                    Unduh File
                  </button>
                </div>

                {/* ================= RIWAYAT VERSI DOKUMEN ================= */}
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-gray-600 font-bold">
                      Riwayat Versi Dokumen
                    </label>

                    <span className="text-[10px] font-semibold text-[#1B437C] bg-blue-50 px-2.5 py-1 rounded-full">
                      {selectedDokumen.riwayatVersi.length} Versi
                    </span>
                  </div>

                  <div className="space-y-3">
                    {[...selectedDokumen.riwayatVersi]
                      .sort((a, b) => b.versi - a.versi)
                      .map((versi) => (
                        <div
                          key={versi.versi}
                          className="p-3.5 border border-gray-200 rounded-xl bg-white"
                        >
                          <div className="flex justify-between items-start gap-3">
                            <div>
                              <p className="text-xs font-bold text-gray-800">
                                Versi {versi.versi}
                                {versi.versi === selectedDokumen.versiAktif && (
                                  <span className="ml-2 text-[9px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                                    Terbaru
                                  </span>
                                )}
                              </p>

                              <p className="text-[10px] text-gray-400 mt-1">
                                Dikirim: {versi.tanggalKirim}
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2 mt-2">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                                MPM: {versi.statusMPM}
                              </span>

                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                                Biro: {versi.statusBiro}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 flex items-center gap-2 p-2.5 bg-gray-50 rounded-lg">
                            <span>📄</span>
                            <span className="text-[11px] text-gray-700 font-medium break-all">
                              {versi.namaFile}
                            </span>
                          </div>

                          <div className="mt-3 space-y-2">
                            <div>
                              <p className="text-[10px] font-bold text-gray-500 mb-1">
                                Catatan MPM
                              </p>
                              <p className="text-[11px] text-gray-600 leading-relaxed">
                                {versi.catatanMPM || 'Belum ada catatan MPM.'}
                              </p>
                            </div>

                            <div>
                              <p className="text-[10px] font-bold text-gray-500 mb-1">
                                Catatan Biro
                              </p>
                              <p className="text-[11px] text-gray-600 leading-relaxed">
                                {versi.catatanBiro || 'Belum ada catatan Biro.'}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              {(
                !selectedDokumen.terkunci &&
                (selectedDokumen.statusBiro === 'Revisi' ||
                  (selectedDokumen.dokumen === 'Proposal' &&
                    selectedDokumen.statusBiro === 'Belum Dikirim' &&
                    selectedDokumen.statusMPM === 'Revisi'))
              ) ? (
                <button
                  type="button"
                  onClick={() => {
                    const prefix = window.location.pathname.split('/')[1] || 'ormawa';

                    navigate(
                      `/${prefix}/revisi?docId=${selectedDokumen.id}`
                    );
                  }}
                  className="px-4 py-2.5 bg-[#1B437C] hover:bg-[#15345F] text-white rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Perbaiki Dokumen
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH DOKUMEN ================= */}
      {showTambahModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-gray-100">

            <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-5">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Tambah Dokumen
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Pilih jenis dokumen yang ingin dikumpulkan.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowTambahModal(false);
                  setJenisDokumenBaru(null);
                }}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setJenisDokumenBaru('Proposal')}
                className={`w-full flex items-center gap-3 p-4 rounded-xl border text-left transition cursor-pointer ${
                  jenisDokumenBaru === 'Proposal'
                    ? 'border-[#1B437C] bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-blue-100 text-[#1B437C] flex items-center justify-center">
                  <span className="text-lg">📄</span>
                </div>

                <div>
                  <p className="text-sm font-bold text-gray-800">
                    Proposal Kegiatan
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Mengumpulkan proposal kegiatan.
                  </p>
                </div>

                <div className="ml-auto">
                  {jenisDokumenBaru === 'Proposal' && (
                    <span className="text-[#1B437C] font-bold">✓</span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setJenisDokumenBaru('Laporan')}
                className={`w-full flex items-center gap-3 p-4 rounded-xl border text-left transition cursor-pointer ${
                  jenisDokumenBaru === 'Laporan'
                    ? 'border-[#1B437C] bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <span className="text-lg">📋</span>
                </div>

                <div>
                  <p className="text-sm font-bold text-gray-800">
                    Laporan Kegiatan
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Mengumpulkan laporan pertanggungjawaban kegiatan.
                  </p>
                </div>

                <div className="ml-auto">
                  {jenisDokumenBaru === 'Laporan' && (
                    <span className="text-[#1B437C] font-bold">✓</span>
                  )}
                </div>
              </button>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowTambahModal(false);
                  setJenisDokumenBaru(null);
                }}
                className="px-4 py-2.5 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition cursor-pointer"
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleTambahDokumen}
                disabled={!jenisDokumenBaru}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#1B437C] hover:bg-[#15345F] disabled:bg-gray-300 disabled:cursor-not-allowed rounded-xl transition cursor-pointer"
              >
                Lanjutkan
              </button>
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
              <span className="font-bold text-gray-800">{pengirimAktif} SI-BEO</span>?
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

export default ProposalLaporanKegiatan;