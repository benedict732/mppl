import { createClient } from '@supabase/supabase-js';

type AuthChangeEvent =
  | 'INITIAL_SESSION'
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'TOKEN_REFRESHED'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY'
  | 'MFA_CHALLENGE_VERIFIED';

interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  token_type: string;
  user: { id: string; email?: string; [key: string]: unknown };
}

interface TypedAuthApi {
  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: AuthSession | null) => void,
  ): { data: { subscription: { unsubscribe(): void } } };
  getSession(): Promise<{ data: { session: AuthSession | null }; error: Error | null }>;
  getUser(): Promise<{ data: { user: { id: string; email?: string; [key: string]: unknown } | null }; error: Error | null }>;
  signInWithPassword(credentials: { email: string; password: string }): Promise<any>;
  signUp(credentials: Record<string, unknown>): Promise<any>;
  signOut(options?: { scope?: 'global' | 'local' | 'others' }): Promise<any>;
  resetPasswordForEmail(email: string, options?: Record<string, unknown>): Promise<any>;
  updateUser(attributes: Record<string, unknown>): Promise<any>;
}

interface TypedSupabaseClient {
  auth: TypedAuthApi;
  from(table: string): any;
  rpc(functionName: string, args?: Record<string, unknown>): any;
  storage: any;
  functions: any;
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';


export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
console.log('[DEBUG SUPABASE]', {
  mode: import.meta.env.MODE,
  urlLoaded: Boolean(supabaseUrl),
  anonKeyLoaded: Boolean(supabaseAnonKey),
  configured: isSupabaseConfigured,
});

// A harmless local fallback lets the frontend build before project credentials
// are supplied. Backend services always check isSupabaseConfigured first.
export const supabase = createClient(
  supabaseUrl || 'http://127.0.0.1:54321',
  supabaseAnonKey || 'supabase-anon-key-not-configured',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storageKey: 'sibeo_supabase_auth',
    },
  },
) as TypedSupabaseClient;

export function requireSupabaseConfig(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Backend belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env.local.',
    );
  }
}
