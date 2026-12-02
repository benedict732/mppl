import React, { useCallback, useEffect, useState } from 'react';
import { ambilRingkasanBiroDashboard, type RingkasanBiroDashboard } from '../../utils/dashboardStorage';
import {
  EVENT_PENERIMA_UPDATED,
  upsertPenerimaBeasiswa,
} from '../../utils/penerimaBeasiswaStorage';

const STORAGE_KEY_CALON = 'sibeo_calon_penerima_beasiswa';
const EVENT_CALON_UPDATED = 'sibeo_calon_penerima_updated';
const NIM_DUMMY_PENERIMA = new Set(['22041001', '23021005', '23051007', '21011012']);
const tahunAkademikTersedia = ['2026/2027', '2025/2026', '2024/2025'];

interface CalonBeasiswaMasuk {
  nim?: string;
  nama?: string;
  semester?: number | string;
  fakultas?: string;
  prodi?: string;
  mendaftarBeasiswa?: string;
  status?: string;
  periode?: string;
}

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return '2026/2027';
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

const mapBeasiswaCalon = (beasiswa?: string): string => {
  if (beasiswa === 'VDMI') return 'VDMI';
  if (beasiswa === 'Kebanksentralan' || beasiswa === 'BI' || beasiswa === 'Prestasi') {
    return 'Kebanksentralan';
  }
  return 'KIP Kuliah';
};

const sinkronkanCalonPenerimaKeDashboard = (): void => {
  try {
    const rawCalon = localStorage.getItem(STORAGE_KEY_CALON);
    if (!rawCalon) return;
    const daftarCalon: CalonBeasiswaMasuk[] = JSON.parse(rawCalon);
    if (!Array.isArray(daftarCalon)) return;

    daftarCalon
      .filter((c) => c.status === 'Penerima' && c.nim && c.nama)
      .forEach((c) => {
        const nimBersih = String(c.nim).trim();
        if (!nimBersih || NIM_DUMMY_PENERIMA.has(nimBersih)) return;

        upsertPenerimaBeasiswa({
          nim: nimBersih,
          nama: String(c.nama).trim(),
          semester: Number(c.semester) || 1,
          fakultas: c.fakultas || 'TEKNIK',
          prodi: c.prodi || 'Informatika',
          beasiswa: mapBeasiswaCalon(c.mendaftarBeasiswa),
          status: 'Penerima',
          periode: normalisasiPeriode(c.periode),
        });
      });
  } catch (error) {
    console.error('Gagal menyinkronkan calon penerima ke ringkasan dashboard:', error);
  }
};

const formatTanggal = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID');
};

