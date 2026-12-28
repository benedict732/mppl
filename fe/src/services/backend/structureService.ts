import { apiRequest } from './apiClient';

export const EVENT_STRUKTUR_UPDATED = 'sibeo:struktur-updated';
const notifyStructureUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT_STRUKTUR_UPDATED));
};

export interface StructureItem {
  id: string;
  jabatan: string;
  nama: string;
  foto?: string;
  isInti?: boolean;
  deskripsi?: string;
  koordinator?: string;
  anggota?: string[];
  badge?: string;
  bisaDihapus?: boolean;
}

export const getOrganizationStructure = (ormawa: 'BEM' | 'BPM' | 'MPM' | 'UKM', periode: string) =>
  apiRequest<StructureItem[]>(`/structures/${ormawa}?periode=${encodeURIComponent(periode)}`);

export async function saveOrganizationStructure(
  ormawa: 'BEM' | 'BPM' | 'MPM' | 'UKM',
  periode: string,
  items: StructureItem[],
): Promise<void> {
  await apiRequest<void>(`/structures/${ormawa}`, {
    method: 'PUT',
    body: JSON.stringify({ periode, items }),
  });
  notifyStructureUpdated();
}

export const getBureauStructure = (periode: string) =>
  apiRequest<StructureItem[]>(`/structures/bureau?periode=${encodeURIComponent(periode)}`);

export async function saveBureauStructure(periode: string, items: StructureItem[]): Promise<void> {
  await apiRequest<void>('/structures/bureau', {
    method: 'PUT',
    body: JSON.stringify({ periode, items }),
  });
  notifyStructureUpdated();
}