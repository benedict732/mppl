import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Phone,
} from 'lucide-react';
import {
  getPublicAnnouncement,
  listPublicAnnouncements,
} from '../../services/backend/announcementService';
import type { PengumumanItem } from '../../types/pengumuman';
import { VisitorHeader } from '../../components/VisitorHeader/VisitorHeader';

const BATAS_KARAKTER_RINGKAS = 450;

const formatTanggal = (value?: string): string => {
  if (!value) return '-';
  const tanggal = new Date(`${value}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return value;
  return tanggal.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const ringkasTeks = (value: string, batas = 95): string =>
  value.length > batas ? `${value.slice(0, batas).trim()}…` : value;

const DetailKegiatan: React.FC = () => {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const [pengumuman, setPengumuman] = useState<PengumumanItem | null>(null);
  const [pengumumanLainnya, setPengumumanLainnya] = useState<PengumumanItem[]>([]);
  const [bacaSelengkapnya, setBacaSelengkapnya] = useState(false);

  const muatDetail = useCallback(async () => {
    try {
      const [detailData, semuaData] = await Promise.all([
        id ? getPublicAnnouncement(id) : Promise.resolve(null),
        listPublicAnnouncements(),
      ]);
      setPengumuman(detailData);
      setPengumumanLainnya(
        semuaData.filter((item) => item.id !== (detailData?.id ?? id)).slice(0, 3)
      );
    } catch (error) {
      console.error('Gagal memuat detail pengumuman:', error);
      setPengumuman(null);
      setPengumumanLainnya([]);
    }
  }, [id]);

  useEffect(() => {
    window.scrollTo(0, 0);
    void muatDetail();
    setBacaSelengkapnya(false);
    window.addEventListener('storage', muatDetail);
    window.addEventListener('focus', muatDetail);
    return () => {
      window.removeEventListener('storage', muatDetail);
      window.removeEventListener('focus', muatDetail);
    };
  }, [muatDetail]);

  const isiTeks = pengumuman?.isi ?? '';
  const perluPotong = isiTeks.length > BATAS_KARAKTER_RINGKAS;
  const teksDitampilkan =
    perluPotong && !bacaSelengkapnya
      ? `${isiTeks.slice(0, BATAS_KARAKTER_RINGKAS)}…`
      : isiTeks;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 overflow-x-hidden">
      <VisitorHeader />

      {/* HERO BANNER GAMBAR FULL-WIDTH DI ATAS */}
      {pengumuman ? (
        <section className="relative w-full min-h-[440px] sm:min-h-[520px] lg:min-h-[580px] bg-[#0B1E36] text-white flex flex-col justify-end overflow-hidden">
          {pengumuman.gambarUrl ? (
            <img
              src={pengumuman.gambarUrl}
              alt={pengumuman.judul}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#0B1E36]"
            />
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/90 via-black/45 to-black/45"
          />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-32 lg:pt-28 pb-10 sm:pb-14 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-block px-3 py-1 rounded-sm text-[11px] font-bold uppercase tracking-wider ${
                  pengumuman.kategori === 'Beasiswa'
                    ? 'bg-amber-400 text-[#0B1E36]'
                    : 'bg-[#0F294A] text-white border border-white/25'
                }`}
              >
                {pengumuman.kategori}
              </span>
              <span className="inline-block px-3 py-1 rounded-sm bg-black/40 border border-white/20 text-[11px] font-semibold uppercase tracking-wider text-white">
                Detail Pengumuman
              </span>
            </div>

            <div className="text-xs text-slate-200 font-medium flex items-center gap-1.5">
              <Link to="/kegiatan-agenda" className="hover:text-amber-300 hover:underline">
                Pengumuman
              </Link>
              <span>/</span>
              <span className="text-white">Detail Informasi</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-[1.16] max-w-4xl text-white">
              {pengumuman.judul}
            </h1>

            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{formatTanggal(pengumuman.tanggalPublikasi.slice(0, 10))}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-semibold text-white">{pengumuman.penerbitNama}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
                <span>TA {pengumuman.tahunAkademik}</span>
              </span>
            </div>
          </div>
        </section>
      ) : (
        <div className="bg-[#0B1E36] pt-28 lg:pt-20 h-28 sm:h-32" />
      )}

      {!pengumuman ? (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center flex-1 flex flex-col items-center justify-center w-full">
          <div className="bg-white rounded-sm border border-slate-200 p-8 sm:p-10 w-full">
            <h1 className="text-xl font-bold text-slate-900">Pengumuman tidak ditemukan</h1>
            <p className="text-sm text-slate-500 mt-2">
              Pengumuman mungkin sudah dihapus atau tidak lagi dipublikasikan.
            </p>
            <Link
              to="/kegiatan-agenda"
              className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm text-xs font-bold tracking-wide transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Pengumuman</span>
            </Link>
          </div>
        </main>
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-16 w-full flex-1 space-y-12">
          <div>
            <Link
              to="/kegiatan-agenda"
              className="inline-flex items-center gap-2 mb-6 px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-sm text-xs font-bold tracking-wide transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Pengumuman</span>
            </Link>

            {/* 2 KOLOM DI BAWAH: KIRI INFORMASI LENGKAP, KANAN DETAIL PELAKSANAAN */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* KOLOM KIRI: INFORMASI LENGKAP */}
              <div className="lg:col-span-8 space-y-6">
                <section className="bg-white rounded-sm border border-slate-200">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Informasi Lengkap</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Uraian resmi pengumuman dan keterangan kegiatan
                      </p>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8">
                    <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {teksDitampilkan}
                    </p>
                    {perluPotong && (
                      <button
                        type="button"
                        onClick={() => setBacaSelengkapnya((prev) => !prev)}
                        className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 border border-slate-300 transition-colors cursor-pointer"
                      >
                        {bacaSelengkapnya ? 'Tampilkan Lebih Sedikit' : 'Baca Selengkapnya'}
                      </button>
                    )}

                    <p className="text-[11px] text-slate-400 mt-8 pt-4 border-t border-slate-100">
                      Terakhir diperbarui: {new Date(pengumuman.diperbaruiPada).toLocaleString('id-ID')}
                    </p>
                  </div>
                </section>

                {pengumuman.kategori === 'Beasiswa' && Boolean(pengumuman.persyaratan?.length) && (
                  <section className="bg-white rounded-sm border border-slate-200">
                    <div className="px-6 py-4 border-b border-slate-200">
                      <h2 className="text-base font-bold text-slate-900">Persyaratan</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Ketentuan pendaftaran yang harus dipenuhi
                      </p>
                    </div>

                    <div className="p-6">
                      <ul className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-sm text-slate-700 leading-relaxed">
                        {pengumuman.persyaratan?.map((syarat, index) => (
                          <li
                            key={`${index}-${syarat}`}
                            className="flex items-start gap-3 px-4 py-3 bg-white"
                          >
                            <CheckCircle2 className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                            <span>{syarat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </section>
                )}
              </div>

              {/* KOLOM KANAN: TABEL DETAIL PELAKSANAAN / RINGKASAN BEASISWA */}
              <aside className="lg:col-span-4 bg-white rounded-sm border border-slate-200 lg:sticky lg:top-24">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-base font-bold text-slate-900">
                    {pengumuman.kategori === 'Beasiswa' ? 'Ringkasan Beasiswa' : 'Detail Pelaksanaan'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rincian jadwal dan informasi utama
                  </p>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  <dl className="border border-slate-200 rounded-sm divide-y divide-slate-200 text-xs">
                    {pengumuman.kategori === 'Beasiswa' ? (
                      <>
                        <div className="p-3.5 bg-white">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                            <span>Nama Beasiswa</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {pengumuman.namaBeasiswa || '-'}
                          </dd>
                        </div>
                        <div className="p-3.5 bg-slate-50/70">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            <span>Periode Pendaftaran</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {formatTanggal(pengumuman.tanggalMulaiPendaftaran)} –{' '}
                            {formatTanggal(pengumuman.tanggalSelesaiPendaftaran)}
                          </dd>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="p-3.5 bg-white">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <Building2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>Penyelenggara</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {pengumuman.namaOrmawa || pengumuman.penerbitNama}
                          </dd>
                        </div>
                        <div className="p-3.5 bg-slate-50/70">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            <span>Tanggal Pelaksanaan</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {formatTanggal(pengumuman.tanggalKegiatan)}
                          </dd>
                        </div>
                        <div className="p-3.5 bg-white">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            <span>Waktu Pelaksanaan</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {pengumuman.waktuMulai || pengumuman.waktuKegiatan || '-'}
                            {pengumuman.waktuSelesai ? `–${pengumuman.waktuSelesai}` : ''} WITA
                          </dd>
                        </div>
                        <div className="p-3.5 bg-slate-50/70">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" />
                            <span>Lokasi</span>
                          </dt>
                          <dd className="font-semibold text-sm text-slate-900 mt-1">
                            {pengumuman.lokasi || '-'}
                          </dd>
                        </div>
                      </>
                    )}

                    <div className="p-3.5 bg-white">
                      <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                        <span>Tahun Akademik</span>
                      </dt>
                      <dd className="font-semibold text-sm text-slate-900 mt-1">
                        {pengumuman.tahunAkademik}
                      </dd>
                    </div>

                    {pengumuman.kontak && (
                      <div className="p-3.5 bg-slate-50/70">
                        <dt className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                          <Phone className="w-3.5 h-3.5 text-slate-500" />
                          <span>Kontak</span>
                        </dt>
                        <dd className="font-semibold text-sm text-slate-900 mt-1 break-words">
                          {pengumuman.kontak}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {pengumuman.tautanInformasi && (
                    <a
                      href={pengumuman.tautanInformasi}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm py-3 px-5 text-xs font-bold tracking-wide transition-colors"
                    >
                      <span>Buka Tautan Informasi</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </aside>
            </div>
          </div>

          {/* PENGUMUMAN LAINNYA (MAKSIMAL 3 TERBARU) */}
          {pengumumanLainnya.length > 0 && (
            <section className="pt-10 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    Pengumuman Lainnya
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Informasi beasiswa dan kegiatan terbaru lainnya yang telah dipublikasikan.
                  </p>
                </div>
                <Link
                  to="/kegiatan-agenda"
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-sm text-xs font-bold transition-colors"
                >
                  Lihat Semua Pengumuman
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {pengumumanLainnya.map((item) => {
                  const tanggalItem =
                    item.kategori === 'Beasiswa'
                      ? `${formatTanggal(item.tanggalMulaiPendaftaran)} – ${formatTanggal(
                          item.tanggalSelesaiPendaftaran
                        )}`
                      : formatTanggal(item.tanggalKegiatan);

                  return (
                    <article
                      key={item.id}
                      className="group bg-white rounded-sm border border-slate-200 hover:border-slate-400 overflow-hidden flex flex-col transition-colors"
                    >
                      <div className="relative h-40 w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                        {item.gambarUrl ? (
                          <img
                            src={item.gambarUrl}
                            alt={item.judul}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                            Gambar belum tersedia
                          </div>
                        )}
                        <span
                          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
                            item.kategori === 'Beasiswa'
                              ? 'bg-amber-400 text-[#0B1E36]'
                              : 'bg-[#0F294A] text-white'
                          }`}
                        >
                          {item.kategori}
                        </span>
                      </div>

                      <div className="p-4 flex-1 flex flex-col">
                        <p className="text-[11px] font-medium text-slate-500">
                          {item.kategori === 'Beasiswa'
                            ? 'Periode pendaftaran'
                            : 'Tanggal kegiatan'}
                          : {tanggalItem}
                        </p>
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0F294A] leading-snug mt-1.5 transition-colors">
                          {item.judul}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed mt-1.5 flex-1">
                          {ringkasTeks(item.isi)}
                        </p>
                        <div className="pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-slate-700">
                            {item.penerbitNama}
                          </span>
                          <span className="shrink-0">{item.tahunAkademik}</span>
                        </div>
                        <Link
                          to={`/kegiatan-agenda/detail?id=${encodeURIComponent(item.id)}`}
                          className="block text-center mt-3 py-2 bg-[#0F294A] hover:bg-[#163B6B] text-white rounded-sm text-xs font-bold transition-colors"
                        >
                          Baca Selengkapnya
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      )}

      <footer className="mt-auto bg-[#0B1E36] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-center items-center text-center text-xs">
          <p className="font-medium text-blue-100/90">© 2026 SI-BEO · Satu Akses.</p>
        </div>
      </footer>
    </div>
  );
};

export default DetailKegiatan;