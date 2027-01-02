import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  FileText,
  HelpCircle,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Shield,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type {
  DokumenItem,
  RolePengirim,
  AgendaKegiatan,
} from '../../types/dokumen';
import { listActivityAgendas, submitProposalOrReport } from '../../services/backend/documentService';
import { endSession } from '../../utils/authStorage';
import {
  ambilStatePeriodeModul,
  berlanggananUpdatePeriode,
  fetchPeriodeDariServer,
} from '../../utils/periodeStorage';

const formatUkuranFile = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const inputFieldClass =
  'w-full h-9 px-3 bg-slate-50/70 border border-slate-300 rounded-[4px] text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 transition-colors';

const selectFieldClass =
  'w-full h-9 appearance-none pl-9 pr-8 bg-slate-50/70 border border-slate-300 hover:border-slate-400 rounded-[4px] text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed';

export const PengumpulanKegiatan: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const prefix = window.location.pathname.split('/')[1] || 'ormawa';
  const rolePengirim: RolePengirim =
    prefix === 'bpm'
      ? 'BPM'
      : prefix === 'mpm'
        ? 'MPM'
        : prefix === 'ukm'
          ? 'UKM'
          : 'BEM';
  const namaOrmawa =
    rolePengirim === 'BEM'
      ? 'Badan Eksekutif Mahasiswa'
      : rolePengirim === 'BPM'
        ? 'Badan Perwakilan Mahasiswa'
        : rolePengirim === 'UKM'
          ? 'Unit Kegiatan Mahasiswa'
          : 'Majelis Perwakilan Mahasiswa';

  const jenisDariURL = searchParams.get('jenis');

  const jenisDokumenAwal: 'Proposal Kegiatan' | 'Laporan Kegiatan' =
    jenisDariURL === 'Laporan' ? 'Laporan Kegiatan' : 'Proposal Kegiatan';

  const userPickedPeriodeRef = useRef(false);
  const periodeAwal = useMemo(() => ambilStatePeriodeModul('ormawa'), []);
  const [pilihanTahunAkademik, setPilihanTahunAkademik] = useState<string[]>(periodeAwal.daftar);
  const [tahunAkademik, setTahunAkademik] = useState(periodeAwal.aktif);
  const [jenisDokumen, setJenisDokumen] = useState<'Proposal Kegiatan' | 'Laporan Kegiatan'>(
    jenisDokumenAwal
  );
  const [namaKegiatan, setNamaKegiatan] = useState('Seminar Kepemimpinan Mahasiswa 2026');
  const [lokasi, setLokasi] = useState('Aula utama kampus');
  const [tanggal, setTanggal] = useState('2026-11-12');
  const [waktuMulai, setWaktuMulai] = useState('08:00');
  const [waktuSelesai, setWaktuSelesai] = useState('16:00');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [agendaDipilih, setAgendaDipilih] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const terapkanPeriodeDariCache = useCallback(() => {
    const { daftar, aktif } = ambilStatePeriodeModul('ormawa');
    setPilihanTahunAkademik(daftar);
    setTahunAkademik((prev) => {
      if (userPickedPeriodeRef.current && prev && daftar.includes(prev)) {
        return prev;
      }
      userPickedPeriodeRef.current = false;
      return aktif;
    });
  }, []);

  useEffect(() => {
    const muatAgenda = async () => {
      try {
        const [hasilPeriode, agendas] = await Promise.all([
          fetchPeriodeDariServer('ormawa').catch((err) => {
            console.error('Gagal memuat periode pengumpulan Ormawa:', err);
            return null;
          }),
          listActivityAgendas(),
        ]);
        if (hasilPeriode) {
          terapkanPeriodeDariCache();
        }
        setDaftarAgenda(
          agendas.filter(
            (agenda) =>
              agenda.pengirim === rolePengirim &&
              agenda.statusKegiatan === 'Selesai' &&
              !agenda.terkunci &&
              agenda.laporanDokumenId === undefined
          )
        );
      } catch (error) {
        console.error('Gagal memuat agenda untuk laporan:', error);
      }
    };
    const handleRefresh = () => {
      terapkanPeriodeDariCache();
      void muatAgenda();
    };
    const berhentiUpdatePeriode = berlanggananUpdatePeriode(terapkanPeriodeDariCache);
    void muatAgenda();
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('storage', handleRefresh);
    return () => {
      berhentiUpdatePeriode();
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('storage', handleRefresh);
    };
  }, [rolePengirim, terapkanPeriodeDariCache]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handleKembali = () => {
    navigate(`/${prefix}/proposal`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const isLaporan = jenisDokumen === 'Laporan Kegiatan';

    if (!isLaporan && (!waktuMulai || !waktuSelesai || waktuSelesai <= waktuMulai)) {
      setErrorMessage('Waktu selesai harus setelah waktu mulai.');
      return;
    }

    if (!selectedFile || !uploadedFileName) {
      setErrorMessage('Silakan pilih dokumen terlebih dahulu.');
      return;
    }

    const agendaTerpilih = isLaporan
      ? daftarAgenda.find((agenda) => agenda.id === agendaDipilih)
      : undefined;

    if (isLaporan && !agendaTerpilih) {
      setErrorMessage('Pilih agenda yang sudah selesai untuk mengirim laporan.');
      return;
    }

    const dokumenBaru: DokumenItem = {
      id: Date.now(),
      pengirim: rolePengirim,
      kegiatan: agendaTerpilih?.kegiatan ?? namaKegiatan,
      dokumen: isLaporan ? 'Laporan' : 'Proposal',
      tahunAkademik: agendaTerpilih?.tahunAkademik ?? tahunAkademik.replace(/\s/g, ''),
      lokasi: agendaTerpilih?.lokasi ?? lokasi,
      tanggalPelaksanaan: agendaTerpilih?.tanggalPelaksanaan ?? tanggal,
      waktuMulai: agendaTerpilih?.waktuMulai ?? waktuMulai,
      waktuSelesai: agendaTerpilih?.waktuSelesai ?? waktuSelesai,
      tanggalPengajuan: new Date().toISOString(),
      jalurPengajuan: 'LANGSUNG_BIRO',
      statusMPM: 'Tidak Diperlukan',
      statusBiro: 'Menunggu',
      fileUrl: uploadedFileName,
      versiAktif: 1,
      riwayatVersi: [],
      riwayatPemeriksaan: [],
      ...(isLaporan && agendaTerpilih ? { agendaId: agendaTerpilih.id } : {}),
    };
    try {
      await submitProposalOrReport(dokumenBaru, selectedFile, agendaTerpilih?.id);
      setShowSuccessModal(true);
      if (isLaporan) {
        const agendas = await listActivityAgendas();
        setDaftarAgenda(
          agendas.filter(
            (agenda) =>
              agenda.pengirim === rolePengirim &&
              agenda.statusKegiatan === 'Selesai' &&
              !agenda.terkunci &&
              agenda.laporanDokumenId === undefined
          )
        );
      }
    } catch (error) {
      console.error('Gagal menyimpan dokumen ke Supabase:', error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Dokumen gagal disimpan. Silakan coba kembali.'
      );
    }
  };

  const handleClearFile = () => {
    setUploadedFileName('');
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    setNamaKegiatan('');
    setLokasi('');
    setTanggal('');
    setWaktuMulai('');
    setWaktuSelesai('');
    setAgendaDipilih('');
    setErrorMessage('');
    handleClearFile();
  };

  const pilihFile = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'doc', 'docx'].includes(ext)) {
      setErrorMessage('Format berkas tidak didukung. Gunakan file PDF, DOC, atau DOCX.');
      return;
    }
    setUploadedFileName(file.name);
    setSelectedFile(file);
    setErrorMessage('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      pilihFile(e.target.files[0]);
    }
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      pilihFile(e.dataTransfer.files[0]);
    }
  };

  const agendaObj = agendaDipilih
    ? daftarAgenda.find((item) => item.id === agendaDipilih)
    : undefined;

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

      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="proposal"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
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
                  {rolePengirim} / PENGAJUAN DOKUMEN
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">
                  SI-BEO Kemahasiswaan
                </span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Tambah {jenisDokumen}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Lengkapi informasi dan unggah {jenisDokumen.toLowerCase()} organisasi mahasiswa.
              </p>
            </div>

            <button
              type="button"
              onClick={handleKembali}
              className="group inline-flex items-center justify-center gap-2 h-9 px-3.5 bg-white hover:bg-[#0B1E36] border border-slate-300 hover:border-[#0B1E36] text-slate-800 hover:text-white text-xs font-semibold rounded-[4px] shadow-[0_1px_2px_rgba(11,30,54,0.05)] transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500 group-hover:text-white group-hover:-translate-x-0.5 transition-all" />
              <span>Kembali</span>
            </button>
          </div>
        </header>

        {/* Toolbar Atas: Organisasi Pengirim & Tahun Akademik */}
        <section
          style={{ animationDelay: '40ms' }}
          className={`animate-panel-enter ${panelClass} p-4 mb-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-end shrink-0`}
        >
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5">
              Organisasi Pengirim
            </span>
            <div className="w-full h-9 px-3 border border-slate-300 rounded-[4px] text-xs bg-slate-50 text-slate-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold truncate">{namaOrmawa}</span>
              </div>
              <span className="px-2 py-0.5 rounded-[2px] bg-[#0B1E36]/[0.06] text-[#0B1E36] border border-[#0B1E36]/20 font-bold text-[10px] tracking-[0.03em] shrink-0">
                {rolePengirim}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="tahun-akademik-pengajuan"
              className="block text-[10px] font-bold uppercase tracking-[0.06em] text-slate-500 mb-1.5"
            >
              Tahun Akademik
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="tahun-akademik-pengajuan"
                value={tahunAkademik}
                onChange={(e) => {
                  userPickedPeriodeRef.current = true;
                  setTahunAkademik(e.target.value);
                }}
                className={`${selectFieldClass} tabular-nums`}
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
        </section>

        {/* Layout 2 Kolom: Kiri (Detail Pengajuan) & Kanan (Informasi & Bantuan) */}
        <div
          style={{ animationDelay: '75ms' }}
          className="animate-panel-enter grid grid-cols-1 lg:grid-cols-12 gap-4 mb-8 items-start shrink-0"
        >
          {/* ================= KOLOM KIRI: FORM DETAIL PENGAJUAN ================= */}
          <section className={`lg:col-span-8 ${panelClass} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[13px] font-bold text-slate-900 leading-tight">
                  Detail Pengajuan
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lengkapi seluruh metadata dan berkas sebelum dikirim ke Biro Kemahasiswaan
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-[2px] border border-slate-300 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.04em] text-slate-600 shrink-0">
                Wajib diisi
              </span>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="p-5 space-y-5 text-xs">
                {errorMessage && (
                  <div className="px-3.5 py-2.5 bg-rose-50 text-rose-800 text-xs font-medium rounded-[4px] border border-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Jenis Dokumen */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-700 mb-2">
                    Jenis Dokumen <span className="text-rose-600">*</span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setJenisDokumen('Proposal Kegiatan')}
                      className={`p-3 rounded-[4px] border text-left transition-all duration-150 cursor-pointer flex items-start justify-between gap-2 ${
                        jenisDokumen === 'Proposal Kegiatan'
                          ? 'border-[#0B1E36] bg-[#0B1E36]/[0.05] text-[#0B1E36] ring-1 ring-[#0B1E36]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-[4px] border flex items-center justify-center shrink-0 ${
                            jenisDokumen === 'Proposal Kegiatan'
                              ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            Proposal Kegiatan
                          </span>
                          <span className="block text-[10px] opacity-75 mt-0.5 leading-snug">
                            Pengajuan rencana kegiatan baru
                          </span>
                        </div>
                      </div>
                      {jenisDokumen === 'Proposal Kegiatan' && (
                        <Check className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setJenisDokumen('Laporan Kegiatan')}
                      className={`p-3 rounded-[4px] border text-left transition-all duration-150 cursor-pointer flex items-start justify-between gap-2 ${
                        jenisDokumen === 'Laporan Kegiatan'
                          ? 'border-[#0B1E36] bg-[#0B1E36]/[0.05] text-[#0B1E36] ring-1 ring-[#0B1E36]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-[4px] border flex items-center justify-center shrink-0 ${
                            jenisDokumen === 'Laporan Kegiatan'
                              ? 'bg-[#0B1E36] border-[#0B1E36] text-white'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          <FileCheck2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            Laporan Kegiatan
                          </span>
                          <span className="block text-[10px] opacity-75 mt-0.5 leading-snug">
                            Pertanggungjawaban agenda selesai
                          </span>
                        </div>
                      </div>
                      {jenisDokumen === 'Laporan Kegiatan' && (
                        <Check className="w-4 h-4 text-[#0B1E36] shrink-0 mt-0.5" />
                      )}
                    </button>
                  </div>
                </div>

                {jenisDokumen === 'Proposal Kegiatan' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Detail Kegiatan
                      </span>
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </div>

                    <div>
                      <label
                        htmlFor="nama-kegiatan-pengajuan"
                        className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Kegiatan <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="nama-kegiatan-pengajuan"
                        type="text"
                        required
                        value={namaKegiatan}
                        onChange={(e) => setNamaKegiatan(e.target.value)}
                        placeholder="Nama kegiatan"
                        className={inputFieldClass}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="lokasi-kegiatan-pengajuan"
                          className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                        >
                          Lokasi <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="lokasi-kegiatan-pengajuan"
                          type="text"
                          required
                          value={lokasi}
                          onChange={(e) => setLokasi(e.target.value)}
                          placeholder="Lokasi kegiatan"
                          className={inputFieldClass}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="tanggal-kegiatan-pengajuan"
                          className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                        >
                          Tanggal Pelaksanaan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="tanggal-kegiatan-pengajuan"
                          type="date"
                          required
                          value={tanggal}
                          onChange={(e) => setTanggal(e.target.value)}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="waktu-mulai-pengajuan"
                          className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                        >
                          Waktu Mulai <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="waktu-mulai-pengajuan"
                          type="time"
                          required
                          value={waktuMulai}
                          onChange={(e) => setWaktuMulai(e.target.value)}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="waktu-selesai-pengajuan"
                          className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                        >
                          Waktu Selesai <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="waktu-selesai-pengajuan"
                          type="time"
                          required
                          min={waktuMulai || undefined}
                          value={waktuSelesai}
                          onChange={(e) => setWaktuSelesai(e.target.value)}
                          className={`${inputFieldClass} tabular-nums`}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Agenda Kegiatan Selesai
                      </span>
                      <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    </div>

                    <div>
                      <label
                        htmlFor="agenda-selesai-pengajuan"
                        className="block text-[11px] font-semibold text-slate-700 mb-1.5"
                      >
                        Pilih Agenda yang Sudah Selesai <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          id="agenda-selesai-pengajuan"
                          required
                          value={agendaDipilih}
                          onChange={(e) => setAgendaDipilih(e.target.value)}
                          className={selectFieldClass}
                        >
                          <option value="">Pilih agenda kegiatan</option>
                          {daftarAgenda.map((agenda) => (
                            <option key={agenda.id} value={agenda.id}>
                              {agenda.kegiatan} — {agenda.tanggalPelaksanaan}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    {daftarAgenda.length === 0 && (
                      <div className="px-3.5 py-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[4px] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Belum ada agenda yang berstatus Selesai dan belum memiliki laporan.
                        </span>
                      </div>
                    )}

                    {agendaObj && (
                      <div className="p-3.5 bg-slate-50/90 border border-slate-300 border-l-[3px] border-l-[#0B1E36] rounded-[4px] text-[11px] text-slate-600 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-[#0B1E36] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.04em] text-slate-400">
                              Lokasi
                            </span>
                            <strong className="text-slate-900 font-semibold break-words">
                              {agendaObj.lokasi}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 min-w-0">
                          <Calendar className="w-3.5 h-3.5 text-[#0B1E36] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.04em] text-slate-400">
                              Tanggal
                            </span>
                            <strong className="text-slate-900 font-semibold tabular-nums">
                              {agendaObj.tanggalPelaksanaan}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 min-w-0">
                          <Clock className="w-3.5 h-3.5 text-[#0B1E36] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.04em] text-slate-400">
                              Waktu
                            </span>
                            <strong className="text-slate-900 font-semibold tabular-nums">
                              {agendaObj.waktuMulai ?? '-'}–{agendaObj.waktuSelesai ?? '-'}
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Upload Dokumen */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Lampiran Dokumen <span className="text-rose-600">*</span>
                    </span>
                    <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    <span className="text-[10px] font-medium text-slate-400">
                      Maksimal 10 MB
                    </span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                  />

                  {!uploadedFileName ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingFile(true);
                      }}
                      onDragLeave={() => setIsDraggingFile(false)}
                      onDrop={handleDropFile}
                      className={`border-2 border-dashed rounded-[4px] px-6 py-7 text-center flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        isDraggingFile
                          ? 'border-[#0B1E36] bg-[#0B1E36]/[0.04]'
                          : 'border-slate-300 bg-slate-50/60 hover:border-[#0B1E36] hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-[4px] border border-slate-300 bg-white text-[#0B1E36] flex items-center justify-center mb-2.5">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <p className="text-xs text-slate-800 font-semibold">
                        Seret dokumen ke sini atau{' '}
                        <span className="text-[#0B1E36] underline underline-offset-2 font-bold">
                          pilih berkas
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Format yang didukung: PDF, DOC, DOCX
                      </p>
                    </div>
                  ) : (
                    <div className="px-4 py-3 bg-emerald-50/50 border border-emerald-200 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-[4px] bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {uploadedFileName}
                          </p>
                          <p className="text-[10px] font-medium text-emerald-800 tabular-nums mt-0.5">
                            Berkas siap diunggah
                            {selectedFile ? ` · ${formatUkuranFile(selectedFile.size)}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="h-7 px-2.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0B1E36] hover:text-[#0B1E36] text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                        >
                          Ganti File
                        </button>
                        <button
                          type="button"
                          onClick={handleClearFile}
                          className="w-7 h-7 rounded-[4px] border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                          aria-label="Hapus berkas"
                          title="Hapus berkas"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Footer Bar */}
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-[11px] text-slate-500">
                  Pastikan seluruh kolom bertanda <span className="text-rose-600 font-bold">*</span> sudah lengkap.
                </span>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 bg-white border border-rose-200 hover:border-rose-300 hover:bg-rose-50 text-rose-700 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                  <button
                    type="submit"
                    disabled={
                      jenisDokumen === 'Laporan Kegiatan' &&
                      (!agendaDipilih || daftarAgenda.length === 0)
                    }
                    className="inline-flex items-center justify-center gap-2 h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] disabled:bg-slate-300 disabled:border-slate-300 text-white rounded-[4px] text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.2)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(11,30,54,0.26)] active:translate-y-0 active:shadow-none disabled:hover:translate-y-0 disabled:shadow-none transition-all duration-150 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* ================= KOLOM KANAN: INFORMASI & BUTUH BANTUAN ================= */}
          <aside className={`lg:col-span-4 ${panelClass} border-t-[3px] border-t-[#0B1E36] overflow-hidden`}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
              <div className="w-9 h-9 rounded-[4px] bg-[#0B1E36] text-white flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-slate-900 leading-tight">
                  Informasi Pengajuan
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Panduan verifikasi berkas
                </p>
              </div>
            </div>

            <div className="p-5">
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {jenisDokumen === 'Laporan Kegiatan'
                  ? 'Pilih agenda yang sudah selesai, lalu unggah laporan pertanggungjawabannya.'
                  : 'Lengkapi pengajuan agar proses verifikasi dokumen berjalan lancar.'}
              </p>

              <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-slate-700">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-snug">
                    Gunakan format proposal atau laporan sesuai ketentuan kampus.
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-snug">
                    Pastikan data kegiatan lengkap dan dokumen telah disetujui pembina.
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-snug">
                    Periksa kembali berkas sebelum menekan tombol Upload.
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200">
              <div className="flex items-center gap-1.5 mb-1">
                <HelpCircle className="w-3.5 h-3.5 text-[#0B1E36]" />
                <h4 className="text-xs font-bold text-slate-900">Butuh bantuan?</h4>
              </div>
              <p className="text-[11px] text-slate-500 mb-3">
                Hubungi Biro Kemahasiswaan.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-[#0B1E36] font-medium min-w-0">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <a
                    href="mailto:kemahasiswaan@unikadelasalle.ac.id"
                    className="hover:underline underline-offset-2 text-[11px] cursor-pointer truncate"
                  >
                    kemahasiswaan@unikadelasalle.ac.id
                  </a>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-[11px] tabular-nums">(0431) 852-525</span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* ================= FOOTER SI-BEO ================= */}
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

      {/* ================= MODAL SUKSES PENGAJUAN DOKUMEN ================= */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex justify-center items-center z-50 p-4">
          <div className="animate-panel-enter bg-white rounded-[4px] border border-slate-300 border-t-[3px] border-t-emerald-600 shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-[4px] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 mt-3.5 mb-1.5">
              Dokumen Berhasil Diunggah!
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-5">
              {jenisDokumen} &ldquo;
              {jenisDokumen === 'Laporan Kegiatan'
                ? daftarAgenda.find((agenda) => agenda.id === agendaDipilih)?.kegiatan ??
                  'Agenda terpilih'
                : namaKegiatan}
              &rdquo; untuk <strong className="text-slate-800">{namaOrmawa}</strong> telah dikirim dan tercatat dalam sistem.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                navigate(`/${prefix}/proposal`);
              }}
              className="w-full h-9 px-5 bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] text-white rounded-[4px] text-xs font-semibold shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-panel-enter bg-white w-full max-w-md rounded-[4px] border border-slate-300 shadow-xl p-6 text-center">
            <div className="my-2 flex justify-center">
              <div className="w-12 h-12 rounded-[4px] bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <LogOut className="w-5 h-5" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-slate-900 mt-3 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-slate-500 mb-5 px-2 leading-relaxed">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-slate-900">{rolePengirim} SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2 border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-slate-700 text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 bg-rose-600 hover:bg-rose-700 border border-rose-600 hover:border-rose-700 text-white text-xs font-semibold rounded-[4px] cursor-pointer transition-colors"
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

export default PengumpulanKegiatan;