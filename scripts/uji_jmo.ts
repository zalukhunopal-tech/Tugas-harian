// Uji ringkasan JMO/JHT di Pusat update harga aset (angka rekaan).
import { proyeksiJmo, ringkasJmo } from "../src/lib/aset";
import type { AsetItem } from "../src/types";

let gagal = 0;
function cek(kondisi: boolean, pesan: string) {
  console.log(`${kondisi ? "OK  " : "GAGAL"} ${pesan}`);
  if (!kondisi) gagal++;
}

const kini = new Date(2026, 11, 22);
const a: AsetItem = {
  id: "jmo-1",
  jenis: "jmo",
  nama: "JHT contoh",
  saldoAwal: 10_000_000,
  tanggalSaldo: "2025-12-22",
  gaji: 5_000_000,
  iuranPersen: 5.7,
  hasilPersen: 6,
} as AsetItem;

const r = ringkasJmo([a], kini);
const p = proyeksiJmo(a, kini);
cek(r.jumlahAset === 1, "satu aset JMO terhitung");
cek(r.nilai === p.nilai, `nilai sama dengan proyeksiJmo (${r.nilai})`);
cek(r.iuranBulanan === 285_000, `iuran 5,7% x 5 jt = 285 rb (${r.iuranBulanan})`);
cek(r.modal === 10_000_000 + 12 * 285_000, `modal = saldo + 12 iuran (${r.modal})`);
cek(r.hasil > 0 && r.hasil === r.nilai - r.modal, `hasil pengembangan positif (${r.hasil})`);
cek(r.proyeksi12 > r.nilai + 12 * 285_000, `perkiraan 12 bulan lebih besar dari nilai + 12 iuran (${r.proyeksi12})`);

const kosong = ringkasJmo([{ id: "e", jenis: "emas", nama: "Emas", gram: 1 } as AsetItem], kini);
cek(kosong.jumlahAset === 0 && kosong.nilai === 0, "tanpa aset JMO: ubin tidak tampil");

const dua = ringkasJmo([a, { ...a, id: "jmo-2" }], kini);
cek(dua.nilai === 2 * r.nilai && dua.iuranBulanan === 2 * r.iuranBulanan, "dua aset JMO dijumlahkan");

if (gagal) {
  console.log(`\n${gagal} uji gagal`);
  process.exit(1);
}
console.log("\nSemua uji lolos");
