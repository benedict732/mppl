import { Request, Response } from 'express';
import * as profileService from '../services/profileService';
import { createScopedSupabase } from '../config/supabase';
import type { RoleOrmawaProfil } from '../types/profil';
import { getParam } from '../utils/params';

export async function getScholarships(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await profileService.listScholarshipProfiles(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat profil beasiswa.' });
  }
}

export async function editScholarship(req: Request, res: Response) {
  try {
    const id = getParam(req.params.id);
    const client = createScopedSupabase(req.headers.authorization);
    const data = await profileService.updateScholarshipProfile(id, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui profil beasiswa.' });
  }
}

export async function getOrganizations(req: Request, res: Response) {
  try {
    const client = createScopedSupabase(req.headers.authorization);
    const data = await profileService.listOrganizationProfiles(client);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Gagal memuat profil Ormawa.' });
  }
}

export async function editOrganization(req: Request, res: Response) {
  try {
    const role = getParam(req.params.role) as RoleOrmawaProfil;
    const client = createScopedSupabase(req.headers.authorization);
    const data = await profileService.updateOrganizationProfile(role, req.body, client);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal memperbarui profil Ormawa.' });
  }
}