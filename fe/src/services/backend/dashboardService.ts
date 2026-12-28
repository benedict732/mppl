import { apiRequest } from './apiClient';
import type { RingkasanBiroDashboard, RingkasanOrmawaDashboard } from '../../utils/dashboardStorage';

export const getBiroDashboardSummary = (periode?: string) =>
  apiRequest<RingkasanBiroDashboard>(
    periode ? `/dashboard/biro?periode=${encodeURIComponent(periode)}` : '/dashboard/biro',
  );

export const getOrmawaDashboardSummary = (role: 'BEM' | 'BPM' | 'MPM' | 'UKM', periode?: string) =>
  apiRequest<RingkasanOrmawaDashboard>(
    periode
      ? `/dashboard/ormawa/${role}?periode=${encodeURIComponent(periode)}`
      : `/dashboard/ormawa/${role}`,
  );
