import { supabase, requireSupabaseConfig } from '../../lib/supabase';

export interface MemberInput {
  nim: string; nama: string; semester: number; status: 'AKTIF' | 'TIDAK AKTIF';
  fakultas: string; prodi: string; jabatan: string; ormawa: 'BEM' | 'BPM' | 'MPM'; periode: string;
}

export async function listMembers(ormawa?: MemberInput['ormawa']): Promise<unknown[]> {
  requireSupabaseConfig();
  let query = supabase.from('ormawa_members').select('*').order('nama');
  if (ormawa) query = query.eq('ormawa', ormawa);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createMember(input: MemberInput): Promise<unknown> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('ormawa_members').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateMember(id: string, changes: Partial<MemberInput>): Promise<unknown> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('ormawa_members').update(changes).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteMember(id: string): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.from('ormawa_members').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
