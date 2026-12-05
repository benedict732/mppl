import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  FilePlus2,
  FileText,
  X,
  ClipboardList,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { DokumenItem, RolePengirim } from '../../types/dokumen';
import { ambilSemuaDokumen } from '../../utils/dokumenStorage';

const buatDaftarTahunAkademik = (sekarang: Date = new Date()): string[] => {
  const tahunMulaiPertama = 2026;
  const tahunTerakhirMinimum = 2030;
  // Tahun akademik dianggap berjalan mulai Agustus; sebelum Agustus masih di tahun akademik tahun sebelumnya
  const tahunAkademikBerjalan =
    sekarang.getMonth() >= 7 ? sekarang.getFullYear() : sekarang.getFullYear() - 1;
  const tahunMulaiTertinggi = Math.max(tahunTerakhirMinimum, tahunAkademikBerjalan);

  const hasil: string[] = [];
  for (let tahun = tahunMulaiPertama; tahun <= tahunMulaiTertinggi; tahun += 1) {
    hasil.push(`${tahun}/${tahun + 1}`);
  }
  return hasil;
};

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

export const ProposalLaporanKegiatan: React.FC = () => {
  const navigate = useNavigate();
  const pilihanTahunAkademik = useMemo(() => buatDaftarTahunAkademik(), []);
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');

  const prefix = window.location.pathname.split('/')[1] || 'bem';

  const pengirimAktif: RolePengirim =
    prefix === 'bpm' ? 'BPM' : prefix === 'mpm' ? 'MPM' : 'BEM';

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [selectedDokumen, setSelectedDokumen] = useState<DokumenItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showTambahModal, setShowTambahModal] = useState(false);
  const [jenisDokumenBaru, setJenisDokumenBaru] = useState<'Proposal' | 'Laporan' | null>(null);

  useEffect(() => {
    const muatDokumen = () => {
      const dokumenBersama = ambilSemuaDokumen();
      const currentPrefix = window.location.pathname.split('/')[1] || 'bem';
      const storageKey = `sibeo_dokumen_${currentPrefix}`;

      let dokumenLama: DokumenItem[] = [];
      try {
        dokumenLama = JSON.parse(
          localStorage.getItem(storageKey) || '[]'
        ) as DokumenItem[];
      } catch (error) {
        console.error('Gagal membaca data dokumen lama:', error);
      }

      const dokumenGabungan = new Map<number, DokumenItem>();
      dokumenLama.forEach((item) => {
        dokumenGabungan.set(item.id, item);
      });
      dokumenBersama.forEach((item) => {
        dokumenGabungan.set(item.id, item);
      });

      const hasilAkhir = Array.from(dokumenGabungan.values()).filter(
        (item) => item.pengirim === pengirimAktif
      );

      setDaftarDokumen(hasilAkhir);
    };

    muatDokumen();
    window.addEventListener('storage', muatDokumen);
    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, [pengirimAktif]);

  const handlePeriksa = (item: DokumenItem) => {
    setSelectedDokumen(item);
    setShowModal(true);
  };

  const handleTambahDokumen = () => {
    if (!jenisDokumenBaru) return;
    const targetPrefix = window.location.pathname.split('/')[1] || 'ormawa';
    navigate(`/${targetPrefix}/pengumpulan?jenis=${jenisDokumenBaru}`);
    setShowTambahModal(false);
    setJenisDokumenBaru(null);
  };

  const filteredDokumen = daftarDokumen.filter(
    (item) => item.tahunAkademik === tahunAkademik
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

      {/* ================= SIDEBAR KIRI ================= */}
      <SidebarAdmin currentMenu="proposal" />

      {/* ================= AREA KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Breadcrumb & Tombol Tambah Dokumen */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              {pengirimAktif} / LAPORAN &amp; VERIFIKASI
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Proposal &amp; Laporan Kegiatan
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Kelola dokumen kegiatan {pengirimAktif} dan pantau status pemeriksaannya.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowTambahModal(true)}
            className="px-4 py-2.5 bg-[#0B2545] hover:bg-[#133763] text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer inline-flex items-center gap-2 transition shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Tambah Dokumen</span>
          </button>
        </div>

        {/* Kartu Filter Tahun Akademik */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-6 shrink-0"
        >
          <div className="max-w-xs">
            <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
              Tahun akademik
            </label>
            <div className="relative">
              <select
                value={tahunAkademik}
                onChange={(e) => setTahunAkademik(e.target.value)}
                className={selectFieldClass}
              >
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                Menampilkan pengajuan proposal dan laporan kegiatan {pengirimAktif}
              </p>
            </div>
            <span className="text-xs border border-gray-200 text-gray-800 font-bold px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
              Total Dokumen:{' '}
              <span className="text-[#1B5299]">{filteredDokumen.length} Berkas</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">KEGIATAN</th>
                  <th className="p-3.5">DOKUMEN</th>
                  <th className="p-3.5 text-center">TAHUN AKADEMIK</th>
                  <th className="p-3.5 text-center">STATUS MPM</th>
                  <th className="p-3.5 text-center">STATUS BIRO</th>
                  <th className="p-3.5 text-center rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDokumen.length > 0 ? (
                  filteredDokumen.map((doc) => (
                    <tr key={doc.id} className="align-top">
                      <td className="p-3.5 font-bold text-gray-900">{doc.kegiatan}</td>
                      <td className="p-3.5 font-medium text-gray-700">{doc.dokumen}</td>
                      <td className="p-3.5 text-center text-gray-600 font-medium">
                        {doc.tahunAkademik}
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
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
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[10px] font-semibold ${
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
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handlePeriksa(doc)}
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
                        Tidak ada dokumen untuk tahun akademik {tahunAkademik}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Klik <strong>Tambah Dokumen</strong> untuk mengumpulkan proposal atau laporan kegiatan.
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

      {/* ================= MODAL DETAIL PEMERIKSAAN DOKUMEN ================= */}
      {showModal && selectedDokumen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-gray-200/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                    Detail Dokumen · {selectedDokumen.dokumen}
                  </p>
                  <h2 className="text-sm font-bold text-gray-900 truncate">
                    {selectedDokumen.kegiatan}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Jenis Dokumen
                  </span>
                  <span className="font-bold text-gray-800">{selectedDokumen.dokumen}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Tahun Akademik
                  </span>
                  <span className="font-bold text-gray-800">{selectedDokumen.tahunAkademik}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Tanggal Pengajuan
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDokumen.tanggalPengajuan}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Versi Aktif
                  </span>
                  <span className="font-bold text-gray-800">v{selectedDokumen.versiAktif}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Status Pemeriksaan MPM
                  </span>
                  <span className="font-bold text-gray-800">{selectedDokumen.statusMPM}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase block mb-0.5">
                    Status Pemeriksaan Biro
                  </span>
                  <span className="font-bold text-gray-800">{selectedDokumen.statusBiro}</span>
                </div>
              </div>

              {selectedDokumen.dokumen === 'Laporan' &&
                (selectedDokumen.terkunci || selectedDokumen.statusBiro === 'Disetujui') && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold">
                    Laporan ini telah disetujui Biro dan dikunci. File maupun versi baru tidak dapat dikirim.
                  </div>
                )}

              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Catatan Pemeriksaan MPM
                </p>
                <p className="text-gray-700 leading-relaxed">
                  {selectedDokumen.catatanMPM || 'Belum ada catatan dari MPM.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Catatan Pemeriksaan Biro
                </p>
                <p className="text-gray-700 leading-relaxed">
                  {selectedDokumen.catatanBiro || 'Belum ada catatan dari Biro.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#1B5299] shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">
                        Berkas Terlampir
                      </p>
                      <p className="font-semibold text-gray-800 truncate">
                        {selectedDokumen.fileUrl || 'Nama file tidak tersedia'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => alert(`Mengunduh berkas: ${selectedDokumen.fileUrl}`)}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-[#1B5299] text-white text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    Unduh File
                  </button>
                </div>
              </div>

              {/* ================= RIWAYAT VERSI DOKUMEN ================= */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2.5">
                  <span className="text-xs font-bold text-gray-900">Riwayat Versi Dokumen</span>
                  <span className="text-[10px] font-bold text-[#1B5299] bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                    {selectedDokumen.riwayatVersi.length} Versi
                  </span>
                </div>

                <div className="space-y-3">
                  {[...selectedDokumen.riwayatVersi]
                    .sort((a, b) => b.versi - a.versi)
                    .map((versi) => (
                      <div
                        key={versi.versi}
                        className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-2.5"
                      >
                        <div className="flex flex-wrap justify-between items-start gap-2">
                          <div>
                            <p className="text-xs font-bold text-gray-900">
                              Versi {versi.versi}
                              {versi.versi === selectedDokumen.versiAktif && (
                                <span className="ml-2 text-[10px] text-[#1B5299] bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                                  Terbaru
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              Dikirim: {versi.tanggalKirim}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700">
                              MPM: {versi.statusMPM}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700">
                              Biro: {versi.statusBiro}
                            </span>
                          </div>
                        </div>

                        <div className="p-2.5 bg-white border border-slate-200/80 rounded-lg text-[11px] text-gray-700 font-medium break-all">
                          {versi.namaFile}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                          <div>
                            <p className="text-[10px] font-bold text-gray-500 mb-0.5">
                              Catatan MPM
                            </p>
                            <p className="text-gray-600 leading-relaxed">
                              {versi.catatanMPM || 'Belum ada catatan MPM.'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-gray-500 mb-0.5">
                              Catatan Biro
                            </p>
                            <p className="text-gray-600 leading-relaxed">
                              {versi.catatanBiro || 'Belum ada catatan Biro.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 mt-4 border-t border-gray-200/80">
                {!selectedDokumen.terkunci &&
                (selectedDokumen.statusBiro === 'Revisi' ||
                  (selectedDokumen.dokumen === 'Proposal' &&
                    selectedDokumen.statusBiro === 'Belum Dikirim' &&
                    selectedDokumen.statusMPM === 'Revisi')) ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetPrefix =
                        window.location.pathname.split('/')[1] || 'ormawa';
                      navigate(`/${targetPrefix}/revisi?docId=${selectedDokumen.id}`);
                    }}
                    className="px-4 py-2.5 bg-[#1B5299] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    Perbaiki Dokumen
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH DOKUMEN ================= */}
      {showTambahModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => {
            setShowTambahModal(false);
            setJenisDokumenBaru(null);
          }}
        >
          <div
            className="animate-card-enter bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200/80 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B5299] text-white flex items-center justify-center shadow-sm">
                  <FilePlus2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Tambah Dokumen</h3>
                  <p className="text-[10px] text-gray-500">
                    Pilih jenis dokumen yang ingin dikumpulkan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowTambahModal(false);
                  setJenisDokumenBaru(null);
                }}
                className="w-7 h-7 rounded-lg text-gray-400 flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setJenisDokumenBaru('Proposal')}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border text-left transition cursor-pointer ${
                    jenisDokumenBaru === 'Proposal'
                      ? 'border-[#1B5299] bg-blue-50/70'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#1B5299] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900">Proposal Kegiatan</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Mengumpulkan proposal kegiatan untuk diperiksa.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setJenisDokumenBaru('Laporan')}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border text-left transition cursor-pointer ${
                    jenisDokumenBaru === 'Laporan'
                      ? 'border-[#1B5299] bg-blue-50/70'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#1B5299] flex items-center justify-center shrink-0">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900">Laporan Kegiatan</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Mengumpulkan laporan pertanggungjawaban kegiatan.
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 mt-6 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setShowTambahModal(false);
                    setJenisDokumenBaru(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleTambahDokumen}
                  disabled={!jenisDokumenBaru}
                  className="px-5 py-2.5 rounded-xl bg-[#1B5299] text-white text-xs font-semibold disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  Lanjutkan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProposalLaporanKegiatan;