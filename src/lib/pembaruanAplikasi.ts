import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { registerSW } from "virtual:pwa-register";
import { useSyncExternalStore } from "react";
import {
  NAMA_BERKAS_AMAN,
  putuskanPembaruanApk,
  uraikanManifes,
  type InfoAplikasiNative,
  type ManifesVersi,
} from "./keputusanPembaruan";

export type { InfoAplikasiNative, ManifesVersi } from "./keputusanPembaruan";

/**
 * PEMBARUAN OTOMATIS APLIKASI (PWA dan APK Android)
 *
 * PWA (situs dan aplikasi terpasang dari browser): service worker baru diunduh diam-diam saat aplikasi dibuka,
 * setiap 30 menit, dan saat aplikasi dibuka lagi dari latar belakang. Begitu siap, pemberitahuan "Versi baru siap"
 * tampil; "Muat ulang" langsung memakai versi baru, "Nanti" memakai versi baru saat aplikasi dibuka berikutnya.
 *
 * APK Android: setiap perubahan di main dibangun GitHub Actions dan diterbitkan ke rilis `android-latest` bersama
 * `versi.json` (lihat .github/workflows/build-android.yml dan scripts/paket-pembaruan.sh), mengikuti cara Titik Tapak.
 * - Pembaruan web tanpa pasang ulang: bila bagian native (sidik) sama dan paket web bertanda tangan kunci rilis
 *   tersedia, paket diunduh diam-diam (Wi-Fi maupun data seluler, Tahap 11) lalu dipakai saat dimuat ulang.
 *   Paket web hanya diterbitkan bila APK ditandatangani kunci tetap dari GitHub Secrets.
 * - Pembaruan APK: bila bagian native berubah, APK baru diunduh diam-diam lalu pemberitahuan "Pembaruan siap dipasang"
 *   tampil; Android selalu meminta satu ketukan Perbarui di pemasangnya. APK dengan kunci lain tetap menunggu di menu Akun.
 * Plugin native: android/app/src/main/java/id/zalukhu/catatankeuangan/PembaruanKeuanganPlugin.java.
 */

export const URL_RILIS = "https://github.com/zalukhunopal-tech/Tugas-harian/releases/download/android-latest";
export const URL_VERSI = `${URL_RILIS}/versi.json`;

export const JEDA_CEK_MS = 30 * 60 * 1000;
/** Jarak minimal dua pemeriksaan otomatis (saat aplikasi dibuka lagi dari latar belakang). */
const JEDA_MIN_CEK_OTOMATIS_MS = 5 * 60 * 1000;

interface PluginPembaruan {
  info(): Promise<InfoAplikasiNative>;
  ambilTeks(o: { url: string }): Promise<{ teks: string }>;
  unduhApk(o: { url: string; sha256: string }): Promise<{ siap: boolean }>;
  pasangApk(): Promise<{ perluIzin?: boolean; dibuka?: boolean }>;
  unduhBundelWeb(o: { url: string; sha256: string; tandaTangan: string; versi: number }): Promise<{ siap: boolean }>;
  muatUlangSekarang(): Promise<void>;
  tandaiSehat(): Promise<void>;
  addListener(
    nama: "progresUnduh",
    fn: (d: { jenis: "apk" | "web"; diterima: number; total: number }) => void
  ): Promise<PluginListenerHandle>;
}

export type TahapPembaruan =
  | "diam"
  | "memeriksa"
  | "terbaru"
  | "mengunduh"
  | "siap"
  | "web_tersedia"
  | "apk_tersedia"
  | "apk_mengunduh"
  | "apk_siap"
  | "galat";

export interface StatusPembaruan {
  tahap: TahapPembaruan;
  /** "pwa" untuk situs/aplikasi browser, "apk" untuk aplikasi Android. */
  jenis: "pwa" | "apk";
  versiBerjalan: string;
  versiBaru?: string;
  pesan?: string;
  diperiksaPada?: number;
  diterima: number;
  total: number;
  /** Ukuran unduhan pembaruan (byte), bila diketahui. */
  ukuran?: number;
  /** APK baru ditandatangani kunci lain: harus copot dulu sebelum memasangnya. */
  perluCopot?: boolean;
  /** Pemberitahuan "Versi baru siap" sudah ditutup dengan "Nanti". */
  ditunda: boolean;
}

