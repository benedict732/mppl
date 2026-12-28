import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboardService';
import { createScopedSupabase } from '../config/supabase';
import { getParam, getQuery } from '../utils/params';

export async function getBiroSummary(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await dashboardService.getBiroDashboardSummary(periode, client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat ringkasan dasbor Biro.' });
  }
}

export async function getOrmawaSummary(req: Request, res: Response) {
  try {
    const roleRaw = getParam(req.params.role).toUpperCase();
    if (!['BEM', 'BPM', 'MPM', 'UKM'].includes(roleRaw)) {
  res.status(400).json({ message: 'Role Ormawa harus BEM, BPM, MPM, atau UKM.' });
      return;
    }
    const periode = getQuery(req.query.periode);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await dashboardService.getOrmawaDashboardSummary(
    roleRaw as 'BEM' | 'BPM' | 'MPM' | 'UKM',
      periode,
      client,
    );
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat ringkasan dasbor Ormawa.' });
  }
}
