import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export type ApplicantStatus = 'Calon Penerima' | 'Penerima' | 'Tidak Lulus';
export type RecipientStatus = 'Penerima' | 'Selesai' | 'Diberhentikan';
export type BulkTargetStatus = 'Selesai' | 'Diberhentikan';
export type ScholarshipHistorySource = 'Penerima' | 'Calon Penerima';
export type SemesterPeriode = 'Tahunan' | 'Ganjil' | 'Genap';
export type LookupRecordSource = 'Penerima' | 'Calon Penerima' | 'Riwayat Arsip';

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
  applicantId: string | null;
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

export interface StudentHistoryRecord {
  id: string;
  sumber: LookupRecordSource;
  beasiswa: string;
  status: string;
  periode: string;
  semesterPeriode: SemesterPeriode;
  semester: number | null;
  nama: string;
  fakultas: string;
  prodi: string;
  tanggal: string;
}

export interface StudentLookupResult {
  found: boolean;
  nim: string;
  profile: {
    nim: string;
    nama: string;
    fakultas: string;
    prodi: string;
    latestSemester: number | null;
    suggestedSemester: number | null;
    latestPeriode: string;
    latestSemesterPeriode: SemesterPeriode;
    latestBeasiswa: string;
    latestStatus: string;
  } | null;
  activeScholarship: {
    id: string;
    beasiswa: string;
    periode: string;
    semesterPeriode: SemesterPeriode;
  } | null;
  records: StudentHistoryRecord[];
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

export interface ConsistencyFlags {
  allowNameChange?: boolean;
  allow_name_change?: boolean;
  allowSameSemester?: boolean;
  allow_same_semester?: boolean;
}

export type ApplicantInput = Omit<
  ScholarshipApplicant,
  'id' | 'createdAt' | 'updatedAt' | 'semesterPeriode'
> &
  ConsistencyFlags & {
    id?: string;
    semesterPeriode?: SemesterPeriode;
    semester_periode?: SemesterPeriode;
  };

export type RecipientInput = Omit<
  ScholarshipRecipient,
  'id' | 'createdAt' | 'updatedAt' | 'semesterPeriode' | 'applicantId'
> &
  ConsistencyFlags & {
    id?: string;
    applicantId?: string | null;
    applicant_id?: string | null;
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

interface InternalStudentRecord extends StudentHistoryRecord {
  applicantId: string | null;
  sourceId: string | null;
  rawSumber: ScholarshipHistorySource;
}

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

const VALID_HISTORY_SOURCES = new Set<ScholarshipHistorySource>([
  'Penerima',
  'Calon Penerima',
]);

const VALID_HISTORY_STATUS_BY_SOURCE: Record<ScholarshipHistorySource, Set<string>> = {
  'Calon Penerima': new Set<string>(['Calon Penerima', 'Penerima', 'Tidak Lulus']),
  Penerima: new Set<string>(['Penerima', 'Selesai', 'Diberhentikan']),
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const asString = (value: unknown): string => (value == null ? '' : String(value));
const normalizeNim = (value: unknown): string => asString(value).trim().replace(/\s+/g, '');
const normalizeBeasiswa = (value: unknown): string =>
  asString(value).trim().replace(/\s+/g, ' ');
const canonicalBeasiswaKey = (value: unknown): string => {
  const lower = normalizeBeasiswa(value).toLowerCase();
  if (!lower) return '';
  if (lower.includes('kip') || lower.includes('indonesia pintar')) return 'kip kuliah';
  if (lower.includes('vdmi') || lower.includes('van deventer')) return 'vdmi';
  if (lower.includes('kebanksentralan') || lower.includes('bank indonesia') || lower.includes('genbi') || lower === 'bi') {
    return 'kebanksentralan';
  }
  return lower;
};
const normalizeNama = (value: unknown): string =>
  asString(value).trim().replace(/\s+/g, ' ');
const normalizeNameKey = (value: unknown): string => normalizeNama(value).toLowerCase();
const normalizePeriode = (value: unknown): string => {
  const bersih = asString(value).trim().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');
  if (/^\d{4}$/.test(bersih)) {
    const y = Number(bersih);
    return `${y}/${y + 1}`;
  }
  return bersih;
};
const escapeLike = (value: string): string => value.replace(/[\\%_]/g, '\\$&');
const pickNonEmpty = (nextVal: unknown, fallback: unknown): unknown => {
  if (nextVal === undefined || nextVal === null) return fallback;
  if (typeof nextVal === 'string' && nextVal.trim() === '') return fallback;
  return nextVal;
};

const readBooleanFlag = (raw: Record<string, unknown>, keys: string[]): boolean => {
  for (const key of keys) {
    const val = raw[key];
    if (val === true || val === 'true' || val === 1 || val === '1') return true;
  }
  return false;
};

const parsePeriodStartYear = (periode: string): number | null => {
  const match = normalizePeriode(periode).match(/\b(?:19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
};

const getSemesterRank = (sem: SemesterPeriode): number => {
  if (sem === 'Ganjil') return 1;
  if (sem === 'Genap') return 2;
  return 0;
};

// > 0 berarti batch A lebih baru dari batch B; 0 berarti sama/tidak bisa dibandingkan pasti
const compareBatchOrder = (
  a: { periode: string; semesterPeriode: SemesterPeriode },
  b: { periode: string; semesterPeriode: SemesterPeriode },
): number => {
  const yearA = parsePeriodStartYear(a.periode);
  const yearB = parsePeriodStartYear(b.periode);
  if (yearA === null || yearB === null) return 0;
  if (yearA !== yearB) return yearA - yearB;
  const rankA = getSemesterRank(a.semesterPeriode);
  const rankB = getSemesterRank(b.semesterPeriode);
  if (rankA === 0 || rankB === 0) return 0;
  return rankA - rankB;
};

const toTimestamp = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
};

const assertUuid = (value: unknown, fieldLabel = 'ID'): string => {
  const cleaned = asString(value).trim();
  if (!cleaned || !UUID_REGEX.test(cleaned)) {
    throw new ScholarshipServiceError(`Format ${fieldLabel} tidak valid.`, 400);
  }
  return cleaned;
};

const normalizeOptionalUuid = (value: unknown, fieldLabel: string): string | null => {
  const cleaned = asString(value).trim();
  if (!cleaned) return null;
  if (!UUID_REGEX.test(cleaned)) {
    throw new ScholarshipServiceError(`Format ${fieldLabel} tidak valid.`, 400);
  }
  return cleaned;
};

const parseSemester = (value: unknown): number => {
  if (value === undefined || value === null || asString(value).trim() === '') {
    throw new ScholarshipServiceError('Semester wajib diisi.', 400);
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
    throw new ScholarshipServiceError(
      'Semester harus berupa angka bulat antara 1 sampai 20.',
      400,
    );
  }
  return parsed;
};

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
  const msg = `${error.message} ${error.details ?? ''}`.toLowerCase();

  if (error.code === '23505') {
    if (
      msg.includes('uq_scholarship_recipients_active_nim_periode') ||
      msg.includes('uq_scholarship_recipients_one_active_per_period') ||
      msg.includes('active_nim_periode') ||
      msg.includes('one_active_per_period')
    ) {
      throw new ScholarshipServiceError(
        'Mahasiswa sudah aktif menerima beasiswa lain pada periode ini. Satu mahasiswa hanya boleh aktif menerima 1 beasiswa dalam 1 periode.',
        409,
      );
    }
    if (msg.includes('uq_scholarship_recipients_applicant_id')) {
      throw new ScholarshipServiceError(
        'Pengajuan ini sudah tercatat sebagai data penerima beasiswa.',
        409,
      );
    }
    if (msg.includes('uq_scholarship_history_source_sumber_status')) {
      throw new ScholarshipServiceError(
        'Data riwayat untuk sumber dan status tersebut sudah diarsipkan.',
        409,
      );
    }
    throw new ScholarshipServiceError(
      'Data duplikat: mahasiswa sudah terdaftar pada program, periode, dan semester yang sama.',
      409,
    );
  }

  if (error.code === 'P0001') {
    if (
      msg.includes('masih tercatat') ||
      msg.includes('masih aktif') ||
      msg.includes('sudah terkunci')
    ) {
      throw new ScholarshipServiceError(error.message, 409);
    }
    throw new ScholarshipServiceError(error.message, 400);
  }

  if (error.code === '23502' && msg.includes('period_id')) {
    throw new ScholarshipServiceError(
      `${fallbackLabel}: kolom period_id belum terisi otomatis. Periksa trigger academic_periods di database.`,
      500,
    );
  }

  if (error.code === '23503') {
    throw new ScholarshipServiceError(
      `${fallbackLabel}: referensi periode atau pengajuan asal tidak ditemukan.`,
      400,
    );
  }

  if (error.code === '22P02') {
    throw new ScholarshipServiceError(`${fallbackLabel}: format ID atau data tidak valid.`, 400);
  }

  if (error.code === '23514' && msg.includes('chk_scholarship_history_sumber_status')) {
    throw new ScholarshipServiceError(
      `${fallbackLabel}: kombinasi sumber dan status arsip tidak valid.`,
      400,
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
  applicantId: row.applicant_id == null ? null : asString(row.applicant_id),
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
  const beasiswa = normalizeBeasiswa(raw.mendaftarBeasiswa ?? raw.beasiswa);
  const status = asString(raw.status || 'Calon Penerima').trim() as ApplicantStatus;
  if (!VALID_APPLICANT_STATUSES.has(status)) {
    throw new ScholarshipServiceError(`Status calon penerima "${status}" tidak valid.`, 400);
  }
  return {
    nim: normalizeNim(raw.nim),
    nama: normalizeNama(raw.nama),
    semester: parseSemester(raw.semester),
    fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(),
    beasiswa,
    status,
    periode: normalizePeriode(raw.periode),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      raw.semesterPeriode ?? raw.semester_periode,
    ),
  };
};

const recipientPayload = (input: Partial<RecipientInput> | Record<string, unknown>) => {
  const raw = input as Record<string, unknown>;
  const beasiswa = normalizeBeasiswa(raw.beasiswa ?? raw.mendaftarBeasiswa);
  const status = asString(raw.status || 'Penerima').trim() as RecipientStatus;
  if (!VALID_RECIPIENT_STATUSES.has(status)) {
    throw new ScholarshipServiceError(`Status penerima "${status}" tidak valid.`, 400);
  }
  return {
    applicant_id: normalizeOptionalUuid(raw.applicantId ?? raw.applicant_id, 'applicant_id'),
    nim: normalizeNim(raw.nim),
    nama: normalizeNama(raw.nama),
    semester: parseSemester(raw.semester),
    fakultas: asString(raw.fakultas).trim(),
    prodi: asString(raw.prodi).trim(),
    beasiswa,
    status,
    periode: normalizePeriode(raw.periode),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      raw.semesterPeriode ?? raw.semester_periode,
    ),
  };
};

function validateCommon(input: {
  nim: string;
  nama: string;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  periode: string;
  semester_periode: SemesterPeriode;
}): void {
  if (
    !input.nim ||
    !input.nama ||
    !input.fakultas ||
    !input.prodi ||
    !input.beasiswa ||
    !input.periode ||
    !input.semester_periode
  ) {
    throw new ScholarshipServiceError(
      'NIM, nama, fakultas, program studi, program beasiswa, periode, dan semester periode wajib diisi.',
      400,
    );
  }
}

async function fetchAllRecordsByNim(
  client: SupabaseClient,
  nim: string,
): Promise<{
  applicants: DbRow[];
  recipients: DbRow[];
  history: DbRow[];
}> {
  const nimClean = normalizeNim(nim);
  if (!nimClean) return { applicants: [], recipients: [], history: [] };
  const pattern = escapeLike(nimClean);

  const [appRes, recRes, hisRes] = await Promise.all([
    client.from('scholarship_applicants').select('*').ilike('nim', pattern),
    client.from('scholarship_recipients').select('*').ilike('nim', pattern),
    client.from('scholarship_history').select('*').ilike('nim', pattern),
  ]);

  if (appRes.error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa riwayat calon penerima: ${appRes.error.message}`,
      500,
    );
  }
  if (recRes.error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa riwayat penerima: ${recRes.error.message}`,
      500,
    );
  }
  if (hisRes.error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa arsip riwayat beasiswa: ${hisRes.error.message}`,
      500,
    );
  }

  return {
    applicants: (appRes.data ?? []) as DbRow[],
    recipients: (recRes.data ?? []) as DbRow[],
    history: (hisRes.data ?? []) as DbRow[],
  };
}

// Guard Risiko #1 (nama seragam / anti-typo) & Risiko #2 (semester wajib naik di batch lebih baru)
async function assertStudentIdentityAndSemester(
  client: SupabaseClient,
  params: {
    nim: string;
    nama: string;
    semester: number;
    periode: string;
    semesterPeriode: SemesterPeriode;
    allowNameChange: boolean;
    allowSameSemester: boolean;
    excludeApplicantId?: string;
    excludeRecipientId?: string;
  },
): Promise<{ canonicalNama: string }> {
  const { applicants, recipients, history } = await fetchAllRecordsByNim(client, params.nim);

  const excludedApplicantIds = new Set<string>();
  const excludedRecipientIds = new Set<string>();

  if (params.excludeApplicantId) {
    excludedApplicantIds.add(params.excludeApplicantId);
    for (const r of recipients) {
      if (asString(r.applicant_id) === params.excludeApplicantId) {
        excludedRecipientIds.add(asString(r.id));
      }
    }
  }
  if (params.excludeRecipientId) {
    excludedRecipientIds.add(params.excludeRecipientId);
    const recRow = recipients.find((r) => asString(r.id) === params.excludeRecipientId);
    if (recRow && recRow.applicant_id != null) {
      excludedApplicantIds.add(asString(recRow.applicant_id));
    }
  }

  const combined: Array<{
    nama: string;
    semester: number | null;
    periode: string;
    semesterPeriode: SemesterPeriode;
    tanggal: string;
  }> = [];

  for (const row of applicants) {
    if (excludedApplicantIds.has(asString(row.id))) continue;
    combined.push({
      nama: normalizeNama(row.nama),
      semester: row.semester == null ? null : asNumber(row.semester),
      periode: normalizePeriode(row.periode),
      semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
      tanggal: asString(row.updated_at || row.created_at),
    });
  }
  for (const row of recipients) {
    if (excludedRecipientIds.has(asString(row.id))) continue;
    combined.push({
      nama: normalizeNama(row.nama),
      semester: row.semester == null ? null : asNumber(row.semester),
      periode: normalizePeriode(row.periode),
      semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
      tanggal: asString(row.updated_at || row.created_at),
    });
  }
  for (const row of history) {
    combined.push({
      nama: normalizeNama(row.nama),
      semester: row.semester == null ? null : asNumber(row.semester),
      periode: normalizePeriode(row.periode),
      semesterPeriode: (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode,
      tanggal: asString(row.archived_at),
    });
  }

  if (combined.length === 0) {
    return { canonicalNama: params.nama };
  }

  // 1. Cek konsistensi nama berdasarkan data terbaru
  const sortedByRecency = [...combined]
    .filter((item) => item.nama !== '')
    .sort((a, b) => toTimestamp(b.tanggal) - toTimestamp(a.tanggal));

  let canonicalNama = params.nama;
  if (sortedByRecency.length > 0) {
    const latestNama = sortedByRecency[0].nama;
    if (normalizeNameKey(params.nama) !== normalizeNameKey(latestNama)) {
      if (!params.allowNameChange) {
        throw new ScholarshipServiceError(
          `NIM ${params.nim} sudah terdaftar atas nama "${latestNama}" (berbeda dengan "${params.nama}"). Samakan nama agar riwayat tidak terpecah, atau centang konfirmasi perubahan nama jika memang memperbaiki ejaan.`,
          409,
        );
      }
      canonicalNama = params.nama;
    } else {
      // Hanya berbeda kapitalisasi -> otomatis seragamkan ke nama kanonis lama
      canonicalNama = latestNama;
    }
  }

  // 2. Cek kenaikan semester terhadap batch terakhir yang lebih awal
  const targetBatch = {
    periode: params.periode,
    semesterPeriode: params.semesterPeriode,
  };
  const earlierRecords = combined
    .filter(
      (item) =>
        item.semester !== null &&
        compareBatchOrder(targetBatch, {
          periode: item.periode,
          semesterPeriode: item.semesterPeriode,
        }) > 0,
    )
    .sort((a, b) => {
      const batchDiff = compareBatchOrder(
        { periode: b.periode, semesterPeriode: b.semesterPeriode },
        { periode: a.periode, semesterPeriode: a.semesterPeriode },
      );
      if (batchDiff !== 0) return batchDiff;
      return (b.semester ?? 0) - (a.semester ?? 0);
    });

  if (earlierRecords.length > 0 && !params.allowSameSemester) {
    const prev = earlierRecords[0];
    const prevSem = prev.semester as number;
    if (params.semester < prevSem) {
      throw new ScholarshipServiceError(
        `Semester tidak konsisten: pada batch sebelumnya (${prev.periode} · ${prev.semesterPeriode}), NIM ${params.nim} tercatat di Semester ${prevSem}. Untuk ${params.periode} · ${params.semesterPeriode}, semester tidak boleh lebih rendah (kecuali dikonfirmasi).`,
        400,
      );
    }
    if (prevSem < 8 && params.semester <= prevSem) {
      const minNextSem = Math.min(8, prevSem + 1);
      throw new ScholarshipServiceError(
        `Semester belum dinaikkan: pada batch sebelumnya (${prev.periode} · ${prev.semesterPeriode}), NIM ${params.nim} sudah tercatat di Semester ${prevSem}. Untuk ${params.periode} · ${params.semesterPeriode}, gunakan minimal Semester ${minNextSem} (atau centang konfirmasi jika mahasiswa cuti/mengulang semester).`,
        400,
      );
    }
  }

  return { canonicalNama };
}

// Endpoint Solusi A: auto-lookup NIM lintas 3 tabel tanpa duplikasi baris yang sudah dipromosikan
export async function lookupStudentByNim(
  nim: string,
  client: SupabaseClient = supabase,
): Promise<StudentLookupResult> {
  const nimClean = normalizeNim(nim);
  if (!nimClean) {
    return {
      found: false,
      nim: '',
      profile: null,
      activeScholarship: null,
      records: [],
    };
  }

  const { applicants, recipients, history } = await fetchAllRecordsByNim(client, nimClean);
  if (applicants.length === 0 && recipients.length === 0 && history.length === 0) {
    return {
      found: false,
      nim: nimClean,
      profile: null,
      activeScholarship: null,
      records: [],
    };
  }

  const linkedApplicantIds = new Set<string>();
  const applicantIdsToCheck = applicants
    .map((a) => asString(a.id))
    .filter((id) => UUID_REGEX.test(id));
  if (applicantIdsToCheck.length > 0) {
    const { data: linkedByAppId } = await client
      .from('scholarship_recipients')
      .select('applicant_id')
      .in('applicant_id', applicantIdsToCheck);
    for (const row of linkedByAppId ?? []) {
      const appId = (row as DbRow).applicant_id;
      if (appId != null) linkedApplicantIds.add(asString(appId));
    }
  }
  const liveRecipientKeys = new Set<string>();
  const liveApplicantKeys = new Set<string>();
  let activeScholarship: StudentLookupResult['activeScholarship'] = null;

  const internalRecords: InternalStudentRecord[] = [];

  for (const r of recipients) {
    const id = asString(r.id);
    const status = asString(r.status);
    const appId = r.applicant_id == null ? null : asString(r.applicant_id);
    if (appId) linkedApplicantIds.add(appId);
    liveRecipientKeys.add(`${id}|Penerima|${status}`);

    const periode = normalizePeriode(r.periode);
    const semPeriode = (asString(r.semester_periode) || 'Tahunan') as SemesterPeriode;
    const beasiswa = normalizeBeasiswa(r.beasiswa);

    if (status === 'Penerima' && !activeScholarship) {
      activeScholarship = { id, beasiswa, periode, semesterPeriode: semPeriode };
    }

    internalRecords.push({
      id,
      sumber: 'Penerima',
      rawSumber: 'Penerima',
      applicantId: appId,
      sourceId: id,
      beasiswa,
      status,
      periode,
      semesterPeriode: semPeriode,
      semester: r.semester == null ? null : asNumber(r.semester),
      nama: normalizeNama(r.nama),
      fakultas: asString(r.fakultas).trim(),
      prodi: asString(r.prodi).trim(),
      tanggal: asString(r.updated_at || r.created_at),
    });
  }

  for (const a of applicants) {
    const id = asString(a.id);
    const status = asString(a.status);
    liveApplicantKeys.add(`${id}|Calon Penerima|${status}`);
    // Lewati baris calon yang sudah dipromosikan agar tidak tampil ganda di daftar riwayat
    if (linkedApplicantIds.has(id)) continue;

    internalRecords.push({
      id,
      sumber: 'Calon Penerima',
      rawSumber: 'Calon Penerima',
      applicantId: id,
      sourceId: id,
      beasiswa: normalizeBeasiswa(a.beasiswa),
      status,
      periode: normalizePeriode(a.periode),
      semesterPeriode: (asString(a.semester_periode) || 'Tahunan') as SemesterPeriode,
      semester: a.semester == null ? null : asNumber(a.semester),
      nama: normalizeNama(a.nama),
      fakultas: asString(a.fakultas).trim(),
      prodi: asString(a.prodi).trim(),
      tanggal: asString(a.updated_at || a.created_at),
    });
  }

  for (const h of history) {
    const sourceId = h.source_id == null ? null : asString(h.source_id);
    const sumber = asString(h.sumber) as ScholarshipHistorySource;
    const status = asString(h.status);
    const key = sourceId ? `${sourceId}|${sumber}|${status}` : '';
    if (
      key &&
      (liveRecipientKeys.has(key) ||
        liveApplicantKeys.has(key) ||
        (sumber === 'Calon Penerima' && sourceId && linkedApplicantIds.has(sourceId)))
    ) {
      continue;
    }

    internalRecords.push({
      id: asString(h.id),
      sumber: 'Riwayat Arsip',
      rawSumber: sumber,
      applicantId: null,
      sourceId,
      beasiswa: normalizeBeasiswa(h.beasiswa),
      status,
      periode: normalizePeriode(h.periode),
      semesterPeriode: (asString(h.semester_periode) || 'Tahunan') as SemesterPeriode,
      semester: h.semester == null ? null : asNumber(h.semester),
      nama: normalizeNama(h.nama),
      fakultas: asString(h.fakultas).trim(),
      prodi: asString(h.prodi).trim(),
      tanggal: asString(h.archived_at),
    });
  }

  // Urutkan terbaru dulu (batch terbaru -> waktu pembaruan terbaru)
  internalRecords.sort((a, b) => {
    const batchDiff = compareBatchOrder(
      { periode: b.periode, semesterPeriode: b.semesterPeriode },
      { periode: a.periode, semesterPeriode: a.semesterPeriode },
    );
    if (batchDiff !== 0) return batchDiff;
    return toTimestamp(b.tanggal) - toTimestamp(a.tanggal);
  });

  const latestByRecency = [...internalRecords].sort(
    (a, b) => toTimestamp(b.tanggal) - toTimestamp(a.tanggal),
  )[0];
  const latestWithSemester = internalRecords.find((item) => item.semester !== null) ?? null;
  const latestSemester = latestWithSemester ? latestWithSemester.semester : null;

  const records: StudentHistoryRecord[] = internalRecords.map((item) => ({
    id: item.id,
    sumber: item.sumber,
    beasiswa: item.beasiswa,
    status: item.status,
    periode: item.periode,
    semesterPeriode: item.semesterPeriode,
    semester: item.semester,
    nama: item.nama,
    fakultas: item.fakultas,
    prodi: item.prodi,
    tanggal: item.tanggal,
  }));

  return {
    found: true,
    nim: nimClean,
    profile: {
      nim: nimClean,
      nama: latestByRecency.nama,
      fakultas: latestByRecency.fakultas,
      prodi: latestByRecency.prodi,
      latestSemester,
      suggestedSemester: latestSemester == null ? null : Math.min(20, latestSemester + 1),
      latestPeriode: (latestWithSemester ?? latestByRecency).periode,
      latestSemesterPeriode: (latestWithSemester ?? latestByRecency).semesterPeriode,
      latestBeasiswa: (latestWithSemester ?? latestByRecency).beasiswa,
      latestStatus: (latestWithSemester ?? latestByRecency).status,
    },
    activeScholarship,
    records,
  };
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

async function assertNoDuplicateApplicantBatch(
  client: SupabaseClient,
  nim: string,
  beasiswa: string,
  periode: string,
  semesterPeriode: SemesterPeriode,
  excludeApplicantId?: string,
): Promise<void> {
  let query = client
    .from('scholarship_applicants')
    .select('id, beasiswa, periode, semester_periode, status')
    .ilike('nim', escapeLike(nim));

  if (excludeApplicantId) {
    query = query.neq('id', excludeApplicantId);
  }

  const { data, error } = await query;
  if (error) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa duplikat calon penerima: ${error.message}`,
      500,
    );
  }

  const targetBeasiswa = canonicalBeasiswaKey(beasiswa);
  const targetPeriode = normalizePeriode(periode);
  const match = (data ?? []).find((row: DbRow) => {
    const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
    return (
      canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
      normalizePeriode(row.periode) === targetPeriode &&
      rowSem === semesterPeriode
    );
  });

  if (match) {
    const existing = match as DbRow;
    throw new ScholarshipServiceError(
      `Mahasiswa dengan NIM ${nim} sudah terdaftar pada pengajuan ${beasiswa} (${periode} - ${semesterPeriode}) dengan status ${asString(existing.status)}.`,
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
    .select('id, beasiswa, periode, semester_periode, status')
    .ilike('nim', escapeLike(nim));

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

  const targetBeasiswa = canonicalBeasiswaKey(beasiswa);
  const targetPeriode = normalizePeriode(periode);
  const match = (data ?? []).find((row: DbRow) => {
    const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
    return (
      canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
      normalizePeriode(row.periode) === targetPeriode &&
      rowSem === semesterPeriode
    );
  });

  if (match) {
    const existing = match as DbRow;
    throw new ScholarshipServiceError(
      `Mahasiswa dengan NIM ${nim} sudah tercatat di Data Penerima ${beasiswa} (${periode} - ${semesterPeriode}) dengan status ${asString(existing.status)}.`,
      409,
    );
  }
}

async function findLinkedOrMatchingRecipientForApplicant(
  client: SupabaseClient,
  applicantRow: DbRow,
): Promise<DbRow | null> {
  const applicantId = asString(applicantRow.id);
  const { data: byApplicant, error: byApplicantErr } = await client
    .from('scholarship_recipients')
    .select('id, status')
    .eq('applicant_id', applicantId)
    .maybeSingle();

  if (byApplicantErr) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa relasi penerima: ${byApplicantErr.message}`,
      500,
    );
  }
  if (byApplicant) return byApplicant as DbRow;

  const { data: candidates, error: byBatchErr } = await client
    .from('scholarship_recipients')
    .select('id, beasiswa, periode, semester_periode, status')
    .is('applicant_id', null)
    .ilike('nim', escapeLike(normalizeNim(applicantRow.nim)));

  if (byBatchErr) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa kecocokan penerima: ${byBatchErr.message}`,
      500,
    );
  }

  const targetBeasiswa = canonicalBeasiswaKey(applicantRow.beasiswa);
  const targetPeriode = normalizePeriode(applicantRow.periode);
  const targetSem = (asString(applicantRow.semester_periode) || 'Tahunan') as SemesterPeriode;

  const match = (candidates ?? []).find((row: DbRow) => {
    const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
    return (
      canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
      normalizePeriode(row.periode) === targetPeriode &&
      rowSem === targetSem
    );
  });
  return (match as DbRow | undefined) ?? null;
}

async function findMatchingUnlinkedApplicant(
  client: SupabaseClient,
  nim: string,
  beasiswa: string,
  periode: string,
  semesterPeriode: SemesterPeriode,
): Promise<{ id: string; status: ApplicantStatus } | null> {
  const { data: candidates, error: applicantErr } = await client
    .from('scholarship_applicants')
    .select('id, beasiswa, periode, semester_periode, status')
    .ilike('nim', escapeLike(nim));

  if (applicantErr) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa pengajuan asal: ${applicantErr.message}`,
      500,
    );
  }

  const targetBeasiswa = canonicalBeasiswaKey(beasiswa);
  const targetPeriode = normalizePeriode(periode);
  const applicant = (candidates ?? []).find((row: DbRow) => {
    const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
    return (
      canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
      normalizePeriode(row.periode) === targetPeriode &&
      rowSem === semesterPeriode
    );
  });
  if (!applicant) return null;

  const row = applicant as DbRow;
  const applicantId = asString(row.id);
  const { data: linked, error: linkedErr } = await client
    .from('scholarship_recipients')
    .select('id')
    .eq('applicant_id', applicantId)
    .maybeSingle();

  if (linkedErr) {
    throw new ScholarshipServiceError(
      `Gagal memeriksa tautan penerima: ${linkedErr.message}`,
      500,
    );
  }

  if (linked) return null;
  return { id: applicantId, status: asString(row.status) as ApplicantStatus };
}

export async function listScholarshipApplicants(
  periode?: string,
  client: SupabaseClient = supabase,
  semesterPeriode?: string,
  nim?: string,
): Promise<ScholarshipApplicant[]> {
  let query = client
    .from('scholarship_applicants')
    .select('*')
    .order('updated_at', { ascending: false });

  if (periode) query = query.eq('periode', normalizePeriode(periode));
  const semFilter = parseFilterSemesterPeriode(semesterPeriode);
  if (semFilter) query = query.eq('semester_periode', semFilter);
  const nimFilter = normalizeNim(nim);
  if (nimFilter) query = query.ilike('nim', escapeLike(nimFilter));

  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat calon penerima: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapApplicant(row));
}

export async function saveScholarshipApplicant(
  input: ApplicantInput | Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const raw = input as Record<string, unknown>;
  if (raw.id) {
    return updateScholarshipApplicant(asString(raw.id), raw, client);
  }

  const payload = applicantPayload(input);
  validateCommon(payload);

  const allowNameChange = readBooleanFlag(raw, ['allowNameChange', 'allow_name_change']);
  const allowSameSemester = readBooleanFlag(raw, ['allowSameSemester', 'allow_same_semester']);

  await assertNoDuplicateApplicantBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );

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

  const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
    nim: payload.nim,
    nama: payload.nama,
    semester: payload.semester,
    periode: payload.periode,
    semesterPeriode: payload.semester_periode,
    allowNameChange,
    allowSameSemester,
  });
  payload.nama = canonicalNama;

  const { data, error } = await client
    .from('scholarship_applicants')
    .insert(payload)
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
  const validId = assertUuid(id, 'ID calon penerima');

  const { data: currentRow, error: currentErr } = await client
    .from('scholarship_applicants')
    .select('*')
    .eq('id', validId)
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

  const existing = currentRow as DbRow;
  const existingStatus = asString(existing.status) as ApplicantStatus;

  const linkedRecipient = await findLinkedOrMatchingRecipientForApplicant(client, existing);
  if (linkedRecipient) {
    const linkedStatus = asString(linkedRecipient.status);
    if (linkedStatus === 'Selesai' || linkedStatus === 'Diberhentikan') {
      throw new ScholarshipServiceError(
        `Data calon penerima sudah terkunci karena penerima berstatus ${linkedStatus} di Data Penerima.`,
        409,
      );
    }
  }

  if (existingStatus === 'Tidak Lulus') {
    throw new ScholarshipServiceError(
      'Pengajuan berstatus Tidak Lulus sudah terkunci sebagai riwayat. Gunakan fitur Daftar Ulang untuk pengajuan baru.',
      400,
    );
  }

  const raw = changes as Record<string, unknown>;
  const existingFakultas = asString(existing.fakultas).trim();
  const existingProdi = asString(existing.prodi).trim();
  const existingBeasiswa = normalizeBeasiswa(existing.beasiswa);
  const existingPeriode = normalizePeriode(existing.periode);
  const existingSem = (asString(existing.semester_periode) || 'Tahunan') as SemesterPeriode;

  const wantsBeasiswaChange =
    raw.mendaftarBeasiswa !== undefined || raw.beasiswa !== undefined;
  const wantsSemChange =
    raw.semesterPeriode !== undefined || raw.semester_periode !== undefined;

  const nextStatusInput =
    raw.status !== undefined
      ? (asString(raw.status).trim() as ApplicantStatus)
      : existingStatus;
  if (!VALID_APPLICANT_STATUSES.has(nextStatusInput)) {
    throw new ScholarshipServiceError(
      `Status calon penerima "${nextStatusInput}" tidak valid.`,
      400,
    );
  }

  if (existingStatus === 'Penerima') {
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
      wantsBeasiswaChange &&
      canonicalBeasiswaKey(raw.mendaftarBeasiswa ?? raw.beasiswa) !== canonicalBeasiswaKey(existingBeasiswa)
    ) {
      throw new ScholarshipServiceError(
        'Program beasiswa tidak dapat diubah selama masa berlaku beasiswa.',
        400,
      );
    }
    if (raw.periode !== undefined && normalizePeriode(raw.periode) !== existingPeriode) {
      throw new ScholarshipServiceError(
        'Periode penerimaan tidak dapat diubah selama masa berlaku beasiswa.',
        400,
      );
    }
    if (wantsSemChange) {
      const rawSemCleaned = asString(raw.semesterPeriode ?? raw.semester_periode)
        .trim()
        .toLowerCase();
      if (
        !rawSemCleaned ||
        resolveSemesterPeriode(existingBeasiswa, rawSemCleaned) !== existingSem
      ) {
        throw new ScholarshipServiceError(
          'Semester periode tidak dapat diubah selama masa berlaku beasiswa.',
          400,
        );
      }
    }
    if (
      nextStatusInput !== 'Penerima' &&
      raw.nim !== undefined &&
      normalizeNim(raw.nim).toLowerCase() !== normalizeNim(existing.nim).toLowerCase()
    ) {
      throw new ScholarshipServiceError(
        'NIM tidak dapat diubah bersamaan dengan perubahan status penerima aktif.',
        400,
      );
    }
  }

  const payload: Record<string, unknown> = {};
  if (raw.nim !== undefined) payload.nim = normalizeNim(raw.nim);
  if (raw.nama !== undefined) payload.nama = normalizeNama(raw.nama);
  if (raw.semester !== undefined) payload.semester = parseSemester(raw.semester);
  if (raw.fakultas !== undefined) payload.fakultas = asString(raw.fakultas).trim();
  if (raw.prodi !== undefined) payload.prodi = asString(raw.prodi).trim();
  if (wantsBeasiswaChange && existingStatus !== 'Penerima') {
    payload.beasiswa = normalizeBeasiswa(raw.mendaftarBeasiswa ?? raw.beasiswa);
  }
  if (raw.status !== undefined) payload.status = nextStatusInput;
  if (raw.periode !== undefined && existingStatus !== 'Penerima') {
    payload.periode = normalizePeriode(raw.periode);
  }

  const nextBeasiswa = normalizeBeasiswa(payload.beasiswa ?? existing.beasiswa);
  if (existingStatus !== 'Penerima' && (wantsBeasiswaChange || wantsSemChange)) {
    const rawSem = wantsSemChange
      ? raw.semesterPeriode ?? raw.semester_periode
      : existing.semester_periode;
    payload.semester_periode = resolveSemesterPeriode(nextBeasiswa, rawSem);
  }

  const nextNim = normalizeNim(payload.nim ?? existing.nim);
  const nextNama = normalizeNama(payload.nama ?? existing.nama);
  const nextSemester = parseSemester(payload.semester ?? existing.semester);
  const nextFakultas = asString(payload.fakultas ?? existing.fakultas).trim();
  const nextProdi = asString(payload.prodi ?? existing.prodi).trim();
  const nextPeriode = normalizePeriode(payload.periode ?? existing.periode);
  const nextSem = (payload.semester_periode ?? existing.semester_periode ?? 'Tahunan') as SemesterPeriode;

  if (!nextNim || !nextNama || !nextFakultas || !nextProdi || !nextBeasiswa || !nextPeriode) {
    throw new ScholarshipServiceError(
      'NIM, nama, fakultas, program studi, program beasiswa, dan periode wajib diisi.',
      400,
    );
  }

  const excludeRecipientId = linkedRecipient ? asString(linkedRecipient.id) : undefined;

  const identityChanged =
    nextNim.toLowerCase() !== normalizeNim(existing.nim).toLowerCase() ||
    canonicalBeasiswaKey(nextBeasiswa) !== canonicalBeasiswaKey(existingBeasiswa) ||
    nextPeriode !== existingPeriode ||
    nextSem !== existingSem;

  if (identityChanged) {
    await assertNoDuplicateApplicantBatch(
      client,
      nextNim,
      nextBeasiswa,
      nextPeriode,
      nextSem,
      validId,
    );
    await assertNoDuplicateRecipientBatch(
      client,
      nextNim,
      nextBeasiswa,
      nextPeriode,
      nextSem,
      excludeRecipientId,
    );
  } else if (nextStatusInput === 'Penerima' && existingStatus !== 'Penerima') {
    await assertNoDuplicateRecipientBatch(
      client,
      nextNim,
      nextBeasiswa,
      nextPeriode,
      nextSem,
      excludeRecipientId,
    );
  }

  if (nextStatusInput === 'Penerima') {
    await assertNoActiveRecipientConflict(client, nextNim, nextPeriode, excludeRecipientId);
  }

  const nimChanged = nextNim.toLowerCase() !== normalizeNim(existing.nim).toLowerCase();
  const namaChanged = normalizeNameKey(nextNama) !== normalizeNameKey(existing.nama);
  const semesterValueChanged =
    nextSemester !== asNumber(existing.semester) ||
    nextPeriode !== existingPeriode ||
    nextSem !== existingSem;

  if (nimChanged || namaChanged || semesterValueChanged) {
    const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
      nim: nextNim,
      nama: nextNama,
      semester: nextSemester,
      periode: nextPeriode,
      semesterPeriode: nextSem,
      allowNameChange: readBooleanFlag(raw, ['allowNameChange', 'allow_name_change']) || !namaChanged,
      allowSameSemester:
        readBooleanFlag(raw, ['allowSameSemester', 'allow_same_semester']) || !semesterValueChanged,
      excludeApplicantId: validId,
      excludeRecipientId,
    });
    if (raw.nama !== undefined) payload.nama = canonicalNama;
  }

  const { data, error } = await client
    .from('scholarship_applicants')
    .update(payload)
    .eq('id', validId)
    .select('*')
    .maybeSingle();

  if (error) handlePgError(error, 'Gagal memperbarui calon penerima');
  if (!data) {
    throw new ScholarshipServiceError('Data calon penerima tidak ditemukan.', 404);
  }

  const updatedRow = data as DbRow;
  if (nextStatusInput === 'Penerima') {
    await ensureRecipientSyncedFromApplicant(client, updatedRow);
  }

  return mapApplicant(updatedRow);
}

async function ensureRecipientSyncedFromApplicant(
  client: SupabaseClient,
  applicantRow: DbRow,
): Promise<void> {
  const applicantId = asString(applicantRow.id);
  const nim = normalizeNim(applicantRow.nim);
  const nama = normalizeNama(applicantRow.nama);
  const semester = asNumber(applicantRow.semester, 1);
  const fakultas = asString(applicantRow.fakultas).trim();
  const prodi = asString(applicantRow.prodi).trim();
  const beasiswa = normalizeBeasiswa(applicantRow.beasiswa);
  const periode = normalizePeriode(applicantRow.periode);
  const semesterPeriode = (asString(applicantRow.semester_periode) || 'Tahunan') as SemesterPeriode;

  const { data: byApplicant, error: byAppErr } = await client
    .from('scholarship_recipients')
    .select('*')
    .eq('applicant_id', applicantId)
    .maybeSingle();
  if (byAppErr) {
    throw new ScholarshipServiceError(
      `Gagal memastikan sinkronisasi penerima: ${byAppErr.message}`,
      500,
    );
  }

  if (byApplicant) {
    const rec = byApplicant as DbRow;
    if (asString(rec.semester_periode) !== semesterPeriode) {
      await client
        .from('scholarship_recipients')
        .update({ semester_periode: semesterPeriode })
        .eq('id', asString(rec.id));
    }
    return;
  }

  const { data: candidates } = await client
    .from('scholarship_recipients')
    .select('*')
    .ilike('nim', escapeLike(nim));

  const targetBeasiswa = canonicalBeasiswaKey(beasiswa);
  const existingMatch = (candidates ?? []).find((row: DbRow) => {
    const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
    return (
      canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
      normalizePeriode(row.periode) === periode &&
      (rowSem === semesterPeriode || row.applicant_id == null)
    );
  });

  if (existingMatch) {
    const recId = asString((existingMatch as DbRow).id);
    await client
      .from('scholarship_recipients')
      .update({
        applicant_id: applicantId,
        nama,
        semester,
        fakultas,
        prodi,
        semester_periode: semesterPeriode,
      })
      .eq('id', recId);
    return;
  }

  const { error: insertErr } = await client.from('scholarship_recipients').insert({
    applicant_id: applicantId,
    nim,
    nama,
    semester,
    fakultas,
    prodi,
    beasiswa,
    status: 'Penerima',
    periode,
    semester_periode: semesterPeriode,
  });
  if (insertErr) {
    handlePgError(insertErr, 'Gagal menyinkronkan calon ke Data Penerima');
  }
}

export async function deleteScholarshipApplicant(
  id: string,
  client: SupabaseClient = supabase,
): Promise<void> {
  const validId = assertUuid(id, 'ID calon penerima');
  const { data, error } = await client
    .from('scholarship_applicants')
    .delete()
    .eq('id', validId)
    .select('id')
    .maybeSingle();
  if (error) handlePgError(error, 'Gagal menghapus calon penerima');
  if (!data) {
    throw new ScholarshipServiceError('Data calon penerima tidak ditemukan.', 404);
  }
}

export async function listScholarshipRecipients(
  periode?: string,
  client: SupabaseClient = supabase,
  semesterPeriode?: string,
  nim?: string,
): Promise<ScholarshipRecipient[]> {
  let query = client
    .from('scholarship_recipients')
    .select('*')
    .order('updated_at', { ascending: false });

  if (periode) query = query.eq('periode', normalizePeriode(periode));
  const semFilter = parseFilterSemesterPeriode(semesterPeriode);
  if (semFilter) query = query.eq('semester_periode', semFilter);
  const nimFilter = normalizeNim(nim);
  if (nimFilter) query = query.ilike('nim', escapeLike(nimFilter));

  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat penerima beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapRecipient(row));
}

async function promoteMatchedApplicantToRecipient(
  client: SupabaseClient,
  applicantId: string,
  payload: {
    nim: string;
    nama: string;
    semester: number;
    fakultas: string;
    prodi: string;
    beasiswa: string;
    status: RecipientStatus;
    periode: string;
    semester_periode: SemesterPeriode;
  },
): Promise<ScholarshipRecipient> {
  await updateScholarshipApplicant(
    applicantId,
    {
      nim: payload.nim,
      nama: payload.nama,
      semester: payload.semester,
      fakultas: payload.fakultas,
      prodi: payload.prodi,
      mendaftarBeasiswa: payload.beasiswa,
      periode: payload.periode,
      semesterPeriode: payload.semester_periode,
      status: 'Penerima',
      allowNameChange: true,
      allowSameSemester: true,
    },
    client,
  );

  const { data: syncedRow, error: syncedErr } = await client
    .from('scholarship_recipients')
    .select('*')
    .eq('applicant_id', applicantId)
    .maybeSingle();

  if (syncedErr) {
    throw new ScholarshipServiceError(
      `Gagal membaca penerima hasil sinkronisasi: ${syncedErr.message}`,
      500,
    );
  }
  if (!syncedRow) {
    throw new ScholarshipServiceError(
      'Sinkronisasi calon penerima ke Data Penerima gagal. Periksa trigger sync_applicant_to_recipient.',
      500,
    );
  }

  if (payload.status !== 'Penerima') {
    return updateScholarshipRecipient(
      asString((syncedRow as DbRow).id),
      { status: payload.status },
      client,
    );
  }

  return mapRecipient(syncedRow as DbRow);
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

  const allowNameChange = readBooleanFlag(raw, ['allowNameChange', 'allow_name_change']);
  const allowSameSemester = readBooleanFlag(raw, ['allowSameSemester', 'allow_same_semester']);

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

  let matchedApplicantIdToPromote: string | null = null;
  let excludeApplicantId: string | undefined;

  if (payload.applicant_id) {
    const { data: applicantRow, error: applicantErr } = await client
      .from('scholarship_applicants')
      .select('id, nim, beasiswa, periode, semester_periode, status')
      .eq('id', payload.applicant_id)
      .maybeSingle();

    if (applicantErr) {
      throw new ScholarshipServiceError(
        `Gagal memeriksa pengajuan asal: ${applicantErr.message}`,
        500,
      );
    }
    if (!applicantRow) {
      throw new ScholarshipServiceError('Data pengajuan asal (applicant_id) tidak ditemukan.', 400);
    }

    const app = applicantRow as DbRow;
    const isMatch =
      normalizeNim(app.nim).toLowerCase() === payload.nim.toLowerCase() &&
      canonicalBeasiswaKey(app.beasiswa) === canonicalBeasiswaKey(payload.beasiswa) &&
      normalizePeriode(app.periode) === payload.periode &&
      ((asString(app.semester_periode) || 'Tahunan') as SemesterPeriode) ===
        payload.semester_periode;

    if (!isMatch) {
      throw new ScholarshipServiceError(
        'Data penerima tidak sesuai dengan pengajuan asal (NIM, beasiswa, periode, atau semester periode berbeda).',
        400,
      );
    }

    const { data: linked, error: linkedErr } = await client
      .from('scholarship_recipients')
      .select('id')
      .eq('applicant_id', payload.applicant_id)
      .maybeSingle();
    if (linkedErr) {
      throw new ScholarshipServiceError(
        `Gagal memeriksa tautan pengajuan asal: ${linkedErr.message}`,
        500,
      );
    }
    if (linked) {
      throw new ScholarshipServiceError(
        'Pengajuan ini sudah tercatat sebagai data penerima beasiswa.',
        409,
      );
    }

    const appStatus = asString(app.status) as ApplicantStatus;
    if (appStatus === 'Tidak Lulus') {
      throw new ScholarshipServiceError(
        'Pengajuan asal berstatus Tidak Lulus dan tidak dapat langsung dijadikan penerima.',
        409,
      );
    }
    excludeApplicantId = payload.applicant_id;
    if (appStatus === 'Calon Penerima') {
      matchedApplicantIdToPromote = payload.applicant_id;
    }
  } else {
    const matched = await findMatchingUnlinkedApplicant(
      client,
      payload.nim,
      payload.beasiswa,
      payload.periode,
      payload.semester_periode,
    );
    if (matched) {
      if (matched.status === 'Tidak Lulus') {
        throw new ScholarshipServiceError(
          'Mahasiswa memiliki pengajuan berstatus Tidak Lulus untuk program dan periode ini. Gunakan fitur Daftar Ulang terlebih dahulu.',
          409,
        );
      }
      excludeApplicantId = matched.id;
      if (matched.status === 'Calon Penerima') {
        matchedApplicantIdToPromote = matched.id;
      } else {
        payload.applicant_id = matched.id;
      }
    }
  }

  const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
    nim: payload.nim,
    nama: payload.nama,
    semester: payload.semester,
    periode: payload.periode,
    semesterPeriode: payload.semester_periode,
    allowNameChange,
    allowSameSemester,
    excludeApplicantId,
  });
  payload.nama = canonicalNama;

  if (matchedApplicantIdToPromote) {
    return promoteMatchedApplicantToRecipient(client, matchedApplicantIdToPromote, payload);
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
  const validId = assertUuid(id, 'ID penerima');

  const { data: existingData, error: existingErr } = await client
    .from('scholarship_recipients')
    .select('*')
    .eq('id', validId)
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
  const existingBeasiswa = normalizeBeasiswa(existing.beasiswa);
  const existingPeriode = normalizePeriode(existing.periode);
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
    canonicalBeasiswaKey(raw.beasiswa ?? raw.mendaftarBeasiswa) !== canonicalBeasiswaKey(existingBeasiswa)
  ) {
    throw new ScholarshipServiceError(
      'Program beasiswa tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (raw.periode !== undefined && normalizePeriode(raw.periode) !== existingPeriode) {
    throw new ScholarshipServiceError(
      'Periode penerimaan tidak dapat diubah selama masa berlaku beasiswa.',
      400,
    );
  }
  if (raw.semesterPeriode !== undefined || raw.semester_periode !== undefined) {
    const rawSemCleaned = asString(raw.semesterPeriode ?? raw.semester_periode)
      .trim()
      .toLowerCase();
    if (
      !rawSemCleaned ||
      resolveSemesterPeriode(existingBeasiswa, rawSemCleaned) !== existingSem
    ) {
      throw new ScholarshipServiceError(
        'Semester periode tidak dapat diubah selama masa berlaku beasiswa.',
        400,
      );
    }
  }

  const payload: Record<string, unknown> = {};
  if (raw.nim !== undefined) payload.nim = normalizeNim(raw.nim);
  if (raw.nama !== undefined) payload.nama = normalizeNama(raw.nama);
  if (raw.semester !== undefined) payload.semester = parseSemester(raw.semester);
  if (raw.status !== undefined) {
    const nextStatus = asString(raw.status).trim() as RecipientStatus;
    if (!VALID_RECIPIENT_STATUSES.has(nextStatus)) {
      throw new ScholarshipServiceError(`Status penerima "${nextStatus}" tidak valid.`, 400);
    }
    payload.status = nextStatus;
  }

  const nextNim = normalizeNim(payload.nim ?? existing.nim);
  const nextNama = normalizeNama(payload.nama ?? existing.nama);
  const nextSemester = parseSemester(payload.semester ?? existing.semester);
  const nextStatus = (payload.status ?? existingStatus) as RecipientStatus;

  if (!nextNim || !nextNama) {
    throw new ScholarshipServiceError('NIM dan nama mahasiswa wajib diisi.', 400);
  }

  const nimChanged = nextNim.toLowerCase() !== normalizeNim(existing.nim).toLowerCase();
  const namaChanged = normalizeNameKey(nextNama) !== normalizeNameKey(existing.nama);
  const semesterValueChanged = nextSemester !== asNumber(existing.semester);

  if (nimChanged) {
    await assertNoDuplicateRecipientBatch(
      client,
      nextNim,
      existingBeasiswa,
      existingPeriode,
      existingSem,
      validId,
    );
  }

  if (nextStatus === 'Penerima') {
    await assertNoActiveRecipientConflict(client, nextNim, existingPeriode, validId);
  }

  if (nimChanged || namaChanged || semesterValueChanged) {
    const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
      nim: nextNim,
      nama: nextNama,
      semester: nextSemester,
      periode: existingPeriode,
      semesterPeriode: existingSem,
      allowNameChange: readBooleanFlag(raw, ['allowNameChange', 'allow_name_change']) || !namaChanged,
      allowSameSemester:
        readBooleanFlag(raw, ['allowSameSemester', 'allow_same_semester']) || !semesterValueChanged,
      excludeRecipientId: validId,
    });
    if (raw.nama !== undefined) payload.nama = canonicalNama;
  }

  const { data, error } = await client
    .from('scholarship_recipients')
    .update(payload)
    .eq('id', validId)
    .eq('status', 'Penerima')
    .select('*')
    .maybeSingle();

  if (error) handlePgError(error, 'Gagal memperbarui penerima beasiswa');
  if (!data) {
    throw new ScholarshipServiceError(
      'Data penerima sudah berubah status atau terkunci oleh proses lain. Muat ulang halaman lalu coba lagi.',
      409,
    );
  }

  // Jika penerima masih aktif & terkait dengan baris calon (NIM tidak diubah),
  // selaraskan nama/semester pada baris calon asal tanpa mengubah status 'Penerima'.
  const updatedRec = data as DbRow;
  if (
    updatedRec.applicant_id != null &&
    nextStatus === 'Penerima' &&
    !nimChanged &&
    (namaChanged || semesterValueChanged)
  ) {
    await client
      .from('scholarship_applicants')
      .update({
        nama: asString(updatedRec.nama),
        semester: asNumber(updatedRec.semester, nextSemester),
      })
      .eq('id', asString(updatedRec.applicant_id))
      .eq('status', 'Penerima');
  }

  return mapRecipient(updatedRec);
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

  const cleanIds = Array.from(new Set(ids.map((item) => assertUuid(item, 'ID penerima'))));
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

  const foundMap = new Map<string, string>();
  for (const row of existingRows ?? []) {
    const r = row as DbRow;
    foundMap.set(asString(r.id), asString(r.status));
  }

  const eligibleIds = cleanIds.filter((itemId) => foundMap.get(itemId) === 'Penerima');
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
    handlePgError(updateErr, 'Gagal memperbarui status penerima massal');
  }

 const updated: ScholarshipRecipient[] = ((updatedRows ?? []) as DbRow[]).map((row) =>
  mapRecipient(row),
);
const updatedIdSet = new Set<string>(
  updated.map((item: ScholarshipRecipient) => item.id),
);
  const skippedIds = cleanIds.filter((itemId) => !updatedIdSet.has(itemId));

  return {
    updatedCount: updated.length,
    skippedCount: skippedIds.length,
    updated,
    skippedIds,
  };
}

async function cleanupPromotedApplicantsForRecipients(
  client: SupabaseClient,
  deletedRecipients: DbRow[],
): Promise<void> {
  if (deletedRecipients.length === 0) return;

  const linkedAppIds = Array.from(
    new Set(
      deletedRecipients
        .map((r) => (r.applicant_id == null ? '' : asString(r.applicant_id)))
        .filter((id) => UUID_REGEX.test(id)),
    ),
  );

  if (linkedAppIds.length > 0) {
    await client
      .from('scholarship_applicants')
      .delete()
      .in('id', linkedAppIds)
      .eq('status', 'Penerima');
  }

  const unlinkedRecipients = deletedRecipients.filter((r) => r.applicant_id == null);
  for (const r of unlinkedRecipients) {
    const nim = normalizeNim(r.nim);
    if (!nim) continue;
    const { data: candidates } = await client
      .from('scholarship_applicants')
      .select('id, beasiswa, periode, semester_periode, status')
      .ilike('nim', escapeLike(nim))
      .eq('status', 'Penerima');

    const targetBeasiswa = canonicalBeasiswaKey(r.beasiswa);
    const targetPeriode = normalizePeriode(r.periode);
    const targetSem = (asString(r.semester_periode) || 'Tahunan') as SemesterPeriode;

    const matchIds = (candidates ?? [])
      .filter((row: DbRow) => {
        const rowSem = (asString(row.semester_periode) || 'Tahunan') as SemesterPeriode;
        return (
          canonicalBeasiswaKey(row.beasiswa) === targetBeasiswa &&
          normalizePeriode(row.periode) === targetPeriode &&
          rowSem === targetSem
        );
      })
      .map((row: DbRow) => asString(row.id));

    if (matchIds.length > 0) {
      await client
        .from('scholarship_applicants')
        .delete()
        .in('id', matchIds)
        .eq('status', 'Penerima');
    }
  }
}

export async function bulkDeleteScholarshipRecipients(
  ids: unknown,
  client: SupabaseClient = supabase,
): Promise<BulkDeleteResult> {
  if (!Array.isArray(ids)) {
    throw new ScholarshipServiceError('Daftar ID penerima tidak valid.', 400);
  }

  const cleanIds = Array.from(new Set(ids.map((item) => assertUuid(item, 'ID penerima'))));
  if (cleanIds.length === 0) {
    throw new ScholarshipServiceError(
      'Pilih minimal satu mahasiswa penerima untuk dihapus.',
      400,
    );
  }

  const { data: deletedRows, error } = await client
    .from('scholarship_recipients')
    .delete()
    .in('id', cleanIds)
    .select('id, applicant_id, nim, beasiswa, periode, semester_periode');

  if (error) {
    handlePgError(error, 'Gagal menghapus data penerima massal');
  }

  const rows = (deletedRows ?? []) as DbRow[];
  await cleanupPromotedApplicantsForRecipients(client, rows);

  const deletedIds = rows.map((row: DbRow) => asString(row.id));
  return {
    deletedCount: deletedIds.length,
    deletedIds,
  };
}

export async function deleteScholarshipRecipient(
  id: string,
  client: SupabaseClient = supabase,
): Promise<void> {
  const validId = assertUuid(id, 'ID penerima');
  const { data, error } = await client
    .from('scholarship_recipients')
    .delete()
    .eq('id', validId)
    .select('id, applicant_id, nim, beasiswa, periode, semester_periode')
    .maybeSingle();
  if (error) handlePgError(error, 'Gagal menghapus penerima beasiswa');
  if (!data) {
    throw new ScholarshipServiceError('Data penerima beasiswa tidak ditemukan.', 404);
  }
  await cleanupPromotedApplicantsForRecipients(client, [data as DbRow]);
}

export async function listScholarshipHistory(
  nim?: string,
  client: SupabaseClient = supabase,
): Promise<ScholarshipHistoryItem[]> {
  let query = client
    .from('scholarship_history')
    .select('*')
    .order('archived_at', { ascending: false });

  const nimFilter = normalizeNim(nim);
  if (nimFilter) query = query.ilike('nim', escapeLike(nimFilter));

  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat riwayat beasiswa: ${error.message}`);
  return (data ?? []).map((row: DbRow) => mapHistory(row));
}

