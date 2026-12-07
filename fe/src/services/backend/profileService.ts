import { apiRequest } from './apiClient';
import { getPublicFileUrl, uploadFile } from './storageService';
import type {
  PerbaruiProfilBeasiswaInput,
  PerbaruiProfilOrmawaInput,
  ProfilBeasiswaItem,
  ProfilOrmawaItem,
  RoleOrmawaProfil,
} from '../../types/profil';

export const listScholarshipProfiles = () =>
  apiRequest<ProfilBeasiswaItem[]>('/profiles/scholarships');

export const updateScholarshipProfile = (id: string, changes: PerbaruiProfilBeasiswaInput) =>
  apiRequest<ProfilBeasiswaItem>(`/profiles/scholarships/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });

export const listOrganizationProfiles = () =>
  apiRequest<ProfilOrmawaItem[]>('/profiles/organizations');

export const updateOrganizationProfile = (
  role: RoleOrmawaProfil,
  changes: PerbaruiProfilOrmawaInput,
) =>
  apiRequest<ProfilOrmawaItem>(`/profiles/organizations/${role}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });

export async function uploadOrganizationLogo(
  file: File,
  role: RoleOrmawaProfil,
): Promise<{ path: string; url: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${role}/${crypto.randomUUID()}-${safeName}`;
  const storedPath = await uploadFile('organization-media', path, file);
  const url = await getPublicFileUrl('organization-media', storedPath);
  return { path: storedPath, url };
}