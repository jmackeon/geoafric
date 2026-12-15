import { createClient } from '@supabase/supabase-js';
import { tokenStorage } from './storage';

const DEFAULT_SUPABASE_URL = 'https://jhzifjzohrofdxqrlcnq.supabase.co';
const EXPECTED_PROJECT_REF = 'jhzifjzohrofdxqrlcnq';

const _rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '');
export const SUPABASE_URL =
  _rawUrl.startsWith('https://') && !_rawUrl.includes('$') ? _rawUrl : DEFAULT_SUPABASE_URL;

const _rawAnonKey = (
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  ''
)
  .trim()
  .replace(/^["']|["']$/g, '');

// Fallback verified anon key in case EAS/local env vars are missing, placeholders ($VAR),
// corrupted with quotes/whitespace, or belong to another key type.
const HARDCODED_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoemlmanpvaHJvZmR4cXJsY25xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwODYwMzAsImV4cCI6MjA5MjY2MjAzMH0.wRvIU3xyTqM7sRQD-ooz64-er_HiPEPySjRRP9ZLW9A';

function isValidProjectKey(key: string): boolean {
  if (!key || key.startsWith('$') || /\s/.test(key)) return false;
  if (key.startsWith('sb_publishable_')) return key.length > 25;

  const parts = key.split('.');
  if (parts.length !== 3 || typeof globalThis.atob !== 'function') return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(globalThis.atob(padded));
    return payload?.ref === EXPECTED_PROJECT_REF && payload?.role === 'anon';
  } catch {
    return false;
  }
}

export const SUPABASE_ANON_KEY = isValidProjectKey(_rawAnonKey)
  ? _rawAnonKey
  : HARDCODED_ANON_KEY;

export async function getSupabaseClient() {
  const client = createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );

  const access_token = await tokenStorage.getToken();
  const refresh_token = await tokenStorage.getRefreshToken();
  if (access_token && refresh_token) {
    await client.auth.setSession({ access_token, refresh_token });
  }

  return client;
}
