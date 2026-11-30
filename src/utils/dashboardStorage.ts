import { ambilSemuaDokumen, ambilSemuaAgenda } from './dokumenStorage';
import { ambilSemuaAnggota, type RoleOrmawaAnggota } from './anggotaStorage';
import { ambilSemuaPenerimaBeasiswa } from './penerimaBeasiswaStorage';
import type { DokumenItem } from '../types/dokumen';

const tahunAwal = (tahunAkademik: string): string => tahunAkademik.split('/')[0] || '';

const nimUnik = (items: { nim: string }[]): number => new Set(
  items.map((item) => item.nim.trim()).filter(Boolean),
).size;

const cocokProgram = (nama: string, program: 'KIP Kuliah' | 'VDMI' | 'Kebanksentralan'): boolean => {
  const value = nama.toLowerCase();
  if (program === 'KIP Kuliah') return value.includes('kip');
  if (program === 'VDMI') return value.includes('vdmi') || value.includes('van deventer');
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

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

export const ambilRingkasanBiroDashboard = (tahunAkademik: string): RingkasanBiroDashboard => {
  const tahun = tahunAwal(tahunAkademik);
  const penerima = ambilSemuaPenerimaBeasiswa().filter((item) => item.periode === tahun);
  const dokumen = ambilSemuaDokumen().filter((item) => item.tahunAkademik === tahunAkademik);
  const agenda = ambilSemuaAgenda().filter((item) => item.tahunAkademik === tahunAkademik);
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
  const anggota = ambilSemuaAnggota().filter((item) => item.ormawa === role && item.periode === tahunAkademik);
  const dokumen = ambilSemuaDokumen().filter((item) => item.pengirim === role && item.tahunAkademik === tahunAkademik);
  const agenda = ambilSemuaAgenda().filter((item) => item.pengirim === role && item.tahunAkademik === tahunAkademik);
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
