import { createClient } from '@supabase/supabase-js';
import { tokenStorage } from './storage';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jhzifjzohrofdxqrlcnq.supabase.co';
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoemlmanpvaHJvZmR4cXJsY25xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwODYwMzAsImV4cCI6MjA5MjY2MjAzMH0.wRvIU3xyTqM7sRQD-ooz64-er_HiPEPySjRRP9ZLW9A';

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
