import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import App from "./App";
import { LayarAuthApk, apakahModeAuthApk } from "./components/LayarAuthApk";
import { tutupLayarPembuka } from "./lib/layarPembuka";
import { mulaiPembaruanOtomatis } from "./lib/pembaruanAplikasi";
import { muatPreferensiAplikasi, terapkanPreferensiKeDokumen } from "./lib/preferensiAplikasi";
import { pasangRataKalimat } from "./lib/rataKalimat";
import "./styles/font.css";
import "./styles/style.css";
import "./styles/tema-jujutsu.css";
import "./styles/tema-neobrutalism.css";
import "./styles/karakter-animasi.css";
import "./styles/kreasi.css";
import "./styles/jarak-pilihan.css";

const diApkAndroid = Capacitor.isNativePlatform();
const modeJembatanApk = !diApkAndroid && apakahModeAuthApk();

// Terapkan preferensi Neo-Brutalism (Siang/Malam/Sistem, Font, Ukuran Teks) sejak bingkai pertama agar tidak berkedip.
terapkanPreferensiKeDokumen(muatPreferensiAplikasi());

// Pembaruan otomatis (PWA: service worker; APK: paket web bertanda tangan atau APK baru).
if (!modeJembatanApk) {
  mulaiPembaruanOtomatis();
}

// Layar tidak bisa diperbesar dengan cubitan (permintaan pemilik, Des 2026). Meta viewport sudah menolak zoom di Android;
// Safari iOS mengabaikannya, jadi gerakan cubit dan dua jari ditolak di sini.
const tolakZoom = (e: Event) => e.preventDefault();
document.addEventListener("gesturestart", tolakZoom, { passive: false });
document.addEventListener("gesturechange", tolakZoom, { passive: false });
document.addEventListener(
  "touchmove",
  (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false }
);

pasangRataKalimat();

createRoot(document.getElementById("root")!).render(
  <StrictMode>{modeJembatanApk ? <LayarAuthApk /> : <App />}</StrictMode>
);

tutupLayarPembuka(modeJembatanApk);

// Layar pembuka APK (putih, logo di tengah) ditutup setelah tampilan pertama tergambar; banner Cuan menyambungnya.
if (diApkAndroid) {
  requestAnimationFrame(() => {
    void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
  });
}
