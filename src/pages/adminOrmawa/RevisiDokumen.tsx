import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { endSession } from '../../utils/authStorage';

import type { DokumenItem } from '../../types/dokumen';

import {
  ambilSemuaDokumen,
  perbaruiDokumen,
} from '../../utils/dokumenStorage';

const FORMAT_REVISI_DIIZINKAN = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const buatDaftarTahunAkademik = (sekarang: Date = new Date()): string[] => {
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

const isFileRevisiValid = (file: File): boolean => {
  const namaLower = file.name.toLowerCase();
  const ekstensiValid = /\.(pdf|doc|docx)$/i.test(namaLower);
  const tipeValid = FORMAT_REVISI_DIIZINKAN.includes(file.type.toLowerCase());

  return ekstensiValid || tipeValid;
};

export const RevisiDokumenOrmawa: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefix = window.location.pathname.split('/')[1] || 'ormawa';
  const docId = searchParams.get('docId');

  // Memastikan dokumen memang masih boleh direvisi
  const isDokumenPerluRevisi = (item: DokumenItem) => {
    if (
      item.terkunci ||
      (item.dokumen === 'Laporan' && item.statusBiro === 'Disetujui')
    ) {
      return false;
    }

    // Laporan hanya dapat direvisi oleh permintaan Biro, tidak melalui MPM.
    if (item.dokumen === 'Laporan') {
      return item.statusBiro === 'Revisi';
    }

    return (
      item.statusBiro === 'Revisi' ||
      (item.statusBiro === 'Belum Dikirim' && item.statusMPM === 'Revisi')
    );
  };

  const pilihanTahunAkademik = useMemo(() => buatDaftarTahunAkademik(), []);
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');
  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [selectedDokumen, setSelectedDokumen] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  // State untuk Pop-up Konfirmasi Logout
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const dokumenRevisi = daftarDokumen.filter(
    (item) =>
      isDokumenPerluRevisi(item) &&
      (item.tahunAkademik || '').replace(/\s/g, '') === tahunAkademik
  );

  const dokumenDipilih = dokumenRevisi.find(
    (item) => String(item.id) === selectedDokumen
  );

  // Membaca dokumen dari penyimpanan bersama
  useEffect(() => {
    const muatDokumen = () => {
      const dataTersimpan = ambilSemuaDokumen();

      const dataMilikOrmawa = dataTersimpan.filter(
        (item) => item.pengirim.toLowerCase() === prefix
      );

      setDaftarDokumen(dataMilikOrmawa);

      const dokumenDariURL = dataMilikOrmawa.find(
        (item) => String(item.id) === docId && isDokumenPerluRevisi(item)
      );

      if (dokumenDariURL) {
        const periodeDokumen = (dokumenDariURL.tahunAkademik || '').replace(/\s/g, '');
        if (periodeDokumen && pilihanTahunAkademik.includes(periodeDokumen)) {
          setTahunAkademik(periodeDokumen);
        }
        setSelectedDokumen(String(dokumenDariURL.id));
      } else {
        const dokumenPertama = dataMilikOrmawa.find(
          (item) =>
            isDokumenPerluRevisi(item) &&
            (item.tahunAkademik || '').replace(/\s/g, '') === tahunAkademik
        );

        setSelectedDokumen(dokumenPertama ? String(dokumenPertama.id) : '');
      }
    };

    muatDokumen();

    window.addEventListener('storage', muatDokumen);

    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, [prefix, docId, tahunAkademik, pilihanTahunAkademik]);

  const handleLogout = () => {
    endSession();
    window.location.href = '/ormawa/login';
  };

  // Validasi file yang diunggah
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!isFileRevisiValid(file)) {
      alert('File harus menggunakan format PDF, DOC, atau DOCX.');
      e.target.value = '';
      setUploadedFileName('');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      e.target.value = '';
      setUploadedFileName('');
      return;
    }

    setUploadedFileName(file.name);
  };

  // Mengirim dokumen revisi
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!dokumenDipilih) {
      alert('Silakan pilih dokumen yang akan direvisi.');
      return;
    }

    if (!isDokumenPerluRevisi(dokumenDipilih)) {
      alert(
        'Dokumen ini sudah tidak membutuhkan revisi atau sedang menunggu pemeriksaan.'
      );
      return;
    }

    if (!uploadedFileName) {
      alert('Silakan unggah file revisi terlebih dahulu.');
      return;
    }

    const tanggalSekarang = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Menentukan asal permintaan revisi
    const revisiDariBiro = dokumenDipilih.statusBiro === 'Revisi';
    const isLaporan = dokumenDipilih.dokumen === 'Laporan';

    const versiBaru = dokumenDipilih.versiAktif + 1;

    // Menentukan status sesuai jalur revisi
    const statusMPMBaru = isLaporan
      ? 'Tidak Diperlukan'
      : revisiDariBiro
        ? dokumenDipilih.statusMPM
        : 'Menunggu';

    const statusBiroBaru = revisiDariBiro ? 'Menunggu' : 'Belum Dikirim';

    const dokumenDiperbarui: DokumenItem = {
      ...dokumenDipilih,

      // Revisi Biro langsung kembali ke Biro.
      // Revisi MPM kembali melalui pemeriksaan MPM.
      jalurPengajuan:
        isLaporan || revisiDariBiro ? 'LANGSUNG_BIRO' : 'MELALUI_MPM',

      statusMPM: statusMPMBaru,
      statusBiro: statusBiroBaru,

      tanggalPengajuan: tanggalSekarang,
      fileUrl: uploadedFileName,
      versiAktif: versiBaru,

      // Catatan pemeriksa sebelumnya tetap tersimpan
      // di riwayat versi dan riwayat pemeriksaan.
      catatanMPM:
        isLaporan || revisiDariBiro ? dokumenDipilih.catatanMPM : undefined,

      catatanBiro: undefined,
      keteranganRevisi: keterangan.trim() || undefined,

      // Tambahkan versi baru tanpa menghapus versi lama
      riwayatVersi: [
        ...dokumenDipilih.riwayatVersi,
        {
          versi: versiBaru,
          tanggalKirim: tanggalSekarang,
          namaFile: uploadedFileName,
          statusMPM: statusMPMBaru,
          statusBiro: statusBiroBaru,
          catatanMPM:
            isLaporan || revisiDariBiro
              ? dokumenDipilih.catatanMPM
              : undefined,
          catatanBiro: undefined,
        },
      ],
    };

    try {
      // Simpan ke penyimpanan bersama
      perbaruiDokumen(dokumenDiperbarui);

      // Perbarui tampilan halaman
      const semuaDokumen = ambilSemuaDokumen();

      const dataMilikOrmawa = semuaDokumen.filter(
        (item) => item.pengirim.toLowerCase() === prefix
      );

      setDaftarDokumen(dataMilikOrmawa);

      alert(
        isLaporan || revisiDariBiro
          ? `Dokumen berhasil dikirim langsung ke Biro sebagai versi ${versiBaru}.`
          : `Dokumen berhasil dikirim kembali ke MPM sebagai versi ${versiBaru}.`
      );

      navigate(`/${prefix}/proposal`);
    } catch (error) {
      console.error('Gagal menyimpan revisi:', error);
      alert('Revisi gagal disimpan. Silakan coba kembali.');
    }
  };

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
      <SidebarAdmin
        currentMenu="revisi"
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* ================= KONTEN UTAMA ================= */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto p-8 flex flex-col gap-6">
        <div className="flex justify-between items-center shrink-0">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
              ORMAWA / PROPOSAL &amp; LAPORAN
            </p>
            <h1 className="text-xl font-bold text-gray-900">Pengumpulan Revisi</h1>
          </div>
          <div className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full text-xs font-bold shadow-sm">
            {prefix.toUpperCase()} •
          </div>
        </div>

        {/* Header Box Utama (GLASSMORPHISM) */}
        <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-4 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Kirim Revisi Dokumen</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Unggah kembali proposal atau laporan kegiatan setelah melakukan perbaikan sesuai catatan biro.
              </p>
            </div>

            <div className="w-full sm:w-52 shrink-0">
              <label className="block text-[11px] font-bold text-gray-700 mb-1">
                Tahun akademik
              </label>
              <div className="relative">
                <select
                  value={tahunAkademik}
                  onChange={(e) => {
                    setTahunAkademik(e.target.value);
                    setSelectedDokumen('');
                    setKeterangan('');
                    setUploadedFileName('');
                  }}
                  className="w-full appearance-none pl-3.5 pr-9 py-2 bg-white/90 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium text-gray-800 cursor-pointer"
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

          {/* Banner Peringatan Kuning */}
          <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl flex items-start gap-3">
            <span className="text-amber-600 text-base font-bold">⚠️</span>
            <div>
              <p className="text-xs font-bold text-amber-900">
                Ada dokumen yang perlu diperbaiki
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                Periksa catatan pemeriksa, perbaiki dokumen, lalu unggah file revisi melalui halaman ini.
              </p>
            </div>
          </div>
        </div>

        {/* 2 Kolom: Form Kirim Revisi & Catatan dari Biro */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 shrink-0">
          {/* Kolom Kiri: Formulir Pengiriman Revisi (GLASSMORPHISM) */}
          <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Formulir pengiriman revisi
              </h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Pastikan file yang dikirim sudah sesuai dengan catatan perbaikan.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Pilih dokumen yang akan direvisi
                </label>
                <select
                  value={selectedDokumen}
                  onChange={(e) => {
                    setSelectedDokumen(e.target.value);
                    setKeterangan('');
                    setUploadedFileName('');
                  }}
                  className="w-full p-3 bg-white/90 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer font-medium"
                >
                  <option value="">Pilih dokumen</option>

                  {dokumenRevisi.map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {item.dokumen} - {item.kegiatan}
                    </option>
                  ))}
                </select>

                {dokumenRevisi.length === 0 && (
                  <p className="text-[11px] text-red-500 mt-2">
                    Tidak ada dokumen yang sedang membutuhkan revisi.
                  </p>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block font-bold text-gray-700">
                    File revisi <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-gray-400">
                    Format PDF, DOC, atau DOCX, maksimal 10 MB. Unggah dokumen versi terbaru.
                  </span>
                </div>
                <label className="block border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center bg-white/50 hover:bg-white/80 transition cursor-pointer">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-2 text-sm font-bold shadow-sm">
                    ⬆️
                  </div>

                  <p className="text-xs font-bold text-gray-700 mb-1">
                    Klik untuk mengunggah file revisi
                  </p>

                  <p className="text-[10px] text-gray-400">
                    PDF, DOC, atau DOCX • Maksimal 10 MB
                  </p>

                  {uploadedFileName && (
                    <p className="text-xs text-emerald-700 font-semibold mt-3 break-all">
                      ✓ File terpilih: {uploadedFileName}
                    </p>
                  )}
                </label>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Keterangan perbaikan (opsional)
                </label>
                <textarea
                  rows={3}
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Tuliskan bagian yang sudah diperbaiki, jika diperlukan..."
                  className="w-full p-3 bg-white/90 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 resize-none"
                />
              </div>

              <div className="pt-2">
                <p className="text-[10px] text-gray-400 mb-4">
                  Dokumen akan dikirim kembali kepada pihak yang meminta revisi.
                </p>
                <div className="flex justify-between items-center pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setKeterangan('')}
                    className="px-6 py-2.5 bg-white/90 border border-gray-300 hover:bg-white text-gray-700 rounded-xl font-bold transition cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#0B1E36] hover:bg-blue-900 text-white rounded-xl font-bold shadow transition cursor-pointer"
                  >
                    Kirim file revisi
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Kolom Kanan: Catatan dari Biro */}
          <div className="lg:col-span-4 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Catatan dari Biro
              </h3>

              {dokumenDipilih && (
                <span className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-[10px] font-bold">
                  Perlu diperbaiki
                </span>
              )}
            </div>

            {dokumenDipilih ? (
              <>
                <div className="space-y-1">
                  <h4 className="font-bold text-gray-900 text-xs">
                    {dokumenDipilih.dokumen} - {dokumenDipilih.kegiatan}
                  </h4>

                  <p className="text-[10px] text-gray-400">
                    Tahun Akademik: {dokumenDipilih.tahunAkademik}
                  </p>

                  <p className="text-[10px] text-gray-400">
                    Versi yang perlu diperbaiki: v{dokumenDipilih.versiAktif}
                  </p>
                </div>

                <p className="text-[10px] text-gray-500 mt-1">
                  Asal revisi:{' '}
                  <strong>
                    {dokumenDipilih.statusBiro === 'Revisi' ? 'Biro' : 'MPM'}
                  </strong>
                </p>

                <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-bold text-gray-800">
                    Catatan pemeriksa:
                  </p>

                  <p className="text-[11px] text-gray-700 leading-relaxed">
                    {dokumenDipilih.statusBiro === 'Revisi'
                      ? dokumenDipilih.catatanBiro || 'Belum ada catatan dari Biro.'
                      : dokumenDipilih.catatanMPM || 'Belum ada catatan dari MPM.'}
                  </p>
                </div>

                <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3">
                  <p className="text-[10px] font-bold text-blue-800 mb-1">
                    File sebelumnya
                  </p>

                  <p className="text-[11px] text-blue-700 break-all">
                    {dokumenDipilih.fileUrl}
                  </p>
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-xs font-semibold text-gray-500">
                  Tidak ada dokumen yang dipilih.
                </p>

                <p className="text-[10px] text-gray-400 mt-1">
                  Pilih dokumen yang membutuhkan revisi untuk melihat catatan pemeriksa.
                </p>
              </div>
            )}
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

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200 border border-gray-100">
            <div className="my-3 flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <h4 className="text-base font-bold text-gray-900 mb-1">
              Konfirmasi Keluar
            </h4>
            <p className="text-xs text-gray-500 mb-5 px-2">
              Apakah Anda yakin ingin keluar dari sesi admin <br />
              <span className="font-bold text-gray-800">
                {prefix.toUpperCase()} SI-BEO
              </span>
              ?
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

export default RevisiDokumenOrmawa;