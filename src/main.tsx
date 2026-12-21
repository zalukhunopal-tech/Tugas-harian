import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import App from "./App";
import "./styles/font.css";
import "./styles/style.css";
import "./styles/tema-jujutsu.css";
import "./styles/karakter-animasi.css";

const diApkAndroid = Capacitor.isNativePlatform();

// Pastikan update PWA langsung aktif dan halaman dimuat ulang jika ada versi baru.
// Di APK berkas aplikasi sudah ada di dalam paket, jadi service worker tidak dipasang (cache lama
// tidak boleh menahan versi APK yang baru dipasang).
if (!diApkAndroid) {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      window.location.reload();
    },
  });
}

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
