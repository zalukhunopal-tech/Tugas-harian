package id.zalukhu.catatankeuangan;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * PEMBARUAN OTOMATIS CATATAN KEUANGAN (mengikuti cara Titik Tapak)
 *
 * 1. Pembaruan APK: mengunduh APK baru dari rilis GitHub, memeriksa SHA-256, lalu membuka pemasang Android.
 *    Android selalu meminta satu ketukan konfirmasi untuk APK di luar Play Store; APK yang ditandatangani
 *    kunci lain ditolak sistem, jadi APK palsu tidak bisa menimpa aplikasi.
 * 2. Pembaruan web tanpa pasang ulang: paket aset web (zip) diunduh, diperiksa SHA-256 DAN tanda tangannya
 *    dengan kunci publik sertifikat yang menandatangani APK ini (paket tanpa tanda tangan kunci rilis ditolak),
 *    diekstrak ke penyimpanan aplikasi, lalu dipakai Capacitor (serverBasePath) saat aplikasi dibuka lagi.
 * 3. Pemulihan otomatis: paket web baru wajib melapor sehat (tandaiSehat) saat pertama dibuka. Bila tidak,
 *    pembukaan berikutnya kembali ke paket sehat terakhir atau aset bawaan APK (periksaSebelumMuat).
 */
@CapacitorPlugin(name = "PembaruanKeuangan")
public class PembaruanKeuanganPlugin extends Plugin {

    static final String PREFS = "KeuanganPembaruan";
    static final String PREFS_CAPACITOR = "CapWebViewSettings";
    static final String KUNCI_JALUR_CAPACITOR = "serverBasePath";
    static final String K_UJI_JALUR = "ujiJalur";
    static final String K_UJI_VERSI = "ujiVersi";
    static final String K_UJI_KALI = "ujiKali";
    static final String K_SEHAT = "jalurSehat";
    static final String K_VERSI_GAGAL = "versiGagal";
    static final String FOLDER_BUNDEL = "bundel-web";

    private static final int BATAS_TEKS_BYTE = 512 * 1024;
    private static final long BATAS_EKSTRAK_BYTE = 300L * 1024 * 1024;
    private static final int BATAS_JUMLAH_BERKAS = 5000;

    private final ExecutorService pekerja = Executors.newSingleThreadExecutor();
    private volatile boolean sedangMengunduh = false;

    /**
     * Dipanggil MainActivity SEBELUM bridge Capacitor dibuat. Paket web yang belum terbukti sehat hanya
     * diberi satu kali kesempatan dibuka; bila gagal melapor sehat, dikembalikan ke paket sehat terakhir.
     */
    public static void periksaSebelumMuat(Context ctx) {
        try {
            SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String uji = p.getString(K_UJI_JALUR, "");
            if (uji == null || uji.isEmpty()) return;
            SharedPreferences cap = ctx.getSharedPreferences(PREFS_CAPACITOR, Context.MODE_PRIVATE);
            String aktif = cap.getString(KUNCI_JALUR_CAPACITOR, "");
            if (!uji.equals(aktif)) {
                // APK baru dipasang (Capacitor mengosongkan jalur) atau sudah dipulihkan: tidak ada uji tertunda
                p.edit().remove(K_UJI_JALUR).remove(K_UJI_VERSI).remove(K_UJI_KALI).commit();
                return;
            }
            int kali = p.getInt(K_UJI_KALI, 0) + 1;
            if (kali > 1) {
                String sehat = p.getString(K_SEHAT, "");
                String kembali = sehat != null && !sehat.isEmpty() && new File(sehat, "index.html").exists() ? sehat : "";
                cap.edit().putString(KUNCI_JALUR_CAPACITOR, kembali).commit();
                p.edit()
                    .putInt(K_VERSI_GAGAL, p.getInt(K_UJI_VERSI, 0))
                    .remove(K_UJI_JALUR)
                    .remove(K_UJI_VERSI)
                    .remove(K_UJI_KALI)
                    .commit();
                hapusFolder(new File(uji));
            } else {
                p.edit().putInt(K_UJI_KALI, kali).commit();
            }
        } catch (Exception ignored) {
            // Jangan pernah menghalangi aplikasi terbuka
        }
    }

