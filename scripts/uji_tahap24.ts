/** Uji tahap 24: jumlah aset dimiliki dan pengingat rutin berjumlah berubah. npx tsx scripts/uji_tahap24.ts */
import { jumlahDimiliki } from "../src/lib/aset";
import { rencanaPengingat } from "../src/lib/pengingatRutin";
import type { AsetItem, TransaksiBerulang } from "../src/types";
let gagal = 0;
const cek = (n: string, k: boolean, info?: unknown) => { console.log(`  ${k ? "ok  " : "GAGAL"} ${n}${k ? "" : " " + JSON.stringify(info)}`); if (!k) gagal++; };

const emas = { id: "a", jenis: "emas", nama: "Emas Antam", gram: 10 } as unknown as AsetItem;
const btc = { id: "b", jenis: "crypto", nama: "Bitcoin", koin: "bitcoin", simbol: "btc", jumlah: 0.0025 } as unknown as AsetItem;
const inv = { id: "c", jenis: "investasi", nama: "Deposito", modal: 5000000 } as unknown as AsetItem;
cek("emas dalam gram", /^10 gr$/.test(jumlahDimiliki(emas)), jumlahDimiliki(emas));
cek("kripto dengan simbol", /BTC$/.test(jumlahDimiliki(btc)) && /0[,.]0025/.test(jumlahDimiliki(btc)), jumlahDimiliki(btc));
cek("investasi memakai modal", /^modal Rp/.test(jumlahDimiliki(inv)), jumlahDimiliki(inv));

const kini = new Date(2026, 11, 10, 7, 0, 0);
const dasar: TransaksiBerulang = {
  id: "r1", nama: "Tagihan listrik", jenis: "pengeluaran", dana: "Dana Pribadi", jumlah: 0, jumlahBervariasi: true,
  kategori: "Tagihan & Sewa", metode: "Transfer", kaitan: "", catatan: "", frekuensi: "bulanan",
  tanggalMulai: "2026-01-01", hariDalamBulan: 10, aktif: true,
};
const r = rencanaPengingat([dasar], [], kini);
cek("pengingat tetap dibuat untuk jumlah berubah", r.length > 0);
cek("isi pengingat tanpa nominal", r.length > 0 && !/Rp/.test(r[0].isi) && /isi jumlahnya/.test(r[0].isi), r[0]?.isi);
if (gagal) process.exit(1);
console.log("\nSemua uji tahap 24 lolos");
