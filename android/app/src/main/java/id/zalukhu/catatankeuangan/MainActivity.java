package id.zalukhu.catatankeuangan;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Pembaruan APK dan paket web tanpa pasang ulang; paket web yang gagal dibuka dipulihkan sebelum dimuat
        registerPlugin(PembaruanKeuanganPlugin.class);
        // Login Google Drive native APK (browser sistem + deep-link state) dan umpan balik getar native
        registerPlugin(GoogleAuthAndroidPlugin.class);
        registerPlugin(AksesDriveAndroidPlugin.class);
        // Sidik jari / buka wajah bawaan Android untuk layar kunci, dan navigasi tombol kembali
        registerPlugin(BiometrikKeuanganPlugin.class);
        registerPlugin(NavigasiKeuanganPlugin.class);
        // Pengingat transaksi rutin di bilah notifikasi HP (Tahap 17)
        registerPlugin(PengingatKeuanganPlugin.class);
        PembaruanKeuanganPlugin.periksaSebelumMuat(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Tombol kembali diteruskan ke halaman: halaman menutup layar terakhir, lalu menanyakan "Keluar dari aplikasi?"
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null) {
                    getBridge().triggerWindowJSEvent("tombolKembaliAndroid");
                } else {
                    finish();
                }
            }
        });
        if (GoogleAuthAndroidPlugin.tanganiCallback(getIntent())) {
            setIntent(new Intent());
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (GoogleAuthAndroidPlugin.tanganiCallback(intent)) {
            // Hapus data intent segera agar token akses tidak tertinggal di riwayat intent Android
            setIntent(new Intent());
            return;
        }
        // Tahap 17: ketuk notifikasi pengingat saat aplikasi sudah terbuka -> halaman pindah ke Riwayat
        if (intent != null && "riwayat".equals(intent.getStringExtra("bukaTampilan")) && getBridge() != null) {
            getBridge().triggerWindowJSEvent("bukaRiwayatDariPengingat");
        }
    }
}
