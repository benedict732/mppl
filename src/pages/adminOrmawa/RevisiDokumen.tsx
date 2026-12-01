import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SidebarAdmin } from './components/SidebarAdmin';

import type { DokumenItem } from '../../types/dokumen';

import {
  ambilSemuaDokumen,
  perbaruiDokumen,
} from '../../utils/dokumenStorage';

export const RevisiDokumenOrmawa: React.FC = () => {

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefix = window.location.pathname.split('/')[1] || 'ormawa';
  const docId = searchParams.get('docId');
  // Memastikan dokumen memang masih boleh direvisi
  const isDokumenPerluRevisi = (item: DokumenItem) => {
    if (item.terkunci || (item.dokumen === 'Laporan' && item.statusBiro === 'Disetujui')) {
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

  const [daftarDokumen, setDaftarDokumen] = useState<DokumenItem[]>([]);
  const [selectedDokumen, setSelectedDokumen] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  const dokumenDipilih = daftarDokumen.find(
    (item) => String(item.id) === selectedDokumen
  );
  
  const dokumenRevisi = daftarDokumen.filter(
    (item) => isDokumenPerluRevisi(item)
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
        (item) =>
          String(item.id) === docId &&
          isDokumenPerluRevisi(item)
      );
  
      if (dokumenDariURL) {
        setSelectedDokumen(String(dokumenDariURL.id));
      } else {
        const dokumenPertama = dataMilikOrmawa.find(
          (item) => isDokumenPerluRevisi(item)
        );
  
        setSelectedDokumen(
          dokumenPertama ? String(dokumenPertama.id) : ''
        );
      }
    };
  
    muatDokumen();
  
    window.addEventListener('storage', muatDokumen);
  
    return () => {
      window.removeEventListener('storage', muatDokumen);
    };
  }, [prefix, docId]);

  // Validasi file yang diunggah
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('File harus menggunakan format PDF.');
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
  
    const statusBiroBaru = revisiDariBiro
      ? 'Menunggu'
      : 'Belum Dikirim';
  
    const dokumenDiperbarui: DokumenItem = {
      ...dokumenDipilih,
  
      // Revisi Biro langsung kembali ke Biro.
      // Revisi MPM kembali melalui pemeriksaan MPM.
      jalurPengajuan: isLaporan || revisiDariBiro
        ? 'LANGSUNG_BIRO'
        : 'MELALUI_MPM',
  
      statusMPM: statusMPMBaru,
      statusBiro: statusBiroBaru,
  
      tanggalPengajuan: tanggalSekarang,
      fileUrl: uploadedFileName,
      versiAktif: versiBaru,
  
      // Catatan pemeriksa sebelumnya tetap tersimpan
      // di riwayat versi dan riwayat pemeriksaan.
      catatanMPM: isLaporan || revisiDariBiro
        ? dokumenDipilih.catatanMPM
        : undefined,
  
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
          catatanMPM: isLaporan || revisiDariBiro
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
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 relative">
      <div className="flex flex-1">
        
        {/* ================= SIDEBAR KIRI (ORMAWA / MPM) ================= */}
        <SidebarAdmin currentMenu="revisi" />

        {/* ================= KONTEN UTAMA ================= */}
        <main className="flex-1 p-8 overflow-y-auto space-y-6">
          
          <div className="flex justify-between items-center">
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
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Kirim Revisi Dokumen</h2>
              <p className="text-xs text-gray-500 mt-0.5">Unggah kembali proposal atau laporan kegiatan setelah melakukan perbaikan sesuai catatan biro.</p>
            </div>

            {/* Banner Peringatan Kuning */}
            <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl flex items-start gap-3">
              <span className="text-amber-600 text-base font-bold">⚠️</span>
              <div>
                <p className="text-xs font-bold text-amber-900">Ada dokumen yang perlu diperbaiki</p>
                <p className="text-[11px] text-amber-700 mt-0.5">Periksa catatan pemeriksa, perbaiki dokumen, lalu unggah file revisi melalui halaman ini.</p>
              </div>
            </div>
          </div>

          {/* 2 Kolom: Form Kirim Revisi & Catatan dari Biro */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
            
            {/* Kolom Kiri: Formulir Pengiriman Revisi (GLASSMORPHISM) */}
            <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm space-y-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Formulir pengiriman revisi</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Pastikan file yang dikirim sudah sesuai dengan catatan perbaikan.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Pilih dokumen yang akan direvisi</label>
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
                    <span className="text-[10px] text-gray-400">Format PDF, maksimal 10 MB. Unggah dokumen versi terbaru.</span>
                  </div>
                  <label className="block border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center bg-white/50 hover:bg-white/80 transition cursor-pointer">

                    <input
                      type="file"
                      accept=".pdf,application/pdf"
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
                      PDF • Maksimal 10 MB
                    </p>

                    {uploadedFileName && (
                      <p className="text-xs text-emerald-700 font-semibold mt-3 break-all">
                        ✓ File terpilih: {uploadedFileName}
                      </p>
                    )}

                  </label>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Keterangan perbaikan (opsional)</label>
                  <textarea 
                    rows={3}
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="Tuliskan bagian yang sudah diperbaiki, jika diperlukan..."
                    className="w-full p-3 bg-white/90 border border-gray-200/80 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 resize-none"
                  />
                </div>

                <div className="pt-2">
                <p className="text-[10px] text-gray-400 mb-4">Dokumen akan dikirim kembali kepada pihak yang meminta revisi.</p>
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
          <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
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
      </div>
    </div>
  );
};

export default RevisiDokumenOrmawa;