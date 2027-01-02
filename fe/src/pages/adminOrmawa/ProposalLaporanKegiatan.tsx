import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  FilePlus2,
  FileText,
  X,
  ClipboardList,
  Calendar,
  Eye,
  Download,
  AlertCircle,
  CheckCircle2,
  Lock,
  FilePenLine,
  History,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type { DokumenItem, RolePengirim } from '../../types/dokumen';
import { listActivityDocuments } from '../../services/backend/documentService';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
  gabungDanUrutkanTahunPeriode,
} from '../../utils/periodeStorage';

const badgeStatusBiro = (status: string): string => {
  switch (status) {
    case 'Disetujui':
      return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    case 'Menunggu':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Revisi':
      return 'bg-orange-50 text-orange-800 border border-orange-200';
    case 'Ditolak':
      return 'bg-rose-50 text-rose-800 border border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
};

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const toolbarLabelClass =
  'block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5';

const selectFieldClass =
  'w-full h-9 appearance-none pl-9 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors tabular-nums';

export const ProposalLaporanKegiatan: React.FC = () => {
  const navigate = useNavigate();
  const userPickedPeriodeRef = useRef(false);
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('ormawa'), []);
  const [daftarPeriodeMaster, setDaftarPeriodeMaster] = useState<string[]>(periodeAwal.daftar);
  const [tahunAkademik, setTahunAkademik] = useState(periodeAwal.aktif);

  const prefix = window.location.pathname.split('/')[1] || 'bem';

  const pengirimAktif: RolePengirim =
    prefix === 'bpm'
      ? 'BPM'
      : prefix === 'mpm'
        ? 'MPM'
        : prefix === 'ukm'
          ? 'UKM'
          : 'BEM';

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [selectedDokumen, setSelectedDokumen] = useState<DokumenItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showTambahModal, setShowTambahModal] = useState(false);
  const [jenisDokumenBaru, setJenisDokumenBaru] = useState<'Proposal' | 'Laporan' | null>(null);
  const [loadError, setLoadError] = useState('');

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('ormawa');
    setDaftarPeriodeMaster(daftar);
    setTahunAkademik((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  const pilihanTahunAkademik = useMemo(
    () =>
      gabungDanUrutkanTahunPeriode(
        daftarPeriodeMaster,
        daftarDokumen.map((item) => item.tahunAkademik)
      ),
    [daftarPeriodeMaster, daftarDokumen]
  );

  useEffect(() => {
    const muatDokumen = async () => {
      try {
        const [hasilPeriode, dokumenBersama] = await Promise.all([
          fetchPeriodeDariServer('ormawa').catch((err) => {
            console.error('Gagal memuat periode dokumen Ormawa:', err);
            return null;
          }),
          listActivityDocuments(),
        ]);
        if (hasilPeriode) {
          terapkanPeriodeDariCache();
        }
        const dokumenMilikOrmawa = dokumenBersama.filter((item) => item.pengirim === pengirimAktif);
        setDaftarDokumen(dokumenMilikOrmawa);
        setSelectedDokumen((current) =>
          current
            ? dokumenMilikOrmawa.find((item) => item.id === current.id) ?? current
            : null
        );
        setLoadError('');
      } catch (error) {
        console.error('Gagal memuat dokumen Ormawa:', error);
        setLoadError(
          error instanceof Error ? error.message : 'Gagal memuat daftar dokumen dari server.'
        );
      }
    };

    const muatSaatFokus = () => {
      terapkanPeriodeDariCache();
      void muatDokumen();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    void muatDokumen();
    window.addEventListener('storage', muatSaatFokus);
    window.addEventListener('focus', muatSaatFokus);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('storage', muatSaatFokus);
      window.removeEventListener('focus', muatSaatFokus);
    };
  }, [pengirimAktif, terapkanPeriodeDariCache]);

  const handlePeriksa = (item: DokumenItem) => {
    setSelectedDokumen(item);
    setShowModal(true);
  };

  const handleUnduhFile = (item: DokumenItem) => {
    if (!item.fileUrl) {
      alert('File dokumen tidak tersedia atau gagal diakses.');
      return;
    }

    const versiAktifData = item.riwayatVersi?.find((v) => v.versi === item.versiAktif);
    const namaFile =
      versiAktifData?.namaFile ||
      `${item.dokumen}_${item.kegiatan.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;

    const link = document.createElement('a');
    link.href = item.fileUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = namaFile;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTambahDokumen = () => {
    if (!jenisDokumenBaru) return;
    const targetPrefix = window.location.pathname.split('/')[1] || 'ormawa';
    navigate(`/${targetPrefix}/pengumpulan?jenis=${jenisDokumenBaru}`);
    setShowTambahModal(false);
    setJenisDokumenBaru(null);
  };

  const filteredDokumen = daftarDokumen.filter((item) => item.tahunAkademik === tahunAkademik);

  const versiAktifTerpilih = selectedDokumen?.riwayatVersi?.find(
    (v) => v.versi === selectedDokumen.versiAktif
  );

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* ================= SIDEBAR KIRI ================= */}
      <SidebarAdmin currentMenu="proposal" />

      {/* ================= AREA KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Panel */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                  {pengirimAktif} / LAPORAN &amp; VERIFIKASI
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">SI-BEO Kemahasiswaan</span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Proposal &amp; Laporan Kegiatan
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola dokumen kegiatan {pengirimAktif} dan pantau status pemeriksaannya.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowTambahModal(true)}
              className="group inline-flex items-center justify-center gap-2 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-slate-200 group-hover:text-white transition-colors" />
              <span>Tambah Dokumen</span>
            </button>
          </div>
        </header>

        {/* Banner Error Muat Data */}
        {loadError && (
          <div className="animate-panel-enter mb-4 px-4 py-2.5 bg-rose-50 border border-rose-200 border-l-[3px] border-l-rose-600 rounded-[4px] text-xs font-medium text-rose-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="truncate">{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError('')}
              className="w-6 h-6 rounded-[3px] text-rose-500 hover:bg-rose-100 hover:text-rose-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Tutup pesan error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Panel Filter & Tabel Daftar Dokumen */}
        <section
          style={{ animationDelay: '55ms' }}
          className={`animate-panel-enter ${panelClass} overflow-hidden mb-8 shrink-0`}
        >
          {/* Header Seksi Tabel */}
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-2.5">
            <div>
              <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                Daftar dokumen
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan pengajuan proposal dan laporan kegiatan {pengirimAktif}
              </p>
            </div>
            <span className="h-8 px-3 rounded-[2px] border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-600 tabular-nums inline-flex items-center self-start sm:self-auto shrink-0">
              Total Dokumen:{' '}
              <strong className="text-[#0B1E36] ml-1">{filteredDokumen.length} Berkas</strong>
            </span>
          </div>

          {/* Toolbar Filter Tahun Akademik */}
          <div className="px-5 py-3.5 bg-slate-50/75 border-b border-slate-200">
            <div className="w-full sm:w-64">
              <label htmlFor="filter-tahun-proposal-laporan" className={toolbarLabelClass}>
                Tahun akademik
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="filter-tahun-proposal-laporan"
                  value={tahunAkademik}
                  onChange={(e) => {
                    userPickedPeriodeRef.current = true;
                    setTahunAkademik(e.target.value);
                  }}
                  className={selectFieldClass}
                >
                  {pilihanTahunAkademik.map((tahun) => (
                    <option key={tahun} value={tahun}>
                      {tahun}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Tabel Data */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs border-collapse">
              <thead className="bg-slate-100/90 border-b border-slate-300 text-slate-600 font-bold uppercase text-[10px] tracking-[0.06em]">
                <tr>
                  <th className="px-5 py-3">KEGIATAN</th>
                  <th className="px-4 py-3">DOKUMEN</th>
                  <th className="px-4 py-3 text-center">TAHUN AKADEMIK</th>
                  <th className="px-4 py-3 text-center">STATUS BIRO</th>
                  <th className="px-5 py-3 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredDokumen.length > 0 ? (
                  filteredDokumen.map((doc) => (
                    <tr
                      key={doc.id}
                      className="align-middle hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-bold text-[#0B1E36]">{doc.kegiatan}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] border ${
                            doc.dokumen === 'Proposal'
                              ? 'bg-[#0B1E36]/[0.06] border-[#0B1E36]/20 text-[#0B1E36]'
                              : 'bg-slate-100 border-slate-300 text-slate-700'
                          }`}
                        >
                          {doc.dokumen}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center text-slate-700 font-medium tabular-nums whitespace-nowrap">
                        {doc.tahunAkademik}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] whitespace-nowrap ${badgeStatusBiro(
                            doc.statusBiro
                          )}`}
                        >
                          {doc.statusBiro}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handlePeriksa(doc)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 border border-slate-300 bg-white hover:border-[#0B1E36] hover:bg-[#0B1E36] text-slate-700 hover:text-white rounded-[4px] font-semibold text-[11px] cursor-pointer transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Detail</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-14 px-6 text-center">
                      <div className="w-10 h-10 rounded-[4px] border border-slate-200 bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        Tidak ada dokumen untuk tahun akademik {tahunAkademik}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                        Klik <strong>Tambah Dokumen</strong> untuk mengumpulkan proposal atau
                        laporan kegiatan.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ================= FOOTER BAWAH ================= */}
        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-[4px] bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-[#0B1E36] tracking-tight block">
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

      {/* ================= MODAL DETAIL PEMERIKSAAN DOKUMEN ================= */}
      {showModal && selectedDokumen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[4px] shadow-2xl border border-slate-300 border-t-[3px] border-t-[#0B1E36] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400 font-bold">
                    Detail Dokumen · {selectedDokumen.dokumen}
                  </p>
                  <h2 className="text-sm font-bold text-[#0B1E36] truncate mt-0.5">
                    {selectedDokumen.kegiatan}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] block mb-1">
                    Jenis Dokumen
                  </span>
                  <span className="font-bold text-slate-900">{selectedDokumen.dokumen}</span>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] block mb-1">
                    Tahun Akademik
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {selectedDokumen.tahunAkademik}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] block mb-1">
                    Tanggal Pengajuan
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {selectedDokumen.tanggalPengajuan}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] block mb-1">
                    Versi Aktif
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    v{selectedDokumen.versiAktif}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] border border-slate-200 bg-slate-50/75 sm:col-span-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] block mb-1.5">
                    Status Pemeriksaan Biro
                  </span>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] ${badgeStatusBiro(
                      selectedDokumen.statusBiro
                    )}`}
                  >
                    {selectedDokumen.statusBiro}
                  </span>
                </div>
              </div>

              {selectedDokumen.dokumen === 'Laporan' &&
                (selectedDokumen.terkunci || selectedDokumen.statusBiro === 'Disetujui') && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-[4px] text-emerald-800 text-xs font-semibold flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      Laporan ini telah disetujui Biro dan dikunci. File maupun versi baru tidak
                      dapat dikirim.
                    </span>
                  </div>
                )}

              <div className="p-3.5 rounded-[4px] border border-slate-200 bg-slate-50/75">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-1">
                  Catatan Pemeriksaan Biro
                </p>
                <p className="text-slate-700 leading-relaxed">
                  {selectedDokumen.catatanBiro || 'Belum ada catatan dari Biro.'}
                </p>
              </div>

              <div className="rounded-[4px] border border-slate-300 bg-slate-50/70 p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[4px] bg-white border border-slate-300 flex items-center justify-center text-[#0B1E36] shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em]">
                        Berkas Terlampir
                      </p>
                      <p className="font-semibold text-slate-900 truncate mt-0.5">
                        {versiAktifTerpilih?.namaFile ||
                          selectedDokumen.fileUrl ||
                          'Nama file tidak tersedia'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnduhFile(selectedDokumen)}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold cursor-pointer shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh File</span>
                  </button>
                </div>
              </div>

              {/* ================= RIWAYAT VERSI DOKUMEN ================= */}
              <div className="pt-2">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <History className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Riwayat Versi Dokumen
                    </span>
                    <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] font-bold text-[#0B1E36] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 px-2 py-0.5 rounded-[2px] tabular-nums shrink-0">
                    {selectedDokumen.riwayatVersi.length} Versi
                  </span>
                </div>

                <div className="space-y-3">
                  {[...selectedDokumen.riwayatVersi]
                    .sort((a, b) => b.versi - a.versi)
                    .map((versi) => (
                      <div
                        key={versi.versi}
                        className="p-4 border border-slate-300 rounded-[4px] bg-slate-50/60 space-y-2.5"
                      >
                        <div className="flex flex-wrap justify-between items-start gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900 tabular-nums">
                              Versi {versi.versi}
                              {versi.versi === selectedDokumen.versiAktif && (
                                <span className="ml-2 text-[10px] font-bold text-white bg-[#0B1E36] px-2 py-0.5 rounded-[2px]">
                                  Terbaru
                                </span>
                              )}
                            </p>
                            <p className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                              Dikirim: {versi.tanggalKirim}
                            </p>
                          </div>

                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-[0.02em] ${badgeStatusBiro(
                              versi.statusBiro
                            )}`}
                          >
                            Biro: {versi.statusBiro}
                          </span>
                        </div>

                        <div className="p-2.5 bg-white border border-slate-200 rounded-[3px] text-[11px] text-slate-800 font-medium break-all">
                          {versi.namaFile}
                        </div>

                        <div className="text-[11px]">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.06em] mb-0.5">
                            Catatan Biro
                          </p>
                          <p className="text-slate-700 leading-relaxed">
                            {versi.catatanBiro || 'Belum ada catatan Biro.'}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-between items-center gap-2.5 shrink-0">
              {!selectedDokumen.terkunci && selectedDokumen.statusBiro === 'Revisi' ? (
                <button
                  type="button"
                  onClick={() => {
                    const targetPrefix = window.location.pathname.split('/')[1] || 'ormawa';
                    navigate(`/${targetPrefix}/revisi?docId=${selectedDokumen.id}`);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white rounded-[4px] text-xs font-semibold cursor-pointer shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
                >
                  <FilePenLine className="w-3.5 h-3.5" />
                  <span>Perbaiki Dokumen</span>
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="h-9 px-5 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL TAMBAH DOKUMEN ================= */}
      {showTambahModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => {
            setShowTambahModal(false);
            setJenisDokumenBaru(null);
          }}
        >
          <div
            className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] shadow-2xl border border-slate-300 border-t-[3px] border-t-[#0B1E36] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                  <FilePlus2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0B1E36]">Tambah Dokumen</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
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
                className="w-8 h-8 rounded-[4px] border border-transparent hover:border-slate-300 hover:bg-white text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setJenisDokumenBaru('Proposal')}
                  className={`group w-full flex items-center gap-3 p-4 rounded-[4px] border text-left transition-all duration-150 cursor-pointer ${
                    jenisDokumenBaru === 'Proposal'
                      ? 'border-[#0B1E36] bg-[#0B1E36]/[0.04] ring-1 ring-[#0B1E36]'
                      : 'border-slate-300 bg-white hover:border-[#0B1E36] hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      jenisDokumenBaru === 'Proposal'
                        ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold transition-colors ${
                        jenisDokumenBaru === 'Proposal'
                          ? 'text-[#0B1E36]'
                          : 'text-slate-900 group-hover:text-[#0B1E36]'
                      }`}
                    >
                      Proposal Kegiatan
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Mengumpulkan proposal kegiatan untuk diperiksa.
                    </p>
                  </div>
                  {jenisDokumenBaru === 'Proposal' && (
                    <CheckCircle2 className="w-4 h-4 text-[#0B1E36] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setJenisDokumenBaru('Laporan')}
                  className={`group w-full flex items-center gap-3 p-4 rounded-[4px] border text-left transition-all duration-150 cursor-pointer ${
                    jenisDokumenBaru === 'Laporan'
                      ? 'border-[#0B1E36] bg-[#0B1E36]/[0.04] ring-1 ring-[#0B1E36]'
                      : 'border-slate-300 bg-white hover:border-[#0B1E36] hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      jenisDokumenBaru === 'Laporan'
                        ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 group-hover:bg-[#0B1E36] group-hover:border-[#0B1E36] group-hover:text-white'
                    }`}
                  >
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold transition-colors ${
                        jenisDokumenBaru === 'Laporan'
                          ? 'text-[#0B1E36]'
                          : 'text-slate-900 group-hover:text-[#0B1E36]'
                      }`}
                    >
                      Laporan Kegiatan
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Mengumpulkan laporan pertanggungjawaban kegiatan.
                    </p>
                  </div>
                  {jenisDokumenBaru === 'Laporan' && (
                    <CheckCircle2 className="w-4 h-4 text-[#0B1E36] shrink-0" />
                  )}
                </button>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowTambahModal(false);
                  setJenisDokumenBaru(null);
                }}
                className="h-9 px-4 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleTambahDokumen}
                disabled={!jenisDokumenBaru}
                className="h-9 px-5 rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white text-xs font-semibold disabled:bg-slate-300 disabled:border-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors"
              >
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProposalLaporanKegiatan;