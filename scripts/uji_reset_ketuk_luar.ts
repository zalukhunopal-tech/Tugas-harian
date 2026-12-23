/** Uji tahap 19: ketukan di luar kotak dana mereset pilihan. npx tsx scripts/uji_reset_ketuk_luar.ts */
import { ketukDiLuarKotakDana } from "../src/lib/resetKetukLuar";
let gagal = 0;
const cek = (n: string, k: boolean) => { console.log(`  ${k ? "ok  " : "GAGAL"} ${n}`); if (!k) gagal++; };
const el = (didalam: boolean) => ({ closest: (s: string) => (didalam && s === ".dana-filter-dua-pilihan" ? {} : null) }) as unknown as EventTarget;
cek("ketuk kotak Dana Pribadi tidak mereset", !ketukDiLuarKotakDana(el(true)));
cek("ketuk grafik atau kartu lain mereset", ketukDiLuarKotakDana(el(false)));
cek("target kosong dianggap di luar", ketukDiLuarKotakDana(null));
if (gagal) process.exit(1);
console.log("\nSemua uji reset ketuk luar lolos");
