import { apiRequest } from './apiClient';

export interface RegistrationSettings {
  bukaOrmawa: boolean;
  bukaBiro: boolean;
}

export const getRegistrationSettings = () =>
  apiRequest<RegistrationSettings>('/settings/registration');

export const updateRegistrationSettings = (value: RegistrationSettings) =>
  apiRequest<void>('/settings/registration', {
    method: 'PUT',
    body: JSON.stringify(value),
  });