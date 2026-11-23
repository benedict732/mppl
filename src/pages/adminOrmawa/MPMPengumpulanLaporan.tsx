import React, { useEffect, useMemo, useState } from 'react';
import { SidebarAdmin } from './components/SidebarAdmin';

import type { DokumenItem } from '../../types/dokumen';
import {
  ambilSemuaDokumen,
  perbaruiDokumen,
} from '../../utils/dokumenStorage';

export const MPMPengumpulanLaporan: React.FC = () => {
  const [daftarPengumpulan, setDaftarPengumpulan] = useState<DokumenItem[]>([]);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDoc, setSelectedDoc] = useState<DokumenItem | null>(null);
  const [catatanMPM, setCatatanMPM] = useState('');
  const [showRevisiModal, setShowRevisiModal] = useState(false);

  // Mengambil dokumen BEM dan BPM dari penyimpanan bersama
  const muatDokumen = () => {
    const semuaDokumen = ambilSemuaDokumen();

    const dokumenBEMBPM = semuaDokumen.filter(
      (item) =>
        item.dokumen === 'Proposal' &&
        (item.pengirim === 'BEM' || item.pengirim === 'BPM') &&
        item.jalurPengajuan === 'MELALUI_MPM'
    );

    setDaftarPengumpulan(dokumenBEMBPM);
  };

  useEffect(() => {
    muatDokumen();

    // Sinkronkan daftar ketika BEM/BPM mengirim atau memperbarui proposal
    // dari tab browser lain.
    window.addEventListener('storage', muatDokumen);
    window.addEventListener('focus', muatDokumen);

    return () => {
      window.removeEventListener('storage', muatDokumen);
      window.removeEventListener('focus', muatDokumen);
    };
  }, []);

  // Statistik dokumen aktual
  const totalDokumen = daftarPengumpulan.length;

  const menungguVerifikasi = daftarPengumpulan.filter(
    (item) => item.statusMPM === 'Menunggu'
  ).length;

  const perluRevisi = daftarPengumpulan.filter(
    (item) => item.statusMPM === 'Revisi'
  ).length;

  const diteruskan = daftarPengumpulan.filter(
    (item) => item.statusMPM === 'Diteruskan'
  ).length;

  // Pencarian dokumen
  const filteredList = useMemo(() => {
    const q = search.toLowerCase();

    return daftarPengumpulan.filter((item) =>
      [
        item.pengirim,
        item.kegiatan,
        item.dokumen,
        item.fileUrl,
      ].some((nilai) => nilai.toLowerCase().includes(q))
    );
  }, [daftarPengumpulan, search]);

  // Menyimpan tindakan pemeriksaan MPM
  const simpanPemeriksaanMPM = (
    dokumen: DokumenItem,
    tindakan: 'Diteruskan' | 'Revisi',
    catatan: string
  ) => {
    const tanggalSekarang = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const dokumenDiperbarui: DokumenItem = {
      ...dokumen,

      statusMPM: tindakan === 'Diteruskan' ? 'Diteruskan' : 'Revisi',

      statusBiro:
        tindakan === 'Diteruskan'
          ? 'Menunggu'
          : 'Belum Dikirim',

      catatanMPM: catatan,

      riwayatVersi: dokumen.riwayatVersi.map((versi) =>
        versi.versi === dokumen.versiAktif
          ? {
              ...versi,
              statusMPM:
                tindakan === 'Diteruskan' ? 'Diteruskan' : 'Revisi',
              statusBiro:
                tindakan === 'Diteruskan' ? 'Menunggu' : 'Belum Dikirim',
              catatanMPM: catatan,
            }
          : versi
      ),

      riwayatPemeriksaan: [
        ...dokumen.riwayatPemeriksaan,
        {
          id: Date.now(),
          pemeriksa: 'MPM',
          tindakan,
          tanggal: tanggalSekarang,
          catatan,
          versiDokumen: dokumen.versiAktif,
        },
      ],
    };

    perbaruiDokumen(dokumenDiperbarui);

    muatDokumen();
    setSelectedDoc(null);
    setCatatanMPM('');
    setShowRevisiModal(false);

    alert(
      tindakan === 'Diteruskan'
        ? 'Dokumen berhasil diteruskan ke Biro.'
        : 'Permintaan revisi berhasil dikirim kepada Ormawa.'
    );
  };

  // Meneruskan dokumen ke Biro
  const handleTeruskan = () => {
    if (!selectedDoc) return;

    if (
      !window.confirm(
        'Apakah kamu yakin ingin meneruskan dokumen ini ke Biro?'
      )
    ) {
      return;
    }

    simpanPemeriksaanMPM(
      selectedDoc,
      'Diteruskan',
      catatanMPM.trim()
    );
  };

  // Meminta revisi kepada BEM/BPM
  const handleMintaRevisi = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedDoc) return;

    if (!catatanMPM.trim()) {
      alert('Catatan revisi wajib diisi.');
      return;
    }

    simpanPemeriksaanMPM(
      selectedDoc,
      'Revisi',
      catatanMPM.trim()
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800 relative">
      <div className="flex flex-1">
        
        {/* ================= SIDEBAR KIRI ================= */}
        <SidebarAdmin currentMenu="pengumpulan-laporan" />

        {/* ================= KONTEN UTAMA AKUN MPM ================= */}
        <main className="flex-1 p-8 overflow-y-auto flex flex-col justify-between space-y-6">
          <div>
            {/* Breadcrumb Bar Atas dengan User Profile */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
                  MPM / PEMERIKSAAN PROPOSAL BEM/BPM
                </p>
                <h1 className="text-xl font-bold text-gray-900">
                  Pemeriksaan Proposal BEM/BPM
                </h1>
              </div>

              {/* Profile Avatar Kanan */}
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs shadow-sm">
                  A
                </div>
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-gray-900 leading-tight">Nama Admin</p>
                  <p className="text-[10px] text-gray-400">Admin MPM</p>
                </div>
              </div>
            </div>

            {/* Header Judul Halaman & Tombol Catat Pengumpulan */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Pemeriksaan Proposal BEM/BPM
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Periksa proposal kegiatan BEM dan BPM sebelum diteruskan kepada Biro Kemahasiswaan. Laporan kegiatan diperiksa langsung oleh Biro.
                </p>
              </div>
            </div>

            {/* 4 Summary Cards (KPI Metrics dengan GLASSMORPHISM) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {/* Total Proposal */}
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl shrink-0 shadow-sm">
                  📑
                </div>
                <div>
                  <span className="text-[11px] text-gray-500 font-medium block">Total Proposal</span>
                  <span className="text-2xl font-extrabold text-blue-900">{totalDokumen}</span>
                </div>
              </div>

              {/* Menunggu Verifikasi */}
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl shrink-0 shadow-sm">
                  ⏳
                </div>
                <div>
                  <span className="text-[11px] text-gray-500 font-medium block">Menunggu Verifikasi</span>
                  <span className="text-2xl font-extrabold text-amber-500">{menungguVerifikasi}</span>
                </div>
              </div>

              {/* Perlu Revisi */}
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl shrink-0 shadow-sm">
                  ⚠️
                </div>
                <div>
                  <span className="text-[11px] text-gray-500 font-medium block">Perlu Revisi</span>
                  <span className="text-2xl font-extrabold text-rose-500">{perluRevisi}</span>
                </div>
              </div>

              {/* Diteruskan ke Biro */}
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-white/60 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl shrink-0 shadow-sm">
                  ✅
                </div>
                <div>
                  <span className="text-[11px] text-gray-500 font-medium block">Diteruskan ke Biro</span>
                  <span className="text-2xl font-extrabold text-emerald-600">{diteruskan}</span>
                </div>
              </div>
            </div>

            {/* Kartu Tabel Utama (GLASSMORPHISM) */}
            <div className="bg-white/70 backdrop-blur-md p-6 rounded-2xl border border-white/60 shadow-sm mb-8">
              {/* Header Tabel & Input Pencarian */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Daftar Proposal BEM/BPM
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Proposal BEM/BPM yang masuk untuk ditinjau oleh MPM.
                  </p>
                </div>

                <div className="w-full sm:w-80">
                  <div className="relative">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama proposal atau organisasi..."
                      className="w-full pl-9 pr-4 py-2.5 bg-white/90 border border-gray-200/80 rounded-xl text-xs text-gray-700 outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-400 transition"
                    />
                    <span className="absolute left-3 top-3 text-gray-400 text-xs">🔍</span>
                  </div>
                </div>
              </div>

              {/* Tabel Dokumen */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-white/50 border-b border-gray-100 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">ORGANISASI</th>
                      <th className="py-3 px-4">JENIS DOKUMEN</th>
                      <th className="py-3 px-4">TANGGAL MASUK</th>
                      <th className="py-3 px-4 text-center">STATUS MPM</th>
                      <th className="py-3 px-4">FILE</th>
                      <th className="py-3 px-4 text-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100/60 text-xs">
                    {filteredList.length > 0 ? (
                      filteredList.map((item) => (
                        <tr key={item.id} className="hover:bg-white/60 transition">
                          <td className="py-3.5 px-4 font-bold text-gray-900">
                            {item.pengirim}
                          </td>
                          <td className="py-3.5 px-4 text-gray-600">
                            {item.dokumen}
                          </td>
                          <td className="py-3.5 px-4 text-gray-500">
                            {item.tanggalPengajuan}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-block px-3 py-1 text-[11px] font-semibold rounded-full ${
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
                          <td className="py-3.5 px-4 text-blue-600 font-medium hover:underline cursor-pointer">
                            <span className="flex items-center gap-1.5" onClick={() => alert(`Mengunduh berkas: ${item.fileUrl}`)}>
                              <span>📄</span>
                              <span>{item.fileUrl}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => {
                                setSelectedDoc(item);
                                setCatatanMPM('');
                                setShowRevisiModal(false);
                              }}
                              className="text-blue-600 hover:text-blue-800 font-bold text-xs cursor-pointer transition underline-offset-2 hover:underline"
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400">
                          Tidak ditemukan data pengumpulan yang cocok.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer Tabel dengan Info Jumlah & Paginasi */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-gray-100 text-xs text-gray-500 mt-2">
                <span>Menampilkan {filteredList.length} dokumen</span>
                <div className="flex items-center gap-1 font-semibold text-xs">
                  <button 
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-40 cursor-pointer shadow-sm"
                  >
                    ‹
                  </button>
                  <button 
                    onClick={() => setCurrentPage(1)}
                    className={`w-7 h-7 flex items-center justify-center rounded-lg ${currentPage === 1 ? 'bg-[#1B437C] text-white font-bold shadow' : 'border border-gray-200 bg-white hover:bg-gray-50 text-gray-700'} cursor-pointer`}
                  >
                    1
                  </button>
                  <button 
                    onClick={() => setCurrentPage(2)}
                    className={`w-7 h-7 flex items-center justify-center rounded-lg ${currentPage === 2 ? 'bg-[#1B437C] text-white font-bold shadow' : 'border border-gray-200 bg-white hover:bg-gray-50 text-gray-700'} cursor-pointer`}
                  >
                    2
                  </button>
                  <button 
                    onClick={() => setCurrentPage(3)}
                    className={`w-7 h-7 flex items-center justify-center rounded-lg ${currentPage === 3 ? 'bg-[#1B437C] text-white font-bold shadow' : 'border border-gray-200 bg-white hover:bg-gray-50 text-gray-700'} cursor-pointer`}
                  >
                    3
                  </button>
                  <button 
                    disabled={currentPage === 3}
                    onClick={() => setCurrentPage(prev => Math.min(3, prev + 1))}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-40 cursor-pointer shadow-sm"
                  >
                    ›
                  </button>
                </div>
              </div>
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

      
            {/* ================= MODAL PEMERIKSAAN MPM ================= */}
            {selectedDoc && (
              <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 space-y-5 animate-in fade-in zoom-in duration-200 border border-gray-100 max-h-[90vh] overflow-y-auto">

                  {/* Header */}
                  <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-gray-900">
                        Pemeriksaan Proposal BEM/BPM
                      </h3>
                      <p className="text-xs text-gray-500">
                        {selectedDoc.pengirim} · {selectedDoc.kegiatan}
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedDoc(null);
                        setCatatanMPM('');
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Informasi Dokumen */}
                  <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100 text-xs">
                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Pengirim
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.pengirim}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Jenis Dokumen
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.dokumen}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Tahun Akademik
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.tahunAkademik}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Tanggal Pengajuan
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.tanggalPengajuan}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Status Pemeriksaan MPM
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.statusMPM}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">
                        Status Biro
                      </span>
                      <span className="font-semibold text-gray-800">
                        {selectedDoc.statusBiro}
                      </span>
                    </div>
                  </div>

                  {/* Informasi Kegiatan */}
                  <div className="space-y-2 text-xs">
                    <div>
                      <label className="block text-gray-600 font-bold mb-1">
                        Lokasi Kegiatan
                      </label>
                      <p className="p-3 bg-gray-50 border border-gray-100 rounded-xl text-gray-700">
                        {selectedDoc.lokasi || 'Tidak dicantumkan'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-gray-600 font-bold mb-1">
                        Tanggal Pelaksanaan
                      </label>
                      <p className="p-3 bg-gray-50 border border-gray-100 rounded-xl text-gray-700">
                        {selectedDoc.tanggalPelaksanaan || 'Tidak dicantumkan'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-gray-600 font-bold mb-1">Waktu Pelaksanaan</label>
                      <p className="p-3 bg-gray-50 border border-gray-100 rounded-xl text-gray-700">
                        {selectedDoc.waktuMulai && selectedDoc.waktuSelesai ? `${selectedDoc.waktuMulai}–${selectedDoc.waktuSelesai} WITA` : 'Tidak dicantumkan'}
                      </p>
                    </div>
                  </div>

                  {/* File Dokumen */}
                  <div>
                    <label className="block text-gray-600 font-bold mb-1 text-xs">
                      File Dokumen
                    </label>

                    <div className="flex items-center justify-between p-3 border border-gray-200 rounded-xl bg-white">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base">📄</span>
                        <span className="font-medium text-gray-800 text-xs truncate">
                          {selectedDoc.fileUrl}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">
                      Saat ini sistem menyimpan nama file, belum menyimpan isi berkas PDF.
                    </p>
                  </div>

                  {/* Catatan Pemeriksaan */}
                  <div>
                    <label className="block text-gray-600 font-bold mb-1 text-xs">
                      Catatan Pemeriksaan MPM
                    </label>

                    {selectedDoc.catatanMPM && (
                      <div className="p-3 mb-2 bg-blue-50 border border-blue-100 rounded-xl text-xs text-gray-700">
                        <span className="font-bold block mb-1">Catatan sebelumnya:</span>
                        {selectedDoc.catatanMPM}
                      </div>
                    )}

                    {selectedDoc.statusMPM === 'Menunggu' ? (
                      <textarea
                        rows={4}
                        value={catatanMPM}
                        onChange={(e) => setCatatanMPM(e.target.value)}
                        placeholder="Tuliskan catatan pemeriksaan atau alasan revisi..."
                        className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 resize-none text-xs"
                      />
                    ) : (
                      <p className="text-xs text-gray-500">
                        Dokumen ini sudah diperiksa oleh MPM. Tindakan pemeriksaan tidak dapat diulang pada tahap ini.
                      </p>
                    )}
                  </div>

                  {/* Riwayat Pemeriksaan */}
                  <div>
                    <h4 className="text-xs font-bold text-gray-700 mb-2">
                      Riwayat Pemeriksaan
                    </h4>

                    {selectedDoc.riwayatPemeriksaan.length > 0 ? (
                      <div className="space-y-2">
                        {selectedDoc.riwayatPemeriksaan.map((riwayat) => (
                          <div
                            key={riwayat.id}
                            className="p-3 bg-gray-50 border border-gray-100 rounded-xl text-xs"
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
                      <p className="text-xs text-gray-400 p-3 bg-gray-50 rounded-xl">
                        Belum ada riwayat pemeriksaan.
                      </p>
                    )}
                  </div>

                  {/* Tombol Tindakan */}
                  <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => {
                        setSelectedDoc(null);
                        setCatatanMPM('');
                      }}
                      className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Tutup
                    </button>

                    {selectedDoc.statusMPM === 'Menunggu' && (
                      <>
                        <button
                          onClick={() => setShowRevisiModal(true)}
                          className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          Minta Revisi
                        </button>

                        <button
                          onClick={handleTeruskan}
                          className="px-4 py-2 bg-[#1B437C] hover:bg-blue-900 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          Teruskan ke Biro
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}


              {/* ================= MODAL KONFIRMASI REVISI MPM ================= */}
              {showRevisiModal && selectedDoc && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-center z-[60] p-4">
                  <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-gray-900">
                        Permintaan Revisi Proposal
                      </h3>
                      <p className="text-xs text-gray-500 mt-1">
                        Catatan ini akan dikirim kepada {selectedDoc.pengirim}.
                      </p>
                    </div>

                    <form onSubmit={handleMintaRevisi} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-2">
                          Alasan Revisi <span className="text-red-500">*</span>
                        </label>

                        <textarea
                          rows={5}
                          required
                          value={catatanMPM}
                          onChange={(e) => setCatatanMPM(e.target.value)}
                          placeholder="Jelaskan bagian dokumen yang harus diperbaiki..."
                          className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-400 resize-none text-xs"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setShowRevisiModal(false)}
                          className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                        >
                          Batal
                        </button>

                        <button
                          type="submit"
                          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold"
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