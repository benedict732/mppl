import { Request, Response } from 'express';
import * as settingsService from '../services/settingsService';
import { createScopedSupabase } from '../config/supabase';

export async function getRegistration(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await settingsService.getRegistrationSettings(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat pengaturan pendaftaran.' });
  }
}

export async function updateRegistration(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    await settingsService.updateRegistrationSettings(req.body, client);
    res.json({ message: 'Pengaturan pendaftaran berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui pengaturan pendaftaran.' });
  }
}