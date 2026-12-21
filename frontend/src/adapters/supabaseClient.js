import { createClient } from '@supabase/supabase-js';

let cachedClient = undefined;

function readDefaultEnv() {
  try {
    return import.meta?.env || {};
  } catch {
    return {};
  }
}

export function getSupabaseConfig(env = readDefaultEnv()) {
  const url = String(env?.VITE_SUPABASE_URL || '').trim();
  const anonKey = String(env?.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function isSupabaseConfigured(env = readDefaultEnv()) {
  const { url, anonKey } = getSupabaseConfig(env);
  return Boolean(url && anonKey);
}

export function createVibeSupabaseClient({
  env = readDefaultEnv(),
  url,
  anonKey,
  clientFactory = createClient
} = {}) {
  const config = getSupabaseConfig(env);
  const resolvedUrl = String(url ?? config.url ?? '').trim();
  const resolvedKey = String(anonKey ?? config.anonKey ?? '').trim();

  if (!resolvedUrl || !resolvedKey) {
    return null;
  }

  return clientFactory(resolvedUrl, resolvedKey, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true
    }
  });
}

export function getSupabaseClient() {
  if (cachedClient === undefined) {
    cachedClient = createVibeSupabaseClient();
  }
  return cachedClient;
}
