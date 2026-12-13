export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'si_beo_access_token';

// Token lama disimpan secara global di localStorage sehingga dibersihkan
// satu kali saat migrasi ke penyimpanan sesi per-tab.
if (typeof window !== 'undefined') {
  window.localStorage.removeItem(TOKEN_KEY);
}

export const getAccessToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setAccessToken = (token?: string) => {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
};
export const clearAccessToken = () => sessionStorage.removeItem(TOKEN_KEY);

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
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
    throw new Error(data?.message || `Permintaan gagal (${response.status})`);
  }
  return data as T;
}