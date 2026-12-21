#!/usr/bin/env bash
# Menyiapkan berkas pembaruan otomatis untuk APK Android yang sudah terpasang (mengikuti cara Titik Tapak):
#   - catatan-keuangan-web.zip : aset web APK, dipakai tanpa pasang ulang (hanya bila kunci tanda tangan TETAP)
#   - versi.json               : versi, sidik native, sertifikat APK, SHA-256, ukuran, tanda tangan paket web, catatan
# Paket web ditandatangani kunci privat keystore yang juga menandatangani APK. Aplikasi memeriksa tanda tangan itu
# dengan sertifikat APK terpasang, jadi paket yang tidak ditandatangani kunci rilis ditolak. Dengan kunci sementara
# (Secrets belum diisi) setiap build berkunci lain, jadi paket web tidak diterbitkan sama sekali.
#
# Variabel lingkungan:
#   VERSI_BUILD, SIDIK_NATIVE, ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD (wajib)
#   KUNCI_TETAP (1 = keystore dari GitHub Secrets; selain itu paket web tidak dibuat)
#   DIR_ASET   (bawaan: android/app/src/main/assets/public)
#   DIR_KELUAR (bawaan: dist-apk, harus sudah berisi catatan-keuangan-android.apk)
#   CATATAN    (opsional, satu baris ringkasan perubahan)
set -euo pipefail

: "${VERSI_BUILD:?}" "${SIDIK_NATIVE:?}" "${ANDROID_KEYSTORE_PATH:?}" "${ANDROID_KEYSTORE_PASSWORD:?}"
DIR_SKRIP="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIR_ASET="${DIR_ASET:-android/app/src/main/assets/public}"
DIR_KELUAR="${DIR_KELUAR:-dist-apk}"
APK="$DIR_KELUAR/catatan-keuangan-android.apk"
ZIP="$DIR_KELUAR/catatan-keuangan-web.zip"
SEMENTARA="$(mktemp -d)"
trap 'rm -rf "$SEMENTARA"' EXIT

test -f "$APK"
test -f "$DIR_ASET/index.html"

# Sidik sertifikat APK (SHA-256 DER): aplikasi membandingkannya dengan APK terpasang untuk tahu perlu copot atau tidak.
SERTIFIKAT=""
if node "$DIR_SKRIP/sertifikat-apk.mjs" "$APK" > "$SEMENTARA/sert-apk.pem"; then
  SERTIFIKAT="$(openssl x509 -in "$SEMENTARA/sert-apk.pem" -outform DER | sha256sum | cut -d' ' -f1)"
  echo "Sertifikat APK SHA-256: $SERTIFIKAT"
fi

rm -f "$ZIP"
TANDA_TANGAN=""
if [ "${KUNCI_TETAP:-0}" = "1" ]; then
  ZIP_ABS="$(cd "$DIR_KELUAR" && pwd)/catatan-keuangan-web.zip"
  (cd "$DIR_ASET" && zip -q -r -X "$ZIP_ABS" .)

  ambil_p12() {
    openssl pkcs12 -in "$ANDROID_KEYSTORE_PATH" -passin env:ANDROID_KEYSTORE_PASSWORD "$@" 2>/dev/null ||
      openssl pkcs12 -legacy -in "$ANDROID_KEYSTORE_PATH" -passin env:ANDROID_KEYSTORE_PASSWORD "$@" 2>/dev/null
  }
  if ambil_p12 -nocerts -nodes -out "$SEMENTARA/kunci.raw" && openssl pkey -in "$SEMENTARA/kunci.raw" -out "$SEMENTARA/kunci.pem" 2>/dev/null; then
    openssl dgst -sha256 -sign "$SEMENTARA/kunci.pem" -out "$SEMENTARA/web.sig" "$ZIP"
    # Paket web harus lolos pemeriksaan yang sama dengan di HP: diverifikasi dengan kunci publik sertifikat APK ini.
    if [ -s "$SEMENTARA/sert-apk.pem" ] &&
      openssl x509 -in "$SEMENTARA/sert-apk.pem" -pubkey -noout > "$SEMENTARA/publik-apk.pem" &&
      openssl dgst -sha256 -verify "$SEMENTARA/publik-apk.pem" -signature "$SEMENTARA/web.sig" "$ZIP" >/dev/null; then
      TANDA_TANGAN="$(base64 -w0 "$SEMENTARA/web.sig")"
    else
      echo "::warning::Kunci penanda tangan paket web tidak sama dengan sertifikat APK; paket web tidak diterbitkan (APK tetap)."
    fi
  else
    echo "::warning::Kunci privat tidak bisa dibaca dari keystore; paket web tidak diterbitkan (APK tetap)."
  fi
  rm -f "$SEMENTARA/kunci.raw" "$SEMENTARA/kunci.pem"
else
  echo "Kunci tanda tangan sementara: paket web tidak diterbitkan. Isi ANDROID_KEYSTORE_BASE64 dkk. di GitHub Secrets untuk pembaruan tanpa pasang ulang."
fi

if [ -z "$TANDA_TANGAN" ]; then
  rm -f "$ZIP"
fi

VERSI_BUILD="$VERSI_BUILD" SIDIK_NATIVE="$SIDIK_NATIVE" SERTIFIKAT="$SERTIFIKAT" TANDA_TANGAN="$TANDA_TANGAN" \
  CATATAN="${CATATAN:-}" APK="$APK" ZIP="$ZIP" KELUAR="$DIR_KELUAR/versi.json" node --input-type=module -e '
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
const e = process.env;
const ringkas = (berkas) => ({
  berkas: berkas.split("/").pop(),
  sha256: createHash("sha256").update(readFileSync(berkas)).digest("hex"),
  ukuran: statSync(berkas).size
});
const versi = Number(e.VERSI_BUILD);
const manifes = {
  skema: 1,
  versionCode: versi,
  versionName: `1.0.${versi}`,
  versiWeb: versi,
  sidikNative: e.SIDIK_NATIVE,
  ...(e.SERTIFIKAT ? { sertifikat: e.SERTIFIKAT } : {}),
  dibuatPada: new Date().toISOString(),
  catatan: (e.CATATAN || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5),
  apk: ringkas(e.APK)
};
if (e.TANDA_TANGAN && existsSync(e.ZIP)) manifes.web = { ...ringkas(e.ZIP), tandaTangan: e.TANDA_TANGAN };
writeFileSync(e.KELUAR, JSON.stringify(manifes, null, 2) + "\n");
console.log(`versi.json: versi ${versi}, sidik ${e.SIDIK_NATIVE}, paket web ${manifes.web ? "ada" : "tidak ada"}`);
'