export const DashboardAdmin: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [tahunAkademik, setTahunAkademik] = useState('2026/2027');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [ringkasan, setRingkasan] = useState<RingkasanBiroDashboard>(() => {
    sinkronkanCalonPenerimaKeDashboard();
    return ambilRingkasanBiroDashboard('2026/2027');
  });

  const muatRingkasan = useCallback(() => {
    sinkronkanCalonPenerimaKeDashboard();
    setRingkasan(ambilRingkasanBiroDashboard(tahunAkademik));
  }, [tahunAkademik]);

  useEffect(() => {
    muatRingkasan();
    window.addEventListener('storage', muatRingkasan);
    window.addEventListener('focus', muatRingkasan);
    window.addEventListener(EVENT_PENERIMA_UPDATED, muatRingkasan);
    window.addEventListener(EVENT_CALON_UPDATED, muatRingkasan);
    return () => {
      window.removeEventListener('storage', muatRingkasan);
      window.removeEventListener('focus', muatRingkasan);
      window.removeEventListener(EVENT_PENERIMA_UPDATED, muatRingkasan);
      window.removeEventListener(EVENT_CALON_UPDATED, muatRingkasan);
    };
  }, [muatRingkasan]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/biro/login';
  };

  const statistik = [
    { label: 'Total Penerima Beasiswa', value: ringkasan.totalPenerima, note: 'NIM unik pada periode terpilih', color: 'blue' },
    { label: 'Total Kegiatan Ormawa', value: ringkasan.totalKegiatan, note: 'Agenda pada periode terpilih', color: 'indigo' },
    { label: 'Kegiatan Selesai', value: ringkasan.kegiatanSelesai, note: 'Status kegiatan Selesai', color: 'emerald' },
    { label: 'Proposal Menunggu', value: ringkasan.proposalMenunggu, note: 'Menunggu pemeriksaan Biro', color: 'amber' },
    { label: 'Proposal Disetujui', value: ringkasan.proposalDisetujui, note: 'Keputusan Biro Disetujui', color: 'green' },
    { label: 'Laporan Kegiatan Menunggu', value: ringkasan.laporanMenunggu, note: 'Menunggu pemeriksaan Biro', color: 'orange' },
    { label: 'Laporan Kegiatan Disetujui', value: ringkasan.laporanDisetujui, note: 'Keputusan Biro Disetujui', color: 'teal' },
  ];

  const warnaKartu: Record<string, string> = {
    blue: 'border-l-blue-600', indigo: 'border-l-indigo-600', emerald: 'border-l-emerald-600',
    amber: 'border-l-amber-500', green: 'border-l-green-600', orange: 'border-l-orange-500', teal: 'border-l-teal-600',
  };
  const warnaAngka: Record<string, string> = {
    blue: 'text-blue-700', indigo: 'text-indigo-700', emerald: 'text-emerald-700',
    amber: 'text-amber-700', green: 'text-green-700', orange: 'text-orange-700', teal: 'text-teal-700',
  };

  const dokumenTerbaru = ringkasan.dokumenTerbaru;

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col font-sans text-gray-800">
      <div className="flex flex-1">
        <aside className="sticky top-0 h-screen w-64 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-6 px-2 pt-2">
              <img src="/logo.jpg" alt="Logo Kampus" className="w-9 h-9 object-contain rounded-lg shrink-0 bg-white p-0.5 shadow" />
              <div>
                <span className="text-[10px] font-bold text-blue-300 tracking-wider uppercase block">KEMAHASISWAAN</span>
                <span className="text-xs text-gray-400 block mt-0.5">Portal Manajemen</span>
              </div>
            </div>
            <nav className="space-y-1 text-xs">
              <a href="/biro/dashboard" className="flex items-center justify-between px-5 py-2.5 bg-blue-600/30 text-blue-300 font-semibold rounded-lg">
                <span>Dashboard</span>
              </a>
              <div>
                <button
                  type="button"
                  onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                  className="w-full flex items-center justify-between px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg text-left transition cursor-pointer"
                >
                  <span>Data Beasiswa</span>
                  <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
                </button>
                {isBeasiswaOpen && (
                  <div className="ml-5 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                    <a href="/biro/beasiswa/penerima" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                      Data Penerima
                    </a>
                    <a href="/biro/beasiswa/calon" className="block py-1.5 px-3 rounded-lg text-xs text-gray-300 hover:bg-white/20 hover:text-white hover:font-semibold transition">
                      Data Calon Penerima
                    </a>
                  </div>
                )}
              </div>
              <a href="/biro/ormawa" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Data Ormawa
              </a>
              <a href="/biro/pengumuman" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Pengumuman
              </a>
              <a href="/biro/agenda-kegiatan" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Kegiatan
              </a>
              <a href="/biro/proposal" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Proposal &amp; Laporan
              </a>
              <a href="/biro/rekapitulasi" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Rekapitulasi
              </a>
              <a href="/biro/kelola-profil" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Kelola Profil
              </a>
              <a href="/biro/struktur" className="block px-5 py-2.5 text-gray-300 hover:bg-white/25 hover:text-white hover:font-semibold rounded-lg transition">
                Struktur Kepengurusan
              </a>
            </nav>
          </div>
          <div className="pt-4 border-t border-gray-700/50">
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              <span>Logout</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 p-8">
          <div className="mb-4">
            <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">PORTAL / DASHBOARD</p>
            <h1 className="text-xl font-bold text-gray-900">Dashboard Staf Biro</h1>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
            <div>
              <h2 className="text-xl font-extrabold text-gray-900">Selamat datang, Staff Biro Kemahasiswaan</h2>
              <p className="text-xs text-gray-500 mt-0.5">Rekapitulasi beasiswa, kegiatan Ormawa, proposal, dan laporan.</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="filter-tahun-biro" className="text-xs font-bold text-gray-500">Tahun Akademik:</label>
              <select id="filter-tahun-biro" value={tahunAkademik} onChange={(e) => setTahunAkademik(e.target.value)} className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-700 outline-none shadow-sm cursor-pointer">
                {tahunAkademikTersedia.map((tahun) => <option key={tahun} value={tahun}>{tahun}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            {statistik.map((item) => (
              <div key={item.label} className={`bg-white p-5 rounded-xl border border-gray-100 shadow-sm border-l-4 ${warnaKartu[item.color]} flex flex-col justify-between`}>
                <div>
                  <p className="text-[11px] text-gray-500 font-medium">{item.label}</p>
                  <p className={`text-3xl font-extrabold mt-1 ${warnaAngka[item.color]}`}>{item.value}</p>
                </div>
                <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-50">{item.note}</p>
              </div>
            ))}
          </div>

          <section className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm mb-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Jumlah Penerima Berdasarkan Program Beasiswa</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">NIM unik pada tahun akademik {tahunAkademik}, termasuk mantan penerima dan penerima yang diberhentikan.</p>
              </div>
              <span className="text-xs bg-blue-50 text-blue-700 font-bold px-3 py-1 rounded-lg">Total: {ringkasan.totalPenerima} mahasiswa</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { nama: 'KIP Kuliah', jumlah: ringkasan.penerimaKip, warna: 'blue' },
                { nama: 'VDMI', jumlah: ringkasan.penerimaVdmi, warna: 'amber' },
                { nama: 'Kebanksentralan', jumlah: ringkasan.penerimaKebanksentralan, warna: 'emerald' },
              ].map((program) => (
                <div key={program.nama} className="rounded-xl border border-gray-100 bg-gray-50/70 p-5">
                  <p className="text-xs font-bold text-gray-700">{program.nama}</p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-2">{program.jumlah}</p>
                  <p className="text-[10px] text-gray-400 mt-1">Mahasiswa unik pada periode terpilih</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm mb-8">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Proposal &amp; laporan terbaru</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">Dokumen pada tahun akademik {tahunAkademik}</p>
              </div>
              <a href="/biro/proposal" className="px-4 py-1.5 border border-gray-200 hover:bg-gray-50 rounded-lg text-xs font-semibold text-gray-700 transition">Lihat semua</a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 font-semibold uppercase text-[10px]">
                  <tr><th className="p-3">KEGIATAN</th><th className="p-3">TANGGAL</th><th className="p-3">ORMAWA</th><th className="p-3">JENIS</th><th className="p-3 text-center">STATUS</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dokumenTerbaru.length ? dokumenTerbaru.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 transition">
                      <td className="p-3 font-semibold text-gray-900"><a href="/biro/proposal" className="underline hover:text-blue-600">{item.kegiatan}</a></td>
                      <td className="p-3 text-gray-600">{formatTanggal(item.tanggalPengajuan)}</td>
                      <td className="p-3 text-gray-600">{item.pengirim}</td>
                      <td className="p-3 text-gray-600">{item.dokumen}</td>
                      <td className="p-3 text-center"><span className={`px-3 py-1 rounded-full text-[10px] font-semibold ${item.statusBiro === 'Menunggu' ? 'bg-amber-100 text-amber-700' : item.statusBiro === 'Disetujui' ? 'bg-emerald-100 text-emerald-700' : item.statusBiro === 'Revisi' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{item.statusBiro}</span></td>
                    </tr>
                  )) : <tr><td colSpan={5} className="p-8 text-center text-xs text-gray-400">Belum ada dokumen pada tahun akademik ini.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3"><img src="/logo sibeo.jpeg" alt="Logo SI-BEO" className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100" /><div><span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span><span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span></div></div>
            <div className="text-center md:text-right text-xs text-gray-400"><p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p></div>
          </footer>
        </main>
      </div>

      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 text-center border border-gray-100">
            <div className="my-3 flex justify-center"><div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-2xl font-black border-4 border-red-50">🚪</div></div>
            <h4 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Keluar</h4>
            <p className="text-xs text-gray-500 mb-5 px-2">Apakah Anda yakin ingin keluar dari sesi admin <strong className="text-gray-800">Biro Kemahasiswaan SI-BEO</strong>?</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setIsLogoutModalOpen(false)} className="py-2.5 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50">Batal</button>
              <button type="button" onClick={handleLogout} className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow">Ya, Keluar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardAdmin;