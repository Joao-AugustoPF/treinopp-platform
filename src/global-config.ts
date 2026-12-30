import pkg from '../package.json';

export const CONFIG = {
  appName: 'TreinOPP',
  appVersion: pkg.version,
  assetsDir: process.env.NEXT_PUBLIC_ASSETS_DIR ?? '',
} as const;
