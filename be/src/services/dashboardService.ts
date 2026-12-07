import { supabase } from '../config/supabase';
import { listMembers } from './memberService';
import { listActivityAgendas, listActivityDocuments } from './documentService';
import { listScholarshipRecipients } from './scholarshipService';

type SupabaseClient = typeof supabase;

const PERIODE_DEFAULT = '2026/2027';
const NIM_DUMMY = new Set(['22041001', '23021005', '23051007', '21011012']);

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim();
  if (!bersih) return PERIODE_DEFAULT;
  if (bersih === '2026') return '2026/2027';
  if (bersih === '2025') return '2025/2026';
  if (bersih === '2024') return '2024/2025';
  if (bersih === '2023') return '2023/2024';
  return bersih;
};

const cocokProgram = (nama: string, program: 'KIP Kuliah' | 'VDMI' | 'Kebanksentralan'): boolean => {
  const value = String(nama || '').toLowerCase();
  if (program === 'KIP Kuliah') return value.includes('kip') || value.includes('indonesia pintar');
  if (program === 'VDMI') return value.includes('vdmi') || value.includes('van deventer');
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

export async function getBiroDashboardSummary(periode?: string, client: SupabaseClient = supabase) {
  const periodeTarget = normalisasiPeriode(periode);
  const [semuaPenerima, semuaDokumen, semuaAgenda] = await Promise.all([
    listScholarshipRecipients(undefined, client),
    listActivityDocuments(client),
    listActivityAgendas(client),
  ]);

  const penerima = semuaPenerima.filter(
    (item) => normalisasiPeriode(item.periode) === periodeTarget && item.status === 'Penerima',
  );
  const dokumen = semuaDokumen.filter(
    (item) => normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const agenda = semuaAgenda.filter(
    (item) => normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );

  const nimUnik = (items: { nim: string }[]) =>
    new Set(
      items
        .map((item) => String(item.nim || '').trim())
        .filter((nim) => nim && !NIM_DUMMY.has(nim)),
    ).size;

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
}

export async function getOrmawaDashboardSummary(
  role: 'BEM' | 'BPM' | 'MPM',
  periode?: string,
  client: SupabaseClient = supabase,
) {
  const periodeTarget = normalisasiPeriode(periode);
  const [semuaAnggota, semuaDokumen, semuaAgenda] = await Promise.all([
    listMembers(role, client),
    listActivityDocuments(client),
    listActivityAgendas(client),
  ]);

  const anggota = semuaAnggota.filter(
    (item) => normalisasiPeriode(item.periode) === periodeTarget,
  );
  const dokumen = semuaDokumen.filter(
    (item) => item.pengirim === role && normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );
  const agenda = semuaAgenda.filter(
    (item) => item.pengirim === role && normalisasiPeriode(item.tahunAkademik) === periodeTarget,
  );

  const anggotaAktif = anggota.filter((item) => item.status === 'AKTIF').length;
  return {
    totalAnggota: anggota.length,
    anggotaAktif,
    anggotaTidakAktif: Math.max(0, anggota.length - anggotaAktif),
    totalAgenda: agenda.length,
    kegiatanSelesai: agenda.filter((item) => item.statusKegiatan === 'Selesai').length,
    totalProposalLaporan: dokumen.length,
    dokumenDisetujui: dokumen.filter((item) => item.statusBiro === 'Disetujui').length,
    dokumenMenunggu: dokumen.filter((item) => item.statusBiro === 'Menunggu').length,
    dokumenRevisi: dokumen.filter((item) => item.statusBiro === 'Revisi').length,
    dokumenDitolak: dokumen.filter((item) => item.statusBiro === 'Ditolak').length,
  };
}
