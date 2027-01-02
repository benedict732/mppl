import { Request, Response } from 'express';
import * as periodService from '../services/periodService';
import { createScopedSupabase } from '../config/supabase';
import { getParam } from '../utils/params';

type ModulPeriode = 'biro' | 'ormawa';

const parseModul = (raw: unknown): ModulPeriode | undefined => {
  if (raw === 'biro' || raw === 'ormawa') return raw;
  return undefined;
};

const resolveErrorStatus = (
  err: unknown,
  fallbackStatus: number,
  conflictCodes: string[] = []
): number => {
  const errObj = err as { code?: unknown; status?: unknown; message?: unknown } | null;
  const code = typeof errObj?.code === 'string' ? errObj.code : '';
  const message = typeof errObj?.message === 'string' ? errObj.message.toLowerCase() : '';
  const explicitStatus = typeof errObj?.status === 'number' ? errObj.status : null;

  if (code === '42501' || message.includes('akses ditolak')) {
    return 403;
  }
  if (explicitStatus !== null) {
    return explicitStatus;
  }
  if (conflictCodes.includes(code)) {
    return 409;
  }
  return fallbackStatus;
};

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error && err.message) return err.message;
  const msg = (err as { message?: unknown } | null)?.message;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
};

export async function getPeriods(req: Request, res: Response) {
  try {
    const modulParam = req.query.modul;
    let modul: ModulPeriode | undefined;

    if (modulParam !== undefined && modulParam !== '') {
      modul = parseModul(typeof modulParam === 'string' ? modulParam : '');
      if (!modul) {
        return res.status(400).json({ message: 'Parameter modul harus bernilai biro atau ormawa.' });
      }
    }

    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.listAcademicPeriods(client, modul);
    res.json(data);
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 500))
      .json({ message: getErrorMessage(err, 'Gagal memuat periode akademik.') });
  }
}

export async function getPeriodsWithUsage(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.listAcademicPeriodsWithUsage(client);
    res.json(data);
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 500))
      .json({ message: getErrorMessage(err, 'Gagal memuat ringkasan periode akademik.') });
  }
}

export async function addPeriod(req: Request, res: Response) {
  try {
    const { tahun, tersedia_biro, tersedia_ormawa } = req.body ?? {};
    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.createAcademicPeriod(tahun, client, {
      tersedia_biro: typeof tersedia_biro === 'boolean' ? tersedia_biro : true,
      tersedia_ormawa: typeof tersedia_ormawa === 'boolean' ? tersedia_ormawa : true,
    });
    res.status(201).json(data);
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 400, ['23505', '23514']))
      .json({ message: getErrorMessage(err, 'Gagal menambah periode akademik.') });
  }
}

export async function activatePeriod(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await periodService.setActiveAcademicPeriod(id, client);
    res.json({ message: 'Periode akademik aktif berhasil diperbarui.' });
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 400))
      .json({ message: getErrorMessage(err, 'Gagal mengaktifkan periode akademik.') });
  }
}

export async function activatePeriodByModule(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const modul = parseModul(req.body?.modul);
    if (!modul) {
      return res.status(400).json({ message: 'Field modul wajib bernilai biro atau ormawa.' });
    }

    const client = createScopedSupabase(req.headers.authorization);
    await periodService.setActiveAcademicPeriodByModule(id, modul, client);
    res.json({
      message: `Periode aktif modul ${modul === 'biro' ? 'Biro' : 'Ormawa'} berhasil diperbarui.`,
    });
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 400))
      .json({ message: getErrorMessage(err, 'Gagal mengaktifkan periode per modul.') });
  }
}

export async function updatePeriodSettings(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const allowedKeys = [
      'tersedia_biro',
      'tersedia_ormawa',
      'is_locked_biro',
      'is_locked_ormawa',
    ] as const;

    const patch: Partial<Record<(typeof allowedKeys)[number], boolean>> = {};
    for (const key of allowedKeys) {
      if (req.body?.[key] !== undefined) {
        if (typeof req.body[key] !== 'boolean') {
          return res.status(400).json({ message: `Field ${key} harus berupa boolean.` });
        }
        patch[key] = req.body[key];
      }
    }

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ message: 'Tidak ada pengaturan periode yang dikirim.' });
    }

    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.updateAcademicPeriodSettings(id, patch, client);
    res.json(data);
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 400, ['23514']))
      .json({ message: getErrorMessage(err, 'Gagal memperbarui pengaturan periode.') });
  }
}

export async function deletePeriod(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await periodService.deleteAcademicPeriod(id, client);
    res.json({ message: 'Periode akademik berhasil dihapus permanen.' });
  } catch (err: unknown) {
    res
      .status(resolveErrorStatus(err, 400, ['23503', '23514']))
      .json({ message: getErrorMessage(err, 'Gagal menghapus periode akademik.') });
  }
}