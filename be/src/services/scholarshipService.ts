import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export type ApplicantStatus = 'Calon Penerima' | 'Penerima' | 'Tidak Lulus';
export type RecipientStatus = 'Penerima' | 'Selesai' | 'Diberhentikan';
export type ScholarshipHistorySource = 'Penerima' | 'Calon Penerima';

export interface ScholarshipApplicant {
  id: string;
  nim: string;
  nama: string;
  semester: number;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: ApplicantStatus;
  periode: string;
  periodId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipRecipient {
  id: string;
  nim: string;
  nama: string;
  semester: number;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: RecipientStatus;
  periode: string;
  periodId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipHistoryItem {
  id: string;
  sourceId: string | null;
  nim: string;
  nama: string;
  semester: number | null;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: string;
  periode: string;
  periodId?: string;
  sumber: ScholarshipHistorySource;
  archivedAt: string;
}

export type ApplicantInput = Omit<ScholarshipApplicant, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };
export type RecipientInput = Omit<ScholarshipRecipient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

type DbRow = Record<string, unknown>;

const asString = (value: unknown): string => value == null ? '' : String(value);
const asNumber = (value: unknown, fallback = 1): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
};

const normalizeAcademicYear = (value: string): string => {
  const compact = String(value || '').trim().replace(/\s/g, '');
  if (/^20\d{2}$/.test(compact)) {
    const start = Number(compact);
    return `${start}/${start + 1}`;
  }
  return compact;
};

async function resolvePeriodId(periode: string, client: SupabaseClient): Promise<string> {
  const tahun = normalizeAcademicYear(periode);
  const { data, error } = await client.from('academic_periods').select('id').eq('tahun', tahun).maybeSingle();
  if (error) throw new Error(`Gagal mencari periode akademik: ${error.message}`);
  if (!data?.id) throw new Error(`Periode akademik ${tahun} tidak ditemukan.`);
  return data.id;
}

const mapApplicant = (row: DbRow): ScholarshipApplicant => ({
  id: asString(row.id), nim: asString(row.nim), nama: asString(row.nama),
  semester: asNumber(row.semester), fakultas: asString(row.fakultas), prodi: asString(row.prodi),
  mendaftarBeasiswa: asString(row.beasiswa),
  status: asString(row.status) as ApplicantStatus, periode: asString(row.periode),
  periodId: row.period_id == null ? undefined : asString(row.period_id),
  createdAt: asString(row.created_at), updatedAt: asString(row.updated_at),
});

const mapRecipient = (row: DbRow): ScholarshipRecipient => ({
  id: asString(row.id), nim: asString(row.nim), nama: asString(row.nama),
  semester: asNumber(row.semester), fakultas: asString(row.fakultas), prodi: asString(row.prodi),
  beasiswa: asString(row.beasiswa), status: asString(row.status) as RecipientStatus,
  periode: asString(row.periode), periodId: row.period_id == null ? undefined : asString(row.period_id),
  createdAt: asString(row.created_at), updatedAt: asString(row.updated_at),
});

const mapHistory = (row: DbRow): ScholarshipHistoryItem => ({
  id: asString(row.id), sourceId: row.source_id == null ? null : asString(row.source_id),
  nim: asString(row.nim), nama: asString(row.nama),
  semester: row.semester == null ? null : asNumber(row.semester),
  fakultas: asString(row.fakultas), prodi: asString(row.prodi), beasiswa: asString(row.beasiswa),
  status: asString(row.status), periode: asString(row.periode),
  periodId: row.period_id == null ? undefined : asString(row.period_id),
  sumber: asString(row.sumber) as ScholarshipHistorySource, archivedAt: asString(row.archived_at),
});

const applicantPayload = (input: Partial<ApplicantInput> | Record<string, unknown>) => {
  const raw = input as Record<string, unknown>;
  return {
    nim: asString(raw.nim).trim(),
    nama: asString(raw.nama).trim(),
    semester: asNumber(raw.semester),
    fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(),
    beasiswa: asString(raw.mendaftarBeasiswa ?? raw.beasiswa).trim(),
    status: asString(raw.status || 'Calon Penerima') as ApplicantStatus,
    periode: asString(raw.periode).trim(),
  };
};

