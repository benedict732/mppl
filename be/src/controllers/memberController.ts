import { Request, Response } from 'express';
import * as memberService from '../services/memberService';
import { createScopedSupabase } from '../config/supabase';
import { getParam, getQuery } from '../utils/params';

export async function getMembers(req: Request, res: Response) {
  try {
    const ormawa = getQuery(req.query.ormawa) as memberService.MemberInput['ormawa'] | undefined;
    const client = createScopedSupabase(req.headers.authorization);
    const data = await memberService.listMembers(ormawa, client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat daftar anggota.' });
  }
}

export async function addMember(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await memberService.createMember(req.body, client);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal menambahkan anggota.' });
  }
}

export async function editMember(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await memberService.updateMember(id, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui anggota.' });
  }
}

export async function removeMember(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await memberService.deleteMember(id, client);
    res.json({ message: 'Anggota berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal menghapus anggota.' });
  }
}