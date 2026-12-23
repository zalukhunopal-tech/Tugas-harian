package id.zalukhu.catatankeuangan;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Sidik jari dan buka wajah bawaan Android untuk layar kunci (Tahap 9, Des 2026).
 *
 * Menggantikan plugin pihak ketiga yang membuka aktivitas transparan terpisah; di HP pemilik aktivitas itu tidak
 * pernah menampilkan dialog sehingga aplikasi tampak macet. Di sini BiometricPrompt menempel langsung pada
 * MainActivity, dan setiap jalur (berhasil, dibatalkan, galat, pengecualian) selalu menjawab panggilan JS.
 * BIOMETRIC_WEAK mencakup sidik jari (kuat) dan buka wajah kelas lemah.
 */
@CapacitorPlugin(name = "BiometrikKeuangan")
public class BiometrikKeuanganPlugin extends Plugin {

    private static final int PENGENAL = BiometricManager.Authenticators.BIOMETRIC_WEAK;

    @PluginMethod
    public void tersedia(PluginCall call) {
        JSObject hasil = new JSObject();
        try {
            int kode = BiometricManager.from(getContext()).canAuthenticate(PENGENAL);
            hasil.put("tersedia", kode == BiometricManager.BIOMETRIC_SUCCESS);
            hasil.put("kode", kode);
        } catch (Exception e) {
            hasil.put("tersedia", false);
            hasil.put("kode", -1);
        }
        call.resolve(hasil);
    }

    @PluginMethod
    public void verifikasi(PluginCall call) {
        final String judul = call.getString("judul", "Buka Catatan Keuangan");
        final String subjudul = call.getString("subjudul", "Gunakan sidik jari atau wajah");
        final String tombolBatal = call.getString("tombolBatal", "Pakai PIN");
        final FragmentActivity aktivitas = getActivity();
        if (aktivitas == null) {
            tolak(call, "Aplikasi belum siap");
            return;
        }
        aktivitas.runOnUiThread(() -> {
            final boolean[] sudahDijawab = { false };
            try {
                BiometricPrompt dialog = new BiometricPrompt(
                    aktivitas,
                    ContextCompat.getMainExecutor(aktivitas),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            if (sudahDijawab[0]) return;
                            sudahDijawab[0] = true;
                            JSObject hasil = new JSObject();
                            hasil.put("berhasil", true);
                            call.resolve(hasil);
                        }

                        @Override
                        public void onAuthenticationError(int kode, CharSequence pesan) {
                            if (sudahDijawab[0]) return;
                            sudahDijawab[0] = true;
                            JSObject hasil = new JSObject();
                            hasil.put("berhasil", false);
                            hasil.put("kode", kode);
                            hasil.put("pesan", pesan != null ? pesan.toString() : "");
                            call.resolve(hasil);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Sidik jari tidak cocok: dialog tetap terbuka supaya pengguna bisa mencoba lagi.
                        }
                    }
                );
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(judul)
                    .setSubtitle(subjudul)
                    .setNegativeButtonText(tombolBatal)
                    .setAllowedAuthenticators(PENGENAL)
                    .setConfirmationRequired(false)
                    .build();
                dialog.authenticate(info);
            } catch (Exception e) {
                if (!sudahDijawab[0]) {
                    sudahDijawab[0] = true;
                    tolak(call, e.getMessage() != null ? e.getMessage() : "Biometrik tidak bisa dibuka");
                }
            }
        });
    }

    private void tolak(PluginCall call, String pesan) {
        JSObject hasil = new JSObject();
        hasil.put("berhasil", false);
        hasil.put("kode", -1);
        hasil.put("pesan", pesan);
        call.resolve(hasil);
    }
}
