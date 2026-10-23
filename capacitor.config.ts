import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cpe.comparengtools.app',
  appName: 'ComParEng Tools',
  webDir: 'public',
  server: {
    url: 'https://compareng-tools.vercel.app',
    cleartext: false,
  },
};

export default config;
