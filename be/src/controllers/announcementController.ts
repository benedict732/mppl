import { Request, Response } from 'express';
import * as announcementService from '../services/announcementService';
import { createScopedSupabase } from '../config/supabase';
import { getParam } from '../utils/params';

export async function getPublicAnnouncements(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const items = await announcementService.listPublicAnnouncements(client);
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat pengumuman publik.' });
  }
}

export async function getPublicAnnouncementById(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const item = await announcementService.getPublicAnnouncement(id, client);
    if (!item) {
      res.status(404).json({ message: 'Pengumuman tidak ditemukan.' });
      return;
    }
    res.json(item);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat detail pengumuman.' });
  }
}

export async function getManagedAnnouncements(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const items = await announcementService.listManagedAnnouncements(client);
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat daftar kelola pengumuman.' });
  }
}

export async function createAnnouncementHandler(req: Request, res: Response) {
  try {
    const { input, gambarPath } = req.body;
    if (!input || !gambarPath) {
      res.status(400).json({ message: 'Data input dan gambarPath wajib dikirim.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    const created = await announcementService.createAnnouncement(input, { gambarPath }, client);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal membuat pengumuman.' });
  }
}

export async function updateAnnouncementHandler(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const updated = await announcementService.updateAnnouncement(id, req.body, client);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui pengumuman.' });
  }
}

export async function deleteAnnouncementHandler(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await announcementService.deleteAnnouncement(id, client);
    res.json({ message: 'Pengumuman berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal menghapus pengumuman.' });
  }
}