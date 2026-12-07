import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export async function listAcademicPeriods(client: SupabaseClient = supabase): Promise<unknown[]> {
  const { data, error } = await client.from('academic_periods').select('*').order('tahun', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createAcademicPeriod(tahun: string, client: SupabaseClient = supabase): Promise<unknown> {
  const cleaned = String(tahun || '').trim();
  if (!/^\d{4}\/\d{4}$/.test(cleaned)) {
    throw new Error('Format tahun akademik harus YYYY/YYYY (contoh: 2026/2027).');
  }
  const { data, error } = await client
    .from('academic_periods')
    .insert({ tahun: cleaned, aktif: false })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function setActiveAcademicPeriod(periodId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc('set_active_academic_period', { p_period_id: periodId });
  if (error) throw new Error(error.message);
}
