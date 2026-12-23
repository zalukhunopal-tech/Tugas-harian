/**
 * Uji jalur biometrik (Tahap 6, Des 2026) di luar APK: tanpa WebAuthn, biometrik tidak dianggap tersedia,
 * dan kunci yang diaktifkan di APK tidak membuka aplikasi di browser (kembali ke PIN).
 * Jalankan: npx tsx scripts/uji_biometrik.ts
 */
const simpanUji = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (simpanUji.has(k) ? simpanUji.get(k)! : null),
  setItem: (k: string, v: string) => void simpanUji.set(k, String(v)),
  removeItem: (k: string) => void simpanUji.delete(k),
};
import { sudahTerbukaDiPerangkat, tandaiTerbukaDiPerangkat, lupakanTerbukaDiPerangkat } from "../src/lib/appLock";
import { ID_BIOMETRIK_NATIVE, authenticateBiometric, denganBatasWaktu, isWebAuthnSupported, registerBiometric } from "../src/lib/appLock";

function pastikan(kondisi: boolean, pesan: string) {
  if (!kondisi) {
    console.error("GAGAL:", pesan);
    process.exit(1);
  }
  console.log("ok -", pesan);
}

pastikan((await isWebAuthnSupported()) === false, "tanpa WebAuthn dan bukan APK: biometrik tidak tersedia");
pastikan((await registerBiometric()) === null, "tanpa WebAuthn: pendaftaran tidak menghasilkan kunci");
pastikan((await authenticateBiometric(ID_BIOMETRIK_NATIVE)) === false, "kunci dari APK di browser: kembali ke PIN");
const tidakPernahMenjawab = new Promise<boolean>(() => undefined);
pastikan((await denganBatasWaktu(tidakPernahMenjawab, 50, false)) === false, "dialog yang tidak menjawab dianggap gagal setelah batas waktu");
pastikan((await denganBatasWaktu(Promise.resolve(true), 50, false)) === true, "dialog yang berhasil tetap berhasil");
pastikan((await denganBatasWaktu(Promise.reject(new Error("batal")), 50, false)) === false, "dialog yang dibatalkan dianggap gagal");
pastikan(sudahTerbukaDiPerangkat() === false, "perangkat baru: PIN diminta");
tandaiTerbukaDiPerangkat();
pastikan(sudahTerbukaDiPerangkat() === true, "setelah dibuka sekali: PIN tidak diminta lagi");
lupakanTerbukaDiPerangkat();
pastikan(sudahTerbukaDiPerangkat() === false, "setelah keluar akun: PIN diminta lagi");
console.log("SEMUA UJI BIOMETRIK LULUS");
