import { supabase } from '../config/supabase';
import { listMembers } from './memberService';
import { listActivityAgendas, listActivityDocuments } from './documentService';
import { listScholarshipRecipients } from './scholarshipService';

type SupabaseClient = typeof supabase;
type AcademicPeriod = { id: string; tahun: string; aktif: boolean };
const NIM_DUMMY = new Set(['22041001', '23021005', '23051007', '21011012']);

const normalisasiPeriode = (nilai?: string): string => {
  const bersih = String(nilai || '').trim().replace(/\s/g, '');
  if (!bersih) return '';
  if (/^20\d{2}$/.test(bersih)) {
    const mulai = Number(bersih);
    return `${mulai}/${mulai + 1}`;
  }
  return bersih;
};

async function resolveAcademicPeriod(client: SupabaseClient, requestedYear?: string): Promise<AcademicPeriod> {
  if (requestedYear) {
    const tahun = normalisasiPeriode(requestedYear);
    const { data, error } = await client
      .from('academic_periods')
      .select('id,tahun,aktif')
      .eq('tahun', tahun)
      .maybeSingle();
    if (error) throw new Error(`Gagal mencari periode akademik ${tahun}: ${error.message}`);
    if (!data) throw new Error(`Periode akademik ${tahun} tidak ditemukan.`);
    return data as AcademicPeriod;
  }

  // The RPC uses the database's WITA date and ignores caller-supplied dates
  // for authenticated users. Omit p_date so its database default is applied.
  const { error: ensureError } = await client.rpc('ensure_academic_period');
  if (ensureError) throw new Error(`Gagal memastikan periode akademik aktif: ${ensureError.message}`);

  const { data, error } = await client
    .from('academic_periods')
    .select('id,tahun,aktif')
    .eq('aktif', true)
    .maybeSingle();
  if (error) throw new Error(`Gagal membaca periode akademik aktif: ${error.message}`);
  if (!data) throw new Error('Periode akademik aktif belum tersedia.');
  return data as AcademicPeriod;
}

const cocokProgram = (nama: string, program: 'KIP Kuliah' | 'VDMI' | 'Kebanksentralan'): boolean => {
  const value = String(nama || '').toLowerCase();
  if (program === 'KIP Kuliah') return value.includes('kip') || value.includes('indonesia pintar');
  if (program === 'VDMI') return value.includes('vdmi') || value.includes('van deventer');
  return value.includes('kebanksentralan') || value.includes('bank indonesia') || value === 'bi';
};

export async function getBiroDashboardSummary(periode?: string, client: SupabaseClient = supabase) {
  const targetPeriod = await resolveAcademicPeriod(client, periode);
  const [semuaPenerima, semuaDokumen, semuaAgenda] = await Promise.all([
    listScholarshipRecipients(undefined, client),
    listActivityDocuments(client),
    listActivityAgendas(client),
  ]);

  const cocokPeriode = (record: { periodId?: string; periode?: string; tahunAkademik?: string }) =>
    record.periodId
      ? record.periodId === targetPeriod.id
      : normalisasiPeriode(record.periode ?? record.tahunAkademik) === targetPeriod.tahun;

  const penerima = semuaPenerima.filter(
    (item) => cocokPeriode(item) && item.status === 'Penerima',
  );
  const dokumen = semuaDokumen.filter(cocokPeriode);
  const agenda = semuaAgenda.filter(cocokPeriode);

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
  const targetPeriod = await resolveAcademicPeriod(client, periode);
  const [semuaAnggota, semuaDokumen, semuaAgenda] = await Promise.all([
    listMembers(role, client),
    listActivityDocuments(client),
    listActivityAgendas(client),
  ]);

  const anggota = semuaAnggota.filter((item) =>
    item.period_id
      ? item.period_id === targetPeriod.id
      : normalisasiPeriode(item.periode) === targetPeriod.tahun,
  );
  const dokumen = semuaDokumen.filter(
    (item) => item.pengirim === role && item.periodId === targetPeriod.id,
  );
  const agenda = semuaAgenda.filter(
    (item) => item.pengirim === role && item.periodId === targetPeriod.id,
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
