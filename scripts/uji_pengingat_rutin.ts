/** Uji pengingat transaksi rutin (tahap 17): npx tsx scripts/uji_pengingat_rutin.ts */
import type { Transaksi, TransaksiBerulang } from "../src/types";
import { JAM_PENGINGAT, jatuhPada, pengeluaranRutinBelumDicatat, rencanaPengingat } from "../src/lib/pengingatRutin";

let gagal = 0;
function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) console.log(`  ok   ${nama}`);
  else {
    gagal++;
    console.log(`  GAGAL ${nama}`, rincian !== undefined ? JSON.stringify(rincian) : "");
  }
}

const dasar = { metode: "Tunai", kaitan: "", catatan: "", aktif: true, kategori: "Tagihan", dana: "Dana Pribadi" as const };
const listrik: TransaksiBerulang = { id: "r1", nama: "Bayar listrik", jenis: "pengeluaran", jumlah: 350000, frekuensi: "bulanan", tanggalMulai: "2026-01-25", hariDalamBulan: 25, ...dasar };
const gaji: TransaksiBerulang = { id: "r2", nama: "Gaji", jenis: "pemasukan", jumlah: 5000000, frekuensi: "bulanan", tanggalMulai: "2026-01-25", hariDalamBulan: 25, ...dasar };
const kos: TransaksiBerulang = { id: "r3", nama: "Sewa kos", jenis: "pengeluaran", jumlah: 800000, frekuensi: "bulanan", tanggalMulai: "2026-01-31", hariDalamBulan: 31, ...dasar };
const mati: TransaksiBerulang = { ...listrik, id: "r4", nama: "Langganan lama", aktif: false };

console.log("Rencana pengingat");
const kini = new Date(2026, 11, 23, 19, 0); // 23 Des 2026 19.00
const r = rencanaPengingat([listrik, gaji, kos, mati], [], kini);
cek("pemasukan rutin tidak diingatkan", !r.some((p) => p.isi.startsWith("Gaji")));
cek("jadwal nonaktif tidak diingatkan", !r.some((p) => p.isi.startsWith("Langganan lama")));
const l = r.filter((p) => p.isi.startsWith("Bayar listrik"));
cek("listrik diingatkan 25 Des dan 25 Jan", l.length === 2, l.map((p) => new Date(p.waktu).toString()));
const t = new Date(l[0].waktu);
cek("pukul 08.00 waktu HP", t.getHours() === JAM_PENGINGAT && t.getMinutes() === 0 && t.getDate() === 25 && t.getMonth() === 11);
cek("isi memuat nama dan nominal", /Bayar listrik · Rp\s?350\.000 jatuh tempo hari ini/.test(l[0].isi), l[0].isi);
cek("judul pengingat", l[0].judul === "Pengingat transaksi rutin");
cek("tanggal 31 jatuh di 31 Des", r.some((p) => p.isi.startsWith("Sewa kos") && new Date(p.waktu).getDate() === 31));
cek("tanggal 31 jatuh di akhir Januari (31)", r.some((p) => p.isi.startsWith("Sewa kos") && new Date(p.waktu).getMonth() === 0));
cek("urut menurut waktu", r.every((p, i) => i === 0 || r[i - 1].waktu <= p.waktu));
cek("id unik", new Set(r.map((p) => p.id)).size === r.length);

console.log("Yang sudah dicatat dilewati");
const sudah: Transaksi[] = [
  { id: "t1", jenis: "pengeluaran", dana: "Dana Pribadi", tanggal: "2026-12-24", deskripsi: "Bayar listrik", kategori: "Tagihan", jumlah: 360000, metode: "Tunai", kaitan: "", catatan: "" },
];
const r2 = rencanaPengingat([listrik], sudah, kini);
cek("listrik Desember sudah dicatat -> hanya Januari", r2.length === 1 && new Date(r2[0].waktu).getMonth() === 0, r2);
const r3 = rencanaPengingat([{ ...listrik, terakhirDiterapkan: "2026-12-20" }], [], kini);
cek("terakhir diterapkan bulan ini -> hanya Januari", r3.length === 1 && new Date(r3[0].waktu).getMonth() === 0);

console.log("Hari ini setelah 08.00 tidak dijadwalkan ulang");
const pagi = new Date(2026, 11, 25, 9, 0);
cek("25 Des 09.00 -> mulai Januari", rencanaPengingat([listrik], [], pagi).every((p) => new Date(p.waktu).getMonth() === 0));
const subuh = new Date(2026, 11, 25, 6, 0);
cek("25 Des 06.00 -> hari ini 08.00 ikut", rencanaPengingat([listrik], [], subuh).some((p) => new Date(p.waktu).getDate() === 25));

console.log("Frekuensi lain");
const mingguan: TransaksiBerulang = { ...listrik, id: "m", nama: "Galon", frekuensi: "mingguan", tanggalMulai: "2026-12-01", terakhirDiterapkan: "2026-12-22" };
cek("mingguan: 7 hari setelah terakhir", jatuhPada(mingguan, new Date(2026, 11, 29)) && !jatuhPada(mingguan, new Date(2026, 11, 28)));
const harian: TransaksiBerulang = { ...listrik, id: "h", nama: "Parkir", frekuensi: "harian", tanggalMulai: "2026-12-01" };
cek("harian dibatasi 60 pengingat", rencanaPengingat([harian, { ...harian, id: "h2" }], [], kini).length === 60);
const tahunan: TransaksiBerulang = { ...listrik, id: "y", nama: "Pajak motor", frekuensi: "tahunan", tanggalMulai: "2025-01-10" };
cek("tahunan pada tanggal mulai", jatuhPada(tahunan, new Date(2027, 0, 10)) && !jatuhPada(tahunan, new Date(2027, 0, 11)));
cek("sebelum tanggal mulai tidak jatuh", !jatuhPada({ ...listrik, tanggalMulai: "2027-02-01" }, new Date(2027, 0, 25)));

console.log("Angka di aplikasi");
cek("hanya pengeluaran dihitung", pengeluaranRutinBelumDicatat([listrik, gaji, kos]).length === 2);

if (gagal > 0) {
  console.log(`\n${gagal} uji gagal`);
  process.exit(1);
}
console.log("\nSemua uji pengingat rutin lolos");
