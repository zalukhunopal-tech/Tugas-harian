# Akses Google Drive otomatis di APK (Tahap 23)

Kunci akses Google Drive dari Google selalu berlaku 1 jam. Sejak tahap 23, APK meminta kunci baru sendiri ke
Google Play services di HP di latar belakang, jadi Keluarga, Laporan Kegiatan dan Sinkron tidak perlu ketukan
"Perbarui akses Drive" lagi selama akun tetap masuk dan izinnya tidak dicabut. Di browser/PWA tetap perlu satu
ketukan setiap kunci habis, karena Google tidak memberi kunci jangka panjang tanpa server.

## Langkah sekali di Google Cloud

1. Buka Google Cloud Console, proyek yang sama dengan login Firebase aplikasi ini.
2. Masuk ke **Google Auth Platform → Clients → Create client**.
3. Pilih **Application type: Android**.
4. **Package name:** `id.zalukhu.catatankeuangan`.
5. **SHA-1 certificate fingerprint:** sidik SHA-1 kunci tanda tangan APK (kunci permanen di GitHub Secrets).
   Cara melihatnya dari APK yang sudah terbit: `apksigner verify --print-certs catatan-keuangan-android.apk`.
6. Simpan. Tidak ada rahasia yang perlu disalin ke aplikasi atau ke GitHub.
7. Pasang APK terbaru sekali, lalu buka Keluarga atau Laporan. Kali pertama Google bisa menampilkan layar izin
   Drive; sesudah itu kunci diperbarui sendiri.

Sebelum klien Android dibuat, Google menjawab kode 10 dan aplikasi otomatis kembali ke cara lama (tombol
"Perbarui akses Drive sekarang" lewat browser), jadi tidak ada yang rusak.
