import type { AgendaKegiatan, DokumenItem } from '../types/dokumen';

const PERIODE_DEFAULT = '2026/2027';

const BULAN_ID: Record<string, number> = {
  januari: 0,
  jan: 0,
  februari: 1,
  feb: 1,
  maret: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  agustus: 7,
  agu: 7,
  agt: 7,
  september: 8,
  sep: 8,
  oktober: 9,
  okt: 9,
  november: 10,
  nov: 10,
  desember: 11,
  des: 11,
};

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

const parseTanggalMs = (nilai?: string): number => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return 0;
  const matchId = bersih.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (matchId) {
    const hari = matchId[1];
    const namaBulan = matchId[2];
    const tahun = matchId[3];
    if (hari && namaBulan && tahun) {
      const bulan = BULAN_ID[namaBulan.toLowerCase()];
      if (bulan !== undefined) {
        return new Date(Number(tahun), bulan, Number(hari)).getTime();
      }
    }
  }
  const parsed = Date.parse(bersih);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const nimUnik = (items: { nim: string }[]): number =>
  new Set(
    items
      .map((item) => String(item.nim || '').trim())
      .filter((nim) => nim !== ''),
  ).size;

const cocokProgram = (nama: string, program: 'KIP Kuliah' | 'VDMI' | 'Kebanksentralan'): boolean => {
  const value = String(nama || '').toLowerCase();
  if (program === 'KIP Kuliah') return value.includes('kip');
  if (program === 'VDMI') return value.includes('vdmi') || value.includes('van deventer');
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

export interface PenerimaDashboardItem {
  nim: string;
  beasiswa: string;
  status: 'Penerima' | 'Selesai' | 'Diberhentikan';
  periode: string;
}

export interface RingkasanBiroDashboard {
  totalPenerima: number;
  penerimaKip: number;
  penerimaVdmi: number;
  penerimaKebanksentralan: number;
  totalKegiatan: number;
  kegiatanSelesai: number;
  proposalMenunggu: number;
  proposalDisetujui: number;
  laporanMenunggu: number;
  laporanDisetujui: number;
  dokumenTerbaru: DokumenItem[];
}

export const ambilRingkasanBiroDashboard = (
  tahunAkademik: string,
  semuaPenerima: PenerimaDashboardItem[] = [],
  semuaDokumen: DokumenItem[] = [],
  semuaAgenda: AgendaKegiatan[] = [],
): RingkasanBiroDashboard => {
  const periodeTarget = normalisasiPeriode(tahunAkademik);
  const penerima = semuaPenerima.filter(
    (item) => normalisasiPeriode(item.periode) === periodeTarget,
  );
  const dokumen = semuaDokumen.filter(
    (item) => normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const agenda = semuaAgenda.filter(
    (item) => normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const hitungDokumen = (jenis: 'Proposal' | 'Laporan', status: 'Menunggu' | 'Disetujui') =>
    dokumen.filter((item) => item.dokumen === jenis && item.statusBiro === status).length;

  return {
    totalPenerima: nimUnik(penerima),
    penerimaKip: nimUnik(penerima.filter((item) => cocokProgram(item.beasiswa, 'KIP Kuliah'))),
    penerimaVdmi: nimUnik(penerima.filter((item) => cocokProgram(item.beasiswa, 'VDMI'))),
    penerimaKebanksentralan: nimUnik(penerima.filter((item) => cocokProgram(item.beasiswa, 'Kebanksentralan'))),
    totalKegiatan: agenda.length,
    kegiatanSelesai: agenda.filter((item) => item.statusKegiatan === 'Selesai').length,
    proposalMenunggu: hitungDokumen('Proposal', 'Menunggu'),
    proposalDisetujui: hitungDokumen('Proposal', 'Disetujui'),
    laporanMenunggu: hitungDokumen('Laporan', 'Menunggu'),
    laporanDisetujui: hitungDokumen('Laporan', 'Disetujui'),
    dokumenTerbaru: [...dokumen]
      .sort((a, b) => parseTanggalMs(b.tanggalPengajuan) - parseTanggalMs(a.tanggalPengajuan))
      .slice(0, 6),
  };
};

export interface RingkasanOrmawaDashboard {
  totalAnggota: number;
  anggotaAktif: number;
  anggotaTidakAktif: number;
  totalAgenda: number;
  kegiatanSelesai: number;
  totalProposalLaporan: number;
  dokumenDisetujui: number;
  dokumenMenunggu: number;
  dokumenRevisi: number;
  dokumenDitolak: number;
}