/* ---------- versi yang sedang berjalan ---------- */

/** Nomor build web (nomor run workflow APK; 0 untuk situs dan build lokal). */
export function versiWebBerjalan(): number {
  const v = Number(import.meta.env.VITE_VERSI_WEB);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Teks versi untuk menu Akun: "1.0.85" di APK, "21 Des 2026 · a1b2c3d" di situs, "lokal" bila dibangun di laptop. */
export function labelVersiBerjalan(): string {
  const v = versiWebBerjalan();
  if (v > 0) return `1.0.${v}`;
  const komit = String(import.meta.env.VITE_KOMIT || "").slice(0, 7);
  const waktu = String(import.meta.env.VITE_WAKTU_BUILD || "");
  const tgl = waktu ? new Date(waktu) : null;
  const teksTgl =
    tgl && !Number.isNaN(tgl.getTime())
      ? tgl.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
      : "";
  const bagian = [teksTgl, komit].filter(Boolean);
  return bagian.length ? bagian.join(" · ") : "lokal";
}

/* ---------- penyimpan status (dibaca komponen lewat useStatusPembaruan) ---------- */

const diApk = (() => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
})();

let status: StatusPembaruan = {
  tahap: "diam",
  jenis: diApk ? "apk" : "pwa",
  versiBerjalan: labelVersiBerjalan(),
  diterima: 0,
  total: 0,
  ditunda: false,
};
const pendengar = new Set<() => void>();

function ubah(baru: Partial<StatusPembaruan>) {
  status = { ...status, ...baru };
  pendengar.forEach((f) => f());
}

export function ambilStatusPembaruan(): StatusPembaruan {
  return status;
}

export function dengarkanPembaruan(fn: () => void): () => void {
  pendengar.add(fn);
  return () => pendengar.delete(fn);
}

export function useStatusPembaruan(): StatusPembaruan {
  return useSyncExternalStore(dengarkanPembaruan, ambilStatusPembaruan, ambilStatusPembaruan);
}

/** Tutup pemberitahuan; versi baru tetap dipakai saat aplikasi dibuka berikutnya. */
export function tundaPemberitahuan(): void {
  ubah({ ditunda: true });
}

/* ---------- PWA ---------- */

let perbaruiSW: ((muatUlang?: boolean) => Promise<void>) | null = null;
let registrasiSW: ServiceWorkerRegistration | undefined;

async function periksaPwa(manual: boolean): Promise<void> {
  if (!registrasiSW) {
    if (manual) ubah({ tahap: "galat", pesan: "Pembaruan otomatis belum aktif di browser ini.", diperiksaPada: Date.now() });
    return;
  }
  if (!navigator.onLine) {
    if (manual) ubah({ tahap: "galat", pesan: "Tidak ada internet. Coba lagi nanti.", diperiksaPada: Date.now() });
    return;
  }
  if (registrasiSW.waiting) {
    ubah({ tahap: "siap", diperiksaPada: Date.now() });
    return;
  }
  ubah({ tahap: "memeriksa", pesan: undefined });
  try {
    await registrasiSW.update();
    if (registrasiSW.waiting) {
      ubah({ tahap: "siap", diperiksaPada: Date.now() });
    } else if (registrasiSW.installing) {
      ubah({ tahap: "mengunduh", diperiksaPada: Date.now() });
    } else {
      ubah({ tahap: "terbaru", diperiksaPada: Date.now() });
    }
  } catch (e) {
    ubah({
      tahap: manual ? "galat" : "diam",
      pesan: manual ? `Pemeriksaan gagal: ${e instanceof Error ? e.message : String(e)}` : undefined,
      diperiksaPada: Date.now(),
    });
  }
}

function mulaiPwa(): void {
  perbaruiSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      // Versi baru sudah terunduh dan menunggu; pengguna memilih kapan memuat ulang.
      ubah({ tahap: "siap", ditunda: false, diperiksaPada: Date.now() });
    },
    onRegisteredSW(_url, reg) {
      registrasiSW = reg;
      if (reg?.installing) ubah({ tahap: "mengunduh" });
    },
    onRegisterError(e) {
      console.warn("Service worker gagal didaftarkan:", e);
    },
  });
}

