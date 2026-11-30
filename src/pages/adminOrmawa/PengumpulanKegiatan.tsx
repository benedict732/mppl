import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';
import type {
  DokumenItem,
  RolePengirim,
  AgendaKegiatan,
} from '../../types/dokumen';
import {
  tambahDokumen,
  ambilSemuaAgenda,
  tambahLaporanUntukAgenda,
} from '../../utils/dokumenStorage';
import { endSession } from '../../utils/authStorage';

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
    jenisDariURL === 'Laporan'
      ? 'Laporan Kegiatan'
      : 'Proposal Kegiatan';

  const [tahunAkademik, setTahunAkademik] = useState('2026 / 2027');
  const [jenisDokumen, setJenisDokumen] = useState<'Proposal Kegiatan' | 'Laporan Kegiatan'>(jenisDokumenAwal);
  const [namaKegiatan, setNamaKegiatan] = useState('Seminar Kepemimpinan Mahasiswa 2026');
  const [lokasi, setLokasi] = useState('Aula utama kampus');
  const [tanggal, setTanggal] = useState('2026-11-12');
  const [waktuMulai, setWaktuMulai] = useState('08:00');
  const [waktuSelesai, setWaktuSelesai] = useState('16:00');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [daftarAgenda, setDaftarAgenda] = useState<AgendaKegiatan[]>([]);
  const [agendaDipilih, setAgendaDipilih] = useState('');
  const [catatanTambahan, setCatatanTambahan] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  React.useEffect(() => {
    const muatAgenda = () => {
      setDaftarAgenda(ambilSemuaAgenda().filter((agenda) =>
        agenda.pengirim === rolePengirim &&
        agenda.statusKegiatan === 'Selesai' &&
        !agenda.terkunci &&
        agenda.laporanDokumenId === undefined
      ));
    };
    muatAgenda();
    window.addEventListener('storage', muatAgenda);
    return () => window.removeEventListener('storage', muatAgenda);
  }, [rolePengirim]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  const handleKembali = () => {
    navigate(`/${prefix}/proposal`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isLaporan = jenisDokumen === 'Laporan Kegiatan';

    if (!isLaporan && (!waktuMulai || !waktuSelesai || waktuSelesai <= waktuMulai)) {
      alert('Waktu selesai harus setelah waktu mulai.');
      return;
    }

    if (!uploadedFileName) {
      alert('Silakan pilih dokumen terlebih dahulu.');
      return;
    }

    const agendaTerpilih = isLaporan
      ? daftarAgenda.find((agenda) => agenda.id === agendaDipilih)
      : undefined;

    if (isLaporan && !agendaTerpilih) {
      alert('Pilih agenda yang sudah selesai untuk mengirim laporan.');
      return;
    }

    const tanggalSekarang = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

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

      tanggalPengajuan: tanggalSekarang,

      jalurPengajuan: isLaporan || isMPM
        ? 'LANGSUNG_BIRO'
        : 'MELALUI_MPM',

      statusMPM: isLaporan || isMPM
        ? 'Tidak Diperlukan'
        : 'Menunggu',

      statusBiro: isLaporan || isMPM
        ? 'Menunggu'
        : 'Belum Dikirim',

      fileUrl: uploadedFileName,
      versiAktif: 1,

      riwayatVersi: [
        {
          versi: 1,
          tanggalKirim: tanggalSekarang,
          namaFile: uploadedFileName,
          statusMPM: isLaporan || isMPM
            ? 'Tidak Diperlukan'
            : 'Menunggu',
          statusBiro: isLaporan || isMPM
            ? 'Menunggu'
            : 'Belum Dikirim',
        },
      ],

      riwayatPemeriksaan: [],
      ...(isLaporan && agendaTerpilih ? { agendaId: agendaTerpilih.id } : {}),
      ...(isLaporan && catatanTambahan.trim() ? { catatanTambahan: catatanTambahan.trim() } : {}),
    };

    try {
      if (isLaporan && agendaTerpilih) {
        tambahLaporanUntukAgenda(agendaTerpilih.id, dokumenBaru);
      } else {
        tambahDokumen(dokumenBaru);
      }
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Gagal menyimpan dokumen:', error);
      alert('Dokumen gagal disimpan. Silakan coba kembali.');
    }
  };

  const handleReset = () => {
    setNamaKegiatan('');
    setLokasi('');
    setTanggal('');
    setWaktuMulai('');
    setWaktuSelesai('');
    setUploadedFileName('');
    setAgendaDipilih('');
    setCatatanTambahan('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setUploadedFileName(e.target.files[0].name);
    }
  };

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">

      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="proposal"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col">
        {/* Header Halaman, Subtitle & Tombol Kembali */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              TAMBAH
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              Tambah {jenisDokumen}
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Lengkapi informasi dan unggah {jenisDokumen.toLowerCase()} organisasi mahasiswa.
            </p>
          </div>

          <button
            type="button"
            onClick={handleKembali}
            className="inline-flex items-center justify-center px-5 py-2.5 bg-[#1B437C] hover:bg-[#15345F] text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer shrink-0"
          >
            Kembali
          </button>
        </div>

        {/* Filter Card Atas: Informasi Ormawa Aktif & Tahun Akademik (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-2 gap-4 items-center shrink-0">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Organisasi Pengirim
            </label>
            <div className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl text-xs bg-white/80 text-gray-800 flex items-center justify-between gap-2">
              <span className="font-semibold">{namaOrmawa}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1B437C] font-bold text-[10px]">
                {rolePengirim}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Tahun Akademik
            </label>
            <div className="relative">
              <select
                value={tahunAkademik}
                onChange={(e) => setTahunAkademik(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white/90 text-gray-700 cursor-pointer appearance-none pr-9"
              >
                <option value="2026 / 2027">2026 / 2027</option>
                <option value="2025 / 2026">2025 / 2026</option>
              </select>
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none">
                ▼
              </span>
            </div>
          </div>
        </div>

        {/* Layout 2 Kolom: Kiri (Detail Pengajuan) & Kanan (Informasi & Bantuan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-20 items-start shrink-0">

          {/* ================= KOLOM KIRI: FORM DETAIL PENGAJUAN (GLASSMORPHISM) ================= */}
          <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900">Detail pengajuan</h2>
              <span className="text-[11px] text-gray-400">Wajib diisi</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Jenis Dokumen */}
              <div>
                <label className="block font-semibold text-gray-700 mb-2">
                  Jenis Dokumen <span className="text-blue-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Radio Proposal Kegiatan */}
                  <label
                    onClick={() => setJenisDokumen('Proposal Kegiatan')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      jenisDokumen === 'Proposal Kegiatan'
                        ? 'border-blue-500 bg-blue-50/60 text-blue-900 font-semibold shadow-sm'
                        : 'border-gray-200/80 bg-white/90 text-gray-600 hover:bg-white'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      jenisDokumen === 'Proposal Kegiatan' ? 'border-blue-600' : 'border-gray-400'
                    }`}>
                      {jenisDokumen === 'Proposal Kegiatan' && (
                        <div className="w-2 h-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <span>Proposal Kegiatan</span>
                  </label>

                  {/* Radio Laporan Kegiatan */}
                  <label
                    onClick={() => setJenisDokumen('Laporan Kegiatan')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      jenisDokumen === 'Laporan Kegiatan'
                        ? 'border-blue-500 bg-blue-50/60 text-blue-900 font-semibold shadow-sm'
                        : 'border-gray-200/80 bg-white/90 text-gray-600 hover:bg-white'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      jenisDokumen === 'Laporan Kegiatan' ? 'border-blue-600' : 'border-gray-400'
                    }`}>
                      {jenisDokumen === 'Laporan Kegiatan' && (
                        <div className="w-2 h-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <span>Laporan Kegiatan</span>
                  </label>
                </div>
              </div>

              {jenisDokumen === 'Proposal Kegiatan' ? (
                <>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5">
                      Nama Kegiatan <span className="text-blue-500">*</span>
                    </label>
                    <input type="text" required value={namaKegiatan} onChange={(e) => setNamaKegiatan(e.target.value)} placeholder="Nama kegiatan" className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1.5">Lokasi <span className="text-blue-500">*</span></label>
                      <input type="text" required value={lokasi} onChange={(e) => setLokasi(e.target.value)} placeholder="Lokasi kegiatan" className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90" />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1.5">Tanggal Pelaksanaan <span className="text-blue-500">*</span></label>
                      <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90" />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1.5">Waktu Mulai <span className="text-blue-500">*</span></label>
                      <input type="time" required value={waktuMulai} onChange={(e) => setWaktuMulai(e.target.value)} className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90" />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1.5">Waktu Selesai <span className="text-blue-500">*</span></label>
                      <input type="time" required min={waktuMulai || undefined} value={waktuSelesai} onChange={(e) => setWaktuSelesai(e.target.value)} className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5">Pilih Agenda yang Sudah Selesai <span className="text-blue-500">*</span></label>
                    <select required value={agendaDipilih} onChange={(e) => setAgendaDipilih(e.target.value)} className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs bg-white/90">
                      <option value="">Pilih agenda kegiatan</option>
                      {daftarAgenda.map((agenda) => (
                        <option key={agenda.id} value={agenda.id}>{agenda.kegiatan} — {agenda.tanggalPelaksanaan}</option>
                      ))}
                    </select>
                    {daftarAgenda.length === 0 && (
                      <p className="text-[11px] text-amber-700 mt-2">Belum ada agenda yang berstatus Selesai dan belum memiliki laporan.</p>
                    )}
                    {agendaDipilih && (() => {
                      const agenda = daftarAgenda.find((item) => item.id === agendaDipilih);
                      return agenda ? <div className="mt-2 p-3 bg-gray-50 rounded-xl text-[11px] text-gray-600">Lokasi: <strong>{agenda.lokasi}</strong><br />Tanggal: <strong>{agenda.tanggalPelaksanaan}</strong><br />Waktu: <strong>{agenda.waktuMulai ?? '-'}–{agenda.waktuSelesai ?? '-'}</strong></div> : null;
                    })()}
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5">Catatan Tambahan (Opsional)</label>
                    <textarea rows={3} value={catatanTambahan} onChange={(e) => setCatatanTambahan(e.target.value)} placeholder="Tambahkan keterangan untuk laporan jika diperlukan..." className="w-full px-4 py-2.5 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 text-xs bg-white/90 resize-none" />
                  </div>
                </>
              )}

              {/* Upload Dokumen Box (Dashed Area) */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="font-semibold text-gray-700">
                    Upload Dokumen <span className="text-blue-500">*</span>
                  </label>
                  <span className="text-[11px] text-gray-400">Maksimal 10 MB</span>
                </div>

                <div className="relative border-2 border-dashed border-blue-200 bg-white/50 rounded-2xl p-7 text-center flex flex-col items-center justify-center hover:bg-white/80 transition cursor-pointer">
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center text-xl mb-2.5 shadow-sm">
                    ☁️
                  </div>
                  <p className="text-xs text-gray-700 font-medium">
                    Seret dokumen ke sini atau <span className="text-blue-600 font-bold underline">pilih berkas</span>
                  </p>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Format yang didukung: PDF, DOC, DOCX
                  </p>
                  {uploadedFileName && (
                    <p className="text-xs font-bold text-emerald-600 mt-2 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      ✓ Berkas terpilih: {uploadedFileName}
                    </p>
                  )}
                </div>
              </div>

              {/* Tombol Aksi Hapus & Upload */}
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-white/90 border border-rose-200 text-rose-600 hover:bg-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <span>🗑️</span>
                  <span>Hapus</span>
                </button>
                <button
                  type="submit"
                  disabled={jenisDokumen === 'Laporan Kegiatan' && (!agendaDipilih || daftarAgenda.length === 0)}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-[#1B437C] hover:bg-blue-900 disabled:bg-gray-300 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>⬆️</span>
                  <span>Upload</span>
                </button>
              </div>
            </form>
          </div>

          {/* ================= KOLOM KANAN: INFORMASI & BUTUH BANTUAN (GLASSMORPHISM) ================= */}
          <div className="lg:col-span-4 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-full py-6 flex items-center justify-center">
                <div className="relative w-36 h-28 flex items-center justify-center">
                  <div className="absolute w-28 h-28 rounded-full bg-blue-50/80 -z-0"></div>

                  <div className="relative z-10 w-20 h-24 bg-white rounded-lg shadow-md border border-blue-100 p-2.5 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="w-8 h-1.5 bg-blue-600 rounded"></div>
                      <div className="w-14 h-1 bg-gray-200 rounded"></div>
                      <div className="w-12 h-1 bg-gray-200 rounded"></div>
                      <div className="w-10 h-1 bg-gray-200 rounded"></div>
                    </div>
                    <div className="w-full flex justify-end">
                      <div className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-[8px] font-bold">
                        ✓
                      </div>
                    </div>
                  </div>

                  <div className="absolute bottom-1 right-3 z-20 w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg text-xs font-bold">
                    ⬆️
                  </div>
                </div>
              </div>

              <h3 className="text-sm font-bold text-gray-900 mt-2">
                Informasi
              </h3>
              <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                {jenisDokumen === 'Laporan Kegiatan' ? 'Pilih agenda yang sudah selesai, lalu unggah laporan pertanggungjawabannya.' : 'Lengkapi pengajuan agar proses verifikasi dokumen berjalan lancar.'}
              </p>

              <div className="mt-4 space-y-3 text-xs text-gray-600">
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    ✓
                  </div>
                  <span className="text-[11px] leading-snug">
                    Gunakan format proposal atau laporan sesuai ketentuan kampus.
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    ✓
                  </div>
                  <span className="text-[11px] leading-snug">
                    Pastikan data kegiatan lengkap dan dokumen telah disetujui pembina.
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    ✓
                  </div>
                  <span className="text-[11px] leading-snug">
                    Periksa kembali berkas sebelum menekan tombol Upload.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100">
              <h4 className="text-xs font-bold text-gray-900 mb-1">
                Butuh bantuan?
              </h4>
              <p className="text-[11px] text-gray-500 mb-3">
                Hubungi Biro Kemahasiswaan.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-blue-600 font-medium">
                  <span>✉️</span>
                  <a href="mailto:kemahasiswaan@kampus.ac.id" className="hover:underline text-[11px] cursor-pointer">
                    [email resmi kampus]
                  </a>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <span>📞</span>
                  <span className="text-[11px]">[nomor telepon kampus]</span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* ================= FOOTER SI-BEO (TANPA BLOK KONTAK KAMPUS) ================= */}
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

      {/* Modal Sukses Pengajuan Dokumen */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4 animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <h3 className="text-base font-bold text-gray-900">Dokumen Berhasil Diunggah!</h3>
            <p className="text-xs text-gray-500">
              {jenisDokumen} "{jenisDokumen === 'Laporan Kegiatan' ? daftarAgenda.find((agenda) => agenda.id === agendaDipilih)?.kegiatan ?? 'Agenda terpilih' : namaKegiatan}" untuk {namaOrmawa} telah dikirim dan tercatat dalam sistem.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate(`/${prefix}/proposal`);
                }}
                className="w-full px-5 py-2.5 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow transition cursor-pointer"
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
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">
                🚪
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">{rolePengirim} SI-BEO</span>?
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

export default PengumpulanKegiatan;