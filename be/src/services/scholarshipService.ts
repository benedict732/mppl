import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export type ApplicantStatus = 'Calon Penerima' | 'Penerima' | 'Tidak Lulus';
export type RecipientStatus = 'Penerima' | 'Selesai' | 'Diberhentikan';
export type BulkTargetStatus = 'Selesai' | 'Diberhentikan';
export type ScholarshipHistorySource = 'Penerima' | 'Calon Penerima';
export type SemesterPeriode = 'Tahunan' | 'Ganjil' | 'Genap';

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
  semesterPeriode: SemesterPeriode;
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
  semesterPeriode: SemesterPeriode;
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
  semesterPeriode: SemesterPeriode;
  sumber: ScholarshipHistorySource;
  archivedAt: string;
}

export interface BulkStatusResult {
  updatedCount: number;
  skippedCount: number;
  updated: ScholarshipRecipient[];
  skippedIds: string[];
}

export interface BulkDeleteResult {
  deletedCount: number;
  deletedIds: string[];
}

export type ApplicantInput = Omit<
  ScholarshipApplicant,
  'id' | 'createdAt' | 'updatedAt' | 'semesterPeriode'
> & {
  id?: string;
  semesterPeriode?: SemesterPeriode;
  semester_periode?: SemesterPeriode;
};

export type RecipientInput = Omit<
  ScholarshipRecipient,
  'id' | 'createdAt' | 'updatedAt' | 'semesterPeriode'
> & {
  id?: string;
  semesterPeriode?: SemesterPeriode;
  semester_periode?: SemesterPeriode;
};

export class ScholarshipServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ScholarshipServiceError';
    this.statusCode = statusCode;
  }
}

type DbRow = Record<string, unknown>;

const VALID_APPLICANT_STATUSES = new Set<ApplicantStatus>([
  'Calon Penerima',
  'Penerima',
  'Tidak Lulus',
]);

const VALID_RECIPIENT_STATUSES = new Set<RecipientStatus>([
  'Penerima',
  'Selesai',
  'Diberhentikan',
]);

const asString = (value: unknown): string => (value == null ? '' : String(value));
const normalizeNim = (value: unknown): string => asString(value).trim().replace(/\s+/g, '');
const escapeLike = (value: string): string => value.replace(/[\\%_]/g, '\\$&');
const asNumber = (value: unknown, fallback = 1): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
};

const isKebanksentralan = (beasiswa: string): boolean => {
  const lower = beasiswa.trim().toLowerCase();
  return (
    lower.includes('kebanksentralan') ||
    lower.includes('bank indonesia') ||
    lower.includes('genbi')
  );
};

const resolveSemesterPeriode = (beasiswa: string, rawValue: unknown): SemesterPeriode => {
  const cleaned = asString(rawValue).trim().toLowerCase();

  if (isKebanksentralan(beasiswa)) {
    if (cleaned === 'ganjil') return 'Ganjil';
    if (cleaned === 'genap') return 'Genap';
    throw new ScholarshipServiceError(
      'Beasiswa Kebanksentralan wajib memilih semester periode Ganjil atau Genap.',
      400,
    );
  }

  if (!cleaned || cleaned === 'tahunan') return 'Tahunan';
  throw new ScholarshipServiceError(
    `Program ${beasiswa} selalu menggunakan semester periode Tahunan.`,
    400,
  );
};

const parseFilterSemesterPeriode = (rawValue?: string): SemesterPeriode | undefined => {
  const cleaned = asString(rawValue).trim().toLowerCase();
  if (!cleaned) return undefined;
  if (cleaned === 'tahunan') return 'Tahunan';
  if (cleaned === 'ganjil') return 'Ganjil';
  if (cleaned === 'genap') return 'Genap';
  throw new ScholarshipServiceError(
    'Filter semester periode tidak valid. Gunakan Tahunan, Ganjil, atau Genap.',
    400,
  );
};

