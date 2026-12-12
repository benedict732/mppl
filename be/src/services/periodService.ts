import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export async function listAcademicPeriods(client: SupabaseClient = supabase): Promise<unknown[]> {
  const { error: ensureError } = await client.rpc('ensure_academic_period');
  if (ensureError) throw new Error(ensureError.message);

  const { data, error } = await client.from('academic_periods').select('*').order('tahun', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}
