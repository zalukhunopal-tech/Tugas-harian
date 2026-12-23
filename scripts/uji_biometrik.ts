/**
 * Uji jalur biometrik (Tahap 6, Des 2026) di luar APK: tanpa WebAuthn, biometrik tidak dianggap tersedia,
 * dan kunci yang diaktifkan di APK tidak membuka aplikasi di browser (kembali ke PIN).
 * Jalankan: npx tsx scripts/uji_biometrik.ts
 */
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
console.log("SEMUA UJI BIOMETRIK LULUS");