export async function archiveScholarshipHistory(
  input: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<void> {
  const { data: authData } = await client.auth.getUser();
  const beasiswa = normalizeBeasiswa(input.beasiswa ?? input.mendaftarBeasiswa);
  const sumber = asString(input.sumber).trim() as ScholarshipHistorySource;
  const status = asString(input.status).trim();

  if (!VALID_HISTORY_SOURCES.has(sumber)) {
    throw new ScholarshipServiceError(
      'Sumber arsip hanya mendukung "Penerima" atau "Calon Penerima".',
      400,
    );
  }
  if (!VALID_HISTORY_STATUS_BY_SOURCE[sumber].has(status)) {
    throw new ScholarshipServiceError(
      `Status arsip "${status}" tidak valid untuk sumber "${sumber}".`,
      400,
    );
  }

  const payload = {
    source_id: normalizeOptionalUuid(input.sourceId ?? input.source_id, 'source_id'),
    nim: normalizeNim(input.nim),
    nama: normalizeNama(input.nama),
    semester:
      input.semester === undefined ||
      input.semester === null ||
      asString(input.semester).trim() === ''
        ? null
        : parseSemester(input.semester),
    fakultas: asString(input.fakultas).trim(),
    prodi: asString(input.prodi).trim(),
    beasiswa,
    status,
    periode: normalizePeriode(input.periode),
    semester_periode: resolveSemesterPeriode(
      beasiswa,
      input.semesterPeriode ?? input.semester_periode,
    ),
    sumber,
    archived_by: authData.user?.id ?? null,
  };

  if (!payload.nim || !payload.nama || !payload.beasiswa || !payload.periode) {
    throw new ScholarshipServiceError('Data arsip beasiswa tidak lengkap.', 400);
  }

  const { error } = await client.from('scholarship_history').insert(payload);
  if (error) handlePgError(error, 'Gagal mengarsipkan riwayat beasiswa');
}

function resolveReapplySemester(
  existing: DbRow,
  nextApplication: Record<string, unknown>,
  nextPeriode: string,
  nextBeasiswa: string,
): number {
  const rawSemInput = nextApplication.semester;
  if (
    rawSemInput !== undefined &&
    rawSemInput !== null &&
    asString(rawSemInput).trim() !== ''
  ) {
    return parseSemester(rawSemInput);
  }

  const oldSemester = asNumber(existing.semester, 1);
  const oldPeriode = normalizePeriode(existing.periode);
  const oldSemPeriode = (asString(existing.semester_periode) || 'Tahunan') as SemesterPeriode;
  const nextSemPeriode = resolveSemesterPeriode(
    nextBeasiswa,
    nextApplication.semesterPeriode ?? nextApplication.semester_periode,
  );

  // Jika pindah ke batch lebih baru dan semester tidak diisi manual, naikkan otomatis +1
  if (
    compareBatchOrder(
      { periode: nextPeriode, semesterPeriode: nextSemPeriode },
      { periode: oldPeriode, semesterPeriode: oldSemPeriode },
    ) > 0 &&
    oldSemester < 20
  ) {
    return oldSemester + 1;
  }
  return oldSemester;
}

// OPSI A: baris lama 'Tidak Lulus' tetap dipertahankan di scholarship_applicants
export async function reapplyFromScholarshipApplicant(
  applicantId: string,
  nextApplication: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const validId = assertUuid(applicantId, 'ID calon penerima');
  const { data: sourceRow, error: sourceErr } = await client
    .from('scholarship_applicants')
    .select('*')
    .eq('id', validId)
    .maybeSingle();

  if (sourceErr) {
    throw new ScholarshipServiceError(
      `Gagal membaca pengajuan sebelumnya: ${sourceErr.message}`,
      500,
    );
  }
  if (!sourceRow) {
    throw new ScholarshipServiceError('Data calon penerima asal tidak ditemukan.', 404);
  }

  const existing = sourceRow as DbRow;
  if (asString(existing.status) !== 'Tidak Lulus') {
    throw new ScholarshipServiceError(
      'Daftar ulang hanya tersedia untuk pengajuan berstatus Tidak Lulus.',
      400,
    );
  }

  const targetBeasiswa = normalizeBeasiswa(
    pickNonEmpty(nextApplication.mendaftarBeasiswa ?? nextApplication.beasiswa, existing.beasiswa),
  );
  const targetPeriode = normalizePeriode(
    pickNonEmpty(nextApplication.periode, existing.periode),
  );

  const payload = applicantPayload({
    nim: existing.nim,
    nama: existing.nama,
    semester: resolveReapplySemester(existing, nextApplication, targetPeriode, targetBeasiswa),
    fakultas: pickNonEmpty(nextApplication.fakultas, existing.fakultas),
    prodi: pickNonEmpty(nextApplication.prodi, existing.prodi),
    mendaftarBeasiswa: targetBeasiswa,
    periode: targetPeriode,
    semesterPeriode: nextApplication.semesterPeriode ?? nextApplication.semester_periode,
    status: 'Calon Penerima',
  });
  validateCommon(payload);

  await assertNoDuplicateApplicantBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );
  await assertNoDuplicateRecipientBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );

  const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
    nim: payload.nim,
    nama: payload.nama,
    semester: payload.semester,
    periode: payload.periode,
    semesterPeriode: payload.semester_periode,
    allowNameChange: readBooleanFlag(nextApplication, ['allowNameChange', 'allow_name_change']),
    allowSameSemester: readBooleanFlag(nextApplication, [
      'allowSameSemester',
      'allow_same_semester',
    ]),
  });
  payload.nama = canonicalNama;

  const { data, error } = await client
    .from('scholarship_applicants')
    .insert(payload)
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal membuat pendaftaran ulang');
  return mapApplicant(data as DbRow);
}

