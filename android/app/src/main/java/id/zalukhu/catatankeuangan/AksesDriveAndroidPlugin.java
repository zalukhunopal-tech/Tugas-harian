package id.zalukhu.catatankeuangan;

import android.accounts.Account;
import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.ArrayList;
import java.util.List;

/**
 * Tahap 23: kunci akses Google Drive langsung dari Google Play services di HP (AuthorizationClient).
 * Sekali izin diberikan, kunci baru (berlaku 1 jam) bisa diminta di latar belakang tanpa ketukan, selama akun masih
 * masuk di HP dan izinnya tidak dicabut. Butuh klien OAuth "Android" di Google Cloud dengan nama paket dan sidik
 * SHA-1 kunci tanda tangan APK. Tanpa itu Google menolak (kode 10), dan aplikasi kembali memakai login lewat browser.
 */
@CapacitorPlugin(name = "AksesDriveAndroid")
public class AksesDriveAndroidPlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> peluncurIzin;
    private PluginCall panggilanMenunggu;

    @Override
    public void load() {
        Activity act = getActivity();
        if (act instanceof AppCompatActivity) {
            peluncurIzin = ((AppCompatActivity) act).registerForActivityResult(
                new ActivityResultContracts.StartIntentSenderForResult(),
                hasil -> {
                    PluginCall call = panggilanMenunggu;
                    panggilanMenunggu = null;
                    if (call == null) return;
                    if (hasil.getResultCode() != Activity.RESULT_OK || hasil.getData() == null) {
                        call.reject("Izin Google Drive dibatalkan.", "DIBATALKAN");
                        return;
                    }
                    try {
                        AuthorizationResult res = Identity.getAuthorizationClient(getActivity())
                            .getAuthorizationResultFromIntent(hasil.getData());
                        kirimHasil(call, res);
                    } catch (ApiException e) {
                        call.reject("Izin Google Drive gagal: " + e.getStatusCode(), String.valueOf(e.getStatusCode()));
                    }
                }
            );
        }
    }

    /** opsi: email (akun yang dipakai), scopes (daftar izin), interaktif (boleh menampilkan layar izin Google). */
    @PluginMethod
    public void ambilToken(PluginCall call) {
        String email = call.getString("email", "");
        boolean interaktif = Boolean.TRUE.equals(call.getBoolean("interaktif", false));
        JSArray daftar = call.getArray("scopes", new JSArray());
        List<Scope> scopes = new ArrayList<>();
        try {
            for (int i = 0; i < daftar.length(); i++) scopes.add(new Scope(daftar.getString(i)));
        } catch (Exception e) {
            call.reject("Daftar izin tidak valid.");
            return;
        }
        if (scopes.isEmpty()) {
            call.reject("Daftar izin kosong.");
            return;
        }
        AuthorizationRequest.Builder b = AuthorizationRequest.builder().setRequestedScopes(scopes);
        if (email != null && email.contains("@")) b.setAccount(new Account(email, "com.google"));
        AuthorizationClient klien = Identity.getAuthorizationClient(getActivity());
        klien.authorize(b.build())
            .addOnSuccessListener(res -> {
                if (!res.hasResolution()) {
                    kirimHasil(call, res);
                    return;
                }
                if (!interaktif || peluncurIzin == null || res.getPendingIntent() == null) {
                    call.reject("Izin Google Drive perlu dikonfirmasi.", "PERLU_IZIN");
                    return;
                }
                if (panggilanMenunggu != null) panggilanMenunggu.reject("Diganti permintaan baru.", "DIBATALKAN");
                panggilanMenunggu = call;
                try {
                    peluncurIzin.launch(new IntentSenderRequest.Builder(res.getPendingIntent().getIntentSender()).build());
                } catch (Exception e) {
                    panggilanMenunggu = null;
                    call.reject("Layar izin Google tidak bisa dibuka.", "GAGAL");
                }
            })
            .addOnFailureListener(e -> {
                String kode = e instanceof ApiException ? String.valueOf(((ApiException) e).getStatusCode()) : "GAGAL";
                call.reject("Google menolak permintaan akses Drive (" + kode + ").", kode);
            });
    }

    private void kirimHasil(PluginCall call, AuthorizationResult res) {
        String token = res.getAccessToken();
        if (token == null || token.isEmpty()) {
            call.reject("Google tidak memberi kunci akses Drive.", "GAGAL");
            return;
        }
        JSObject o = new JSObject();
        o.put("accessToken", token);
        JSArray diberi = new JSArray();
        List<String> s = res.getGrantedScopes();
        if (s != null) for (String x : s) diberi.put(x);
        o.put("scopes", diberi);
        call.resolve(o);
    }
}
