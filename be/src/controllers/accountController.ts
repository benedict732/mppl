import { Request, Response } from 'express';
import * as accountService from '../services/accountService';
import { createScopedSupabase } from '../config/supabase';
import { getParam } from '../utils/params';

export async function getAccounts(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await accountService.listAccounts(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat daftar akun.' });
  }
}

export async function updateStatus(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const { status } = req.body;
    if (!status) {
      res.status(400).json({ message: 'Status wajib diisi.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    await accountService.setAccountStatus(id, status, client);
    res.json({ message: 'Status akun berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui status akun.' });
  }
}

export async function updateRole(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const { role } = req.body;
    if (!role) {
      res.status(400).json({ message: 'Role wajib diisi.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    await accountService.setAccountRole(id, role, client);
    res.json({ message: 'Role akun berhasil diperbarui.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui role akun.' });
  }
}

export async function removeAccount(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    await accountService.deleteAccount(id, client);
    res.json({ message: 'Akun berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal menghapus akun.' });
  }
}