/* ---------- APK ---------- */

let pluginAsli: PluginPembaruan | null = null;
function plugin(): PluginPembaruan {
  if (!pluginAsli) pluginAsli = registerPlugin<PluginPembaruan>("PembaruanKeuangan");
  return pluginAsli;
}

let manifesTerakhir: ManifesVersi | null = null;
let sedangMemeriksaApk = false;

async function unduhPaketWeb(m: ManifesVersi): Promise<void> {
  if (!m.web) return;
  ubah({ tahap: "mengunduh", diterima: 0, total: m.web.ukuran, ukuran: m.web.ukuran, pesan: undefined });
  try {
    await plugin().unduhBundelWeb({
      url: `${URL_RILIS}/${m.web.berkas}`,
      sha256: m.web.sha256,
      tandaTangan: m.web.tandaTangan,
      versi: m.versiWeb,
    });
    ubah({ tahap: "siap", ditunda: false, versiBaru: m.versionName });
  } catch (e) {
    ubah({ tahap: "galat", pesan: e instanceof Error ? e.message : String(e) });
  }
}

async function periksaApk(manual: boolean): Promise<void> {
  if (sedangMemeriksaApk) return;
  if (status.tahap === "mengunduh" || status.tahap === "apk_mengunduh") return;
  sedangMemeriksaApk = true;
  if (manual || status.tahap !== "siap") ubah({ tahap: "memeriksa", pesan: undefined });
  try {
    const info = await plugin().info();
    const { teks } = await plugin().ambilTeks({ url: `${URL_VERSI}?t=${Date.now()}` });
    const m = uraikanManifes(teks);
    if (!m) throw new Error("Berkas versi tidak terbaca.");
    manifesTerakhir = m;
    const k = putuskanPembaruanApk(m, info, versiWebBerjalan());
    if (k.jenis === "web") {
      if (k.siapDipakai) {
        ubah({ tahap: "siap", versiBaru: m.versionName, diperiksaPada: Date.now() });
      } else {
        // Tahap 11: paket web dipasang otomatis di jaringan apa pun; pengguna hanya diminta memuat ulang.
        sedangMemeriksaApk = false;
        ubah({ diperiksaPada: Date.now() });
        await unduhPaketWeb(m);
        return;
      }
    } else if (k.jenis === "apk" && !k.perluCopot && NAMA_BERKAS_AMAN.test(m.apk.berkas)) {
      // Tahap 11: APK baru diunduh diam-diam, lalu pemberitahuan meminta satu ketukan Pasang.
      if (status.tahap === "apk_siap" && status.versiBaru === m.versionName) return;
      sedangMemeriksaApk = false;
      ubah({ versiBaru: m.versionName, ukuran: m.apk.ukuran, perluCopot: false, diperiksaPada: Date.now() });
      await unduhApkDiam(m);
      return;
    } else if (k.jenis === "apk") {
      ubah({
        tahap: "apk_tersedia",
        versiBaru: m.versionName,
        ukuran: m.apk.ukuran,
        perluCopot: k.perluCopot,
        diperiksaPada: Date.now(),
      });
    } else {
      ubah({ tahap: "terbaru", versiBaru: undefined, diperiksaPada: Date.now() });
    }
  } catch (e) {
    ubah({
      tahap: manual ? "galat" : "diam",
      pesan: manual ? (e instanceof Error ? e.message : String(e)) : undefined,
      diperiksaPada: Date.now(),
    });
  } finally {
    sedangMemeriksaApk = false;
  }
}

async function mulaiApk(): Promise<void> {
  try {
    await plugin().addListener("progresUnduh", (d) => ubah({ diterima: d.diterima, total: d.total }));
    // Versi yang sedang berjalan terbuka dengan baik: paket web baru tidak dipulihkan ke versi lama.
    await plugin().tandaiSehat();
  } catch (e) {
    console.warn("Plugin pembaruan belum tersedia di APK ini:", e);
  }
}

