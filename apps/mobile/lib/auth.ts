import { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { useAuthStore } from '@geoafric/shared';
import { api, tokenStorage } from './api';
import { getSupabaseClient } from './supabase';
import { fetchProfile } from './auth-service';

export function useProtectedRoute() {
  const segments = useSegments();
  const router = useRouter();
  const { isAuthenticated, isLoading, user, setUser, setLoading } = useAuthStore();

  // ── Hydrate session on app start ─────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = await tokenStorage.getToken();
        if (!token) {
          if (mounted) setLoading(false);
          return;
        }

        // 1. Try API /auth/me
        try {
          const { data } = await api.get('/auth/me');
          if (mounted && data) {
            setUser(data);
            return;
          }
        } catch (apiErr: any) {
          if (apiErr.response?.status === 401) {
            throw apiErr;
          }
          console.log('API /auth/me unreachable, verifying session via Supabase directly');
        }

        // 2. Direct Supabase verification fallback
        const supabase = await getSupabaseClient();
        const { data: { user: authUser }, error } = await supabase.auth.getUser(token);
        if (error || !authUser) {
          throw new Error('Invalid token');
        }

        const profile = await fetchProfile(authUser.id, authUser);
        if (mounted) setUser(profile);
      } catch {
        await tokenStorage.setToken(null);
        await tokenStorage.setRefreshToken(null);
        if (mounted) setUser(null);
      }
    })();
    return () => { mounted = false; };
  }, [setUser, setLoading]);

  // ── Route guarding ───────────────────────────────────────────────────────
  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup    = segments[0] === 'auth';
    const inOnboarding   = segments[0] === 'onboarding';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/auth/login');
    } else if (isAuthenticated && inAuthGroup) {
      if (!user?.onboarded) router.replace('/onboarding');
      else router.replace('/(tabs)');
    } else if (isAuthenticated && !user?.onboarded && !inOnboarding) {
      router.replace('/onboarding');
    }
  }, [isAuthenticated, isLoading, segments, user?.onboarded, router]);
}
