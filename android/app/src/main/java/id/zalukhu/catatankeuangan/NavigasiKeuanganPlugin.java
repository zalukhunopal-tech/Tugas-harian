package id.zalukhu.catatankeuangan;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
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

    /**
     * Tahap 21: simpan laporan sebagai PDF lewat layanan cetak bawaan Android (pilih "Simpan sebagai PDF").
     * WebView Capacitor tidak menjalankan window.print(), jadi halaman memanggil ini di APK.
     */
    @PluginMethod
    public void cetak(PluginCall call) {
        final String judul = call.getString("judul", "Laporan Keuangan");
        if (getActivity() == null || getBridge() == null) {
            call.reject("Aplikasi belum siap");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(judul);
                pm.print(judul, adapter, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                call.resolve();
            } catch (Exception e) {
                call.reject("Cetak tidak bisa dibuka: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void keluar(PluginCall call) {
        call.resolve();
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> getActivity().finish());
        }
    }
}
