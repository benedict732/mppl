import { Request, Response } from 'express';
import * as documentService from '../services/documentService';
import { createScopedSupabase } from '../config/supabase';
import { getParam } from '../utils/params';

export async function getDocuments(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await documentService.listActivityDocuments(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat dokumen kegiatan.' });
  }
}

export async function getAgendas(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await documentService.listActivityAgendas(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat agenda kegiatan.' });
  }
}

export async function createDocument(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await documentService.createActivityDocument(req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal membuat dokumen kegiatan.' });
  }
}

export async function resubmitDocument(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await documentService.resubmitActivityDocument(id, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal mengirim ulang dokumen.' });
  }
}

export async function reviewDocument(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const { decision, note } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    await documentService.reviewActivityDocument(id, decision, note ?? '', client);
    res.json({ message: 'Pemeriksaan dokumen berhasil disimpan.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memeriksa dokumen.' });
  }
}

export async function reviewDocumentByLegacy(req: Request, res: Response) {
  try {
    const { doc, decision, note } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    await documentService.updateDocumentFromReview(doc, decision, note ?? '', client);
    res.json({ message: 'Pemeriksaan dokumen berhasil disimpan.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memeriksa dokumen.' });
  }
}

export async function submitReport(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const reportId = await documentService.submitActivityReport(req.body, client);
    res.status(201).json({ id: reportId, message: 'Laporan kegiatan berhasil dikirim.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal mengirim laporan kegiatan.' });
  }
}

export async function updateAgendaStatus(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const { status } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    await documentService.updateActivityAgendaStatus(id, status, client);
    res.json({ message: 'Status agenda berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui status agenda.' });
  }
}