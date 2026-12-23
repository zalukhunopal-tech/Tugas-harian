package id.zalukhu.catatankeuangan;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pengingat transaksi rutin (pengeluaran) di bilah notifikasi HP (Tahap 17, Des 2026).
 *
 * Halaman mengirim daftar pengingat lengkap (id, judul, isi, waktu) setiap kali jadwal rutin atau transaksi berubah.
 * Plugin membatalkan semua alarm lama lalu memasang yang baru lewat AlarmManager (tidak perlu izin alarm tepat waktu;
 * Android boleh menggeser beberapa menit). Daftar disimpan supaya PengingatKeuanganReceiver bisa memasang ulang
 * setelah HP dinyalakan ulang. Tidak ada data yang dikirim ke luar HP.
 */
@CapacitorPlugin(
    name = "PengingatKeuangan",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifikasi") }
)
public class PengingatKeuanganPlugin extends Plugin {

    static final String SALURAN = "pengingat_rutin";
    static final String PREF = "pengingat_keuangan";
    static final String KUNCI_DAFTAR = "daftar";
    static final String AKSI_TAMPIL = "id.zalukhu.catatankeuangan.PENGINGAT_TAMPIL";
    static final int BATAS = 60;

    @PluginMethod
    public void statusIzin(PluginCall call) {
        JSObject hasil = new JSObject();
        hasil.put("izin", izinDiberikan(getContext()) ? "granted" : "denied");
        call.resolve(hasil);
    }

    @PluginMethod
    public void mintaIzin(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || izinDiberikan(getContext())) {
            JSObject hasil = new JSObject();
            hasil.put("izin", "granted");
            call.resolve(hasil);
            return;
        }
        requestPermissionForAlias("notifikasi", call, "setelahIzin");
    }

    @PermissionCallback
    private void setelahIzin(PluginCall call) {
        JSObject hasil = new JSObject();
        hasil.put("izin", getPermissionState("notifikasi") == PermissionState.GRANTED ? "granted" : "denied");
        call.resolve(hasil);
    }

    @PluginMethod
    public void jadwalkan(PluginCall call) {
        JSArray daftar = call.getArray("daftar", new JSArray());
        try {
            Context ctx = getContext();
            batalkanSemua(ctx);
            JSONArray simpan = new JSONArray();
            long kini = System.currentTimeMillis();
            for (int i = 0; i < daftar.length() && simpan.length() < BATAS; i++) {
                JSONObject p = daftar.getJSONObject(i);
                if (p.optLong("waktu", 0) <= kini) continue;
                simpan.put(p);
            }
            ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KUNCI_DAFTAR, simpan.toString()).apply();
            pasangSemua(ctx, simpan);
            JSObject hasil = new JSObject();
            hasil.put("dijadwalkan", simpan.length());
            call.resolve(hasil);
        } catch (Exception e) {
            call.reject("Pengingat tidak bisa dijadwalkan: " + e.getMessage());
        }
    }

    static boolean izinDiberikan(Context ctx) {
        if (Build.VERSION.SDK_INT < 33) return true;
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    static void pastikanSaluran(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(SALURAN) != null) return;
        NotificationChannel saluran = new NotificationChannel(SALURAN, "Pengingat transaksi rutin", NotificationManager.IMPORTANCE_DEFAULT);
        saluran.setDescription("Pengingat pengeluaran rutin yang jatuh tempo");
        nm.createNotificationChannel(saluran);
    }

    static PendingIntent intentAlarm(Context ctx, JSONObject p, int flagTambahan) {
        Intent i = new Intent(ctx, PengingatKeuanganReceiver.class);
        i.setAction(AKSI_TAMPIL);
        i.putExtra("id", p.optInt("id"));
        i.putExtra("judul", p.optString("judul"));
        i.putExtra("isi", p.optString("isi"));
        return PendingIntent.getBroadcast(ctx, p.optInt("id"), i, PendingIntent.FLAG_IMMUTABLE | flagTambahan);
    }

    static void pasangSemua(Context ctx, JSONArray daftar) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long kini = System.currentTimeMillis();
        for (int i = 0; i < daftar.length(); i++) {
            JSONObject p = daftar.optJSONObject(i);
            if (p == null) continue;
            long waktu = p.optLong("waktu", 0);
            if (waktu <= kini) continue;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, waktu, intentAlarm(ctx, p, PendingIntent.FLAG_UPDATE_CURRENT));
        }
    }

    static void batalkanSemua(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        String lama = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KUNCI_DAFTAR, "[]");
        try {
            JSONArray daftar = new JSONArray(lama);
            for (int i = 0; i < daftar.length(); i++) {
                JSONObject p = daftar.optJSONObject(i);
                if (p == null || am == null) continue;
                PendingIntent pi = intentAlarm(ctx, p, PendingIntent.FLAG_NO_CREATE);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (Exception ignored) {
            // daftar lama rusak: abaikan, alarm baru tetap dipasang
        }
    }
}
