# Pembaruan otomatis aplikasi

## Situs dan PWA (iPhone, browser)

Service worker baru diunduh diam-diam saat aplikasi dibuka, setiap 30 menit, dan saat aplikasi dibuka lagi dari
latar belakang. Setelah selesai, pemberitahuan **Versi baru siap** tampil di atas menu bawah:
**Muat ulang** memakai versi baru sekarang, **Nanti** memakainya saat aplikasi dibuka berikutnya.
Pemeriksaan manual: Saya > Akun > Pembaruan aplikasi > *Periksa pembaruan sekarang*.

## APK Android

Setiap merge ke `main` menerbitkan ke rilis `android-latest`: APK, `versi.json`, dan (hanya dengan kunci tanda
tangan tetap) paket web `catatan-keuangan-web.zip` yang ditandatangani kunci yang sama dengan APK.

- **Pembaruan web tanpa pasang ulang**: bila bagian native tidak berubah, paket web diunduh diam-diam (langsung di
  Wi-Fi, di data seluler setelah diketuk), diperiksa SHA-256 dan tanda tangannya, lalu dipakai setelah
  *Muat ulang*. Paket yang gagal terbuka dipulihkan otomatis ke versi sebelumnya.
- **Pembaruan APK**: bila bagian native berubah (`android/`, `capacitor.config.ts`, versi plugin Capacitor), menu
  Akun menawarkan *Unduh dan pasang APK*; Android meminta satu ketukan konfirmasi.

### Syarat: kunci tanda tangan tetap (langkah pemilik repo)

Tanpa kunci tetap, setiap build memakai kunci sementara yang berbeda. Akibatnya paket web tidak diterbitkan dan
APK baru tidak bisa dipasang di atas APK lama (harus dicopot dulu; data yang belum disinkron ke Drive hilang).

1. Di laptop (WSL atau Git Bash), buat kunci sekali saja dan **simpan berkas serta sandinya baik-baik** (kunci
   yang hilang berarti semua HP harus copot-pasang lagi):
   ```bash
   keytool -genkeypair -keystore catatan-keuangan-release.p12 -storetype PKCS12 -alias keuangan \
     -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Catatan Keuangan"
   base64 -w0 catatan-keuangan-release.p12 > keystore-base64.txt
   ```
2. GitHub > repo Tugas-harian > Settings > Secrets and variables > Actions > New repository secret:
   - `ANDROID_KEYSTORE_BASE64`: isi `keystore-base64.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: sandi keystore
   - `ANDROID_KEY_ALIAS`: `keuangan`
   - `ANDROID_KEY_PASSWORD`: sandi kunci (kosongkan bila sama dengan sandi keystore)
3. Jangan commit berkas `.p12` atau `keystore-base64.txt` ke repo (repo publik).
4. Setelah merge berikutnya, copot APK lama **sekali terakhir** (sinkronkan data ke Drive dulu), lalu pasang APK
   dari rilis `android-latest`. Mulai dari situ pembaruan berjalan otomatis.
