import { supabase, requireSupabaseConfig } from '../../lib/supabase';
import type { AccountStatus, OperationalRole } from './authService';

export async function listAccounts(): Promise<unknown[]> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('profiles').select('id,email,role,status,nama_lengkap,created_at').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function setAccountStatus(userId: string, status: AccountStatus): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.from('profiles').update({ status }).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function setAccountRole(userId: string, role: OperationalRole): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteAccount(userId: string): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.functions.invoke('admin-delete-user', { body: { userId } });
  if (error) throw new Error(error.message);
}
