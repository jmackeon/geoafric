/**
 * Dynamic Expo config wrapping app.json so environment variables (like EXPO_PUBLIC_GOOGLE_MAPS_KEY)
 * are injected during `expo prebuild` and EAS builds without committing secrets to app.json.
 */
module.exports = ({ config }) => {
  const googleMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;

  return {
    ...config,
    ios: {
      ...config.ios,
      config: {
        ...config.ios?.config,
        ...(googleMapsKey ? { googleMapsApiKey: googleMapsKey } : {}),
      },
    },
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        googleMaps: {
          ...config.android?.config?.googleMaps,
          ...(googleMapsKey ? { apiKey: googleMapsKey } : {}),
        },
      },
    },
  };
};