const handlePgError = (
  error: { code?: string; message: string; details?: string | null },
  fallbackLabel: string,
): never => {
  if (error.code === '23505') {
    const msg = `${error.message} ${error.details ?? ''}`.toLowerCase();
    if (
      msg.includes('uq_scholarship_recipients_active_nim_periode') ||
      msg.includes('active_nim_periode') ||
      msg.includes('active_per_periode')
    ) {
      throw new ScholarshipServiceError(
        'Mahasiswa sudah aktif menerima beasiswa lain pada periode ini. Satu mahasiswa hanya boleh aktif menerima 1 beasiswa dalam 1 periode.',
        409,
      );
    }
    throw new ScholarshipServiceError(
      'Data duplikat: mahasiswa sudah terdaftar pada program, periode, dan semester yang sama.',
      409,
    );
  }
  throw new ScholarshipServiceError(`${fallbackLabel}: ${error.message}`, 400);
};

const mapApplicant = (row: DbRow): ScholarshipApplicant => ({
  id: asString(row.id),
  nim: asString(row.nim),
  nama: asString(row.nama),
  semester: asNumber(row.semester),
  fakultas: asString(row.fakultas),
  prodi: asString(row.prodi),
  mendaftarBeasiswa: asString(row.beasiswa),
  status: asString(row.status) as ApplicantStatus,
  periode: asString(row.periode),
  semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
  createdAt: asString(row.created_at),
  updatedAt: asString(row.updated_at),
});

const mapRecipient = (row: DbRow): ScholarshipRecipient => ({
  id: asString(row.id),
  nim: asString(row.nim),
  nama: asString(row.nama),
  semester: asNumber(row.semester),
  fakultas: asString(row.fakultas),
  prodi: asString(row.prodi),
  beasiswa: asString(row.beasiswa),
  status: asString(row.status) as RecipientStatus,
  periode: asString(row.periode),
  semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
  createdAt: asString(row.created_at),
  updatedAt: asString(row.updated_at),
});

const mapHistory = (row: DbRow): ScholarshipHistoryItem => ({
  id: asString(row.id),
  sourceId: row.source_id == null ? null : asString(row.source_id),
  nim: asString(row.nim),
  nama: asString(row.nama),
  semester: row.semester == null ? null : asNumber(row.semester),
  fakultas: asString(row.fakultas),
  prodi: asString(row.prodi),
  beasiswa: asString(row.beasiswa),
  status: asString(row.status),
  periode: asString(row.periode),
  semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
  sumber: asString(row.sumber) as ScholarshipHistorySource,
  archivedAt: asString(row.archived_at),
});

const applicantPayload = (input: Partial<ApplicantInput> | Record<string, unknown>) => {
  const raw = input as Record<string, unknown>;
  const beasiswa = asString(raw.mendaftarBeasiswa ?? raw.beasiswa).trim();
  const status = asString(raw.status || 'Calon Penerima').trim() as ApplicantStatus;
  if (!VALID_APPLICANT_STATUSES.has(status)) {
    throw new ScholarshipServiceError(`Status calon penerima "${status}" tidak valid.`, 400);
  }
  return {
    nim: normalizeNim(raw.nim),
    nama: asString(raw.nama).trim(),
    semester: asNumber(raw.semester),
    fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(),
    beasiswa,
    status,
    periode: asString(raw.periode).trim(),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      raw.semesterPeriode ?? raw.semester_periode,
    ),
  };
};

const recipientPayload = (input: Partial<RecipientInput> | Record<string, unknown>) => {
  const raw = input as Record<string, unknown>;
  const beasiswa = asString(raw.beasiswa ?? raw.mendaftarBeasiswa).trim();
  const status = asString(raw.status || 'Penerima').trim() as RecipientStatus;
  if (!VALID_RECIPIENT_STATUSES.has(status)) {
    throw new ScholarshipServiceError(`Status penerima "${status}" tidak valid.`, 400);
  }
  return {
    nim: normalizeNim(raw.nim),
    nama: asString(raw.nama).trim(),
    semester: asNumber(raw.semester),
    fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(),
    beasiswa,
    status,
    periode: asString(raw.periode).trim(),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      raw.semesterPeriode ?? raw.semester_periode,
    ),
  };
};

function validateCommon(input: {
  nim: string;
  nama: string;
  beasiswa: string;
  periode: string;
  semester_periode: SemesterPeriode;
}): void {
  if (!input.nim || !input.nama || !input.beasiswa || !input.periode || !input.semester_periode) {
    throw new ScholarshipServiceError(
      'NIM, nama, program beasiswa, periode, dan semester periode wajib diisi.',
      400,
    );
  }
}

