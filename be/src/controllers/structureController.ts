import { Request, Response } from 'express';
import * as structureService from '../services/structureService';
import { createScopedSupabase } from '../config/supabase';
import { getParam, getQuery } from '../utils/params';

export async function getOrmawaStructure(req: Request, res: Response) {
  try {
   const ormawa = getParam(req.params.ormawa).toUpperCase() as 'BEM' | 'BPM' | 'MPM' | 'UKM';
    const periode = getQuery(req.query.periode) ?? '';
    const client = createScopedSupabase(req.headers.authorization);
    const items = await structureService.getOrganizationStructure(ormawa, periode, client);
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat struktur Ormawa.' });
  }
}

export async function saveOrmawaStructure(req: Request, res: Response) {
  try {
   const ormawa = getParam(req.params.ormawa).toUpperCase() as 'BEM' | 'BPM' | 'MPM' | 'UKM';
    const { periode, items } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    await structureService.saveOrganizationStructure(ormawa, periode, items, client);
    res.json({ message: 'Struktur Ormawa berhasil disimpan.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal menyimpan struktur Ormawa.' });
  }
}

export async function getBiroStructure(req: Request, res: Response) {
  try {
    const periode = getQuery(req.query.periode) ?? '';
    const client = createScopedSupabase(req.headers.authorization);
    const items = await structureService.getBureauStructure(periode, client);
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat struktur Biro.' });
  }
}

export async function saveBiroStructure(req: Request, res: Response) {
  try {
    const { periode, items } = req.body;
    const client = createScopedSupabase(req.headers.authorization);
    await structureService.saveBureauStructure(periode, items, client);
    res.json({ message: 'Struktur Biro berhasil disimpan.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal menyimpan struktur Biro.' });
  }
}