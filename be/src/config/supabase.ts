import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

export const supabaseUrl = process.env.SUPABASE_URL;
export const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('SUPABASE_URL dan SUPABASE_ANON_KEY wajib diisi di file be/.env');
}

const statelessAuthOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

export const supabase = createClient(supabaseUrl, supabaseKey, statelessAuthOptions);

export function createEphemeralSupabase() {
  return createClient(supabaseUrl!, supabaseKey!, statelessAuthOptions);
}

export function createScopedSupabase(authHeader?: string) {
  if (!authHeader) return supabase;
  return createClient(supabaseUrl!, supabaseKey!, {
    ...statelessAuthOptions,
    global: {
      headers: { Authorization: authHeader },
    },
  });
}