const recipientPayload = (input: Partial<RecipientInput> | Record<string, unknown>) => {
  const raw = input as Record<string, unknown>;
  return {
    nim: asString(raw.nim).trim(), nama: asString(raw.nama).trim(),
    semester: asNumber(raw.semester), fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(), beasiswa: asString(raw.beasiswa ?? raw.mendaftarBeasiswa).trim(),
    status: asString(raw.status || 'Penerima') as RecipientStatus, periode: asString(raw.periode).trim(),
  };
};

function validateCommon(input: { nim: string; nama: string; beasiswa: string; periode: string }): void {
  if (!input.nim || !input.nama || !input.beasiswa || !input.periode) {
    throw new Error('NIM, nama, program beasiswa, dan periode wajib diisi.');
  }
}

export async function listScholarshipApplicants(periode?: string, client: SupabaseClient = supabase): Promise<ScholarshipApplicant[]> {
  let query = client.from('scholarship_applicants').select('*').order('updated_at', { ascending: false });
  if (periode) query = query.eq('period_id', await resolvePeriodId(periode, client));
  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat calon penerima: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapApplicant(row));
}

export async function saveScholarshipApplicant(
  input: ApplicantInput | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const payload = applicantPayload(input);
  validateCommon(payload);
  const raw = input as Record<string, unknown>;
  let query = client.from('scholarship_applicants').upsert(
    raw.id ? { id: asString(raw.id), ...payload } : payload,
    { onConflict: 'nim,beasiswa,periode' },
  ).select('*').single();
  const { data, error } = await query;
  if (error) throw new Error(`Gagal menyimpan calon penerima: ${error.message}`);
  return mapApplicant(data as DbRow);
}

export async function updateScholarshipApplicant(
  id: string,
  changes: Partial<ApplicantInput> | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const raw = changes as Record<string, unknown>;
  const payload: Record<string, unknown> = {};
  if (raw.nim !== undefined) payload.nim = asString(raw.nim).trim();
  if (raw.nama !== undefined) payload.nama = asString(raw.nama).trim();
  if (raw.semester !== undefined) payload.semester = asNumber(raw.semester);
  if (raw.fakultas !== undefined) payload.fakultas = asString(raw.fakultas).trim();
  if (raw.prodi !== undefined) payload.prodi = asString(raw.prodi).trim();
  if (raw.mendaftarBeasiswa !== undefined || raw.beasiswa !== undefined) payload.beasiswa = asString(raw.mendaftarBeasiswa ?? raw.beasiswa).trim();
  if (raw.status !== undefined) payload.status = raw.status;
  if (raw.periode !== undefined) payload.periode = asString(raw.periode).trim();
  const { data, error } = await client.from('scholarship_applicants').update(payload).eq('id', id).select('*').single();
  if (error) throw new Error(`Gagal memperbarui calon penerima: ${error.message}`);
  return mapApplicant(data as DbRow);
}

export async function deleteScholarshipApplicant(id: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.from('scholarship_applicants').delete().eq('id', id);
  if (error) throw new Error(`Gagal menghapus calon penerima: ${error.message}`);
}

export async function listScholarshipRecipients(periode?: string, client: SupabaseClient = supabase): Promise<ScholarshipRecipient[]> {
  let query = client.from('scholarship_recipients').select('*').order('updated_at', { ascending: false });
  if (periode) query = query.eq('period_id', await resolvePeriodId(periode, client));
  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat penerima beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapRecipient(row));
}

