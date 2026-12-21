import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import App from "./App";
import { mulaiPembaruanOtomatis } from "./lib/pembaruanAplikasi";
import "./styles/font.css";
import "./styles/style.css";
import "./styles/tema-jujutsu.css";
import "./styles/karakter-animasi.css";

const diApkAndroid = Capacitor.isNativePlatform();

// Pembaruan otomatis (PWA: service worker; APK: paket web bertanda tangan atau APK baru). Versi baru diunduh
// diam-diam lalu pemberitahuan "Versi baru siap" tampil; lihat lib/pembaruanAplikasi.ts.
mulaiPembaruanOtomatis();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Layar pembuka APK (putih, logo di tengah) ditutup setelah tampilan pertama tergambar.
if (diApkAndroid) {
  requestAnimationFrame(() => {
    void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
  });
}