    @Override
    protected void handleOnDestroy() {
        pekerja.shutdownNow();
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject hasil = new JSObject();
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long kode = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            hasil.put("versionCode", kode);
            hasil.put("versionName", pi.versionName != null ? pi.versionName : "");
        } catch (Exception e) {
            hasil.put("versionCode", 0);
            hasil.put("versionName", "");
        }
        SharedPreferences p = prefs();
        hasil.put("sidikNative", BuildConfig.SIDIK_NATIVE);
        hasil.put("versiGagal", p.getInt(K_VERSI_GAGAL, 0));
        hasil.put("jaringanTerukur", jaringanTerukur());
        hasil.put("bisaPasangPaket", bisaPasangPaket());
        hasil.put("adaApkTerunduh", berkasApk().exists());
        String sertifikat = "";
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            sertifikat = heks(md.digest(sertifikatAplikasi(getContext()).toByteArray()));
        } catch (Exception ignored) {
            // Sertifikat tidak terbaca: aplikasi menganggapnya sama dan tidak meminta copot
        }
        hasil.put("sertifikat", sertifikat);
        hasil.put("versiSiap", p.getString(K_UJI_JALUR, "").isEmpty() ? 0 : p.getInt(K_UJI_VERSI, 0));
        call.resolve(hasil);
    }

    @PluginMethod
    public void ambilTeks(PluginCall call) {
        String url = call.getString("url");
        if (!urlAman(url)) {
            call.reject("Alamat pembaruan tidak sah.");
            return;
        }
        pekerja.execute(() -> {
            HttpURLConnection kon = null;
            try {
                kon = buka(url);
                try (InputStream in = kon.getInputStream()) {
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] b = new byte[8192];
                    int n;
                    while ((n = in.read(b)) != -1) {
                        buf.write(b, 0, n);
                        if (buf.size() > BATAS_TEKS_BYTE) throw new IOException("Berkas versi terlalu besar.");
                    }
                    JSObject hasil = new JSObject();
                    hasil.put("teks", buf.toString("UTF-8"));
                    call.resolve(hasil);
                }
            } catch (Exception e) {
                call.reject("Gagal memeriksa pembaruan: " + pesan(e));
            } finally {
                if (kon != null) kon.disconnect();
            }
        });
    }

    @PluginMethod
    public void unduhApk(PluginCall call) {
        String url = call.getString("url");
        String sha = call.getString("sha256", "");
        if (!urlAman(url) || sha == null || sha.length() != 64) {
            call.reject("Data pembaruan APK tidak lengkap.");
            return;
        }
        if (sedangMengunduh) {
            call.reject("Unduhan lain sedang berjalan.");
            return;
        }
        sedangMengunduh = true;
        pekerja.execute(() -> {
            File tujuan = berkasApk();
            File sementara = new File(tujuan.getParentFile(), "unduhan.apk.part");
            try {
                String hasilSha = unduh(url, sementara, "apk");
                if (!hasilSha.equalsIgnoreCase(sha)) {
                    sementara.delete();
                    call.reject("APK yang diunduh rusak (SHA-256 tidak cocok). Coba lagi.");
                    return;
                }
                if (tujuan.exists()) tujuan.delete();
                if (!sementara.renameTo(tujuan)) throw new IOException("Tidak bisa menyimpan APK.");
                JSObject hasil = new JSObject();
                hasil.put("siap", true);
                call.resolve(hasil);
            } catch (Exception e) {
                sementara.delete();
                call.reject("Unduhan APK gagal: " + pesan(e));
            } finally {
                sedangMengunduh = false;
            }
        });
    }

    @PluginMethod
    public void pasangApk(PluginCall call) {
        File apk = berkasApk();
        if (!apk.exists()) {
            call.reject("APK belum diunduh.");
            return;
        }
        JSObject hasil = new JSObject();
        if (!bisaPasangPaket()) {
            try {
                Intent izin = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                izin.setData(Uri.parse("package:" + getContext().getPackageName()));
                getActivity().startActivity(izin);
            } catch (Exception ignored) {
                // Halaman izin tidak tersedia di HP ini
            }
            hasil.put("perluIzin", true);
            call.resolve(hasil);
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent pasang = new Intent(Intent.ACTION_VIEW);
            pasang.setDataAndType(uri, "application/vnd.android.package-archive");
            pasang.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(pasang);
            hasil.put("dibuka", true);
            call.resolve(hasil);
        } catch (Exception e) {
            call.reject("Pemasang Android tidak bisa dibuka: " + pesan(e));
        }
    }

    @PluginMethod
    public void unduhBundelWeb(PluginCall call) {
        String url = call.getString("url");
        String sha = call.getString("sha256", "");
        String tandaTangan = call.getString("tandaTangan", "");
        Integer versi = call.getInt("versi");
        if (!urlAman(url) || sha == null || sha.length() != 64 || tandaTangan == null || tandaTangan.isEmpty() || versi == null || versi <= 0) {
            call.reject("Data paket pembaruan tidak lengkap.");
            return;
        }
        if (sedangMengunduh) {
            call.reject("Unduhan lain sedang berjalan.");
            return;
        }
        sedangMengunduh = true;
        pekerja.execute(() -> {
            File zip = new File(folderCache(), "bundel-web.zip.part");
            File folder = new File(new File(getContext().getFilesDir(), FOLDER_BUNDEL), "v" + versi);
            try {
                String hasilSha = unduh(url, zip, "web");
                if (!hasilSha.equalsIgnoreCase(sha)) throw new IOException("SHA-256 paket tidak cocok.");
                if (!tandaTanganSah(zip, tandaTangan)) throw new IOException("Tanda tangan paket tidak sah.");
                hapusFolder(folder);
                ekstrak(zip, folder);
                if (!new File(folder, "index.html").exists()) throw new IOException("Paket tidak berisi index.html.");
                // Dipakai Capacitor saat aplikasi dibuka berikutnya; uji sehat dimulai dari nol
                getContext()
                    .getSharedPreferences(PREFS_CAPACITOR, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KUNCI_JALUR_CAPACITOR, folder.getAbsolutePath())
                    .commit();
                prefs()
                    .edit()
                    .putString(K_UJI_JALUR, folder.getAbsolutePath())
                    .putInt(K_UJI_VERSI, versi)
                    .putInt(K_UJI_KALI, 0)
                    .commit();
                JSObject hasil = new JSObject();
                hasil.put("siap", true);
                call.resolve(hasil);
            } catch (Exception e) {
                hapusFolder(folder);
                call.reject("Pembaruan web gagal: " + pesan(e));
            } finally {
                zip.delete();
                sedangMengunduh = false;
            }
        });
    }

    @PluginMethod
    public void muatUlangSekarang(PluginCall call) {
        String uji = prefs().getString(K_UJI_JALUR, "");
        if (uji == null || uji.isEmpty() || !new File(uji, "index.html").exists()) {
            call.reject("Belum ada pembaruan yang siap.");
            return;
        }
        // Dimuat sekarang = satu kesempatan terpakai; bila tidak melapor sehat, pembukaan berikutnya dipulihkan
        prefs().edit().putInt(K_UJI_KALI, 1).commit();
        call.resolve();
        getActivity().runOnUiThread(() -> getBridge().setServerBasePath(uji));
    }

    @PluginMethod
    public void tandaiSehat(PluginCall call) {
        SharedPreferences p = prefs();
        String uji = p.getString(K_UJI_JALUR, "");
        String jalan = getBridge().getServerBasePath();
        String aktifCap = getContext().getSharedPreferences(PREFS_CAPACITOR, Context.MODE_PRIVATE).getString(KUNCI_JALUR_CAPACITOR, "");
        SharedPreferences.Editor ed = p.edit();
        if (uji != null && !uji.isEmpty() && uji.equals(jalan)) {
            ed.putString(K_SEHAT, uji).remove(K_UJI_JALUR).remove(K_UJI_VERSI).remove(K_UJI_KALI);
        } else if (uji != null && !uji.isEmpty() && !uji.equals(aktifCap)) {
            ed.remove(K_UJI_JALUR).remove(K_UJI_VERSI).remove(K_UJI_KALI);
            uji = "";
        }
        if (aktifCap == null || aktifCap.isEmpty()) ed.remove(K_SEHAT);
        ed.commit();
        // Paket lama yang tidak dipakai lagi dibuang agar penyimpanan HP tidak penuh
        File akar = new File(getContext().getFilesDir(), FOLDER_BUNDEL);
        File[] isi = akar.listFiles();
        if (isi != null) {
            for (File f : isi) {
                String jalur = f.getAbsolutePath();
                if (jalur.equals(jalan) || jalur.equals(uji) || jalur.equals(aktifCap)) continue;
                hapusFolder(f);
            }
        }
        call.resolve();
    }

    // ---------------------------------------------------------------------------------------------

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private File folderCache() {
        File f = new File(getContext().getCacheDir(), "pembaruan");
        if (!f.exists()) f.mkdirs();
        return f;
    }

    private File berkasApk() {
        return new File(folderCache(), "catatan-keuangan-baru.apk");
    }

    private boolean bisaPasangPaket() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private boolean jaringanTerukur() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            return cm == null || cm.isActiveNetworkMetered();
        } catch (Exception e) {
            return true;
        }
    }

    static boolean urlAman(String url) {
        return url != null && url.toLowerCase(Locale.ROOT).startsWith("https://");
    }

    private static HttpURLConnection buka(String url) throws IOException {
        HttpURLConnection kon = (HttpURLConnection) new URL(url).openConnection();
        kon.setInstanceFollowRedirects(true);
        kon.setConnectTimeout(20000);
        kon.setReadTimeout(60000);
        kon.setRequestProperty("User-Agent", "CatatanKeuangan-Android");
        kon.setRequestProperty("Cache-Control", "no-cache");
        int kode = kon.getResponseCode();
        if (kode < 200 || kode >= 300) {
            kon.disconnect();
            throw new IOException("server menjawab " + kode);
        }
        if (!urlAman(kon.getURL().toString())) {
            kon.disconnect();
            throw new IOException("dialihkan ke alamat tidak aman");
        }
        return kon;
    }

    /** Mengunduh ke berkas sambil mengirim progres ke JS; mengembalikan SHA-256 heksadesimal */
    private String unduh(String url, File tujuan, String jenis) throws Exception {
        HttpURLConnection kon = buka(url);
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        long total = kon.getContentLengthLong();
        long diterima = 0;
        long kirimTerakhir = 0;
        try (InputStream in = kon.getInputStream(); OutputStream out = new FileOutputStream(tujuan)) {
            byte[] b = new byte[64 * 1024];
            int n;
            while ((n = in.read(b)) != -1) {
                out.write(b, 0, n);
                md.update(b, 0, n);
                diterima += n;
                long sekarang = System.currentTimeMillis();
                if (sekarang - kirimTerakhir > 250) {
                    kirimTerakhir = sekarang;
                    kirimProgres(jenis, diterima, total);
                }
            }
        } finally {
            kon.disconnect();
        }
        kirimProgres(jenis, diterima, total > 0 ? total : diterima);
        return heks(md.digest());
    }

    private void kirimProgres(String jenis, long diterima, long total) {
        JSObject data = new JSObject();
        data.put("jenis", jenis);
        data.put("diterima", diterima);
        data.put("total", total);
        notifyListeners("progresUnduh", data);
    }

    /** Tanda tangan paket wajib dibuat dengan kunci privat yang juga menandatangani APK terpasang */
    private boolean tandaTanganSah(File berkas, String tandaTanganBase64) {
        try {
            return verifikasiTandaTangan(kunciPublikAplikasi(getContext()), berkas, tandaTanganBase64);
        } catch (Exception e) {
            return false;
        }
    }

    static boolean verifikasiTandaTangan(PublicKey kunci, File berkas, String tandaTanganBase64) {
        try {
            String alg = "EC".equalsIgnoreCase(kunci.getAlgorithm()) ? "SHA256withECDSA" : "SHA256withRSA";
            java.security.Signature v = java.security.Signature.getInstance(alg);
            v.initVerify(kunci);
            try (InputStream in = new FileInputStream(berkas)) {
                byte[] b = new byte[64 * 1024];
                int n;
                while ((n = in.read(b)) != -1) v.update(b, 0, n);
            }
            return v.verify(Base64.decode(tandaTanganBase64, Base64.DEFAULT));
        } catch (Exception e) {
            return false;
        }
    }

    static PublicKey kunciPublikAplikasi(Context ctx) throws Exception {
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        return cf.generateCertificate(new ByteArrayInputStream(sertifikatAplikasi(ctx).toByteArray())).getPublicKey();
    }

    /** Sertifikat yang menandatangani APK terpasang (dipakai untuk memeriksa paket web dan sidik sertifikat) */
    @SuppressWarnings("deprecation")
    static android.content.pm.Signature sertifikatAplikasi(Context ctx) throws Exception {
        PackageManager pm = ctx.getPackageManager();
        android.content.pm.Signature[] daftar;
        if (Build.VERSION.SDK_INT >= 28) {
            PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
            daftar = pi.signingInfo.getApkContentsSigners();
        } else {
            PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
            daftar = pi.signatures;
        }
        if (daftar == null || daftar.length == 0) throw new IOException("Sertifikat aplikasi tidak ditemukan.");
        return daftar[0];
    }

    /** Ekstrak zip dengan perlindungan zip-slip, batas ukuran, dan batas jumlah berkas */
    static void ekstrak(File zip, File folder) throws IOException {
        if (!folder.exists() && !folder.mkdirs()) throw new IOException("Folder paket tidak bisa dibuat.");
        String akar = folder.getCanonicalPath() + File.separator;
        long total = 0;
        int jumlah = 0;
        try (ZipInputStream zin = new ZipInputStream(new FileInputStream(zip))) {
            ZipEntry e;
            byte[] b = new byte[64 * 1024];
            while ((e = zin.getNextEntry()) != null) {
                if (++jumlah > BATAS_JUMLAH_BERKAS) throw new IOException("Paket berisi terlalu banyak berkas.");
                File keluar = new File(folder, e.getName());
                if (!keluar.getCanonicalPath().startsWith(akar)) throw new IOException("Jalur berkas paket tidak sah.");
                if (e.isDirectory()) {
                    keluar.mkdirs();
                    continue;
                }
                File induk = keluar.getParentFile();
                if (induk != null && !induk.exists()) induk.mkdirs();
                try (OutputStream out = new FileOutputStream(keluar)) {
                    int n;
                    while ((n = zin.read(b)) != -1) {
                        total += n;
                        if (total > BATAS_EKSTRAK_BYTE) throw new IOException("Paket terlalu besar.");
                        out.write(b, 0, n);
                    }
                }
            }
        }
    }

    static void hapusFolder(File f) {
        if (f == null || !f.exists()) return;
        File[] isi = f.listFiles();
        if (isi != null) for (File c : isi) hapusFolder(c);
        f.delete();
    }

    private static String heks(byte[] b) {
        StringBuilder sb = new StringBuilder(b.length * 2);
        for (byte x : b) sb.append(String.format(Locale.ROOT, "%02x", x));
        return sb.toString();
    }

    private static String pesan(Exception e) {
        String m = e.getMessage();
        return m == null || m.isEmpty() ? e.getClass().getSimpleName() : m;
    }
}
