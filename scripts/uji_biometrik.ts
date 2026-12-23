/**
 * Uji jalur biometrik (Tahap 6, Des 2026) di luar APK: tanpa WebAuthn, biometrik tidak dianggap tersedia,
 * dan kunci yang diaktifkan di APK tidak membuka aplikasi di browser (kembali ke PIN).
 * Jalankan: npx tsx scripts/uji_biometrik.ts
 */
import { ID_BIOMETRIK_NATIVE, authenticateBiometric, isWebAuthnSupported, registerBiometric } from "../src/lib/appLock";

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
console.log("SEMUA UJI BIOMETRIK LULUS");
