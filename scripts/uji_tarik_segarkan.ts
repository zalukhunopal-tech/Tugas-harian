/** Uji tahap 21: keadaan tarik layar untuk memperbarui. npx tsx scripts/uji_tarik_segarkan.ts */
import { AMBANG_TARIK, daftarkanPenyegar, jalankanPenyegarTerdaftar, jumlahPenyegar, keadaanDariJarak } from "../src/lib/tarikSegarkan";
let gagal = 0;
const cek = (n: string, k: boolean) => { console.log(`  ${k ? "ok  " : "GAGAL"} ${n}`); if (!k) gagal++; };
cek("tidak ditarik = diam", keadaanDariJarak(0, false) === "diam");
cek("ditarik sedikit = menarik", keadaanDariJarak(AMBANG_TARIK - 1, false) === "menarik");
cek("melewati ambang = siap", keadaanDariJarak(AMBANG_TARIK, false) === "siap");
cek("sedang memperbarui menang", keadaanDariJarak(0, true) === "memperbarui");
// Tahap 22: penyegar terdaftar dijalankan semua, termasuk bila salah satunya gagal; lepas daftar berfungsi.
(async () => {
  const jalan: string[] = [];
  const lepasA = daftarkanPenyegar(async () => { jalan.push("laporan"); });
  const lepasB = daftarkanPenyegar(() => { throw new Error("gagal"); });
  const lepasC = daftarkanPenyegar(() => { jalan.push("keluarga"); });
  await jalankanPenyegarTerdaftar();
  cek("semua penyegar dijalankan walau ada yang gagal", jalan.join(",") === "laporan,keluarga");
  lepasA(); lepasB(); lepasC();
  cek("lepas daftar mengosongkan penyegar", jumlahPenyegar() === 0);
  if (gagal) process.exit(1);
  console.log("\nSemua uji tarik segarkan lolos");
})();
