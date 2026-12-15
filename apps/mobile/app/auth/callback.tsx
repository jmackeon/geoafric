import { useEffect } from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '@geoafric/shared';
import { handleAuthCallbackUrl } from '@/lib/auth-service';
import { colors, typography } from '@/lib/theme';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const incomingUrl = Linking.useURL();
  const { setUser } = useAuthStore();

  useEffect(() => {
    let active = true;

    const processAuth = async () => {
      try {
        // If WebBrowser.openAuthSessionAsync already signed the user in, route forward cleanly.
        const currentState = useAuthStore.getState();
        if (currentState.isAuthenticated && currentState.user) {
          router.replace(currentState.user.onboarded ? '/(tabs)' : '/onboarding');
          return;
        }

        const initialUrl = await Linking.getInitialURL();
        const currentUrl = incomingUrl || initialUrl || '';

        if (currentUrl.includes('access_token') || currentUrl.includes('code')) {
          const user = await handleAuthCallbackUrl(currentUrl);
          if (!active) return;
          setUser(user);
          Toast.show({ type: 'success', text1: 'Signed in successfully!' });
          router.replace(user.onboarded ? '/(tabs)' : '/onboarding');
          return;
        }

        if (params.error_description || params.error) {
          Toast.show({
            type: 'error',
            text1: (params.error_description as string) || (params.error as string) || 'Authentication failed',
          });
          router.replace('/auth/login');
          return;
        }

        // Wait briefly in case openAuthSessionAsync in loginWithGoogle is still finishing
        await new Promise((r) => setTimeout(r, 400));
        if (!active) return;
        const latestState = useAuthStore.getState();
        if (latestState.isAuthenticated && latestState.user) {
          router.replace(latestState.user.onboarded ? '/(tabs)' : '/onboarding');
        } else {
          router.replace('/auth/login');
        }
      } catch (err: any) {
        if (!active) return;
        Toast.show({
          type: 'error',
          text1: err?.message || 'Authentication callback failed',
        });
        router.replace('/auth/login');
      }
    };

    processAuth();
    return () => { active = false; };
  }, [incomingUrl, params, router, setUser]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.gold} />
      <Text style={[typography.body, { color: colors.white, marginTop: 16 }]}>
        Signing you in...
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