async function unduhApkDiam(m: ManifesVersi): Promise<void> {
  ubah({ tahap: "apk_mengunduh", diterima: 0, total: m.apk.ukuran, pesan: undefined });
  try {
    await plugin().unduhApk({ url: `${URL_RILIS}/${m.apk.berkas}`, sha256: m.apk.sha256 });
    ubah({ tahap: "apk_siap", ditunda: false, versiBaru: m.versionName });
  } catch (e) {
    ubah({ tahap: "apk_tersedia", perluCopot: false, pesan: e instanceof Error ? e.message : String(e) });
  }
}

/** Buka pemasang Android untuk APK yang sudah terunduh (pemberitahuan "Pembaruan siap dipasang"). */
export async function pasangApkTerunduh(): Promise<void> {
  try {
    const hasil = await plugin().pasangApk();
    if (hasil.perluIzin) {
      ubah({ pesan: "Izinkan aplikasi ini memasang aplikasi di halaman yang terbuka, lalu ketuk Pasang lagi." });
    }
  } catch (e) {
    // Berkas hilang (mis. dibersihkan Android): unduh ulang lewat menu Akun.
    ubah({ tahap: "apk_tersedia", perluCopot: false, pesan: e instanceof Error ? e.message : String(e) });
  }
}

/** Unduh paket web yang tertunda atau APK baru lalu buka pemasang Android. */
export async function unduhPembaruan(): Promise<void> {
  const m = manifesTerakhir;
  if (!m) return;
  if (status.tahap === "web_tersedia") {
    await unduhPaketWeb(m);
    return;
  }
  if (status.tahap !== "apk_tersedia" || !NAMA_BERKAS_AMAN.test(m.apk.berkas)) return;
  ubah({ tahap: "apk_mengunduh", diterima: 0, total: m.apk.ukuran, pesan: undefined });
  try {
    await plugin().unduhApk({ url: `${URL_RILIS}/${m.apk.berkas}`, sha256: m.apk.sha256 });
    const hasil = await plugin().pasangApk();
    ubah({
      tahap: "apk_tersedia",
      pesan: hasil.perluIzin
        ? "Izinkan aplikasi ini memasang aplikasi di halaman yang terbuka, lalu ketuk lagi."
        : "Pemasang Android terbuka. Ketuk Perbarui atau Pasang di sana.",
    });
  } catch (e) {
    ubah({ tahap: "apk_tersedia", pesan: e instanceof Error ? e.message : String(e) });
  }
}

/* ---------- umum ---------- */

let sudahMulai = false;
let cekTerakhir = 0;

/** Periksa pembaruan sekarang (tombol di menu Akun). Pembaruan otomatis tetap berjalan. */
export async function periksaPembaruanSekarang(): Promise<void> {
  cekTerakhir = Date.now();
  if (diApk) await periksaApk(true);
  else await periksaPwa(true);
}

async function periksaOtomatis(): Promise<void> {
  if (Date.now() - cekTerakhir < JEDA_MIN_CEK_OTOMATIS_MS) return;
  cekTerakhir = Date.now();
  if (diApk) await periksaApk(false);
  else await periksaPwa(false);
}

/** Pakai versi baru sekarang: muat ulang aplikasi. */
export async function muatUlangKeVersiBaru(): Promise<void> {
  if (diApk) {
    try {
      await plugin().muatUlangSekarang();
    } catch (e) {
      ubah({ tahap: "galat", pesan: e instanceof Error ? e.message : String(e) });
    }
    return;
  }
  if (perbaruiSW) {
    await perbaruiSW(true);
    // Bila service worker baru tidak memicu pemuatan ulang (mis. tab lain masih memegang yang lama), muat ulang sendiri.
    setTimeout(() => window.location.reload(), 1500);
  } else {
    window.location.reload();
  }
}

/** Dipanggil sekali dari main.tsx. */
export function mulaiPembaruanOtomatis(): void {
  if (sudahMulai || typeof window === "undefined") return;
  sudahMulai = true;
  if (diApk) void mulaiApk().then(() => periksaOtomatis());
  else {
    mulaiPwa();
    // Pemeriksaan pertama setelah service worker terdaftar.
    setTimeout(() => void periksaOtomatis(), 8000);
  }
  setInterval(() => {
    if (document.visibilityState === "visible") {
      cekTerakhir = 0;
      void periksaOtomatis();
    }
  }, JEDA_CEK_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void periksaOtomatis();
  });
  window.addEventListener("online", () => void periksaOtomatis());
}