async function assertNoActiveRecipientConflict(
  client: SupabaseClient,
  nim: string,
  periode: string,
  excludeRecipientId?: string,
): Promise<void> {
  let query = client
    .from('scholarship_recipients')
    .select('id, beasiswa, semester_periode')
    .ilike('nim', escapeLike(nim))
    .eq('periode', periode)
    .eq('status', 'Penerima');

  if (excludeRecipientId) {
    query = query.neq('id', excludeRecipientId);
  }

  const { data, error } = await query;
  if (error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa beasiswa aktif mahasiswa: ${error.message}`,
      500,
    );
  }

  if (data && data.length > 0) {
    const existing = data[0] as DbRow;
    throw new ScholarshipServiceError(
      `Mahasiswa dengan NIM ${nim} sudah aktif menerima ${asString(existing.beasiswa)} (${asString(existing.semester_periode)}) pada periode ${periode}. Satu mahasiswa hanya boleh aktif menerima 1 beasiswa dalam 1 periode.`,
      409,
    );
  }
}

async function assertNoDuplicateRecipientBatch(
  client: SupabaseClient,
  nim: string,
  beasiswa: string,
  periode: string,
  semesterPeriode: SemesterPeriode,
  excludeRecipientId?: string,
): Promise<void> {
  let query = client
    .from('scholarship_recipients')
    .select('id, status')
    .ilike('nim', escapeLike(nim))
    .eq('beasiswa', beasiswa)
    .eq('periode', periode)
    .eq('semester_periode', semesterPeriode);

  if (excludeRecipientId) {
    query = query.neq('id', excludeRecipientId);
  }

  const { data, error } = await query;
  if (error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa duplikat penerima: ${error.message}`,
      500,
    );
  }

  if (data && data.length > 0) {
    const existing = data[0] as DbRow;
    throw new ScholarshipServiceError(
      `Mahasiswa dengan NIM ${nim} sudah tercatat di ${beasiswa} (${periode} - ${semesterPeriode}) dengan status ${asString(existing.status)}.`,
      409,
    );
  }
}

export async function listScholarshipApplicants(
  periode?: string,
  client: SupabaseClient = supabase,
  semesterPeriode?: string,
): Promise<ScholarshipApplicant[]> {
  let query = client
    .from('scholarship_applicants')
    .select('*')
    .order('updated_at', { ascending: false });
  if (periode) query = query.eq('periode', periode);
  const semFilter = parseFilterSemesterPeriode(semesterPeriode);
  if (semFilter) query = query.eq('semester_periode', semFilter);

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

  if (payload.status === 'Penerima') {
    await assertNoActiveRecipientConflict(client, payload.nim, payload.periode);
  }

  const raw = input as Record<string, unknown>;
  const { data, error } = await client
    .from('scholarship_applicants')
    .upsert(raw.id ? { id: asString(raw.id), ...payload } : payload, {
      onConflict: 'nim,beasiswa,periode,semester_periode',
    })
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal menyimpan calon penerima');
  return mapApplicant(data as DbRow);
}

