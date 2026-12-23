/**
 * Uji saran keuangan (Tahap 10, Des 2026). Semua angka fiktif.
 * Jalankan: npx tsx scripts/uji_saran_keuangan.ts
 */
import { susunSaranKeuangan } from "../src/lib/saranKeuangan";
import type { Transaksi } from "../src/types";

function pastikan(kondisi: boolean, pesan: string) {
  if (!kondisi) {
    console.error("GAGAL:", pesan);
    process.exit(1);
  }
  console.log("ok -", pesan);
}

let n = 0;
const trx = (tanggal: string, jenis: Transaksi["jenis"], jumlah: number, kategori = "Makan", dana: Transaksi["dana"] = "Dana Pribadi"): Transaksi => ({
  id: `t${++n}`,
  jenis,
  dana,
  tanggal,
  deskripsi: "contoh",
  kategori,
  jumlah,
  metode: "Tunai",
  kaitan: "",
  catatan: "",
});

const hariIni = "2026-12-20";

// Keadaan boros: keluar > masuk, satu kategori dominan, naik dari bulan lalu, anggaran sering lewat, utang lewat tempo
const boros = susunSaranKeuangan({
  hariIni,
  anggaranHarian: 50_000,
  transaksi: [
    trx("2026-12-01", "pemasukan", 1_000_000, "Gaji"),
    trx("2026-12-02", "pengeluaran", 600_000, "Makan"),
    trx("2026-12-03", "pengeluaran", 300_000, "Makan"),
    trx("2026-12-04", "pengeluaran", 200_000, "Transportasi"),
    trx("2026-11-02", "pengeluaran", 300_000, "Makan"),
    trx("2026-12-05", "pengeluaran", 999_999, "Pindah Dana"),
  ],
  utangPiutang: [
    { id: "u1", jenis: "utang", namaOrang: "Contoh", jumlah: 500_000, jatuhTempo: "2026-12-10", cicilan: [], dibuat: "2026-11-01" },
  ],
});
const ids = boros.map((s) => s.id.split(":")[0]);
pastikan(ids.includes("keluar-lebih-masuk"), "pengeluaran melebihi pemasukan terdeteksi");
pastikan(ids.includes("kategori-besar"), "kategori dominan terdeteksi");
pastikan(ids.includes("naik-dari-lalu"), "kenaikan dari bulan lalu terdeteksi");
pastikan(ids.includes("anggaran-lewat"), "anggaran harian sering terlampaui terdeteksi");
pastikan(ids.includes("utang-lewat"), "utang lewat jatuh tempo terdeteksi");
pastikan(boros[0].tingkat === "perhatian", "saran Perhatian diurutkan paling atas");
pastikan(!boros.some((s) => s.isi.includes("999.999")), "Pindah Dana tidak dihitung");

// Keadaan sehat: sisa banyak, target berjalan baik
const sehat = susunSaranKeuangan({
  hariIni,
  transaksi: [trx("2026-12-01", "pemasukan", 2_000_000, "Gaji"), trx("2026-12-02", "pengeluaran", 500_000, "Makan"), trx("2026-12-03", "pengeluaran", 300_000, "Belanja")],
  targetTabungan: [{ id: "g1", nama: "Dana darurat", targetJumlah: 1_000_000, tenggat: "2027-06-01", dibuat: "2026-10-01" }],
  terkumpulTarget: () => 600_000,
});
pastikan(sehat.some((s) => s.id.startsWith("sisih-baik")), "porsi tersisa besar dipuji");
pastikan(sehat.some((s) => s.id.startsWith("target-baik")), "target yang berjalan baik dipuji");
pastikan(!sehat.some((s) => s.tingkat === "perhatian"), "keadaan sehat tanpa Perhatian");

// Target dekat tenggat dan kurang
const dekat = susunSaranKeuangan({
  hariIni,
  transaksi: [],
  targetTabungan: [{ id: "g2", nama: "Liburan", targetJumlah: 1_000_000, tenggat: "2026-12-30", dibuat: "2026-10-01" }],
  terkumpulTarget: () => 200_000,
});
pastikan(dekat.length === 1 && dekat[0].id.startsWith("target-dekat"), "target dekat tenggat diberi saran harian");

// Id stabil untuk keadaan yang sama
const lagi = susunSaranKeuangan({ hariIni, transaksi: [], targetTabungan: [{ id: "g2", nama: "Liburan", targetJumlah: 1_000_000, tenggat: "2026-12-30", dibuat: "2026-10-01" }], terkumpulTarget: () => 210_000 });
pastikan(lagi[0].id === dekat[0].id, "perubahan kecil tidak membuat saran baru");
pastikan(susunSaranKeuangan({ hariIni, transaksi: [] }).length === 0, "tanpa data: tanpa saran");
console.log("SEMUA UJI SARAN KEUANGAN LULUS");
