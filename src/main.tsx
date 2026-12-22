import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import App from "./App";
import { LayarAuthApk, apakahModeAuthApk } from "./components/LayarAuthApk";
import { mulaiPembaruanOtomatis } from "./lib/pembaruanAplikasi";
import { muatPreferensiAplikasi, terapkanPreferensiKeDokumen } from "./lib/preferensiAplikasi";
import "./styles/font.css";
import "./styles/style.css";
import "./styles/tema-jujutsu.css";
import "./styles/tema-neobrutalism.css";
import "./styles/karakter-animasi.css";

const diApkAndroid = Capacitor.isNativePlatform();
const modeJembatanApk = !diApkAndroid && apakahModeAuthApk();

// Terapkan preferensi Neo-Brutalism (Siang/Malam/Sistem, Font, Ukuran Teks) sejak bingkai pertama agar tidak berkedip.
terapkanPreferensiKeDokumen(muatPreferensiAplikasi());

// Pembaruan otomatis (PWA: service worker; APK: paket web bertanda tangan atau APK baru).
if (!modeJembatanApk) {
  mulaiPembaruanOtomatis();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>{modeJembatanApk ? <LayarAuthApk /> : <App />}</StrictMode>
);

// Layar pembuka APK (putih, logo di tengah) ditutup setelah tampilan pertama tergambar.
if (diApkAndroid) {
  requestAnimationFrame(() => {
    void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
  });
}
