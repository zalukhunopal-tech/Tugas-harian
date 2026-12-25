import { Capacitor, registerPlugin } from "@capacitor/core";
import { muatPreferensiAplikasi, type IntensitasGetar, type ProfilSuara } from "./preferensiAplikasi";

/**
 * Mesin umpan balik taktil (Getar / Haptic) dan suara sintetis Web Audio (100% offline,
 * tanpa berkas MP3 eksternal) untuk meningkatkan pengalaman interaksi di PWA maupun APK Android.
 */

export type JenisUmpanBalik = "ketuk" | "simpan" | "hapus" | "sukses" | "peringatan" | "tahan";

interface PluginAndroidGetar {
  getar(opsi: { durasi: number }): Promise<void>;
}

const AndroidHaptic = registerPlugin<PluginAndroidGetar>("GoogleAuthAndroid");

let konteksAudio: AudioContext | null = null;

function faktorIntensitas(intensitas: IntensitasGetar): number {
  if (intensitas === "ringan") return 0.65;
  if (intensitas === "tegas") return 1.45;
  return 1;
}

function polaGetar(jenis: JenisUmpanBalik, intensitas: IntensitasGetar): number[] {
  const f = faktorIntensitas(intensitas);
  const skala = (arr: number[]) => arr.map((ms) => Math.max(8, Math.round(ms * f)));
  switch (jenis) {
    case "ketuk":
      return skala([12]);
    case "tahan":
      return skala([15]);
    case "simpan":
      return skala([18, 32, 22]);
    case "sukses":
      return skala([16, 28, 16, 28, 28]);
    case "hapus":
      return skala([32]);
    case "peringatan":
      return skala([36, 36, 36]);
  }
}

function jalankanGetar(jenis: JenisUmpanBalik, intensitas: IntensitasGetar): void {
  const pola = polaGetar(jenis, intensitas);
  // Di APK Android: kirim ke plugin native Vibrator agar tetap bergetar meski WebView membatasi navigator.vibrate.
  if (Capacitor.isNativePlatform()) {
    const durasiUtama = pola.reduce((sum, n, idx) => (idx % 2 === 0 ? sum + n : sum), 0);
    void AndroidHaptic.getar({ durasi: Math.min(180, Math.max(10, durasiUtama)) }).catch(() => {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate(pola);
        }
      } catch {
        /* abaikan bila perangkat tidak mendukung */
      }
    });
    return;
  }

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pola);
    }
  } catch {
    /* perangkat tidak mendukung Vibration API */
  }
}

export function ambilAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!konteksAudio) {
    konteksAudio = new Ctor();
  }
  if (konteksAudio.state === "suspended") {
    void konteksAudio.resume().catch(() => undefined);
  }
  return konteksAudio;
}

function gelombangProfil(profil: ProfilSuara): OscillatorType {
  if (profil === "arcade") return "square";
  if (profil === "minimal") return "sine";
  return "triangle";
}

function mainkanSuara(jenis: JenisUmpanBalik, volume: number, profil: ProfilSuara): void {
  try {
    const ctx = ambilAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const wave = gelombangProfil(profil);
    const v = Math.max(0.05, Math.min(1, volume)) * 0.2;

    const bunyi = (freq: number, mulai: number, dur: number, pengali = 1) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + mulai);
      gain.gain.setValueAtTime(Math.max(0.001, v * pengali), now + mulai);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + mulai + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + mulai);
      osc.stop(now + mulai + dur + 0.01);
    };

    switch (jenis) {
      case "ketuk":
        bunyi(profil === "arcade" ? 540 : profil === "minimal" ? 620 : 720, 0, 0.045, 0.65);
        break;
      case "tahan":
        bunyi(440, 0, 0.055, 0.6);
        break;
      case "simpan":
        // Nada khas "cha-ching" singkat saat transaksi/aset tersimpan
        bunyi(987.77, 0, 0.085, 0.9);
        bunyi(1318.51, 0.075, 0.16, 1.0);
        break;
      case "sukses":
        bunyi(587.33, 0, 0.08, 0.85);
        bunyi(880.0, 0.07, 0.095, 0.95);
        bunyi(1174.66, 0.145, 0.19, 1.0);
        break;
      case "hapus":
        bunyi(420, 0, 0.07, 0.85);
        bunyi(280, 0.06, 0.11, 0.8);
        break;
      case "peringatan":
        bunyi(330, 0, 0.08, 0.9);
        bunyi(277.18, 0.09, 0.12, 0.9);
        break;
    }
  } catch {
    /* jangan pernah mengganggu alur utama bila AudioContext ditolak browser */
  }
}

/**
 * Memutar umpan balik getar dan/atau suara sesuai preferensi aktif pengguna.
 * Aman dipanggil dari mana saja (klik tombol, simpan data, hapus, sinkronisasi).
 */
export function mainkanUmpanBalik(
  jenis: JenisUmpanBalik = "ketuk",
  opsi?: { paksaGetar?: boolean; paksaSuara?: boolean }
): void {
  const pref = muatPreferensiAplikasi();
  if (opsi?.paksaGetar || pref.getarAktif) {
    jalankanGetar(jenis, pref.intensitasGetar);
  }
  if (opsi?.paksaSuara || pref.suaraAktif) {
    mainkanSuara(jenis, pref.volumeSuara, pref.profilSuara);
  }
}
