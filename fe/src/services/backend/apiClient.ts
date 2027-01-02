export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'si_beo_access_token';

export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY);
export const setAccessToken = (token?: string) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
};
export const clearAccessToken = () => localStorage.removeItem(TOKEN_KEY);

const normalizePath = (path: string): string => {
  const withoutQuery = path.split('?')[0].replace(/\/+$/, '');
  return withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
};

const isAuthFormEndpoint = (cleanPath: string): boolean =>
  /^\/auth\/(login|register|signup|forgot-password|reset-password)/.test(cleanPath);

const isPublicOnlyGet = (method: string, cleanPath: string): boolean =>
  method === 'GET' && cleanPath.endsWith('/public');

const isRetryablePublicGet = (method: string, cleanPath: string): boolean =>
  method === 'GET' &&
  (cleanPath.endsWith('/public') || cleanPath === '/profiles/scholarships');

const isJwtExpiredError = (
  status: number,
  code: string | undefined,
  message: string
): boolean => {
  const lowerCode = (code || '').toLowerCase();
  const lowerMsg = message.toLowerCase();

  return (
    status === 401 ||
    lowerCode === 'pgrst303' ||
    lowerMsg.includes('jwt expired') ||
    lowerMsg.includes('invalid jwt') ||
    lowerMsg.includes('token is expired') ||
    lowerMsg.includes('token expired') ||
    lowerMsg.includes('session expired') ||
    lowerMsg.includes('pgrst303')
  );
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipAuth = false, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const cleanPath = normalizePath(path);
  const token = getAccessToken();
  const headers = new Headers(fetchOptions.headers || {});

  if (!(fetchOptions.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (
    !skipAuth &&
    !isPublicOnlyGet(method, cleanPath) &&
    token &&
    !headers.has('Authorization')
  ) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const usedStoredToken =
    !skipAuth &&
    Boolean(token) &&
    headers.get('Authorization') === `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, { ...fetchOptions, headers });
  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const message =
      (typeof data?.message === 'string' && data.message.trim()) ||
      (typeof data?.error === 'string' && data.error.trim()) ||
      `Permintaan gagal (${response.status})`;
    const code = typeof data?.code === 'string' ? data.code : undefined;

    if (
      usedStoredToken &&
      !isAuthFormEndpoint(cleanPath) &&
      isJwtExpiredError(response.status, code, message)
    ) {
      clearAccessToken();

      if (isRetryablePublicGet(method, cleanPath)) {
        const retryHeaders = new Headers(fetchOptions.headers || {});
        retryHeaders.delete('Authorization');
        return apiRequest<T>(path, {
          ...fetchOptions,
          headers: retryHeaders,
          skipAuth: true,
        });
      }
    }

    throw new ApiError(message, response.status, code, data);
  }

  return data as T;
}