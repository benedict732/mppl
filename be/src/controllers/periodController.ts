import { Request, Response } from 'express';
import * as periodService from '../services/periodService';
import { createScopedSupabase } from '../config/supabase';
import { getParam } from '../utils/params';

export async function getPeriods(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.listAcademicPeriods(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat periode akademik.' });
  }
}

export async function addPeriod(req: Request, res: Response) {
  try {
    const { tahun } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    const data = await periodService.createAcademicPeriod(tahun, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal menambah periode akademik.' });
  }
}

export async function activatePeriod(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await periodService.setActiveAcademicPeriod(id, client);
    res.json({ message: 'Periode akademik aktif berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal mengaktifkan periode akademik.' });
  }
}