// OPSI A: baris lama 'Selesai'/'Diberhentikan' tetap dipertahankan di scholarship_recipients
export async function reapplyFromScholarshipRecipient(
  recipientId: string,
  nextApplication: Record<string, unknown>,
  client: SupabaseClient = supabase,
): Promise<ScholarshipApplicant> {
  const validId = assertUuid(recipientId, 'ID penerima');
  const { data: sourceRow, error: sourceErr } = await client
    .from('scholarship_recipients')
    .select('*')
    .eq('id', validId)
    .maybeSingle();

  if (sourceErr) {
    throw new ScholarshipServiceError(
      `Gagal membaca data penerima sebelumnya: ${sourceErr.message}`,
      500,
    );
  }
  if (!sourceRow) {
    throw new ScholarshipServiceError('Data penerima asal tidak ditemukan.', 404);
  }

  const existing = sourceRow as DbRow;
  const existingStatus = asString(existing.status);
  if (existingStatus !== 'Selesai' && existingStatus !== 'Diberhentikan') {
    throw new ScholarshipServiceError(
      'Pendaftaran beasiswa baru hanya tersedia untuk penerima berstatus Selesai atau Diberhentikan.',
      400,
    );
  }

  const targetBeasiswa = normalizeBeasiswa(
    pickNonEmpty(nextApplication.mendaftarBeasiswa ?? nextApplication.beasiswa, existing.beasiswa),
  );
  const targetPeriode = normalizePeriode(
    pickNonEmpty(nextApplication.periode, existing.periode),
  );

  const payload = applicantPayload({
    nim: existing.nim,
    nama: existing.nama,
    semester: resolveReapplySemester(existing, nextApplication, targetPeriode, targetBeasiswa),
    fakultas: pickNonEmpty(nextApplication.fakultas, existing.fakultas),
    prodi: pickNonEmpty(nextApplication.prodi, existing.prodi),
    mendaftarBeasiswa: targetBeasiswa,
    periode: targetPeriode,
    semesterPeriode: nextApplication.semesterPeriode ?? nextApplication.semester_periode,
    status: 'Calon Penerima',
  });
  validateCommon(payload);

  await assertNoDuplicateApplicantBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );
  await assertNoDuplicateRecipientBatch(
    client,
    payload.nim,
    payload.beasiswa,
    payload.periode,
    payload.semester_periode,
  );

  const { canonicalNama } = await assertStudentIdentityAndSemester(client, {
    nim: payload.nim,
    nama: payload.nama,
    semester: payload.semester,
    periode: payload.periode,
    semesterPeriode: payload.semester_periode,
    allowNameChange: readBooleanFlag(nextApplication, ['allowNameChange', 'allow_name_change']),
    allowSameSemester: readBooleanFlag(nextApplication, [
      'allowSameSemester',
      'allow_same_semester',
    ]),
  });
  payload.nama = canonicalNama;

  const { data, error } = await client
    .from('scholarship_applicants')
    .insert(payload)
    .select('*')
    .single();
  if (error) handlePgError(error, 'Gagal mendaftarkan ulang penerima');
  return mapApplicant(data as DbRow);
}