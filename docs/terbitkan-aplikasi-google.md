# Menerbitkan aplikasi di Google Cloud (agar semua akun bisa sinkron)

Sejak Tahap 7 (Des 2026), akun baru masuk Google dengan **akses dasar** (`drive.file`): aplikasi hanya membuka
berkas yang ia buat sendiri di Drive akun itu (folder **Keuangan** dan isinya). Izin ini tidak wajib diverifikasi
Google, jadi aplikasi bisa diterbitkan dan setiap akun bisa masuk tanpa didaftarkan di Test users.

Akses penuh (`drive` dan `spreadsheets`) hanya diminta bila pemilik akun menyalakan **Akses Drive penuh** di panel
sinkron, atau saat membuka data yang dibagikan keluarga. Untuk izin itu Google menampilkan peringatan "aplikasi belum
diverifikasi"; pengguna bisa memilih **Lanjutan**, lalu **Buka … (tidak aman)**. Akun yang sudah ada sebelum Tahap 7
otomatis tetap memakai akses penuh.

## Langkah pemilik proyek (sekali saja)

1. Buka Google Cloud Console dan pilih proyek Firebase aplikasi ini (`projectId` di `firebase-applet-config.json`).
2. Buka **Google Auth Platform** (dulu **APIs & Services > OAuth consent screen**).
3. **Audience**: tekan **Publish app**, lalu **Confirm**. Status berubah menjadi **In production**.
4. Bila Google meminta verifikasi karena izin `.../auth/drive` atau `.../auth/spreadsheets` terdaftar di
   **Data Access**, hapus kedua izin itu dari daftar tersebut, simpan, lalu terbitkan lagi. Aplikasi tetap bisa
   memintanya saat dibutuhkan.
5. **Branding**: jangan unggah logo, karena logo membuat Google meminta verifikasi merek.

Setelah terbit, daftar Test users tidak dipakai lagi.
