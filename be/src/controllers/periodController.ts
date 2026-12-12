import { Request, Response } from 'express';
import * as periodService from '../services/periodService';
import { createScopedSupabase } from '../config/supabase';

export async function getPeriods(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.listAcademicPeriods(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat periode akademik.' });
  }
}
