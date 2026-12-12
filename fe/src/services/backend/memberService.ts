import { apiRequest } from './apiClient';

export const EVENT_MEMBER_UPDATED = 'sibeo-anggota-updated';
export const EVENT_ANGGOTA_UPDATED = EVENT_MEMBER_UPDATED;
const notifyMemberUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_ANGGOTA_UPDATED));
};

export interface MemberInput {
  nim: string;
  nama: string;
  semester: number;
  status: 'AKTIF' | 'TIDAK AKTIF';
  fakultas: string;
  prodi: string;
  jabatan: string;
  ormawa: 'BEM' | 'BPM' | 'MPM';
  periode: string;
}

export interface MemberRecord extends MemberInput {
  id: string;
  created_at?: string;
  updated_at?: string;
  period_id?: string;
}

export const listMembers = (ormawa?: MemberInput['ormawa']) =>
  apiRequest<MemberRecord[]>(ormawa ? `/members?ormawa=${encodeURIComponent(ormawa)}` : '/members');

export async function createMember(input: MemberInput): Promise<MemberRecord> {
  const res = await apiRequest<MemberRecord>('/members', { method: 'POST', body: JSON.stringify(input) });
  notifyMemberUpdated();
  return res;
}

export async function updateMember(id: string, changes: Partial<MemberInput>): Promise<MemberRecord> {
  const res = await apiRequest<MemberRecord>(`/members/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  notifyMemberUpdated();
  return res;
}

export async function deleteMember(id: string): Promise<void> {
  await apiRequest<void>(`/members/${id}`, { method: 'DELETE' });
  notifyMemberUpdated();
}
