/** Uji tahap 21: keadaan tarik layar untuk memperbarui. npx tsx scripts/uji_tarik_segarkan.ts */
import { AMBANG_TARIK, keadaanDariJarak } from "../src/lib/tarikSegarkan";
let gagal = 0;
const cek = (n: string, k: boolean) => { console.log(`  ${k ? "ok  " : "GAGAL"} ${n}`); if (!k) gagal++; };
cek("tidak ditarik = diam", keadaanDariJarak(0, false) === "diam");
cek("ditarik sedikit = menarik", keadaanDariJarak(AMBANG_TARIK - 1, false) === "menarik");
cek("melewati ambang = siap", keadaanDariJarak(AMBANG_TARIK, false) === "siap");
cek("sedang memperbarui menang", keadaanDariJarak(0, true) === "memperbarui");
if (gagal) process.exit(1);
console.log("\nSemua uji tarik segarkan lolos");
