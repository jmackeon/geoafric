import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { api, tokenStorage } from './api';
import { getSupabaseClient } from './supabase';
import type { UserProfile } from '@geoafric/shared';

// Ensures web browser redirects are completed properly on mobile
WebBrowser.maybeCompleteAuthSession();

/**
 * Fetch and shape user profile from Supabase
 */
export async function fetchProfile(userId: string, authUser?: any): Promise<UserProfile> {
  const supabase = await getSupabaseClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  return {
    id: userId,
    email: authUser?.email ?? profile?.email ?? '',
    full_name: profile?.full_name ?? authUser?.user_metadata?.full_name ?? null,
    avatar_url: profile?.avatar_url ?? authUser?.user_metadata?.avatar_url ?? null,
    phone: profile?.phone ?? authUser?.user_metadata?.phone ?? null,
    preferred_language: profile?.preferred_language ?? 'en',
    onboarded: profile?.onboarded ?? false,
    created_at: profile?.created_at ?? authUser?.created_at ?? new Date().toISOString(),
  };
}

/**
 * Sign in with email and password.
 * Attempts NestJS API first; automatically falls back to direct Supabase Auth if API is unreachable.
 */
export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();

  // 1. Attempt NestJS API
  try {
    const { data } = await api.post('/auth/login', { email: cleanEmail, password });
    if (data?.access_token) {
      await tokenStorage.setToken(data.access_token);
      if (data.refresh_token) await tokenStorage.setRefreshToken(data.refresh_token);
      return data.user;
    }
  } catch (apiErr: any) {
    if (apiErr.response && apiErr.response.status === 401) {
      throw new Error(apiErr.response.data?.message || 'Invalid email or password.');
    }
    // Network or server unreachable: fall back to direct Supabase Auth
    console.log('API login unreachable, trying direct Supabase Auth:', apiErr.message);
  }

  // 2. Direct Supabase Auth fallback
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    if (error.message.includes('Invalid login credentials')) {
      throw new Error('Invalid email or password.');
    }
    if (error.message.includes('Email not confirmed')) {
      throw new Error('Please confirm your email address before logging in.');
    }
    throw new Error(error.message);
  }

  if (!data.session) {
    throw new Error('No session returned from authentication.');
  }

  await tokenStorage.setToken(data.session.access_token);
  await tokenStorage.setRefreshToken(data.session.refresh_token);

  return fetchProfile(data.user.id, data.user);
}

/**
 * Register with email, password, and full name.
 * Attempts NestJS API first; falls back to direct Supabase Auth.
 */
export async function registerWithEmail(
  email: string,
  password: string,
  fullName: string,
): Promise<{ user: UserProfile | null; requiresConfirmation: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  const name = fullName.trim();

  // 1. Attempt NestJS API
  try {
    const { data } = await api.post('/auth/register', {
      email: cleanEmail,
      password,
      full_name: name,
    });

    const token = data?.access_token || data?.session?.access_token;
    const refreshToken = data?.refresh_token || data?.session?.refresh_token;

    if (token) {
      await tokenStorage.setToken(token);
      if (refreshToken) await tokenStorage.setRefreshToken(refreshToken);
      return { user: data.user, requiresConfirmation: false };
    }
  } catch (apiErr: any) {
    if (apiErr.response && apiErr.response.status === 409) {
      throw new Error(apiErr.response.data?.message || 'An account with this email already exists.');
    }
    if (apiErr.response && apiErr.response.status === 400) {
      throw new Error(apiErr.response.data?.message || 'Invalid registration details.');
    }
    console.log('API register unreachable, trying direct Supabase Auth:', apiErr.message);
  }

  // 2. Direct Supabase Auth fallback
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: name,
      },
    },
  });

  if (error) {
    if (error.message.includes('already registered')) {
      throw new Error('An account with this email already exists. Try signing in.');
    }
    throw new Error(error.message);
  }

  if (data.session && data.user) {
    await tokenStorage.setToken(data.session.access_token);
    await tokenStorage.setRefreshToken(data.session.refresh_token);
    const profile = await fetchProfile(data.user.id, data.user);
    return { user: profile, requiresConfirmation: false };
  }

  return { user: null, requiresConfirmation: true };
}

/**
 * Sign in / Register with Google OAuth via Supabase and Expo WebBrowser.
 */
export async function loginWithGoogle(): Promise<UserProfile | null> {
  const supabase = await getSupabaseClient();
  const redirectUrl = Linking.createURL('auth/callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUrl,
      skipBrowserRedirect: true,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });

  if (error) throw error;
  if (!data?.url) throw new Error('No authentication URL received from Google.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

  if (result.type === 'success' && result.url) {
    return handleAuthCallbackUrl(result.url);
  }

  return null;
}

/**
 * Parse tokens or auth code from redirect URL and set session.
 */
export async function handleAuthCallbackUrl(url: string): Promise<UserProfile> {
  const supabase = await getSupabaseClient();

  // Try extracting from hash fragment (#access_token=...)
  let accessToken: string | null = null;
  let refreshToken: string | null = null;
  let code: string | null = null;

  if (url.includes('#')) {
    const hash = url.split('#')[1];
    const params = new URLSearchParams(hash);
    accessToken = params.get('access_token');
    refreshToken = params.get('refresh_token');
  }

  // Try extracting from query params (?code=... or ?access_token=...)
  if (!accessToken && url.includes('?')) {
    const query = url.split('?')[1].split('#')[0];
    const params = new URLSearchParams(query);
    accessToken = params.get('access_token');
    refreshToken = params.get('refresh_token');
    code = params.get('code');
  }

  if (accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    if (!data.user) throw new Error('Failed to retrieve user from session.');

    await tokenStorage.setToken(accessToken);
    await tokenStorage.setRefreshToken(refreshToken);
    return fetchProfile(data.user.id, data.user);
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    if (!data.session || !data.user) throw new Error('Failed to exchange code for session.');

    await tokenStorage.setToken(data.session.access_token);
    await tokenStorage.setRefreshToken(data.session.refresh_token);
    return fetchProfile(data.user.id, data.user);
  }

  throw new Error('Authentication redirect contained no session tokens.');
}
