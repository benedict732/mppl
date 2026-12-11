import { apiRequest } from './apiClient';

export const EVENT_PERIOD_UPDATED = 'sibeo_periode_updated';
const notifyPeriodUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT_PERIOD_UPDATED));
};

export interface AcademicPeriodRecord {
  id: string;
  tahun: string;
  aktif: boolean;
}

export const listAcademicPeriods = () => apiRequest<AcademicPeriodRecord[]>('/periods');

export const createAcademicPeriod = async (tahun: string) => {
  const created = await apiRequest<AcademicPeriodRecord>('/periods', {
    method: 'POST',
    body: JSON.stringify({ tahun }),
  });
  notifyPeriodUpdated();
  return created;
};

export const setActiveAcademicPeriod = async (periodId: string) => {
  await apiRequest<void>(`/periods/${periodId}/activate`, { method: 'PATCH' });
  notifyPeriodUpdated();
};
