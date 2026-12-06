import { supabase, requireSupabaseConfig } from '../../lib/supabase';

export async function listAcademicPeriods(): Promise<unknown[]> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('academic_periods').select('*').order('tahun', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function setActiveAcademicPeriod(periodId: string): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.rpc('set_active_academic_period', { p_period_id: periodId });
  if (error) throw new Error(error.message);
}
