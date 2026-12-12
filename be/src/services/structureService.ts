import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export interface StructureItem {
  id: string;
  jabatan: string;
  nama: string;
  foto?: string;
  isInti?: boolean;
  deskripsi?: string;
  koordinator?: string;
  anggota?: string[];
  badge?: string;
  bisaDihapus?: boolean;
}

const normalizeAcademicYear = (value: string): string => {
  const compact = String(value || '').trim().replace(/\s/g, '');
  if (/^20\d{2}$/.test(compact)) {
    const start = Number(compact);
    return `${start}/${start + 1}`;
  }
  return compact;
};

async function resolvePeriodId(periode: string, client: SupabaseClient): Promise<string> {
  const tahun = normalizeAcademicYear(periode);
  if (!tahun) throw new Error('Periode akademik wajib dipilih.');
  const { data, error } = await client.from('academic_periods').select('id').eq('tahun', tahun).maybeSingle();
  if (error) throw new Error(`Gagal mencari periode akademik: ${error.message}`);
  if (!data?.id) throw new Error(`Periode akademik ${tahun} tidak ditemukan.`);
  return data.id;
}

export async function getOrganizationStructure(
  ormawa: 'BEM' | 'BPM' | 'MPM',
  periode: string,
  client: SupabaseClient = supabase,
): Promise<StructureItem[]> {
  const periodId = await resolvePeriodId(periode, client);
  const { data, error } = await client.from('organization_structures')
    .select('items').eq('ormawa', ormawa).eq('period_id', periodId).maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? data.items as StructureItem[] : [];
}

export async function saveOrganizationStructure(
  ormawa: 'BEM' | 'BPM' | 'MPM',
  periode: string,
  items: StructureItem[],
  client: SupabaseClient = supabase,
): Promise<void> {
  const periodId = await resolvePeriodId(periode, client);
  const { data: auth } = await client.auth.getUser();
  const { error } = await client.from('organization_structures').upsert({
    ormawa, periode: normalizeAcademicYear(periode), period_id: periodId, items, updated_by: auth.user?.id ?? null,
  }, { onConflict: 'ormawa,periode' });
  if (error) throw new Error(error.message);
}

export async function getBureauStructure(periode: string, client: SupabaseClient = supabase): Promise<StructureItem[]> {
  const periodId = await resolvePeriodId(periode, client);
  const { data, error } = await client.from('bureau_structures')
    .select('items').eq('period_id', periodId).maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? data.items as StructureItem[] : [];
}

export async function saveBureauStructure(
  periode: string,
  items: StructureItem[],
  client: SupabaseClient = supabase,
): Promise<void> {
  const normalizedPeriod = normalizeAcademicYear(periode);
  const periodId = await resolvePeriodId(normalizedPeriod, client);
  const { data: auth } = await client.auth.getUser();
  const { error } = await client.from('bureau_structures').upsert({
    periode: normalizedPeriod, period_id: periodId, items, updated_by: auth.user?.id ?? null,
  }, { onConflict: 'periode' });
  if (error) throw new Error(error.message);
}
