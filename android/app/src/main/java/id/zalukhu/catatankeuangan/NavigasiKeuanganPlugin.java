package id.zalukhu.catatankeuangan;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tombol kembali Android (Tahap 9, Des 2026). MainActivity meneruskan setiap tekanan tombol kembali ke halaman
 * sebagai peristiwa "tombolKembaliAndroid"; halaman memutuskan layar mana yang ditutup, atau menanyakan
 * "Keluar dari aplikasi?". Bila pengguna memilih Ya, halaman memanggil keluar().
 */
@CapacitorPlugin(name = "NavigasiKeuangan")
public class NavigasiKeuanganPlugin extends Plugin {

    @PluginMethod
    public void keluar(PluginCall call) {
        call.resolve();
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> getActivity().finish());
        }
    }
}
