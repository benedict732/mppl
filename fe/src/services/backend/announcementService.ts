import { apiRequest } from './apiClient';
import { getPublicFileUrl, uploadFile } from './storageService';
import type { BuatPengumumanInput, PengumumanItem, PerbaruiPengumumanInput } from '../../types/pengumuman';

export const listPublicAnnouncements = () =>
  apiRequest<PengumumanItem[]>('/announcements/public');

export const getPublicAnnouncement = (id: string) =>
  apiRequest<PengumumanItem | null>(`/announcements/public/${id}`);

export const listManagedAnnouncements = () =>
  apiRequest<PengumumanItem[]>('/announcements');

export async function uploadAnnouncementImage(
  file: File,
 ownerRole: 'biro' | 'bem' | 'bpm' | 'mpm' | 'ukm',
): Promise<{ path: string; url: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${ownerRole}/${crypto.randomUUID()}-${safeName}`;
  const storedPath = await uploadFile('announcement-media', path, file);
  const url = await getPublicFileUrl('announcement-media', storedPath);
  return { path: storedPath, url };
}

export const createAnnouncement = (input: BuatPengumumanInput, options: { gambarPath: string }) =>
  apiRequest<PengumumanItem>('/announcements', {
    method: 'POST',
    body: JSON.stringify({ input, gambarPath: options.gambarPath }),
  });

export const updateAnnouncement = (
  id: string,
  changes: PerbaruiPengumumanInput & { gambarPath?: string },
) =>
  apiRequest<PengumumanItem>(`/announcements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });

export const deleteAnnouncement = (id: string) =>
  apiRequest<void>(`/announcements/${id}`, { method: 'DELETE' });