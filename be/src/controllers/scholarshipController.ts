import { Request, Response } from 'express';
import * as scholarshipService from '../services/scholarshipService';
import { createScopedSupabase } from '../config/supabase';
import { getParam, getQuery } from '../utils/params';

const getErrorStatus = (err: unknown, fallback = 400): number => {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const code = Number((err as { statusCode?: unknown }).statusCode);
    if (Number.isInteger(code) && code >= 400 && code < 600) return code;
  }
  return fallback;
};

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';

export async function lookupStudent(req: Request, res: Response) {
  try {
    const nim = getQuery(req.query.nim) ?? '';
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.lookupStudentByNim(nim, client);
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function getApplicants(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode);
    const semesterPeriode = getQuery(req.query.semesterPeriode ?? req.query.semester_periode);
    const nim = getQuery(req.query.nim);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipApplicants(
      periode,
      client,
      semesterPeriode,
      nim,
    );
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function upsertApplicant(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.saveScholarshipApplicant(req.body, client);
    res.status(201).json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function editApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.updateScholarshipApplicant(id, req.body, client);
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function removeApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.deleteScholarshipApplicant(id, client);
    res.json({ message: 'Calon penerima berhasil dihapus.' });
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function reapplyApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.reapplyFromScholarshipApplicant(id, req.body, client);
    res.status(201).json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function getRecipients(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode);
    const semesterPeriode = getQuery(req.query.semesterPeriode ?? req.query.semester_periode);
    const nim = getQuery(req.query.nim);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipRecipients(
      periode,
      client,
      semesterPeriode,
      nim,
    );
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function upsertRecipient(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.saveScholarshipRecipient(req.body, client);
    res.status(201).json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function editRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.updateScholarshipRecipient(id, req.body, client);
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function bulkEditRecipientStatus(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.bulkUpdateRecipientStatus(
      req.body?.ids,
      req.body?.status,
      client,
    );
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function bulkRemoveRecipients(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.bulkDeleteScholarshipRecipients(
      req.body?.ids,
      client,
    );
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function removeRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.deleteScholarshipRecipient(id, client);
    res.json({ message: 'Penerima beasiswa berhasil dihapus.' });
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function reapplyRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.reapplyFromScholarshipRecipient(id, req.body, client);
    res.status(201).json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}

export async function getHistory(req: Request, res: Response) {
  try {
    const nim = getQuery(req.query.nim);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipHistory(nim, client);
    res.json(data);
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 500)).json({ message: getErrorMessage(err) });
  }
}

export async function archiveHistory(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.archiveScholarshipHistory(req.body, client);
    res.status(201).json({ message: 'Riwayat beasiswa berhasil diarsipkan.' });
  } catch (err: unknown) {
    res.status(getErrorStatus(err, 400)).json({ message: getErrorMessage(err) });
  }
}