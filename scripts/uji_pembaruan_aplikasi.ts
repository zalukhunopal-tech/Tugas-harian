/**
 * Uji keputusan pembaruan otomatis APK (src/lib/keputusanPembaruan.ts). Jalankan: npx tsx scripts/uji_pembaruan_aplikasi.ts
 */
import { putuskanPembaruanApk, uraikanManifes, type InfoAplikasiNative, type ManifesVersi } from "../src/lib/keputusanPembaruan";

let gagal = 0;
function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) console.log(`  ok   ${nama}`);
  else {
    gagal++;
    console.log(`  GAGAL ${nama}`, rincian !== undefined ? JSON.stringify(rincian) : "");
  }
}

const SHA = "a".repeat(64);
const manifes = (ubah: Partial<ManifesVersi> = {}): ManifesVersi => ({
  skema: 1,
  versionCode: 90,
  versionName: "1.0.90",
  versiWeb: 90,
  sidikNative: "sidik1",
  sertifikat: "c1",
  apk: { berkas: "catatan-keuangan-android.apk", sha256: SHA, ukuran: 1000 },
  web: { berkas: "catatan-keuangan-web.zip", sha256: SHA, ukuran: 500, tandaTangan: "dGFuZGE=" },
  ...ubah,
});
const info = (ubah: Partial<InfoAplikasiNative> = {}): InfoAplikasiNative => ({
  versionCode: 80,
  versionName: "1.0.80",
  sidikNative: "sidik1",
  sertifikat: "c1",
  versiGagal: 0,
  jaringanTerukur: false,
  bisaPasangPaket: true,
  versiSiap: 0,
  ...ubah,
});

let k = putuskanPembaruanApk(manifes(), info(), 80);
cek("sidik dan sertifikat sama: paket web", k.jenis === "web" && !k.siapDipakai, k);

k = putuskanPembaruanApk(manifes(), info({ versiSiap: 90 }), 80);
cek("paket web sudah terunduh: siap dipakai", k.jenis === "web" && k.siapDipakai, k);

k = putuskanPembaruanApk(manifes(), info(), 90);
cek("paket web sudah dipakai: terbaru (APK lama tidak diminta)", k.jenis === "terbaru", k);

k = putuskanPembaruanApk(manifes({ sidikNative: "sidik2" }), info(), 80);
cek("sidik native berubah: APK baru", k.jenis === "apk" && !k.perluCopot, k);

k = putuskanPembaruanApk(manifes({ web: undefined, sertifikat: "c2" }), info(), 80);
cek("kunci sementara (sertifikat beda, tanpa paket web): APK baru, perlu copot", k.jenis === "apk" && k.perluCopot, k);

k = putuskanPembaruanApk(manifes(), info({ versiGagal: 90 }), 80);
cek("paket web yang pernah gagal dibuka tidak dipakai lagi", k.jenis === "terbaru", k);

k = putuskanPembaruanApk(manifes({ versionCode: 80, versiWeb: 80 }), info(), 80);
cek("versi sama: terbaru", k.jenis === "terbaru", k);

cek("manifes rusak ditolak", uraikanManifes("{bukan json") === null);
cek("nama berkas APK tidak aman ditolak", uraikanManifes(JSON.stringify(manifes({ apk: { berkas: "../x.apk", sha256: SHA, ukuran: 1 } }))) === null);
const tanpaTanda = uraikanManifes(JSON.stringify(manifes({ web: { berkas: "w.zip", sha256: SHA, ukuran: 1, tandaTangan: "" } })));
cek("paket web tanpa tanda tangan dibuang", !!tanpaTanda && !tanpaTanda.web, tanpaTanda);

if (gagal) {
  console.log(`\n${gagal} uji gagal`);
  process.exit(1);
}
console.log("\nSemua uji lolos");
