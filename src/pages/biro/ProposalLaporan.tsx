import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, FileCheck2, FileText, X } from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';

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

const buatOpsiTahunAkademik = (sekarang: Date = new Date()): string[] => {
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

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

const textareaFieldClass =
  'w-full p-3.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 resize-y transition-colors disabled:bg-slate-100/90 disabled:text-slate-500 disabled:cursor-not-allowed';

export const ProposalLaporan: React.FC = () => {
  // State Filter Dropdown berjejer
  const opsiTahunAkademik = useMemo(() => buatOpsiTahunAkademik(), []);
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');
  const [filterOrmawa, setFilterOrmawa] = useState('Semua');
  const [filterJenis, setFilterJenis] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');

  // State Modal Detail Dokumen Proposal
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // State Dokumen Proposal yang sedang dipilih
  const [selectedDokumen, setSelectedDokumen] =
    useState<DokumenItem | null>(null);

  const [catatanPemeriksa, setCatatanPemeriksa] = useState('');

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
    const cocokTahun =
      tahunAkademik === 'Semua' || item.tahunAkademik === tahunAkademik;

    const cocokOrmawa =
      filterOrmawa === 'Semua' || item.pengirim === filterOrmawa;

    const cocokJenis =
      filterJenis === 'Semua' || item.dokumen === filterJenis;

    const cocokStatus =
      filterStatus === 'Semua' || item.statusBiro === filterStatus;

    return cocokTahun && cocokOrmawa && cocokJenis && cocokStatus;
  });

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
      <SidebarBiro currentMenu="proposal" />

      {/* ================= AREA KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              PENGELOLAAN / LAPORAN
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Proposal &amp; Laporan Kegiatan
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Periksa dokumen yang dikirim ormawa dan pantau status pengumpulan.
            </p>
          </div>
        </div>

        {/* Kartu Filter */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6 shrink-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Tahun akademik
              </label>
              <div className="relative">
                <select
                  value={tahunAkademik}
                  onChange={(e) => setTahunAkademik(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Tahun</option>
                  {opsiTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Ormawa
              </label>
              <div className="relative">
                <select
                  value={filterOrmawa}
                  onChange={(e) => setFilterOrmawa(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Ormawa</option>
                  <option value="BEM">BEM</option>
                  <option value="BPM">BPM</option>
                  <option value="MPM">MPM</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Jenis dokumen
              </label>
              <div className="relative">
                <select
                  value={filterJenis}
                  onChange={(e) => setFilterJenis(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Jenis</option>
                  <option value="Proposal">Proposal</option>
                  <option value="Laporan">Laporan</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                Status
              </label>
              <div className="relative">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Menunggu">Menunggu</option>
                  <option value="Revisi">Revisi</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Diterima">Diterima</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* Kartu Tabel Daftar Dokumen */}
        <section
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-24 shrink-0"
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Daftar dokumen</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Menampilkan pengajuan proposal dan laporan kegiatan dari ormawa
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Dokumen: <span className="text-[#1B5299]">{dokumenTerfilter.length} Berkas</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">KEGIATAN</th>
                  <th className="p-3.5">ORMAWA</th>
                  <th className="p-3.5">DOKUMEN</th>
                  <th className="p-3.5 text-center">TAHUN AKADEMIK</th>
                  <th className="p-3.5 text-center">STATUS</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dokumenTerfilter.length > 0 ? (
                  dokumenTerfilter.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="p-3.5 font-bold text-gray-900">{item.kegiatan}</td>
                      <td className="p-3.5 text-gray-600">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 text-gray-700">
                          {item.pengirim}
                        </span>
                        <p className="text-[10px] text-gray-400 mt-1">
                          {item.jalurPengajuan === 'LANGSUNG_BIRO'
                            ? 'Pengajuan langsung'
                            : 'Diteruskan oleh MPM'}
                        </p>
                      </td>
                      <td className="p-3.5 font-medium text-gray-700">{item.dokumen}</td>
                      <td className="p-3.5 text-center text-gray-600 font-medium">{item.tahunAkademik}</td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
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
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDetailClick(item)}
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
                        Tidak ada dokumen yang sesuai dengan filter saat ini
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Coba ubah pilihan tahun akademik, ormawa, jenis dokumen, atau status di atas.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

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
          <div className="animate-card-enter bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200/80 my-8">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm shrink-0">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 truncate">
                    Detail: {selectedDokumen.kegiatan}
                  </h3>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {selectedDokumen.pengirim} · Tahun akademik {selectedDokumen.tahunAkademik}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-h-[78vh] overflow-y-auto">
              <div className="lg:col-span-7 space-y-4">
                {selectedDokumen.dokumen === 'Proposal' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Tanggal Pelaksanaan</p>
                      <p className="font-bold text-gray-900">
                        {new Date(`${selectedDokumen.tanggalPelaksanaan}T00:00:00`).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Waktu Pelaksanaan</p>
                      <p className="font-bold text-gray-900">
                        {selectedDokumen.waktuMulai && selectedDokumen.waktuSelesai
                          ? `${selectedDokumen.waktuMulai}–${selectedDokumen.waktuSelesai} WITA`
                          : 'Belum tersedia'}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase mb-0.5">Lokasi</p>
                      <p className="font-bold text-gray-900">{selectedDokumen.lokasi}</p>
                    </div>
                  </div>
                )}

                <div className="p-4 border border-slate-200 bg-slate-50/70 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-red-100 text-red-600 rounded-xl font-bold flex items-center justify-center text-xs shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-gray-900 truncate">
                        {selectedDokumen.riwayatVersi.find(
                          (versi) => versi.versi === selectedDokumen.versiAktif
                        )?.namaFile || 'Dokumen'}
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {selectedDokumen.dokumen} · Versi {selectedDokumen.versiAktif}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUnduhFile(selectedDokumen)}
                      className="px-3.5 py-2 bg-[#1B5299] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
                    >
                      Unduh File
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                    Catatan pemeriksa
                  </label>
                  <textarea
                    rows={3}
                    value={catatanPemeriksa}
                    onChange={(e) => setCatatanPemeriksa(e.target.value)}
                    disabled={selectedDokumen.statusBiro !== 'Menunggu'}
                    placeholder="Isi alasan penolakan atau catatan revisi jika diperlukan."
                    className={textareaFieldClass}
                  />
                </div>

                {selectedDokumen.statusBiro === 'Menunggu' ? (
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAksiStatus('Disetujui')}
                      className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                    >
                      Terima
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAksiStatus('Revisi')}
                      className="px-4 py-2.5 bg-amber-500 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                    >
                      Minta Revisi
                    </button>

                    {selectedDokumen.dokumen === 'Proposal' && (
                      <button
                        type="button"
                        onClick={() => handleAksiStatus('Ditolak')}
                        className="px-4 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                      >
                        Tolak
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
                    Keputusan Biro untuk versi ini sudah tercatat sebagai{' '}
                    <strong>{selectedDokumen.statusBiro}</strong>.
                    {selectedDokumen.statusBiro === 'Revisi'
                      ? ' Keputusan revisi ini menunggu versi baru dari Ormawa sebelum dapat diperiksa kembali.'
                      : ' Keputusan ini bersifat final dan tidak dapat diubah.'}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-slate-50/90 p-5 rounded-2xl border border-slate-200 space-y-3">
                <p className="text-[11px] font-bold text-gray-800 uppercase tracking-wider">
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
                          className="border-b border-slate-200 pb-3 last:border-0"
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-xs font-bold text-gray-800">
                              {riwayat.pemeriksa}
                            </span>

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                riwayat.tindakan === 'Disetujui'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : riwayat.tindakan === 'Revisi'
                                    ? 'bg-amber-100 text-amber-700'
                                    : riwayat.tindakan === 'Ditolak'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-blue-100 text-blue-700'
                              }`}
                            >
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

                <div className="pt-3 border-t border-slate-200 space-y-1">
                  <p className="text-[11px] text-gray-500">
                    Status MPM: <strong className="text-gray-800">{selectedDokumen.statusMPM}</strong>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Status Biro: <strong className="text-gray-800">{selectedDokumen.statusBiro}</strong>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProposalLaporan;