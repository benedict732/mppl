import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export type ModulPeriode = 'biro' | 'ormawa';

export interface AcademicPeriod {
  id: string;
  tahun: string;
  aktif: boolean;
  tersedia_biro: boolean;
  tersedia_ormawa: boolean;
  is_active_biro: boolean;
  is_active_ormawa: boolean;
  is_locked_biro: boolean;
  is_locked_ormawa: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicPeriodWithUsage extends AcademicPeriod {
  total_biro: number;
  total_ormawa: number;
  total_pengumuman: number;
  total_data: number;
  bisa_dihapus_permanen: boolean;
}

export interface CreateAcademicPeriodOptions {
  tersedia_biro?: boolean;
  tersedia_ormawa?: boolean;
}

export interface AcademicPeriodSettingsPatch {
  tersedia_biro?: boolean;
  tersedia_ormawa?: boolean;
  is_locked_biro?: boolean;
  is_locked_ormawa?: boolean;
}

interface SupabaseLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

class ServiceError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, options?: { code?: string; status?: number }) {
    super(message);
    this.name = 'ServiceError';
    if (options?.code !== undefined) this.code = options.code;
    if (options?.status !== undefined) this.status = options.status;
  }
}

const requirePeriodId = (periodId: string): string => {
  const cleaned = String(periodId || '').trim();
  if (!cleaned) {
    throw new ServiceError('ID periode akademik wajib diisi.', { status: 400 });
  }
  return cleaned;
};

const toServiceError = (error: SupabaseLikeError, fallbackMessage: string): ServiceError => {
  const code = typeof error.code === 'string' ? error.code : undefined;
  const rawMessage = typeof error.message === 'string' ? error.message.trim() : '';
  const lower = rawMessage.toLowerCase();

  if (code === '42501' || lower.includes('akses ditolak')) {
    return new ServiceError(
      rawMessage || 'Akses ditolak: hanya Super Admin yang dapat mengelola periode akademik.',
      { code: code ?? '42501', status: 403 }
    );
  }
  if (code === '23505') {
    return new ServiceError('Tahun akademik tersebut sudah ada di daftar periode.', {
      code,
      status: 409,
    });
  }
  if (code === '23503') {
    return new ServiceError(
      'Periode tidak dapat dihapus permanen karena masih digunakan oleh data lain. Nonaktifkan pada modul terkait atau kunci sebagai arsip.',
      { code, status: 409 }
    );
  }
  if (code === '23514') {
    if (
      lower.includes('chk_academic_periods_biro_active_available') ||
      lower.includes('chk_academic_periods_ormawa_active_available')
    ) {
      return new ServiceError(
        'Periode aktif tidak dapat disembunyikan dari modul. Pindahkan periode aktif ke tahun akademik lain terlebih dahulu.',
        { code, status: 409 }
      );
    }
    if (lower.includes('chk_academic_periods_tahun_format')) {
      return new ServiceError(
        'Rentang tahun akademik harus berurutan satu tahun dengan format YYYY/YYYY (contoh: 2026/2027).',
        { code, status: 400 }
      );
    }
    return new ServiceError(rawMessage || fallbackMessage, { code, status: 409 });
  }
  if (code === '22P02') {
    return new ServiceError('Format ID periode akademik tidak valid.', {
      code,
      status: 400,
    });
  }

  return new ServiceError(rawMessage || fallbackMessage, { code });
};

const ensureForbiddenOrNotFound = async (
  client: SupabaseClient,
  periodId: string,
  actionLabel: string
): Promise<never> => {
  const { data: existing, error: checkError } = await client
    .from('academic_periods')
    .select('id')
    .eq('id', periodId)
    .maybeSingle();

  if (checkError) {
    throw toServiceError(checkError, `Gagal memverifikasi keberadaan periode akademik.`);
  }
  if (existing) {
    throw new ServiceError(
      `Akses ditolak: hanya Super Admin yang dapat ${actionLabel} periode akademik.`,
      { code: '42501', status: 403 }
    );
  }
  throw new ServiceError('Periode akademik tidak ditemukan.', { status: 404 });
};

export async function listAcademicPeriods(
  client: SupabaseClient = supabase,
  modul?: ModulPeriode
): Promise<AcademicPeriod[]> {
  let query = client.from('academic_periods').select('*');

  if (modul === 'biro') {
    query = query.eq('tersedia_biro', true);
  } else if (modul === 'ormawa') {
    query = query.eq('tersedia_ormawa', true);
  }

  const { data, error } = await query.order('tahun', { ascending: false });
  if (error) throw toServiceError(error, 'Gagal memuat periode akademik.');
  return (data ?? []) as AcademicPeriod[];
}

export async function listAcademicPeriodsWithUsage(
  client: SupabaseClient = supabase
): Promise<AcademicPeriodWithUsage[]> {
  const { data, error } = await client.rpc('list_academic_periods_with_usage');
  if (error) throw toServiceError(error, 'Gagal memuat ringkasan pemakaian periode akademik.');

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    ...(row as unknown as AcademicPeriod),
    total_biro: Number(row.total_biro ?? 0),
    total_ormawa: Number(row.total_ormawa ?? 0),
    total_pengumuman: Number(row.total_pengumuman ?? 0),
    total_data: Number(row.total_data ?? 0),
    bisa_dihapus_permanen: Boolean(row.bisa_dihapus_permanen),
  }));
}

export async function createAcademicPeriod(
  tahun: string,
  client: SupabaseClient = supabase,
  options: CreateAcademicPeriodOptions = {}
): Promise<AcademicPeriod> {
  const cleaned = String(tahun || '').trim();
  const match = cleaned.match(/^(\d{4})\/(\d{4})$/);
  if (!match) {
    throw new ServiceError('Format tahun akademik harus YYYY/YYYY (contoh: 2026/2027).', {
      status: 400,
    });
  }

  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  if (endYear !== startYear + 1) {
    throw new ServiceError(
      'Rentang tahun akademik harus berurutan satu tahun (contoh: 2026/2027).',
      { status: 400 }
    );
  }

  const tersediaBiro = options.tersedia_biro ?? true;
  const tersediaOrmawa = options.tersedia_ormawa ?? true;
  if (!tersediaBiro && !tersediaOrmawa) {
    throw new ServiceError('Pilih minimal satu modul tujuan (Biro atau Ormawa).', {
      status: 400,
    });
  }

  const { data, error } = await client
    .from('academic_periods')
    .insert({
      tahun: cleaned,
      aktif: false,
      tersedia_biro: tersediaBiro,
      tersedia_ormawa: tersediaOrmawa,
      is_active_biro: false,
      is_active_ormawa: false,
      is_locked_biro: false,
      is_locked_ormawa: false,
    })
    .select('*')
    .single();

  if (error) throw toServiceError(error, 'Gagal menambah periode akademik.');
  return data as AcademicPeriod;
}

export async function setActiveAcademicPeriod(
  periodId: string,
  client: SupabaseClient = supabase
): Promise<void> {
  const id = requirePeriodId(periodId);
  const { error } = await client.rpc('set_active_academic_period', { p_period_id: id });
  if (error) throw toServiceError(error, 'Gagal mengaktifkan periode akademik.');
}

export async function setActiveAcademicPeriodByModule(
  periodId: string,
  modul: ModulPeriode,
  client: SupabaseClient = supabase
): Promise<void> {
  const id = requirePeriodId(periodId);
  if (modul !== 'biro' && modul !== 'ormawa') {
    throw new ServiceError('Modul wajib bernilai biro atau ormawa.', { status: 400 });
  }

  const { error } = await client.rpc('set_active_academic_period_by_module', {
    p_period_id: id,
    p_modul: modul,
  });
  if (error) throw toServiceError(error, 'Gagal mengaktifkan periode per modul.');
}

export async function updateAcademicPeriodSettings(
  periodId: string,
  patch: AcademicPeriodSettingsPatch,
  client: SupabaseClient = supabase
): Promise<AcademicPeriod> {
  const id = requirePeriodId(periodId);
  const payload: AcademicPeriodSettingsPatch = {};

  if (typeof patch.tersedia_biro === 'boolean') payload.tersedia_biro = patch.tersedia_biro;
  if (typeof patch.tersedia_ormawa === 'boolean') payload.tersedia_ormawa = patch.tersedia_ormawa;
  if (typeof patch.is_locked_biro === 'boolean') payload.is_locked_biro = patch.is_locked_biro;
  if (typeof patch.is_locked_ormawa === 'boolean') payload.is_locked_ormawa = patch.is_locked_ormawa;

  if (Object.keys(payload).length === 0) {
    throw new ServiceError('Tidak ada pengaturan periode yang dikirim.', { status: 400 });
  }

  const { data, error } = await client
    .from('academic_periods')
    .update(payload)
    .eq('id', id)
    .select('*');

  if (error) throw toServiceError(error, 'Gagal memperbarui pengaturan periode akademik.');

  const updated = data?.[0];
  if (!updated) {
    return ensureForbiddenOrNotFound(client, id, 'mengubah');
  }
  return updated as AcademicPeriod;
}

export async function deleteAcademicPeriod(
  periodId: string,
  client: SupabaseClient = supabase
): Promise<void> {
  const id = requirePeriodId(periodId);

  const { data, error } = await client
    .from('academic_periods')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) throw toServiceError(error, 'Gagal menghapus periode akademik.');

  if (!data || data.length === 0) {
    await ensureForbiddenOrNotFound(client, id, 'menghapus');
  }
}