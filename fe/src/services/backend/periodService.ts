import { apiRequest } from './apiClient';

export const EVENT_PERIOD_UPDATED = 'sibeo_periode_updated';

export interface AcademicPeriodRecord {
  id: string;
  tahun: string;
  aktif: boolean;
}

export const listAcademicPeriods = () => apiRequest<AcademicPeriodRecord[]>('/periods');
