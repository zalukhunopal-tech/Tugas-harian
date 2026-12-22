package id.zalukhu.catatankeuangan;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Plugin Capacitor native untuk:
 * 1. Login Google & sinkronisasi Google Drive di APK Android (tanpa blokir WebView Google):
 *    membuka browser sistem (diutamakan Chrome) menuju halaman jembatan auth resmi di GitHub Pages
 *    dengan token state sekali pakai, lalu menerima callback deep-link eksklusif ke paket aplikasi ini
 *    (catatankeuangan://auth-callback).
 * 2. Umpan balik getar (haptic) native Android yang andal pada Android 8–16+.
 */
@CapacitorPlugin(name = "GoogleAuthAndroid")
public class GoogleAuthAndroidPlugin extends Plugin {

    public static final String SCHEME_CALLBACK = "catatankeuangan";
    public static final String HOST_CALLBACK = "auth-callback";
    private static final String URL_JEMBATAN_BAWAAN = "https://zalukhunopal-tech.github.io/Tugas-harian/";
    private static final long BATAS_WAKTU_STATE_MS = 5L * 60L * 1000L;

    private static final Object KUNCI = new Object();
    private static PluginCall pendingCall = null;
    private static String pendingState = null;
    private static long pendingMulaiMs = 0L;
    private static final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void mulaiLogin(PluginCall call) {
        String baseUrl = call.getString("baseUrl", URL_JEMBATAN_BAWAAN);
        if (baseUrl == null || !baseUrl.toLowerCase(Locale.ROOT).startsWith("https://")) {
            call.reject("Alamat jembatan login tidak valid.");
            return;
        }
        String loginHint = call.getString("loginHint", "");
        String prompt = call.getString("prompt", "");

        byte[] acak = new byte[32];
        new SecureRandom().nextBytes(acak);
        String state = Base64.encodeToString(acak, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);

        Uri.Builder ub = Uri.parse(baseUrl).buildUpon()
            .appendQueryParameter("apk_auth", "1")
            .appendQueryParameter("state", state);
        if (loginHint != null && !loginHint.trim().isEmpty()) {
            ub.appendQueryParameter("login_hint", loginHint.trim());
        }
        if (prompt != null && !prompt.trim().isEmpty()) {
            ub.appendQueryParameter("prompt", prompt.trim());
        }
        Uri targetUri = ub.build();

        synchronized (KUNCI) {
            if (pendingCall != null) {
                pendingCall.reject("Sesi login sebelumnya digantikan permintaan baru.");
            }
            pendingCall = call;
            pendingState = state;
            pendingMulaiMs = System.currentTimeMillis();
        }

        try {
            Intent browserIntent = buatIntentBrowser(targetUri);
            getActivity().startActivity(browserIntent);
        } catch (Exception e) {
            synchronized (KUNCI) {
                pendingCall = null;
                pendingState = null;
                pendingMulaiMs = 0L;
            }
            call.reject("Tidak dapat membuka browser untuk masuk Google: " + e.getMessage());
        }
    }

    @PluginMethod
    public void batalkanLogin(PluginCall call) {
        synchronized (KUNCI) {
            if (pendingCall != null) {
                pendingCall.reject("Login Google dibatalkan.");
                pendingCall = null;
                pendingState = null;
                pendingMulaiMs = 0L;
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void getar(PluginCall call) {
        int durasi = call.getInt("durasi", 15);
        int aman = Math.max(8, Math.min(200, durasi));
        try {
            Context ctx = getContext();
            Vibrator v = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) v = vm.getDefaultVibrator();
            } else {
                v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (v != null && v.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(aman, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(aman);
                }
            }
        } catch (Exception ignored) {
            // Jangan gagalkan interaksi bila perangkat tidak mendukung getar
        }
        call.resolve();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        final String stateSaatIni;
        synchronized (KUNCI) {
            if (pendingCall == null || pendingState == null) return;
            stateSaatIni = pendingState;
        }
        // Beri jeda singkat 900ms agar onNewIntent deep-link sempat diproses terlebih dahulu.
        mainHandler.postDelayed(() -> {
            synchronized (KUNCI) {
                if (pendingCall != null && stateSaatIni.equals(pendingState)) {
                    pendingCall.reject("Login Google belum selesai atau dibatalkan.");
                    pendingCall = null;
                    pendingState = null;
                    pendingMulaiMs = 0L;
                }
            }
        }, 900L);
    }

    /**
     * Dipanggil MainActivity.onNewIntent (dan onCreate bila perlu).
     * Mengembalikan true bila intent ini adalah callback auth-apk agar MainActivity segera membersihkannya.
     */
    public static boolean tanganiCallback(Intent intent) {
        if (intent == null) return false;
        Uri data = intent.getData();
        if (data == null) return false;
        if (!SCHEME_CALLBACK.equalsIgnoreCase(data.getScheme()) || !HOST_CALLBACK.equalsIgnoreCase(data.getHost())) {
            return false;
        }

        Map<String, String> params = ekstrakParameter(intent, data);
        String stateDiterima = params.getOrDefault("state", "");
        String galat = params.getOrDefault("error", "");
        String token = params.getOrDefault("token", "");
        String uid = params.getOrDefault("uid", "");
        String email = params.getOrDefault("email", "");
        String name = params.getOrDefault("name", "");
        String photo = params.getOrDefault("photo", "");

        PluginCall callAktif;
        String stateHarapan;
        long mulaiMs;

        synchronized (KUNCI) {
            callAktif = pendingCall;
            stateHarapan = pendingState;
            mulaiMs = pendingMulaiMs;
            pendingCall = null;
            pendingState = null;
            pendingMulaiMs = 0L;
        }

        if (callAktif == null || stateHarapan == null) {
            return true;
        }

        if (System.currentTimeMillis() - mulaiMs > BATAS_WAKTU_STATE_MS) {
            callAktif.reject("Sesi login Google kedaluwarsa. Silakan ketuk Masuk lagi.");
            return true;
        }

        boolean stateCocok = !stateDiterima.isEmpty() && MessageDigest.isEqual(
            stateHarapan.getBytes(StandardCharsets.UTF_8),
            stateDiterima.getBytes(StandardCharsets.UTF_8)
        );
        if (!stateCocok) {
            callAktif.reject("Verifikasi keamanan login (state) tidak cocok. Coba lagi.");
            return true;
        }

        if (!galat.isEmpty()) {
            callAktif.reject(galat);
            return true;
        }

        if (token.isEmpty()) {
            callAktif.reject("Token akses Google Drive tidak diterima.");
            return true;
        }

        JSObject hasil = new JSObject();
        hasil.put("accessToken", token);
        hasil.put("uid", uid);
        hasil.put("email", email);
        hasil.put("displayName", name);
        hasil.put("photoURL", photo);
        callAktif.resolve(hasil);
        return true;
    }

    private Intent buatIntentBrowser(Uri uri) {
        Intent chromeIntent = new Intent(Intent.ACTION_VIEW, uri);
        chromeIntent.setPackage("com.android.chrome");
        chromeIntent.addCategory(Intent.CATEGORY_BROWSABLE);
        PackageManager pm = getContext().getPackageManager();
        if (chromeIntent.resolveActivity(pm) != null) {
            return chromeIntent;
        }
        Intent defaultIntent = new Intent(Intent.ACTION_VIEW, uri);
        defaultIntent.addCategory(Intent.CATEGORY_BROWSABLE);
        return defaultIntent;
    }

    private static Map<String, String> ekstrakParameter(Intent intent, Uri data) {
        Map<String, String> out = new HashMap<>();

        // 1. Dari fragment (#state=...&token=...) untuk fallback browser non-Chrome
        String frag = data.getEncodedFragment();
        if (frag != null && !frag.isEmpty()) {
            uraiPasangan(frag, out);
        }

        // 2. Dari query (?state=...) bila ada
        String query = data.getEncodedQuery();
        if (query != null && !query.isEmpty()) {
            uraiPasangan(query, out);
        }

        // 3. Dari Intent String extras (S.state=..., S.token=... pada intent:// Chrome Android)
        String[] kunci = { "state", "token", "uid", "email", "name", "photo", "error" };
        for (String k : kunci) {
            String extra = intent.getStringExtra(k);
            if (extra != null && !extra.isEmpty()) {
                out.put(k, extra);
            }
        }
        return out;
    }

    private static void uraiPasangan(String teks, Map<String, String> tujuan) {
        String[] bagian = teks.split("&");
        for (String b : bagian) {
            int eq = b.indexOf('=');
            if (eq <= 0) continue;
            try {
                String k = URLDecoder.decode(b.substring(0, eq), "UTF-8");
                String v = URLDecoder.decode(b.substring(eq + 1), "UTF-8");
                if (!k.isEmpty()) tujuan.put(k, v);
            } catch (Exception ignored) {
                // abaikan pasangan cacat
            }
        }
    }
}
