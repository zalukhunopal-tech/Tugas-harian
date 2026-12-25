# Panduan untuk agen AI (Antigravity, Claude, dan lainnya)

Repo ini (aplikasi **Catatan Keuangan Harian**) diubah oleh beberapa pihak: pemilik repo, Google AI Studio
(sinkron dua arah dengan `main`), Claude, dan Google Antigravity. Berkas ini adalah aturan bersama untuk
semua agen. Aturan pemeriksaan perubahan di [CLAUDE.md](CLAUDE.md) berlaku juga untuk agen lain.

## 1. Sebelum mengedit apa pun

1. `git fetch origin`, lalu bandingkan cabang kerja dengan remote dan `main`
   (`git status -sb`, `git log --oneline HEAD..origin/<cabang>`, `git log --oneline HEAD..origin/main`).
2. Bila ada commit baru di remote, **gabungkan dulu** (`git merge origin/main`) lalu baca ulang berkas yang akan
   diubah. Jangan mengedit dari salinan lama dan jangan menimpa kerja pihak lain. Bila bentrok dan tidak jelas
   mana yang benar, tanyakan kepada pemilik repo.
3. **Satu sisi dalam satu waktu.** Jangan bekerja bersamaan dengan AI Studio atau Claude di berkas yang sama.
   Bila ada PR terbuka dari pihak lain yang menyentuh berkas yang sama, sebutkan kepada pemilik repo.
4. Sebelum push: `git fetch origin` lagi dan pastikan cabang tidak tertinggal. **Tidak boleh force-push**
   atau menulis ulang riwayat tanpa izin eksplisit pemilik repo.
5. Sebutkan hasil pemeriksaan di laporan (mis. "tidak ada perubahan baru di remote").

## 2. Alur kerja: cabang, PR, merge

- Kerjakan di **cabang baru** (mis. `feat/...`, `fix/...`), lalu buka **pull request** ke `main`.
- **Jangan merge ke `main` sendiri.** Pemilik repo menyetujui setiap merge.
- **Setiap perubahan tampilan diperlihatkan dulu** (gambar, tangkapan layar, atau pratinjau) dan baru dibangun
  setelah pemilik setuju.
- Jangan aktifkan "Require a pull request" pada `main` (AI Studio mendorong langsung ke `main`).
- Pesan commit dan judul PR dalam bahasa Indonesia, singkat dan jelas.

## 3. Berkas yang dikelola Google AI Studio

`package.json`, `package-lock.json`, `vite.config.ts`, `server.ts`, `firebase-applet-config.json`,
`metadata.json`: **ubah hanya bila benar-benar perlu**, dan sebutkan di PR. AI Studio harus mengimpor versi
terbaru dari GitHub sebelum mengedit lagi, supaya tidak mendorong kembali versi lama.

## 4. Repo ini PUBLIK

Jangan pernah menulis ke repo (kode, komentar, uji, dokumen, pesan commit):
- data pribadi (nama asli, email, nomor HP, alamat, nomor rekening), isi transaksi nyata;
- ID folder/berkas Google Drive, URL Web App Apps Script, token, kunci API, sandi;
- nilai GitHub Secrets.

Data uji memakai nama dan angka rekaan. `scripts/periksa_data_pribadi.sh` dan workflow *Keamanan & uji*
memeriksa ini; keduanya harus lolos.

## 5. Teknologi dan perintah

- React 18 + TypeScript + Vite 5, PWA (`vite-plugin-pwa`), APK Android lewat Capacitor 9 (folder `android/`).
- Pasang: `npm ci --ignore-scripts`. Jalankan: `npm run dev` (port 3000). Build: `npm run build`.
- Periksa sebelum PR: `npx tsc --noEmit`, `npx vite build`, `bash scripts/periksa_data_pribadi.sh`, dan uji yang
  relevan di `scripts/uji_*.ts` (`npx tsx scripts/uji_timesheet.ts`, `npx tsx scripts/uji_pembaruan_aplikasi.ts`, dst.).
- Capacitor CLI butuh Node 24: `npx -y -p node@24 node node_modules/@capacitor/cli/bin/capacitor sync android`.
- Tidak ada `npm test`; uji berupa skrip `npx tsx`.

## 6. Build, rilis, dan Secrets (GitHub Actions)

- `pages.yml`: setiap push ke `main` membangun dan menerbitkan situs GitHub Pages.
- `keamanan.yml`: pola rahasia, data pribadi, sintaks `Code.gs`, dan `tsc --noEmit`.
- `build-android.yml`: membangun APK; push ke `main` menerbitkan APK, `versi.json`, dan (bila kunci tetap) paket
  web `catatan-keuangan-web.zip` ke rilis `android-latest`. PR menyimpan APK sebagai artefak.
- Secrets diisi **hanya oleh pemilik repo** di Settings > Secrets: `VITE_TITIK_TAPAK_URL`, `VITE_TITIK_TAPAK_TOKEN`,
  `VITE_TITIK_TAPAK_DAFTAR_URL`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`. Agen tidak membaca, menyalin, atau mengubah nilainya, dan tidak membuat kunci baru.
- Mengubah sesuatu di `android/`, `capacitor.config.ts`, atau versi plugin Capacitor mengubah **sidik native**:
  HP harus memasang APK baru (tidak cukup pembaruan web). Sebutkan di PR bila itu terjadi.

## 7. Aturan aplikasi yang wajib dijaga

- **Sinkron Drive**: tarik dulu baru kirim (`GalatBelumTarik`); profil pelapor kosong tidak menimpa yang terisi.
- **Data bersama** (Tahap 27, `src/lib/dataBersama.ts`): akun yang menyambung memakai folder Keuangan milik akun lain dan
  partisi lokal terpisah. Jangan membuat folder pengganti saat folder itu gagal dibuka, jangan menulis PIN ke folder
  bersama, dan kunci penyimpanan baru yang berisi data keuangan harus didaftarkan di `KUNCI_BERSAMA`. Uji:
  `npx tsx scripts/uji_data_bersama.ts`.
- **Timesheet**: berkas timesheet milik pengguna di folder Keuangan hanya **dibaca**; aplikasi menulis hanya ke
  berkas yang ia buat sendiri (`timesheetDibuatApp`). Bila cara membaca berubah, naikkan
  `VERSI_PEMBACA_TIMESHEET` di `src/lib/timesheetDrive.ts`.
- **Pembaruan otomatis** ada di `src/lib/pembaruanAplikasi.ts` (PWA dan APK) dan
  `android/.../PembaruanKeuanganPlugin.java`. Jangan mematikan pemeriksaan SHA-256 dan tanda tangan paket web.
- Ikon memakai `lucide-react` lewat `src/components/Simbol.tsx` (tanpa emoji baru); font Plus Jakarta Sans lokal.
- Tombol atau simbol mengambang tidak boleh saling tumpuk; label tidak boleh tertutup di layar 320 px.
- Teks antarmuka dalam bahasa Indonesia yang wajar.

## 8. Laporan setelah selesai

Tulis di PR: apa yang berubah (sebelum/sesudah), berkas AI Studio yang tersentuh, hasil pemeriksaan
(`tsc`, build, periksa data pribadi, uji), hasil pemeriksaan remote, dan apa yang belum dicek (mis. belum dicoba
di HP).
