package id.zalukhu.catatankeuangan;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Pembaruan APK dan paket web tanpa pasang ulang; paket web yang gagal dibuka dipulihkan sebelum dimuat
        registerPlugin(PembaruanKeuanganPlugin.class);
        // Login Google Drive native APK (browser sistem + deep-link state) dan umpan balik getar native
        registerPlugin(GoogleAuthAndroidPlugin.class);
        PembaruanKeuanganPlugin.periksaSebelumMuat(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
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
        }
    }
}
