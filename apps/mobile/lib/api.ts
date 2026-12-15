import { Platform } from 'react-native';
import { configureApiClient, getApiClient } from '@geoafric/shared';
import { tokenStorage } from './storage';

// On web (running in desktop browser), use localhost:3001.
// On native devices, use EXPO_PUBLIC_API_URL or the live Render API.
const API_URL = Platform.OS === 'web'
  ? 'http://localhost:3001'
  : (process.env.EXPO_PUBLIC_API_URL ?? 'https://geoafric.onrender.com');

configureApiClient(API_URL, {
  getToken: tokenStorage.getToken,
  setToken: tokenStorage.setToken,
});

export const api = getApiClient();
export { tokenStorage };