export async function saveScholarshipRecipient(
  input: RecipientInput | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipRecipient> {
  const payload = recipientPayload(input);
  validateCommon(payload);
  const raw = input as Record<string, unknown>;
  const { data, error } = await client.from('scholarship_recipients').upsert(
    raw.id ? { id: asString(raw.id), ...payload } : payload,
    { onConflict: 'nim,beasiswa,periode' },
  ).select('*').single();
  if (error) throw new Error(`Gagal menyimpan penerima beasiswa: ${error.message}`);
  return mapRecipient(data as DbRow);
}

export async function updateScholarshipRecipient(
  id: string,
  changes: Partial<RecipientInput> | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipRecipient> {
  const raw = changes as Record<string, unknown>;
  const payload: Record<string, unknown> = {};
  if (raw.nim !== undefined) payload.nim = asString(raw.nim).trim();
  if (raw.nama !== undefined) payload.nama = asString(raw.nama).trim();
  if (raw.semester !== undefined) payload.semester = asNumber(raw.semester);
  if (raw.fakultas !== undefined) payload.fakultas = asString(raw.fakultas).trim();
  if (raw.prodi !== undefined) payload.prodi = asString(raw.prodi).trim();
  if (raw.beasiswa !== undefined || raw.mendaftarBeasiswa !== undefined) payload.beasiswa = asString(raw.beasiswa ?? raw.mendaftarBeasiswa).trim();
  if (raw.status !== undefined) payload.status = raw.status;
  if (raw.periode !== undefined) payload.periode = asString(raw.periode).trim();
  const { data, error } = await client.from('scholarship_recipients').update(payload).eq('id', id).select('*').single();
  if (error) throw new Error(`Gagal memperbarui penerima beasiswa: ${error.message}`);
  return mapRecipient(data as DbRow);
}

export async function deleteScholarshipRecipient(id: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.from('scholarship_recipients').delete().eq('id', id);
  if (error) throw new Error(`Gagal menghapus penerima beasiswa: ${error.message}`);
}

export async function listScholarshipHistory(nim?: string, client: SupabaseClient = supabase): Promise<ScholarshipHistoryItem[]> {
  let query = client.from('scholarship_history').select('*').order('archived_at', { ascending: false });
  if (nim) query = query.eq('nim', nim.trim());
  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat riwayat beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapHistory(row));
}

export async function archiveScholarshipHistory(input: Record<string, unknown>, client: SupabaseClient = supabase): Promise<void> {
  const { data: authData } = await client.auth.getUser();
  const payload = {
    source_id: input.sourceId ?? input.source_id ?? null,
    nim: asString(input.nim).trim(), nama: asString(input.nama).trim(),
    semester: input.semester == null ? null : asNumber(input.semester),
    fakultas: asString(input.fakultas), prodi: asString(input.prodi),
    beasiswa: asString(input.beasiswa ?? input.mendaftarBeasiswa), status: asString(input.status),
    periode: asString(input.periode), sumber: asString(input.sumber),
    archived_by: authData.user?.id ?? null,
  };
  if (!payload.nim || !payload.nama || !payload.beasiswa || !payload.periode || !payload.sumber) {
    throw new Error('Data arsip beasiswa tidak lengkap.');
  }
  const { error } = await client.from('scholarship_history').insert(payload);
  if (error) throw new Error(`Gagal mengarsipkan riwayat beasiswa: ${error.message}`);
}

export async function reapplyFromScholarshipApplicant(
  applicantId: string,
  nextApplication: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const payload = applicantPayload(nextApplication);
  validateCommon(payload);
  const { data, error } = await client.rpc('reapply_scholarship_applicant', {
    p_applicant_id: applicantId,
    p_next_application: payload,
  });
  if (error) throw new Error(`Gagal membuat pendaftaran ulang: ${error.message}`);
  return mapApplicant(data as DbRow);
}

export async function reapplyFromScholarshipRecipient(
  recipientId: string,
  nextApplication: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const payload = applicantPayload(nextApplication);
  validateCommon(payload);
  const { data, error } = await client.rpc('reapply_scholarship_recipient', {
    p_recipient_id: recipientId,
    p_next_application: payload,
  });
  if (error) throw new Error(`Gagal mendaftarkan ulang penerima: ${error.message}`);
  return mapApplicant(data as DbRow);
}