export async function updateScholarshipApplicant(
  id: string,
  changes: Partial<ApplicantInput> | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const raw = changes as Record<string, unknown>;
  const payload: Record<string, unknown> = {};

  const wantsBeasiswaChange =
    raw.mendaftarBeasiswa !== undefined || raw.beasiswa !== undefined;
  const wantsSemChange =
    raw.semesterPeriode !== undefined || raw.semester_periode !== undefined;

  const nextStatusInput =
    raw.status !== undefined
      ? (asString(raw.status).trim() as ApplicantStatus)
      : undefined;
  if (nextStatusInput !== undefined && !VALID_APPLICANT_STATUSES.has(nextStatusInput)) {
    throw new ScholarshipServiceError(
      `Status calon penerima "${nextStatusInput}" tidak valid.`,
      400,
    );
  }

  let existing: DbRow | null = null;
  if (wantsBeasiswaChange || wantsSemChange || nextStatusInput === 'Penerima') {
    const { data: currentRow, error: currentErr } = await client
      .from('scholarship_applicants')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (currentErr) {
      throw new ScholarshipServiceError(
        `Gagal membaca data calon: ${currentErr.message}`,
        500,
      );
    }
    if (!currentRow) {
      throw new ScholarshipServiceError('Data calon penerima tidak ditemukan.', 404);
    }
    existing = currentRow as DbRow;
  }

  if (raw.nim !== undefined) payload.nim = normalizeNim(raw.nim);
  if (raw.nama !== undefined) payload.nama = asString(raw.nama).trim();
  if (raw.semester !== undefined) payload.semester = asNumber(raw.semester);
  if (raw.fakultas !== undefined) payload.fakultas = asString(raw.fakultas).trim();
  if (raw.prodi !== undefined) payload.prodi = asString(raw.prodi).trim();
  if (wantsBeasiswaChange) {
    payload.beasiswa = asString(raw.mendaftarBeasiswa ?? raw.beasiswa).trim();
  }
  if (nextStatusInput !== undefined) payload.status = nextStatusInput;
  if (raw.periode !== undefined) payload.periode = asString(raw.periode).trim();

  if (wantsBeasiswaChange || wantsSemChange) {
    const nextBeasiswa = asString(payload.beasiswa ?? existing?.beasiswa).trim();
    const rawSem = wantsSemChange
      ? raw.semesterPeriode ?? raw.semester_periode
      : existing?.semester_periode;
    payload.semester_periode = resolveSemesterPeriode(nextBeasiswa, rawSem);
  }

  if (payload.status === 'Penerima') {
    const nextNim = normalizeNim(payload.nim ?? existing?.nim);
    const nextPeriode = asString(payload.periode ?? existing?.periode).trim();
    await assertNoActiveRecipientConflict(client, nextNim, nextPeriode);
  }

  const { data, error } = await client
    .from('scholarship_applicants')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal memperbarui calon penerima');
  return mapApplicant(data as DbRow);
}

export async function deleteScholarshipApplicant(
  id: string,
  client: SupabaseClient = supabase,
): Promise<void> {
  const { error } = await client.from('scholarship_applicants').delete().eq('id', id);
  if (error) throw new Error(`Gagal menghapus calon penerima: ${error.message}`);
}

export async function listScholarshipRecipients(
  periode?: string,
  client: SupabaseClient = supabase,
  semesterPeriode?: string,
): Promise<ScholarshipRecipient[]> {
  let query = client
    .from('scholarship_recipients')
    .select('*')
    .order('updated_at', { ascending: false });
  if (periode) query = query.eq('periode', periode);
  const semFilter = parseFilterSemesterPeriode(semesterPeriode);
  if (semFilter) query = query.eq('semester_periode', semFilter);

  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat penerima beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapRecipient(row));
}

export async function saveScholarshipRecipient(
  input: RecipientInput | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipRecipient> {
  const raw = input as Record<string, unknown>;
  if (raw.id) {
    return updateScholarshipRecipient(asString(raw.id), raw, client);
  }

  const payload = recipientPayload(input);
  validateCommon(payload);

  await assertNoDuplicateRecipientBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );

  if (payload.status === 'Penerima') {
    await assertNoActiveRecipientConflict(client, payload.nim, payload.periode);
  }

  const { data, error } = await client
    .from('scholarship_recipients')
    .insert(payload)
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal menyimpan penerima beasiswa');
  return mapRecipient(data as DbRow);
}

