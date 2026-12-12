import { ambilSemuaDokumen, ambilSemuaAgenda } from './dokumenStorage';
import { ambilSemuaAnggota, type RoleOrmawaAnggota } from './anggotaStorage';
import type { AgendaKegiatan, DokumenItem } from '../types/dokumen';
import { PERIODE_DEFAULT_AKTIF } from './periodeStorage';

const PERIODE_DEFAULT = PERIODE_DEFAULT_AKTIF;
const NIM_DUMMY = new Set(['22041001', '23021005', '23051007', '21011012']);

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT;
  if (/^20\d{2}$/.test(bersih)) {
    const mulai = Number(bersih);
    return `${mulai}/${mulai + 1}`;
  }
  return bersih;
};

const nimUnik = (items: { nim: string }[]): number =>
  new Set(
    items
      .map((item) => String(item.nim || '').trim())
      .filter((nim) => nim && !NIM_DUMMY.has(nim)),
  ).size;

const cocokProgram = (nama: string, program: 'KIP Kuliah' | 'VDMI' | 'Kebanksentralan'): boolean => {
  const value = String(nama || '').toLowerCase();
  if (program === 'KIP Kuliah') return value.includes('kip') || value.includes('indonesia pintar');
  if (program === 'VDMI') return value.includes('vdmi') || value.includes('van deventer');
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

export interface PenerimaDashboardItem {
  nim: string;
  beasiswa: string;
  status: 'Penerima' | 'Selesai' | 'Diberhentikan';
  periode: string;
  periodId?: string;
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
  periodId?: string,
): RingkasanBiroDashboard => {
  const periodeTarget = normalisasiPeriode(tahunAkademik);
  const penerima = semuaPenerima.filter((item) =>
    periodId && item.periodId ? item.periodId === periodId : normalisasiPeriode(item.periode) === periodeTarget,
  );
  const dokumen = semuaDokumen.filter((item) =>
    periodId && item.periodId ? item.periodId === periodId : normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const agenda = semuaAgenda.filter((item) =>
    periodId && item.periodId ? item.periodId === periodId : normalisasiPeriode(item.tahunAkademik) === periodeTarget,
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
    dokumenTerbaru: [...dokumen].sort((a, b) => b.tanggalPengajuan.localeCompare(a.tanggalPengajuan)).slice(0, 6),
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

export const ambilRingkasanOrmawaDashboard = (
  role: RoleOrmawaAnggota,
  tahunAkademik: string,
): RingkasanOrmawaDashboard => {
  const periodeTarget = normalisasiPeriode(tahunAkademik);
  const anggota = ambilSemuaAnggota().filter(
    (item) => item.ormawa === role && normalisasiPeriode(item.periode) === periodeTarget,
  );
  const dokumen = ambilSemuaDokumen().filter(
    (item) => item.pengirim === role && normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const agenda = ambilSemuaAgenda().filter(
    (item) => item.pengirim === role && normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  return {
    totalAnggota: anggota.length,
    anggotaAktif: anggota.filter((item) => item.status === 'AKTIF').length,
    anggotaTidakAktif: anggota.filter((item) => item.status === 'TIDAK AKTIF').length,
    totalAgenda: agenda.length,
    kegiatanSelesai: agenda.filter((item) => item.statusKegiatan === 'Selesai').length,
    totalProposalLaporan: dokumen.length,
    dokumenDisetujui: dokumen.filter((item) => item.statusBiro === 'Disetujui').length,
    dokumenMenunggu: dokumen.filter((item) => item.statusBiro === 'Menunggu').length,
    dokumenRevisi: dokumen.filter((item) => item.statusBiro === 'Revisi').length,
    dokumenDitolak: dokumen.filter((item) => item.statusBiro === 'Ditolak').length,
  };
};