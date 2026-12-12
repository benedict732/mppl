import { useAcademicPeriods } from '../../hooks/useAcademicPeriods';
import { cocokPeriodeAkademik } from '../../utils/periodeStorage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Search,
  AlertTriangle,
  Download,
  X,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { DokumenItem } from '../../types/dokumen';
import { listActivityDocuments, updateDocumentFromReview } from '../../services/backend/documentService';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer transition-colors';

const getNamaFileDokumen = (dokumen: DokumenItem): string =>
  dokumen.riwayatVersi.find((versi) => versi.versi === dokumen.versiAktif)
    ?.namaFile ||
  (!/^data:/i.test(dokumen.fileUrl) ? dokumen.fileUrl : '') ||
  `${dokumen.dokumen}-${dokumen.kegiatan}.pdf`;

export const MPMPengumpulanLaporan: React.FC = () => {
  const periodeDasar = useAcademicPeriods();
  const [tahunAkademik, setTahunAkademik] = useState('Semua periode');
  const [filterOrganisasi, setFilterOrganisasi] = useState('Semua');
  const [filterStatusMPM, setFilterStatusMPM] = useState('Semua');
  const [daftarPengumpulan, setDaftarPengumpulan] = useState<DokumenItem[]>([]);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDoc, setSelectedDoc] = useState<DokumenItem | null>(null);
  const [catatanMPM, setCatatanMPM] = useState('');
  const [showRevisiModal, setShowRevisiModal] = useState(false);

  const muatDokumen = async () => {
    const semuaDokumen = await listActivityDocuments();

    const dokumenBEMBPM = semuaDokumen.filter((item) => {
      const jenisDokumen = String(item.dokumen || '').trim().toLowerCase();
      const pengirim = String(item.pengirim || '').trim().toUpperCase();
      return (
        jenisDokumen === 'proposal' &&
        (pengirim === 'BEM' || pengirim === 'BPM') &&
        item.jalurPengajuan !== 'LANGSUNG_BIRO'
      );
    });

    setDaftarPengumpulan(dokumenBEMBPM);
  };

  useEffect(() => {
    void muatDokumen().catch((error) => console.error('Gagal memuat antrean MPM:', error));

    const muatSaatFokus = () => { void muatDokumen().catch((error) => console.error('Gagal memuat antrean MPM:', error)); };
    window.addEventListener('storage', muatSaatFokus);
    window.addEventListener('focus', muatSaatFokus);

    return () => {
      window.removeEventListener('storage', muatSaatFokus);
      window.removeEventListener('focus', muatSaatFokus);
    };
  }, []);

  const pilihanTahunAkademik = useMemo(
    () => [
      'Semua periode',
      ...Array.from(
        new Set([
          ...periodeDasar,
          ...daftarPengumpulan
            .map((d) => d.tahunAkademik?.trim())
            .filter((t): t is string => Boolean(t)),
        ])
      ),
    ],
    [periodeDasar, daftarPengumpulan]
  );

  const handleUnduhFile = (dokumen: DokumenItem) => {
    if (!dokumen.fileUrl) {
      alert('Berkas dokumen tidak tersedia.');
      return;
    }

    const namaFile = getNamaFileDokumen(dokumen);

    if (/^data:/i.test(dokumen.fileUrl)) {
      const link = document.createElement('a');
      link.href = dokumen.fileUrl;
      link.download = namaFile;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const link = document.createElement('a');
    link.href = dokumen.fileUrl;
    link.download = namaFile;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const dokumenPeriode = useMemo(
    () =>
      daftarPengumpulan.filter(
        (item) =>
          tahunAkademik === 'Semua periode' ||
          cocokPeriodeAkademik(item, tahunAkademik)
      ),
    [daftarPengumpulan, tahunAkademik]
  );

  const totalDokumen = dokumenPeriode.length;

  const menungguVerifikasi = dokumenPeriode.filter(
    (item) => item.statusMPM === 'Menunggu'
  ).length;

  const perluRevisi = dokumenPeriode.filter(
    (item) => item.statusMPM === 'Revisi'
  ).length;

  const diteruskan = dokumenPeriode.filter(
    (item) => item.statusMPM === 'Diteruskan'
  ).length;

  const filteredList = useMemo(() => {
    const q = search.toLowerCase();

    return dokumenPeriode.filter((item) => {
      const cocokSearch = [item.kegiatan, item.pengirim, item.tanggalPengajuan].some(
        (nilai) => (nilai || '').toLowerCase().includes(q)
      );
      const cocokOrganisasi =
        filterOrganisasi === 'Semua' ||
        String(item.pengirim || '').trim().toUpperCase() === filterOrganisasi;
      const cocokStatus =
        filterStatusMPM === 'Semua' || item.statusMPM === filterStatusMPM;

      return cocokSearch && cocokOrganisasi && cocokStatus;
    });
  }, [dokumenPeriode, search, filterOrganisasi, filterStatusMPM]);

  const simpanPemeriksaanMPM = async (
    dokumen: DokumenItem,
    tindakan: 'Diteruskan' | 'Revisi',
    catatan: string
  ) => {
    try {
      await updateDocumentFromReview(dokumen, tindakan, catatan);
      await muatDokumen();
      setSelectedDoc(null);
      setCatatanMPM('');
      setShowRevisiModal(false);
      alert(tindakan === 'Diteruskan' ? 'Dokumen berhasil diteruskan ke Biro.' : 'Permintaan revisi berhasil dikirim kepada Ormawa.');
    } catch (error) { alert(error instanceof Error ? error.message : 'Gagal menyimpan pemeriksaan MPM.'); }
  };

  const handleTeruskan = async () => {
    if (!selectedDoc) return;

    if (!window.confirm('Apakah kamu yakin ingin meneruskan dokumen ini ke Biro?')) {
      return;
    }

    await simpanPemeriksaanMPM(selectedDoc, 'Diteruskan', catatanMPM.trim());
  };

  const handleMintaRevisi = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedDoc) return;

    if (!catatanMPM.trim()) {
      alert('Catatan revisi wajib diisi.');
      return;
    }

    await simpanPemeriksaanMPM(selectedDoc, 'Revisi', catatanMPM.trim());
  };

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
      <SidebarAdmin currentMenu="pengumpulan-laporan" />

      {/* ================= KONTEN UTAMA AKUN MPM ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        {/* Header Bar Atas */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0"
        >
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
              MPM / PEMERIKSAAN PROPOSAL BEM/BPM
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
              Pemeriksaan Proposal BEM/BPM
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Periksa proposal kegiatan BEM dan BPM sebelum diteruskan kepada Biro Kemahasiswaan. Laporan kegiatan diperiksa langsung oleh Biro.
            </p>
          </div>

          <div className="flex items-center bg-white pl-3.5 pr-2.5 py-1.5 border border-gray-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] shrink-0">
            <span className="text-xs font-bold text-gray-500 leading-none shrink-0">
              Periode:
            </span>
            <div className="relative inline-flex items-center">
              <select
                value={tahunAkademik}
                onChange={(e) => {
                  setTahunAkademik(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none bg-transparent py-1.5 pl-3.5 pr-7 text-xs font-bold leading-none text-[#1B5299] outline-none cursor-pointer"
              >
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#1B5299] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 shrink-0"
        >
          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B5299] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">
                Total Proposal
              </span>
              <span className="text-2xl font-extrabold text-gray-900">
                {totalDokumen}
              </span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">
                Menunggu Verifikasi
              </span>
              <span className="text-2xl font-extrabold text-amber-600">
                {menungguVerifikasi}
              </span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">
                Perlu Revisi
              </span>
              <span className="text-2xl font-extrabold text-rose-600">
                {perluRevisi}
              </span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">
                Diteruskan ke Biro
              </span>
              <span className="text-2xl font-extrabold text-emerald-600">
                {diteruskan}
              </span>
            </div>
          </div>
        </div>

        {/* Kartu Tabel Utama */}
        <section
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] mb-20 shrink-0"
        >
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-5">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Daftar Proposal BEM/BPM
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Proposal BEM/BPM yang masuk untuk ditinjau oleh MPM.
              </p>
            </div>

            <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="w-full sm:w-64 relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama kegiatan..."
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 placeholder-gray-400 transition-colors"
                />
              </div>

              <div className="w-full sm:w-44 relative">
                <select
                  value={filterOrganisasi}
                  onChange={(e) => {
                    setFilterOrganisasi(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua organisasi</option>
                  <option value="BEM">BEM</option>
                  <option value="BPM">BPM</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="w-full sm:w-44 relative">
                <select
                  value={filterStatusMPM}
                  onChange={(e) => {
                    setFilterStatusMPM(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={selectFieldClass}
                >
                  <option value="Semua">Semua status</option>
                  <option value="Menunggu">Menunggu</option>
                  <option value="Revisi">Revisi</option>
                  <option value="Diteruskan">Diteruskan</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-50/90 text-gray-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 rounded-l-xl">KEGIATAN</th>
                  <th className="p-3.5">ORGANISASI</th>
                  <th className="p-3.5">TANGGAL MASUK</th>
                  <th className="p-3.5 text-center">STATUS MPM</th>
                  <th className="p-3.5 text-right rounded-r-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredList.length > 0 ? (
                  filteredList.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="p-3.5 font-bold text-gray-900">
                        {item.kegiatan}
                      </td>
                      <td className="p-3.5 font-medium text-gray-700">
                        {item.pengirim}
                      </td>
                      <td className="p-3.5 text-gray-500">
                        {item.tanggalPengajuan}
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-[10px] font-semibold rounded-full ${
                            item.statusMPM === 'Menunggu'
                              ? 'bg-amber-100 text-amber-800'
                              : item.statusMPM === 'Diteruskan'
                                ? 'bg-emerald-100 text-emerald-700'
                                : item.statusMPM === 'Revisi'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {item.statusMPM}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDoc(item);
                            setCatatanMPM('');
                            setShowRevisiModal(false);
                          }}
                          className="px-3 py-1.5 border border-gray-200 text-gray-700 rounded-lg font-semibold text-xs cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-10 text-center">
                      <p className="text-xs font-semibold text-gray-500">
                        Tidak ditemukan data pengumpulan yang cocok.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-gray-100 text-xs text-gray-500 mt-4">
            <span>Menampilkan {filteredList.length} dokumen</span>
            <div className="flex items-center gap-1 font-semibold text-xs">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 disabled:opacity-40 cursor-pointer"
              >
                ‹
              </button>
              {[1, 2, 3].map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ${
                    currentPage === page
                      ? 'bg-[#1B5299] text-white font-bold shadow-sm'
                      : 'border border-gray-200 bg-white text-gray-700'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={currentPage === 3}
                onClick={() => setCurrentPage((prev) => Math.min(3, prev + 1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 disabled:opacity-40 cursor-pointer"
              >
                ›
              </button>
            </div>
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

      {/* ================= MODAL PEMERIKSAAN MPM ================= */}
      {selectedDoc && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4"
          onClick={() => {
            setSelectedDoc(null);
            setCatatanMPM('');
          }}
        >
          <div
            className="animate-card-enter bg-white rounded-2xl shadow-2xl w-full max-w-xl border border-gray-200/80 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Pemeriksaan Proposal BEM/BPM · {selectedDoc.pengirim}
                </p>
                <h3 className="text-sm font-bold text-gray-900 mt-0.5 truncate">
                  {selectedDoc.kegiatan}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDoc(null);
                  setCatatanMPM('');
                }}
                className="w-7 h-7 flex items-center justify-center text-gray-400 rounded-lg cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Pengirim
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.pengirim}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Jenis Dokumen
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.dokumen}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Tahun Akademik
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.tahunAkademik}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Tanggal Pengajuan
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.tanggalPengajuan}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Status Pemeriksaan MPM
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.statusMPM}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">
                    Status Biro
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedDoc.statusBiro}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <label className="block text-[10px] text-gray-400 uppercase font-bold mb-0.5">
                    Lokasi Kegiatan
                  </label>
                  <p className="font-semibold text-gray-700">
                    {selectedDoc.lokasi || 'Tidak dicantumkan'}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <label className="block text-[10px] text-gray-400 uppercase font-bold mb-0.5">
                    Tanggal Pelaksanaan
                  </label>
                  <p className="font-semibold text-gray-700">
                    {selectedDoc.tanggalPelaksanaan || 'Tidak dicantumkan'}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <label className="block text-[10px] text-gray-400 uppercase font-bold mb-0.5">
                    Waktu Pelaksanaan
                  </label>
                  <p className="font-semibold text-gray-700">
                    {selectedDoc.waktuMulai && selectedDoc.waktuSelesai
                      ? `${selectedDoc.waktuMulai}–${selectedDoc.waktuSelesai} WITA`
                      : 'Tidak dicantumkan'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-gray-700 font-bold mb-1.5">
                  File Dokumen
                </label>

                <div className="flex items-center justify-between gap-3 p-3.5 border border-slate-200 rounded-xl bg-slate-50/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[#1B5299] shrink-0" />
                    <span className="font-semibold text-gray-800 truncate">
                      {getNamaFileDokumen(selectedDoc)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnduhFile(selectedDoc)}
                    className="px-3.5 py-2 bg-[#1B5299] text-white font-semibold rounded-xl text-xs cursor-pointer shrink-0 inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh File</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-gray-700 font-bold mb-1.5">
                  Catatan Pemeriksaan MPM
                </label>

                {selectedDoc.catatanMPM && (
                  <div className="p-3 mb-2.5 bg-blue-50/70 border border-blue-200/80 rounded-xl text-gray-700">
                    <span className="font-bold block mb-1 text-[11px] text-[#1B5299]">
                      Catatan sebelumnya:
                    </span>
                    {selectedDoc.catatanMPM}
                  </div>
                )}

                {selectedDoc.statusMPM === 'Menunggu' ? (
                  <textarea
                    rows={4}
                    value={catatanMPM}
                    onChange={(e) => setCatatanMPM(e.target.value)}
                    placeholder="Tuliskan catatan pemeriksaan atau alasan revisi..."
                    className="w-full p-3.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 resize-none transition-colors"
                  />
                ) : (
                  <p className="text-gray-500 p-3 rounded-xl bg-slate-50/70 border border-slate-200/80">
                    Dokumen ini sudah diperiksa oleh MPM. Tindakan pemeriksaan tidak dapat diulang pada tahap ini.
                  </p>
                )}
              </div>

              <div>
                <h4 className="font-bold text-gray-800 mb-2">
                  Riwayat Pemeriksaan
                </h4>

                {selectedDoc.riwayatPemeriksaan.length > 0 ? (
                  <div className="space-y-2">
                    {selectedDoc.riwayatPemeriksaan.map((riwayat) => (
                      <div
                        key={riwayat.id}
                        className="p-3 bg-slate-50/70 border border-slate-200/80 rounded-xl"
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-bold text-gray-800">
                            {riwayat.pemeriksa} · {riwayat.tindakan}
                          </span>
                          <span className="text-gray-400">
                            {riwayat.tanggal}
                          </span>
                        </div>

                        <p className="text-gray-600 mt-1">
                          {riwayat.catatan || 'Tidak ada catatan.'}
                        </p>

                        <p className="text-[10px] text-gray-400 mt-1">
                          Versi dokumen: {riwayat.versiDokumen}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 p-3 bg-slate-50/70 border border-slate-200/80 rounded-xl">
                    Belum ada riwayat pemeriksaan.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-4 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDoc(null);
                    setCatatanMPM('');
                  }}
                  className="px-4 py-2.5 border border-slate-300 bg-white text-gray-700 rounded-xl font-semibold cursor-pointer"
                >
                  Tutup
                </button>

                {selectedDoc.statusMPM === 'Menunggu' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowRevisiModal(true)}
                      className="px-4 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold cursor-pointer"
                    >
                      Minta Revisi
                    </button>

                    <button
                      type="button"
                      onClick={handleTeruskan}
                      className="px-4 py-2.5 bg-[#1B5299] text-white rounded-xl font-semibold cursor-pointer shadow-sm"
                    >
                      Teruskan ke Biro
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI REVISI MPM ================= */}
      {showRevisiModal && selectedDoc && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-center z-[60] p-4"
          onClick={() => setShowRevisiModal(false)}
        >
          <div
            className="animate-card-enter bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-200/80 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 bg-slate-50/70 border-b border-gray-200/80">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Permintaan Revisi Proposal
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Dikirim kepada {selectedDoc.pengirim} untuk{' '}
                  <strong className="text-gray-800">{selectedDoc.kegiatan}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRevisiModal(false)}
                className="w-7 h-7 flex items-center justify-center text-gray-400 rounded-lg cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMintaRevisi} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1.5">
                  Alasan Revisi <span className="text-red-500">*</span>
                </label>

                <textarea
                  rows={5}
                  required
                  value={catatanMPM}
                  onChange={(e) => setCatatanMPM(e.target.value)}
                  placeholder="Jelaskan bagian dokumen yang harus diperbaiki..."
                  className="w-full p-3.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 resize-none transition-colors"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-200/80">
                <button
                  type="button"
                  onClick={() => setShowRevisiModal(false)}
                  className="px-4 py-2.5 border border-slate-300 bg-white text-gray-700 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="px-4 py-2.5 bg-rose-600 text-white rounded-xl font-semibold cursor-pointer shadow-sm"
                >
                  Kirim Permintaan Revisi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MPMPengumpulanLaporan;