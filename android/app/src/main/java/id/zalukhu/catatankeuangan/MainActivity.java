package id.zalukhu.catatankeuangan;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Pembaruan APK dan paket web tanpa pasang ulang; paket web yang gagal dibuka dipulihkan sebelum dimuat
        registerPlugin(PembaruanKeuanganPlugin.class);
        PembaruanKeuanganPlugin.periksaSebelumMuat(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
