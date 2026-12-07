import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export interface RegistrationSettings {
  bukaOrmawa: boolean;
  bukaBiro: boolean;
}

export async function getRegistrationSettings(client: SupabaseClient = supabase): Promise<RegistrationSettings> {
  const { data, error } = await client.from('app_settings').select('value').eq('key', 'registration').maybeSingle();
  if (error) throw new Error(error.message);
  return { bukaOrmawa: data?.value?.bukaOrmawa !== false, bukaBiro: data?.value?.bukaBiro !== false };
}

export async function updateRegistrationSettings(value: RegistrationSettings, client: SupabaseClient = supabase): Promise<void> {
  const { data: auth } = await client.auth.getUser();
  const { error } = await client.from('app_settings').upsert({ key: 'registration', value, updated_by: auth.user?.id ?? null });
  if (error) throw new Error(error.message);
}
