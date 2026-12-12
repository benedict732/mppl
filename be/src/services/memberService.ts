import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export interface MemberInput {
  nim: string; nama: string; semester: number; status: 'AKTIF' | 'TIDAK AKTIF';
  fakultas: string; prodi: string; jabatan: string; ormawa: 'BEM' | 'BPM' | 'MPM'; periode: string;
}

export interface MemberRecord extends MemberInput {
  id: string;
  created_at?: string;
  updated_at?: string;
  period_id?: string;
}

export async function listMembers(ormawa?: MemberInput['ormawa'], client: SupabaseClient = supabase): Promise<MemberRecord[]> {
  let query = client.from('ormawa_members').select('*').order('nama');
  if (ormawa) query = query.eq('ormawa', ormawa);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as MemberRecord[];
}

export async function createMember(input: MemberInput, client: SupabaseClient = supabase): Promise<MemberRecord> {
  if (!input.nim?.trim() || !input.nama?.trim() || !input.ormawa || !input.periode?.trim()) {
    throw new Error('NIM, nama, ormawa, dan periode wajib diisi.');
  }
  const payload: MemberInput = {
    nim: input.nim.trim(),
    nama: input.nama.trim(),
    semester: Number(input.semester) || 1,
    status: input.status === 'TIDAK AKTIF' ? 'TIDAK AKTIF' : 'AKTIF',
    fakultas: String(input.fakultas || '').trim(),
    prodi: String(input.prodi || '').trim(),
    jabatan: String(input.jabatan || 'Anggota').trim(),
    ormawa: input.ormawa,
    periode: input.periode.trim(),
  };
  const { data, error } = await client.from('ormawa_members').insert(payload).select().single();
  if (error) throw new Error(error.message);
  return data as MemberRecord;
}

export async function updateMember(id: string, changes: Partial<MemberInput>, client: SupabaseClient = supabase): Promise<MemberRecord> {
  const { data, error } = await client.from('ormawa_members').update(changes).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data as MemberRecord;
}

export async function deleteMember(id: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.from('ormawa_members').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
