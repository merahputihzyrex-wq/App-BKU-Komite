import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseConfig } from './types';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(config: SupabaseConfig): SupabaseClient {
  const cacheKey = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}
