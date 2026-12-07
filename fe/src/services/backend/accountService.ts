import { apiRequest } from './apiClient';
import type { AccountStatus, OperationalRole } from './authService';

export const listAccounts = () => apiRequest<unknown[]>('/accounts');

export const setAccountStatus = (userId: string, status: AccountStatus) =>
  apiRequest<void>(`/accounts/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const setAccountRole = (userId: string, role: OperationalRole) =>
  apiRequest<void>(`/accounts/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });

export const deleteAccount = (userId: string) =>
  apiRequest<void>(`/accounts/${userId}`, { method: 'DELETE' });