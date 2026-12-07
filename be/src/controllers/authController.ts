import { Request, Response } from 'express';
import * as authService from '../services/authService';
import { createScopedSupabase } from '../config/supabase';

export async function login(req: Request, res: Response) {
  try {
    const { email, password, allowedRoles } = req.body;
    const profile = await authService.signInUser(email, password, allowedRoles);
    res.json(profile);
  } catch (err: any) {
    res.status(401).json({ message: err.message || 'Login gagal.' });
  }
}

export async function register(req: Request, res: Response) {
  try {
    const { email, password, role } = req.body;
    const result = await authService.registerUser(email, password, role);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Pendaftaran gagal.' });
  }
}

export async function logout(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    await authService.signOutUser(client);
    res.json({ message: 'Logout berhasil.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Logout gagal.' });
  }
}

export async function forgotPassword(req: Request, res: Response) {
  try {
    const { email, redirectTo } = req.body;
    await authService.requestPasswordReset(email, redirectTo);
    res.json({ message: 'Tautan pemulihan kata sandi telah dikirim ke email.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal mengirim tautan pemulihan.' });
  }
}

export async function getMe(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) {
      res.status(401).json({ message: 'Sesi tidak ditemukan.' });
      return;
    }
    const { data, error } = await client
      .from('profiles')
      .select('id,email,role,status,nama_lengkap')
      .eq('id', auth.user.id)
      .maybeSingle();
    if (error || !data) {
      res.status(401).json({ message: 'Profil tidak ditemukan.' });
      return;
    }
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat profil pengguna.' });
  }
}

export async function updatePassword(req: Request, res: Response) {
  try {
    const { password } = req.body;
    const authHeader = req.headers.authorization;
    const client = createScopedSupabase(authHeader);
    const role = await authService.updateAuthenticatedPassword(password, authHeader, client);
    res.json({ message: 'Kata sandi berhasil diperbarui.', role });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui kata sandi.' });
  }
}