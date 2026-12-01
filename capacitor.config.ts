import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.estudiarte.app',
  appName: 'EstudiArte',
  webDir: 'www',
  android: {
    // La app se sirve como https://localhost (debe estar en CORS_ORIGINS de la API)
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_estudiarte',
      iconColor: '#3f6650',
    },
  },
};

export default config;
