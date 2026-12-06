import { supabase, requireSupabaseConfig } from '../../lib/supabase';

export async function listScholarshipApplicants(periode?: string): Promise<unknown[]> {
  requireSupabaseConfig();
  let query = supabase.from('scholarship_applicants').select('*').order('updated_at', { ascending: false });
  if (periode) query = query.eq('periode', periode);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function saveScholarshipApplicant(input: Record<string, unknown>): Promise<unknown> {
  requireSupabaseConfig();
  const payload = {
    nim: input.nim, nama: input.nama, semester: Number(input.semester) || 1,
    fakultas: input.fakultas ?? '', prodi: input.prodi ?? '', beasiswa: input.mendaftarBeasiswa ?? input.beasiswa,
    status: input.status ?? 'Calon Penerima', periode: input.periode,
  };
  const { data, error } = await supabase.from('scholarship_applicants').upsert(payload, { onConflict: 'nim,beasiswa,periode' }).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listScholarshipRecipients(periode?: string): Promise<unknown[]> {
  requireSupabaseConfig();
  let query = supabase.from('scholarship_recipients').select('*').order('updated_at', { ascending: false });
  if (periode) query = query.eq('periode', periode);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function saveScholarshipRecipient(input: Record<string, unknown>): Promise<unknown> {
  requireSupabaseConfig();
  const payload = {
    nim: input.nim, nama: input.nama, semester: Number(input.semester) || 1,
    fakultas: input.fakultas ?? '', prodi: input.prodi ?? '', beasiswa: input.beasiswa,
    status: input.status ?? 'Penerima', periode: input.periode,
  };
  const { data, error } = await supabase.from('scholarship_recipients').upsert(payload, { onConflict: 'nim,beasiswa,periode' }).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteScholarshipApplicant(id: string): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.from('scholarship_applicants').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateScholarshipRecipient(id: string, changes: Record<string, unknown>): Promise<unknown> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('scholarship_recipients').update(changes).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function archiveScholarshipHistory(input: Record<string, unknown>): Promise<void> {
  requireSupabaseConfig();
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from('scholarship_history').insert({ ...input, archived_by: auth.user?.id ?? null });
  if (error) throw new Error(error.message);
}
