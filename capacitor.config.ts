import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Bungkus Android (Capacitor) untuk Catatan Keuangan Harian, mengikuti pola Titik Tapak.
 * Aset web diambil dari hasil `vite build` (folder dist). Layar pembuka: latar putih dengan logo di
 * tengah; disembunyikan oleh src/main.tsx begitu aplikasi siap (atau paling lambat 6 detik).
 */
const config: CapacitorConfig = {
  appId: "id.zalukhu.catatankeuangan",
  appName: "Catatan Keuangan",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  android: {
    webContentsDebuggingEnabled: false,
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 6000,
      backgroundColor: "#ffffff",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER",
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
  },
};

export default config;
