import { apiRequest } from './apiClient';

export interface AcademicPeriodRecord {
  id: string;
  tahun: string;
  aktif: boolean;
}

export const listAcademicPeriods = () => apiRequest<AcademicPeriodRecord[]>('/periods');

export const createAcademicPeriod = (tahun: string) =>
  apiRequest<AcademicPeriodRecord>('/periods', {
    method: 'POST',
    body: JSON.stringify({ tahun }),
  });

export const setActiveAcademicPeriod = (periodId: string) =>
  apiRequest<void>(`/periods/${periodId}/activate`, { method: 'PATCH' });
