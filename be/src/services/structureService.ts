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

export async function getOrganizationStructure(
  ormawa: 'BEM' | 'BPM' | 'MPM' | 'UKM',
  periode: string,
  client: SupabaseClient = supabase,
): Promise<StructureItem[]> {
  const { data, error } = await client.from('organization_structures')
    .select('items').eq('ormawa', ormawa).eq('periode', periode).maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? data.items as StructureItem[] : [];
}

export async function saveOrganizationStructure(
  ormawa: 'BEM' | 'BPM' | 'MPM' | 'UKM',
  periode: string,
  items: StructureItem[],
  client: SupabaseClient = supabase,
): Promise<void> {
  const { data: auth } = await client.auth.getUser();
  const { error } = await client.from('organization_structures').upsert({
    ormawa, periode, items, updated_by: auth.user?.id ?? null,
  }, { onConflict: 'ormawa,periode' });
  if (error) throw new Error(error.message);
}

export async function getBureauStructure(periode: string, client: SupabaseClient = supabase): Promise<StructureItem[]> {
  const { data, error } = await client.from('bureau_structures')
    .select('items').eq('periode', periode).maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? data.items as StructureItem[] : [];
}

export async function saveBureauStructure(
  periode: string,
  items: StructureItem[],
  client: SupabaseClient = supabase,
): Promise<void> {
  const { data: auth } = await client.auth.getUser();
  const { error } = await client.from('bureau_structures').upsert({
    periode, items, updated_by: auth.user?.id ?? null,
  }, { onConflict: 'periode' });
  if (error) throw new Error(error.message);
}