export async function updateScholarshipRecipient(
  id: string,
  changes: Partial<RecipientInput> | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipRecipient> {
  const { data: existingData, error: existingErr } = await client
    .from('scholarship_recipients')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (existingErr) {
    throw new ScholarshipServiceError(
      `Gagal membaca penerima beasiswa: ${existingErr.message}`,
      500,
    );
  }
  if (!existingData) {
    throw new ScholarshipServiceError('Data penerima beasiswa tidak ditemukan.', 404);
  }

  const existing = existingData as DbRow;
  const existingStatus = asString(existing.status) as RecipientStatus;
  if (existingStatus === 'Selesai' || existingStatus === 'Diberhentikan') {
    throw new ScholarshipServiceError(
      `Data penerima sudah terkunci (${existingStatus}) dan tidak dapat diubah lagi.`,
      400,
    );
  }

  const raw = changes as Record<string, unknown>;
  const existingFakultas = asString(existing.fakultas).trim();
  const existingProdi = asString(existing.prodi).trim();
  const existingBeasiswa = asString(existing.beasiswa).trim();
  const existingPeriode = asString(existing.periode).trim();
  const existingSem = (asString(existing.semester_periode) || 'Tahunan') as SemesterPeriode;

  if (raw.fakultas !== undefined && asString(raw.fakultas).trim() !== existingFakultas) {
    throw new ScholarshipServiceError(
      'Fakultas tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (raw.prodi !== undefined && asString(raw.prodi).trim() !== existingProdi) {
    throw new ScholarshipServiceError(
      'Program studi tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (
    (raw.beasiswa !== undefined || raw.mendaftarBeasiswa !== undefined) &&
    asString(raw.beasiswa ?? raw.mendaftarBeasiswa).trim() !== existingBeasiswa
  ) {
    throw new ScholarshipServiceError(
      'Program beasiswa tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (raw.periode !== undefined && asString(raw.periode).trim() !== existingPeriode) {
    throw new ScholarshipServiceError(
      'Periode penerimaan tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (
    (raw.semesterPeriode !== undefined || raw.semester_periode !== undefined) &&
    resolveSemesterPeriode(existingBeasiswa, raw.semesterPeriode ?? raw.semester_periode) !==
      existingSem
  ) {
    throw new ScholarshipServiceError(
      'Semester periode tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }

  const payload: Record<string, unknown> = {};
  if (raw.nim !== undefined) payload.nim = normalizeNim(raw.nim);
  if (raw.nama !== undefined) payload.nama = asString(raw.nama).trim();
  if (raw.semester !== undefined) payload.semester = asNumber(raw.semester);
  if (raw.status !== undefined) {
    const nextStatus = asString(raw.status).trim() as RecipientStatus;
    if (!VALID_RECIPIENT_STATUSES.has(nextStatus)) {
      throw new ScholarshipServiceError(`Status penerima "${nextStatus}" tidak valid.`, 400);
    }
    payload.status = nextStatus;
  }

  const nextNim = normalizeNim(payload.nim ?? existing.nim);
  const nextNama = asString(payload.nama ?? existing.nama).trim();
  const nextStatus = (payload.status ?? existingStatus) as RecipientStatus;

  if (!nextNim || !nextNama) {
    throw new ScholarshipServiceError('NIM dan nama mahasiswa wajib diisi.', 400);
  }

  if (nextNim.toLowerCase() !== normalizeNim(existing.nim).toLowerCase()) {
    await assertNoDuplicateRecipientBatch(
      client,
      nextNim,
      existingBeasiswa,
      existingPeriode,
      existingSem,
      id,
    );
  }

  if (nextStatus === 'Penerima') {
    await assertNoActiveRecipientConflict(client, nextNim, existingPeriode, id);
  }

  const { data, error } = await client
    .from('scholarship_recipients')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal memperbarui penerima beasiswa');
  return mapRecipient(data as DbRow);
}

export async function bulkUpdateRecipientStatus(
  ids: unknown,
  targetStatus: unknown,
  client: SupabaseClient = supabase,
): Promise<BulkStatusResult> {
  const statusBersih = asString(targetStatus).trim() as BulkTargetStatus;
  if (statusBersih !== 'Selesai' && statusBersih !== 'Diberhentikan') {
    throw new ScholarshipServiceError(
      'Status massal hanya mendukung "Selesai" atau "Diberhentikan".',
      400,
    );
  }

  if (!Array.isArray(ids)) {
    throw new ScholarshipServiceError('Daftar ID penerima tidak valid.', 400);
  }

  const cleanIds = Array.from(
    new Set(ids.map((item) => asString(item).trim()).filter(Boolean)),
  );
  if (cleanIds.length === 0) {
    throw new ScholarshipServiceError('Pilih minimal satu mahasiswa penerima.', 400);
  }

  const { data: existingRows, error: fetchErr } = await client
    .from('scholarship_recipients')
    .select('id, status')
    .in('id', cleanIds);
  if (fetchErr) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa data terpilih: ${fetchErr.message}`,
      500,
    );
  }

  const eligibleIds: string[] = [];
  const skippedIds: string[] = [];
  const foundMap = new Map<string, string>();
  for (const row of existingRows ?? []) {
    const r = row as DbRow;
    foundMap.set(asString(r.id), asString(r.status));
  }

  for (const id of cleanIds) {
    if (foundMap.get(id) === 'Penerima') {
      eligibleIds.push(id);
    } else {
      skippedIds.push(id);
    }
  }

  if (eligibleIds.length === 0) {
    throw new ScholarshipServiceError(
      'Tidak ada data berstatus Penerima aktif yang dapat diperbarui.',
      400,
    );
  }

  const { data: updatedRows, error: updateErr } = await client
    .from('scholarship_recipients')
    .update({ status: statusBersih })
    .in('id', eligibleIds)
    .eq('status', 'Penerima')
    .select('*');

  if (updateErr) {
    throw new ScholarshipServiceError(
      `Gagal memperbarui status penerima massal: ${updateErr.message}`,
      400,
    );
  }

  const updated = (updatedRows ?? []).map((row: DbRow) => mapRecipient(row));
  return {
    updatedCount: updated.length,
    skippedCount: cleanIds.length - updated.length,
    updated,
    skippedIds,
  };
}

export async function bulkDeleteScholarshipRecipients(
  ids: unknown,
  client: SupabaseClient = supabase,
): Promise<BulkDeleteResult> {
  if (!Array.isArray(ids)) {
    throw new ScholarshipServiceError('Daftar ID penerima tidak valid.', 400);
  }

  const cleanIds = Array.from(
    new Set(ids.map((item) => asString(item).trim()).filter(Boolean)),
  );
  if (cleanIds.length === 0) {
    throw new ScholarshipServiceError('Pilih minimal satu mahasiswa penerima untuk dihapus.', 400);
  }

  const { data: deletedRows, error } = await client
    .from('scholarship_recipients')
    .delete()
    .in('id', cleanIds)
    .select('id');

  if (error) {
    throw new ScholarshipServiceError(
      `Gagal menghapus data penerima massal: ${error.message}`,
      400,
    );
  }

  const deletedIds = (deletedRows ?? []).map((row: DbRow) => asString(row.id));
  return {
    deletedCount: deletedIds.length,
    deletedIds,
  };
}

export async function deleteScholarshipRecipient(
  id: string,
  client: SupabaseClient = supabase,
): Promise<void> {
  const { error } = await client.from('scholarship_recipients').delete().eq('id', id);
  if (error) throw new Error(`Gagal menghapus penerima beasiswa: ${error.message}`);
}

export async function listScholarshipHistory(
  nim?: string,
  client: SupabaseClient = supabase,
): Promise<ScholarshipHistoryItem[]> {
  let query = client
    .from('scholarship_history')
    .select('*')
    .order('archived_at', { ascending: false });
  if (nim) query = query.eq('nim', nim.trim());
  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat riwayat beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapHistory(row));
}

export async function archiveScholarshipHistory(
  input: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<void> {
  const { data: authData } = await client.auth.getUser();
  const beasiswa = asString(input.beasiswa ?? input.mendaftarBeasiswa).trim();
  const payload = {
    source_id: input.sourceId ?? input.source_id ?? null,
    nim: normalizeNim(input.nim),
    nama: asString(input.nama).trim(),
    semester: input.semester == null ? null : asNumber(input.semester),
    fakultas: asString(input.fakultas),
    prodi: asString(input.prodi),
    beasiswa,
    status: asString(input.status),
    periode: asString(input.periode).trim(),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      input.semesterPeriode ?? input.semester_periode,
    ),
    sumber: asString(input.sumber),
    archived_by: authData.user?.id ?? null,
  };
  if (!payload.nim || !payload.nama || !payload.beasiswa || !payload.periode || !payload.sumber) {
    throw new ScholarshipServiceError('Data arsip beasiswa tidak lengkap.', 400);
  }
  const { error } = await client.from('scholarship_history').insert(payload);
  if (error) {
    throw new ScholarshipServiceError(
      `Gagal mengarsipkan riwayat beasiswa: ${error.message}`,
      400,
    );
  }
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
  if (error) handlePgError(error, 'Gagal membuat pendaftaran ulang');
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
  if (error) handlePgError(error, 'Gagal mendaftarkan ulang penerima');
  return mapApplicant(data as DbRow);
}