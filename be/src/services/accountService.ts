import { supabase } from '../config/supabase';
import type { AccountStatus, OperationalRole } from './authService';

type SupabaseClient = typeof supabase;

export async function listAccounts(client: SupabaseClient = supabase): Promise<unknown[]> {
  const { data, error } = await client.from('profiles').select('id,email,role,status,nama_lengkap,created_at').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function setAccountStatus(userId: string, status: AccountStatus, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.from('profiles').update({ status }).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function setAccountRole(userId: string, role: OperationalRole, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.from('profiles').update({ role }).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteAccount(userId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.functions.invoke('admin-delete-user', { body: { userId } });
  if (error) throw new Error(error.message);
}
