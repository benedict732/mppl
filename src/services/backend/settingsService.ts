import { supabase, requireSupabaseConfig } from '../../lib/supabase';

export interface RegistrationSettings {
  bukaOrmawa: boolean;
  bukaBiro: boolean;
}

export async function getRegistrationSettings(): Promise<RegistrationSettings> {
  const { data, error } = await supabase.from('app_settings').select('value').eq('key', 'registration').maybeSingle();
  if (error) throw new Error(error.message);
  return { bukaOrmawa: data?.value?.bukaOrmawa !== false, bukaBiro: data?.value?.bukaBiro !== false };
}

export async function updateRegistrationSettings(value: RegistrationSettings): Promise<void> {
  requireSupabaseConfig();
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from('app_settings').upsert({ key: 'registration', value, updated_by: auth.user?.id ?? null });
  if (error) throw new Error(error.message);
}
