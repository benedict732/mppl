import { Request, Response } from 'express';
import * as scholarshipService from '../services/scholarshipService';
import { createScopedSupabase } from '../config/supabase';
import { getParam, getQuery } from '../utils/params';

export async function getApplicants(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipApplicants(periode, client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
}

export async function upsertApplicant(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.saveScholarshipApplicant(req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function editApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.updateScholarshipApplicant(id, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function removeApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.deleteScholarshipApplicant(id, client);
    res.json({ message: 'Calon penerima berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
}

export async function reapplyApplicant(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.reapplyFromScholarshipApplicant(id, req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function getRecipients(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipRecipients(periode, client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
}

export async function upsertRecipient(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.saveScholarshipRecipient(req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function editRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.updateScholarshipRecipient(id, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function removeRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.deleteScholarshipRecipient(id, client);
    res.json({ message: 'Penerima beasiswa berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
}

export async function reapplyRecipient(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.reapplyFromScholarshipRecipient(id, req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function getHistory(req: Request, res: Response) {
  try {
    const nim = getQuery(req.query.nim);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await scholarshipService.listScholarshipHistory(nim, client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
}

export async function archiveHistory(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    await scholarshipService.archiveScholarshipHistory(req.body, client);
    res.status(201).json({ message: 'Riwayat beasiswa berhasil diarsipkan.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}