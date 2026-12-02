import React, { useEffect, useState } from 'react';

import type {
  DokumenItem,
  KeputusanLaporanBiro,
  KeputusanProposalBiro,
} from '../../types/dokumen';

import {
  ambilSemuaDokumen,
  simpanKeputusanBiro,
  buatAgendaDariProposal,
  kunciAgendaSetelahLaporanDisetujui,
} from '../../utils/dokumenStorage';

export const ProposalLaporan: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);

  // Format Tahun Akademik menggunakan Dropdown
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');

  // State Filter untuk Dokumen
  const [filterJenis, setFilterJenis] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');

  // State Modal Filter & Modal Detail Dokumen Proposal
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  // State Dokumen Proposal yang sedang dipilih
  const [selectedDokumen, setSelectedDokumen] =
    useState<DokumenItem | null>(null);

  const [catatanPemeriksa, setCatatanPemeriksa] = useState('');

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);

  useEffect(() => {
    const muatDokumen = () => {
      const semuaDokumen = ambilSemuaDokumen();

      // Hanya dokumen yang sudah masuk ke antrean Biro
      const dokumenBiro = semuaDokumen.filter(
        (item) => item.statusBiro !== 'Belum Dikirim'
      );

      setDaftarDokumen(dokumenBiro);
    };

    muatDokumen();

    window.addEventListener('storage', muatDokumen);

    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, []);

  const handleAksiStatus = (
    tindakan: KeputusanProposalBiro | KeputusanLaporanBiro
  ) => {
    if (!selectedDokumen) return;

    // Laporan pertanggungjawaban tidak dapat ditolak; hanya Disetujui atau Revisi.
    if (selectedDokumen.dokumen === 'Laporan' && tindakan === 'Ditolak') {
      alert('Laporan kegiatan hanya dapat Disetujui atau diminta Revisi.');
      return;
    }

    // Proposal dan laporan sama-sama wajib memiliki catatan ketika diminta revisi.
    if (tindakan === 'Revisi' || tindakan === 'Ditolak') {
      if (!catatanPemeriksa.trim()) {
        alert('Catatan wajib diisi untuk revisi atau penolakan.');
        return;
      }
    }

    const catatan = catatanPemeriksa.trim();

    const dokumenDiperbarui: DokumenItem = {
      ...selectedDokumen,
      statusBiro: tindakan,
      catatanBiro: catatan,
      keteranganRevisi: tindakan === 'Revisi' ? catatan : undefined,
      tanggalDisetujuiBiro:
        tindakan === 'Disetujui'
          ? new Date().toISOString()
          : selectedDokumen.tanggalDisetujuiBiro,

      riwayatVersi: selectedDokumen.riwayatVersi.map((versi) =>
        versi.versi === selectedDokumen.versiAktif
          ? {
              ...versi,
              statusBiro: tindakan,
              catatanBiro: catatan,
            }
          : versi
      ),

      riwayatPemeriksaan: [
        ...selectedDokumen.riwayatPemeriksaan,
        {
          id: Date.now(),
          pemeriksa: 'Biro',
          tindakan,
          tanggal: new Date().toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          }),
          catatan,
          versiDokumen: selectedDokumen.versiAktif,
        },
      ],
    };

    try {
      // Simpan keputusan Biro terlebih dahulu.
      simpanKeputusanBiro(dokumenDiperbarui);

      // Hanya proposal yang disetujui yang membentuk agenda.
      // Fungsi ini idempotent sehingga tidak membuat agenda ganda.
      if (
        dokumenDiperbarui.dokumen === 'Proposal' &&
        dokumenDiperbarui.statusBiro === 'Disetujui'
      ) {
        buatAgendaDariProposal(dokumenDiperbarui);
      }

      // Laporan yang disetujui mengunci dokumen dan agenda terkait.
      if (
        dokumenDiperbarui.dokumen === 'Laporan' &&
        dokumenDiperbarui.statusBiro === 'Disetujui' &&
        dokumenDiperbarui.agendaId
      ) {
        kunciAgendaSetelahLaporanDisetujui(dokumenDiperbarui.agendaId);
      }

      // Ambil ulang dari storage karena pembuatan agenda juga menyimpan agendaId
      // ke dalam dokumen proposal.
      const semuaDokumen = ambilSemuaDokumen();
      const dokumenTerkini =
        semuaDokumen.find((item) => item.id === dokumenDiperbarui.id) ??
        dokumenDiperbarui;

      setDaftarDokumen(
        semuaDokumen.filter((item) => item.statusBiro !== 'Belum Dikirim')
      );
      setSelectedDokumen(dokumenTerkini);
      setIsDetailModalOpen(false);
      setCatatanPemeriksa('');

      alert(
        dokumenTerkini.dokumen === 'Proposal' && tindakan === 'Disetujui'
          ? 'Proposal berhasil disetujui dan Agenda & Kegiatan berhasil dibuat.'
          : `Dokumen berhasil diberi status: ${tindakan}.`
      );
    } catch (error) {
      console.error('Gagal memproses keputusan Biro:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menyimpan keputusan Biro.'
      );
    }
  };

  const handleDetailClick = (item: DokumenItem) => {
    setSelectedDokumen(item);
    setCatatanPemeriksa('');
    setIsDetailModalOpen(true);
  };

  const handleUnduhFile = (dokumen: DokumenItem) => {
    if (!dokumen.fileUrl) {
      alert('Berkas dokumen tidak tersedia.');
      return;
    }

    const namaFileAktif =
      dokumen.riwayatVersi.find((versi) => versi.versi === dokumen.versiAktif)
        ?.namaFile ||
      dokumen.fileUrl.split('/').pop() ||
      `${dokumen.dokumen}-${dokumen.kegiatan}.pdf`;

    const link = document.createElement('a');
    link.href = dokumen.fileUrl;
    link.download = namaFileAktif;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const dokumenTerfilter = daftarDokumen.filter((item) => {
    const cocokTahun = item.tahunAkademik === tahunAkademik;

    const cocokJenis =
      filterJenis === 'Semua' || item.dokumen === filterJenis;

    const cocokStatus =
      filterStatus === 'Semua' || item.statusBiro === filterStatus;

    const cocokOrmawa =
      filterOrmawa === 'Semua' || item.pengirim === filterOrmawa;

    return cocokTahun && cocokJenis && cocokStatus && cocokOrmawa;
  });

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
              <span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            <a href="/biro/dashboard" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Dashboard
            </a>

            {/* Data Beasiswa (Tetap dengan Dropdown) */}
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
                  <a href="/biro/beasiswa/penerima" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                    Data Penerima
                  </a>
                  <a href="/biro/beasiswa/calon" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                    Data Calon Penerima
                  </a>
                </div>
              )}
            </div>

            <a href="/biro/ormawa" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Data Ormawa
            </a>
            <a href="/biro/pengumuman" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Pengumuman
            </a>

            <a href="/biro/agenda-kegiatan" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Kegiatan
            </a>

            <a href="/biro/proposal" className="block px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg transition">
              Proposal &amp; Laporan
            </a>

            <a href="/biro/rekapitulasi" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Rekapitulasi
            </a>

            <a href="/biro/kelola-profil" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
              Kelola Profil
            </a>
            <a href="/biro/struktur" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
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

      {/* ================= AREA KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">PENGELOLAAN / LAPORAN</p>
            <h1 className="text-xl font-bold text-gray-900">Proposal &amp; Laporan Kegiatan</h1>
            <p className="text-xs text-gray-500 mt-1">Periksa dokumen yang dikirim ormawa dan pantau status pengumpulan.</p>
          </div>
        </div>

        <div className="space-y-6 mb-20 shrink-0 animate-in fade-in duration-200">
          <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tahun akademik</label>
                <div className="relative">
                  <select
                    value={tahunAkademik}
                    onChange={(e) => setTahunAkademik(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white/90 font-medium cursor-pointer appearance-none pr-9"
                  >
                    <option value="2026/2027">2026/2027</option>
                    <option value="2025/2026">2025/2026</option>
                    <option value="2024/2025">2024/2025</option>
                  </select>
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none">
                    ▼
                  </span>
                </div>
              </div>

              <div className="md:col-span-7">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Filter</label>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(true)}
                  className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl text-xs flex justify-between items-center cursor-pointer bg-white/90 text-gray-600 hover:border-blue-400 transition"
                >
                  <span>Filter Berdasarkan Kategori...</span>
                  <span>⚙️</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900 mb-4">Daftar dokumen</h2>
            <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white/50">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-gray-50/80 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-3">KEGIATAN</th>
                    <th className="p-3">ORMAWA</th>
                    <th className="p-3">DOKUMEN</th>
                    <th className="p-3">TAHUN AKADEMIK</th>
                    <th className="p-3">STATUS</th>
                    <th className="p-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dokumenTerfilter.length > 0 ? (
                    dokumenTerfilter.map((item) => (
                      <tr key={item.id} className="hover:bg-white/60 transition">
                        <td className="p-3 font-bold text-gray-900">{item.kegiatan}</td>
                        <td className="p-3 text-gray-600">
                          <div className="font-medium">{item.pengirim}</div>
                          <p className="text-[10px] text-gray-400 mt-1">
                            {item.jalurPengajuan === 'LANGSUNG_BIRO'
                              ? 'Pengajuan langsung'
                              : 'Diteruskan oleh MPM'}
                          </p>
                        </td>
                        <td className="p-3 text-gray-600">{item.dokumen}</td>
                        <td className="p-3 text-gray-600">{item.tahunAkademik}</td>
                        <td className="p-3">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              item.statusBiro === 'Menunggu'
                                ? 'bg-amber-100 text-amber-700'
                                : item.statusBiro === 'Disetujui'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : item.statusBiro === 'Revisi'
                                    ? 'bg-blue-100 text-blue-700'
                                    : item.statusBiro === 'Ditolak'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {item.statusBiro}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDetailClick(item)}
                            className="text-blue-600 hover:underline font-semibold text-xs cursor-pointer"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-400">
                        Tidak ada dokumen yang sesuai dengan filter saat ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ================= FOOTER BAWAH ================= */}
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

      {/* ================= MODAL DETAIL PROPOSAL / LAPORAN ================= */}
      {isDetailModalOpen && selectedDokumen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl p-6 space-y-6 animate-in fade-in zoom-in duration-200 relative border border-gray-100 my-8">
            <div className="flex justify-between items-center border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Detail: {selectedDokumen.kegiatan}
                </h3>

                <p className="text-xs text-gray-500 mt-0.5">
                  {selectedDokumen.pengirim} · Tahun akademik {selectedDokumen.tahunAkademik}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                {selectedDokumen.dokumen === 'Proposal' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs">
                    <div><p className="text-gray-500 mb-1">Tanggal Pelaksanaan</p><p className="font-semibold text-gray-900">{new Date(`${selectedDokumen.tanggalPelaksanaan}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p></div>
                    <div><p className="text-gray-500 mb-1">Waktu Pelaksanaan</p><p className="font-semibold text-gray-900">{selectedDokumen.waktuMulai && selectedDokumen.waktuSelesai ? `${selectedDokumen.waktuMulai}–${selectedDokumen.waktuSelesai} WITA` : 'Belum tersedia'}</p></div>
                    <div className="sm:col-span-2"><p className="text-gray-500 mb-1">Lokasi</p><p className="font-semibold text-gray-900">{selectedDokumen.lokasi}</p></div>
                  </div>
                )}

                <div className="p-4 border border-gray-200/80 bg-white/90 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-red-100 text-red-600 rounded-lg font-bold flex items-center justify-center text-xs shrink-0">PDF</div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-gray-900 truncate">
                        {selectedDokumen.riwayatVersi.find(
                          (versi) => versi.versi === selectedDokumen.versiAktif
                        )?.namaFile || 'Dokumen'}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {selectedDokumen.dokumen} · Versi {selectedDokumen.versiAktif}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUnduhFile(selectedDokumen)}
                      className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer transition"
                    >
                      Unduh File
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">Catatan pemeriksa</label>
                  <textarea
                    rows={3}
                    value={catatanPemeriksa}
                    onChange={(e) => setCatatanPemeriksa(e.target.value)}
                    disabled={selectedDokumen.statusBiro !== 'Menunggu'}
                    placeholder="Isi alasan penolakan atau catatan revisi jika diperlukan."
                    className="w-full p-3 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white/90"
                  ></textarea>
                </div>

                {selectedDokumen.statusBiro === 'Menunggu' ? (
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAksiStatus('Disetujui')}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Terima
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAksiStatus('Revisi')}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Minta Revisi
                    </button>

                    {selectedDokumen.dokumen === 'Proposal' && (
                      <button
                        type="button"
                        onClick={() => handleAksiStatus('Ditolak')}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Tolak
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Keputusan Biro untuk versi ini sudah tercatat sebagai <strong>{selectedDokumen.statusBiro}</strong>.
                    {selectedDokumen.statusBiro === 'Revisi'
                      ? ' Keputusan revisi ini menunggu versi baru dari Ormawa sebelum dapat diperiksa kembali.'
                      : ' Keputusan ini bersifat final dan tidak dapat diubah.'}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-gray-50 p-5 rounded-xl border border-gray-100 space-y-3">
                <p className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  RIWAYAT PEMERIKSAAN
                </p>

                {selectedDokumen.riwayatPemeriksaan.length === 0 ? (
                  <p className="text-xs text-gray-400">
                    Belum ada riwayat pemeriksaan.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {[...selectedDokumen.riwayatPemeriksaan]
                      .reverse()
                      .map((riwayat) => (
                        <div
                          key={riwayat.id}
                          className="border-b border-gray-200 pb-3 last:border-0"
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-xs font-bold text-gray-800">
                              {riwayat.pemeriksa}
                            </span>

                            <span className={`px-2 py-1 rounded-full text-[10px] font-semibold ${
                              riwayat.tindakan === 'Disetujui'
                                ? 'bg-emerald-100 text-emerald-700'
                                : riwayat.tindakan === 'Revisi'
                                  ? 'bg-amber-100 text-amber-700'
                                  : riwayat.tindakan === 'Ditolak'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-blue-100 text-blue-700'
                            }`}>
                              {riwayat.tindakan}
                            </span>
                          </div>

                          <p className="text-[10px] text-gray-400 mt-1">
                            {riwayat.tanggal} · Versi {riwayat.versiDokumen}
                          </p>

                          {riwayat.catatan && (
                            <p className="text-xs text-gray-600 mt-2">
                              Catatan: {riwayat.catatan}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                )}

                <div className="pt-2 border-t border-gray-200">
                  <p className="text-[11px] text-gray-500">
                    Status MPM: <strong>{selectedDokumen.statusMPM}</strong>
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Status Biro: <strong>{selectedDokumen.statusBiro}</strong>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL FILTER (STATUS 3 KOLOM RAPI) ================= */}
      {isFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in duration-200 relative border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-2.5">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Filter Data Dokumen</h3>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer w-6 h-6 flex items-center justify-center rounded-lg hover:bg-gray-100 transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Jenis Dokumen / Kategori</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Semua', 'Proposal', 'Laporan'].map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setFilterJenis(j)}
                      className={`py-1 rounded-xl text-[11px] font-semibold cursor-pointer transition text-center ${filterJenis === j ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {j}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Status</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Semua', 'Menunggu', 'Revisi', 'Diterima', 'Ditolak', 'Disetujui'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFilterStatus(s)}
                      className={`py-1 rounded-xl text-[11px] font-semibold cursor-pointer transition text-center ${filterStatus === s ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Ormawa</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Semua', 'BEM', 'BPM', 'MPM'].map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setFilterOrmawa(o)}
                      className={`py-1 rounded-xl text-[11px] font-semibold cursor-pointer transition text-center ${filterOrmawa === o ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => { setFilterJenis('Semua'); setFilterStatus('Semua'); setFilterOrmawa('Semua'); }}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold rounded-xl transition cursor-pointer shadow-sm"
              >
                RESET
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-1.5 border border-gray-300 text-gray-700 text-[11px] font-semibold rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold rounded-xl cursor-pointer shadow-sm"
                >
                  TERAPKAN
                </button>
              </div>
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
              <span className="font-bold text-gray-800">Biro Kemahasiswaan SI-BEO</span>?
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

export default ProposalLaporan;