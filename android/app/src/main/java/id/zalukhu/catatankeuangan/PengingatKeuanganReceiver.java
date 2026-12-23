package id.zalukhu.catatankeuangan;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;

/**
 * Menampilkan pengingat transaksi rutin saat alarmnya tiba, dan memasang ulang alarm setelah HP dinyalakan ulang
 * atau aplikasi diperbarui (Tahap 17). Ketuk notifikasi membuka aplikasi di Riwayat.
 */
public class PengingatKeuanganReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String aksi = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(aksi) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(aksi)) {
            try {
                String simpan = ctx.getSharedPreferences(PengingatKeuanganPlugin.PREF, Context.MODE_PRIVATE)
                    .getString(PengingatKeuanganPlugin.KUNCI_DAFTAR, "[]");
                PengingatKeuanganPlugin.pasangSemua(ctx, new JSONArray(simpan));
            } catch (Exception ignored) {
                // tidak ada daftar tersimpan
            }
            return;
        }
        if (!PengingatKeuanganPlugin.AKSI_TAMPIL.equals(aksi)) return;
        if (!PengingatKeuanganPlugin.izinDiberikan(ctx)) return;
        PengingatKeuanganPlugin.pastikanSaluran(ctx);
        int id = intent.getIntExtra("id", 0);
        Intent buka = new Intent(ctx, MainActivity.class);
        buka.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        buka.putExtra("bukaTampilan", "riwayat");
        PendingIntent ketuk = PendingIntent.getActivity(ctx, id, buka, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String isi = intent.getStringExtra("isi");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, PengingatKeuanganPlugin.SALURAN)
            .setSmallIcon(R.drawable.ic_stat_pengingat)
            .setContentTitle(intent.getStringExtra("judul"))
            .setContentText(isi)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(isi))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(ketuk);
        try {
            NotificationManagerCompat.from(ctx).notify(id, b.build());
        } catch (SecurityException ignored) {
            // izin notifikasi dicabut di antara pemeriksaan dan tampil
        }
    }
}
