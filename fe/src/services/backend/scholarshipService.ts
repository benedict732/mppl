import { apiRequest } from './apiClient';

export type ApplicantStatus = 'Calon Penerima' | 'Penerima' | 'Tidak Lulus';
export type RecipientStatus = 'Penerima' | 'Selesai' | 'Diberhentikan';
export type ScholarshipHistorySource = 'Penerima' | 'Calon Penerima';

export interface ScholarshipApplicant {
  id: string;
  nim: string;
  nama: string;
  semester: number;
  fakultas: string;
  prodi: string;
  mendaftarBeasiswa: string;
  status: ApplicantStatus;
  periode: string;
  periodId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipRecipient {
  id: string;
  nim: string;
  nama: string;
  semester: number;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: RecipientStatus;
  periode: string;
  periodId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipHistoryItem {
  id: string;
  sourceId: string | null;
  nim: string;
  nama: string;
  semester: number | null;
  fakultas: string;
  prodi: string;
  beasiswa: string;
  status: string;
  periode: string;
  periodId?: string;
  sumber: ScholarshipHistorySource;
  archivedAt: string;
}

export type ApplicantInput = Omit<ScholarshipApplicant, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };
export type RecipientInput = Omit<ScholarshipRecipient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

export const EVENT_SCHOLARSHIP_UPDATED = 'si-beo:scholarship-updated';
const notifyUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_SCHOLARSHIP_UPDATED));
};

export const listScholarshipApplicants = (periode?: string) =>
  apiRequest<ScholarshipApplicant[]>(
    periode ? `/scholarships/applicants?periode=${encodeURIComponent(periode)}` : '/scholarships/applicants',
  );

export async function saveScholarshipApplicant(input: ApplicantInput | Record<string, unknown>) {
  const res = await apiRequest<ScholarshipApplicant>('/scholarships/applicants', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  notifyUpdated();
  return res;
}

export async function updateScholarshipApplicant(
  id: string,
  changes: Partial<ApplicantInput> | Record<string, unknown>,
) {
  const res = await apiRequest<ScholarshipApplicant>(`/scholarships/applicants/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  notifyUpdated();
  return res;
}

export async function deleteScholarshipApplicant(id: string) {
  await apiRequest<void>(`/scholarships/applicants/${id}`, { method: 'DELETE' });
  notifyUpdated();
}

export const listScholarshipRecipients = (periode?: string) =>
  apiRequest<ScholarshipRecipient[]>(
    periode ? `/scholarships/recipients?periode=${encodeURIComponent(periode)}` : '/scholarships/recipients',
  );

export async function saveScholarshipRecipient(input: RecipientInput | Record<string, unknown>) {
  const res = await apiRequest<ScholarshipRecipient>('/scholarships/recipients', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  notifyUpdated();
  return res;
}

export async function updateScholarshipRecipient(
  id: string,
  changes: Partial<RecipientInput> | Record<string, unknown>,
) {
  const res = await apiRequest<ScholarshipRecipient>(`/scholarships/recipients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  notifyUpdated();
  return res;
}

export async function deleteScholarshipRecipient(id: string) {
  await apiRequest<void>(`/scholarships/recipients/${id}`, { method: 'DELETE' });
  notifyUpdated();
}

export const listScholarshipHistory = (nim?: string) =>
  apiRequest<ScholarshipHistoryItem[]>(
    nim ? `/scholarships/history?nim=${encodeURIComponent(nim)}` : '/scholarships/history',
  );

export async function archiveScholarshipHistory(input: Record<string, unknown>) {
  await apiRequest<void>('/scholarships/history', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  notifyUpdated();
}

export async function reapplyFromScholarshipApplicant(
  applicantId: string,
  nextApplication: Record<string, unknown>,
) {
  const res = await apiRequest<ScholarshipApplicant>(`/scholarships/applicants/${applicantId}/reapply`, {
    method: 'POST',
    body: JSON.stringify(nextApplication),
  });
  notifyUpdated();
  return res;
}

export async function reapplyFromScholarshipRecipient(
  recipientId: string,
  nextApplication: Record<string, unknown>,
) {
  const res = await apiRequest<ScholarshipApplicant>(`/scholarships/recipients/${recipientId}/reapply`, {
    method: 'POST',
    body: JSON.stringify(nextApplication),
  });
  notifyUpdated();
  return res;
}

export async function migrateLegacyScholarshipData(): Promise<void> {}