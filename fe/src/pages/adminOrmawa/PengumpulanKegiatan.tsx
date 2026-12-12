import { PERIODE_DEFAULT_AKTIF } from '../../utils/periodeStorage';
import { useAcademicPeriods } from '../../hooks/useAcademicPeriods';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  FileText,
  HelpCircle,
  LogOut,
  MapPin,
  Phone,
  Mail,
  Shield,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import type {
  DokumenItem,
  RolePengirim,
  AgendaKegiatan,
} from '../../types/dokumen';
import { listActivityAgendas, submitProposalOrReport } from '../../services/backend/documentService';
import { endSession } from '../../utils/authStorage';

const getTanggalHariIni = (): string => {
  const now = new Date();
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const hari = String(now.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
};

export const PengumpulanKegiatan: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const prefix = window.location.pathname.split('/')[1] || 'ormawa';
  const rolePengirim: RolePengirim =
    prefix === 'bpm'
      ? 'BPM'
      : prefix === 'mpm'
        ? 'MPM'
        : prefix === 'bem'
          ? 'BEM'
          : 'BEM';

  const namaOrmawa =
    rolePengirim === 'BEM'
      ? 'Badan Eksekutif Mahasiswa'
      : rolePengirim === 'BPM'
        ? 'Badan Perwakilan Mahasiswa'
        : 'Majelis Perwakilan Mahasiswa';

  const jenisDariURL = searchParams.get('jenis');

  const jenisDokumenAwal: 'Proposal Kegiatan' | 'Laporan Kegiatan' =
    jenisDariURL === 'Laporan' ? 'Laporan Kegiatan' : 'Proposal Kegiatan';

  const tanggalHariIni = getTanggalHariIni();
  const pilihanTahunAkademik = useAcademicPeriods();
  const [tahunAkademik, setTahunAkademik] = useState(PERIODE_DEFAULT_AKTIF);
  const [jenisDokumen, setJenisDokumen] = useState<'Proposal Kegiatan' | 'Laporan Kegiatan'>(
    jenisDokumenAwal
  );
  const [namaKegiatan, setNamaKegiatan] = useState('Seminar Kepemimpinan Mahasiswa 2026');
  const [lokasi, setLokasi] = useState('Aula utama kampus');
  const [tanggal, setTanggal] = useState(tanggalHariIni);
  const [waktuMulai, setWaktuMulai] = useState('08:00');
  const [waktuSelesai, setWaktuSelesai] = useState('16:00');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [agendaDipilih, setAgendaDipilih] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  useEffect(() => {
    const muatAgenda = async () => {
      try {
        const agendas = await listActivityAgendas();
        setDaftarAgenda(agendas.filter((agenda) => agenda.pengirim === rolePengirim && agenda.statusKegiatan === 'Selesai' && !agenda.terkunci && agenda.laporanDokumenId === undefined));
      } catch (error) { console.error('Gagal memuat agenda untuk laporan:', error); }
    };
    void muatAgenda();
    window.addEventListener('focus', muatAgenda);
    return () => window.removeEventListener('focus', muatAgenda);
  }, [rolePengirim]);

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

    if (!isLaporan) {
      const batasTanggalHariIni = getTanggalHariIni();
      if (!tanggal || tanggal < batasTanggalHariIni) {
        setErrorMessage('Tanggal pelaksanaan tidak boleh melewati tanggal saat ini.');
        return;
      }
    }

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

    const isMPM = rolePengirim === 'MPM';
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
      jalurPengajuan: isLaporan || isMPM ? 'LANGSUNG_BIRO' : 'MELALUI_MPM',
      statusMPM: isLaporan || isMPM ? 'Tidak Diperlukan' : 'Menunggu',
      statusBiro: isLaporan || isMPM ? 'Menunggu' : 'Belum Dikirim',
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
        setDaftarAgenda(agendas.filter((agenda) => agenda.pengirim === rolePengirim && agenda.statusKegiatan === 'Selesai' && !agenda.terkunci && agenda.laporanDokumenId === undefined));
      }
    } catch (error) {
      console.error('Gagal menyimpan dokumen ke Supabase:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Dokumen gagal disimpan. Silakan coba kembali.');
    }
  };

  const handleReset = () => {
    setNamaKegiatan('');
    setLokasi('');
    setTanggal('');
    setWaktuMulai('');
    setWaktuSelesai('');
    setUploadedFileName('');
    setSelectedFile(null);
    setAgendaDipilih('');
    setErrorMessage('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setUploadedFileName(e.target.files[0].name);
      setSelectedFile(e.target.files[0]);
      setErrorMessage('');
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-[#1B437C] focus:ring-2 focus:ring-[#1B437C]/15 transition';

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="proposal"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        {/* Header Halaman, Subtitle & Tombol Kembali */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] text-[#1B437C] uppercase font-bold tracking-widest">
              TAMBAH / PENGAJUAN DOKUMEN
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              Tambah {jenisDokumen}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Lengkapi informasi dan unggah {jenisDokumen.toLowerCase()} organisasi mahasiswa.
            </p>
          </div>

          <button
            type="button"
            onClick={handleKembali}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1B437C] hover:bg-[#12365F] text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer shrink-0"
          >
            <span>Kembali</span>
          </button>
        </div>

        {/* Filter Card Atas: Informasi Ormawa Aktif & Tahun Akademik */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-2 gap-4 items-center shrink-0">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Organisasi Pengirim
            </label>
            <div className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-xs bg-slate-50 text-gray-800 flex items-center justify-between gap-2">
              <span className="font-semibold">{namaOrmawa}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1B437C] border border-blue-100 font-bold text-[10px]">
                {rolePengirim}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Tahun Akademik
            </label>
            <div className="relative">
              <select
                value={tahunAkademik}
                onChange={(e) => setTahunAkademik(e.target.value)}
                className={`${inputClass} cursor-pointer appearance-none pr-9`}
              >
                {pilihanTahunAkademik.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Layout 2 Kolom: Kiri (Detail Pengajuan) & Kanan (Informasi & Bantuan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-12 items-start shrink-0">
          {/* ================= KOLOM KIRI: FORM DETAIL PENGAJUAN ================= */}
          <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">Detail Pengajuan</h2>
              <span className="text-[11px] font-medium text-gray-400">Wajib diisi</span>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 text-red-600 text-xs font-medium rounded-xl border border-red-200">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Jenis Dokumen */}
              <div>
                <label className="block font-bold text-gray-700 mb-2">
                  Jenis Dokumen <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setJenisDokumen('Proposal Kegiatan')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition ${
                      jenisDokumen === 'Proposal Kegiatan'
                        ? 'border-[#1B437C] bg-blue-50/70 text-[#1B437C] font-bold shadow-2xs'
                        : 'border-slate-200 bg-slate-50/60 text-gray-600 hover:bg-slate-50'
                    }`}
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Proposal Kegiatan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJenisDokumen('Laporan Kegiatan')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition ${
                      jenisDokumen === 'Laporan Kegiatan'
                        ? 'border-[#1B437C] bg-blue-50/70 text-[#1B437C] font-bold shadow-2xs'
                        : 'border-slate-200 bg-slate-50/60 text-gray-600 hover:bg-slate-50'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4 shrink-0" />
                    <span>Laporan Kegiatan</span>
                  </button>
                </div>
              </div>

              {jenisDokumen === 'Proposal Kegiatan' ? (
                <>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1.5">
                      Nama Kegiatan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={namaKegiatan}
                      onChange={(e) => setNamaKegiatan(e.target.value)}
                      placeholder="Nama kegiatan"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Lokasi <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={lokasi}
                        onChange={(e) => setLokasi(e.target.value)}
                        placeholder="Lokasi kegiatan"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Tanggal Pelaksanaan <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        min={tanggalHariIni}
                        value={tanggal}
                        onChange={(e) => setTanggal(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Waktu Mulai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={waktuMulai}
                        onChange={(e) => setWaktuMulai(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1.5">
                        Waktu Selesai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        required
                        min={waktuMulai || undefined}
                        value={waktuSelesai}
                        onChange={(e) => setWaktuSelesai(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-bold text-gray-700 mb-1.5">
                    Pilih Agenda yang Sudah Selesai <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      value={agendaDipilih}
                      onChange={(e) => setAgendaDipilih(e.target.value)}
                      className={`${inputClass} appearance-none pr-9 cursor-pointer`}
                    >
                      <option value="">Pilih agenda kegiatan</option>
                      {daftarAgenda.map((agenda) => (
                        <option key={agenda.id} value={agenda.id}>
                          {agenda.kegiatan} — {agenda.tanggalPelaksanaan}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {daftarAgenda.length === 0 && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 mt-2">
                      Belum ada agenda yang berstatus Selesai dan belum memiliki laporan.
                    </p>
                  )}

                  {agendaDipilih &&
                    (() => {
                      const agenda = daftarAgenda.find((item) => item.id === agendaDipilih);
                      return agenda ? (
                        <div className="mt-2.5 p-3.5 bg-slate-50 border border-gray-200/80 rounded-xl text-[11px] text-gray-600 space-y-1.5">
                          <p className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-[#1B437C] shrink-0" />
                            <span>
                              Lokasi: <strong className="text-gray-800">{agenda.lokasi}</strong>
                            </span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-[#1B437C] shrink-0" />
                            <span>
                              Tanggal:{' '}
                              <strong className="text-gray-800">{agenda.tanggalPelaksanaan}</strong>
                            </span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-[#1B437C] shrink-0" />
                            <span>
                              Waktu:{' '}
                              <strong className="text-gray-800">
                                {agenda.waktuMulai ?? '-'}–{agenda.waktuSelesai ?? '-'}
                              </strong>
                            </span>
                          </p>
                        </div>
                      ) : null;
                    })()}
                </div>
              )}

              {/* Upload Dokumen Box */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="font-bold text-gray-700">
                    Upload Dokumen <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-gray-400">Maksimal 10 MB</span>
                </div>

                <div className="relative border-2 border-dashed border-slate-300 hover:border-[#1B437C] bg-slate-50/70 hover:bg-blue-50/30 rounded-2xl p-7 text-center flex flex-col items-center justify-center transition cursor-pointer">
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B437C] border border-blue-100 flex items-center justify-center mb-2.5">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-gray-700 font-medium">
                    Seret dokumen ke sini atau{' '}
                    <span className="text-[#1B437C] font-bold underline">pilih berkas</span>
                  </p>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Format yang didukung: PDF, DOC, DOCX
                  </p>
                  {uploadedFileName && (
                    <p className="text-xs font-bold text-emerald-700 mt-2.5 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      Berkas terpilih: {uploadedFileName}
                    </p>
                  )}
                </div>
              </div>

              {/* Tombol Aksi Hapus & Upload */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#1B437C] hover:bg-[#12365F] disabled:bg-gray-300 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </form>
          </div>

          {/* ================= KOLOM KANAN: INFORMASI & BUTUH BANTUAN ================= */}
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B437C] border border-blue-100 flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Informasi Pengajuan</h3>
                  <p className="text-[11px] text-gray-500">Panduan verifikasi berkas</p>
                </div>
              </div>

              <p className="text-[11px] text-gray-500 mt-4 leading-relaxed">
                {jenisDokumen === 'Laporan Kegiatan'
                  ? 'Pilih agenda yang sudah selesai, lalu unggah laporan pertanggungjawabannya.'
                  : 'Lengkapi pengajuan agar proses verifikasi dokumen berjalan lancar.'}
              </p>

              <div className="mt-4 space-y-3 text-xs text-gray-600">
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

            <div className="mt-8 pt-5 border-t border-gray-100">
              <div className="flex items-center gap-1.5 mb-1">
                <HelpCircle className="w-3.5 h-3.5 text-[#1B437C]" />
                <h4 className="text-xs font-bold text-gray-900">Butuh bantuan?</h4>
              </div>
              <p className="text-[11px] text-gray-500 mb-3">
                Hubungi Biro Kemahasiswaan.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-[#1B437C] font-medium">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <a
                    href="mailto:kemahasiswaan@unikadelasalle.ac.id"
                    className="hover:underline text-[11px] cursor-pointer"
                  >
                    kemahasiswaan@unikadelasalle.ac.id
                  </a>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="text-[11px]">(0431) 852-525</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= FOOTER SI-BEO ================= */}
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

      {/* Modal Sukses Pengajuan Dokumen */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4 border border-gray-100">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-gray-900">
              Dokumen Berhasil Diunggah!
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              {jenisDokumen} &ldquo;
              {jenisDokumen === 'Laporan Kegiatan'
                ? daftarAgenda.find((agenda) => agenda.id === agendaDipilih)?.kegiatan ??
                  'Agenda terpilih'
                : namaKegiatan}
              &rdquo; untuk {namaOrmawa} telah dikirim dan tercatat dalam sistem.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate(`/${prefix}/proposal`);
                }}
                className="w-full px-5 py-2.5 bg-[#1B437C] hover:bg-[#12365F] text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-red-600 border-4 border-red-100">
                <LogOut className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">{rolePengirim} SI-BEO</span>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="py-2.5 border border-slate-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50 cursor-pointer transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer transition"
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