/**
 * Uji kartu kredit dan paylater di Utang Piutang: pembayaran dibaca dari pengeluaran bernama sama. Semua angka rekaan.
 * Jalankan: npx tsx scripts/uji_kartu_paylater.ts
 */
import { buatTransaksiPembayaran, hitungUtangPiutang, namaSebelumnyaSetelahUbah, tambahBulan } from "../src/lib/utangPiutang";
import { sudahAdaTransaksiPeriode } from "../src/lib/transaksiBerulang";
import { susunSaranKeuangan } from "../src/lib/saranKeuangan";
import type { ItemHutangPiutang, Transaksi, TransaksiBerulang } from "../src/types";

let gagal = 0;
const cek = (n: string, k: boolean, info?: unknown) => {
  console.log(`  ${k ? "ok  " : "GAGAL"} ${n}${k ? "" : " " + JSON.stringify(info)}`);
  if (!k) gagal++;
};

const HARI = "2026-12-20";
const trx = (id: string, deskripsi: string, jumlah: number, tanggal: string, ubah: Partial<Transaksi> = {}): Transaksi => ({
  id, jenis: "pengeluaran", dana: "Dana Pribadi", tanggal, deskripsi, kategori: "Tagihan & Sewa", jumlah, metode: "Transfer", kaitan: "", catatan: "", ...ubah,
});
const tetap = (ubah: Partial<ItemHutangPiutang> = {}): ItemHutangPiutang => ({
  id: "p1", jenis: "utang", namaOrang: "Paylater HP", jumlah: 1_200_000, jatuhTempo: "2026-10-31", cicilan: [], dibuat: "2026-10-01T00:00:00.000Z",
  kartuPaylater: true, sifatAngsuran: "tetap", nominalAngsuran: 100_000, kaliAngsuran: 12, hitungSejak: "2026-10-01", ...ubah,
});
const kartu = (ubah: Partial<ItemHutangPiutang> = {}): ItemHutangPiutang => ({
  id: "k1", jenis: "utang", namaOrang: "Kartu Contoh", jumlah: 900_000, jatuhTempo: "2026-12-25", cicilan: [], dibuat: "2026-12-01T00:00:00.000Z",
  kartuPaylater: true, sifatAngsuran: "berubah", hitungSejak: "2026-12-01", ...ubah,
});
const satu = (item: ItemHutangPiutang, t: Transaksi[]) => hitungUtangPiutang([item], t, HARI).get(item.id)!;

const dua = [trx("a", "Paylater HP", 100_000, "2026-10-30"), trx("b", " paylater  hp ", 100_000, "2026-11-29")];
const h = satu(tetap(), dua);
cek("dua angsuran terbayar, huruf besar dan spasi tidak berpengaruh", h.angsuran?.terbayar === 2 && h.sisa === 1_000_000, h);
cek("jatuh tempo maju dua bulan", h.jatuhTempo === "2026-12-31" && !h.lewatTempo, h.jatuhTempo);
cek("bayar berikutnya satu angsuran", h.bayarBerikutnya === 100_000);
cek("angsuran kurang bayar: isian berikutnya kekurangannya", satu(tetap(), [trx("a", "Paylater HP", 40_000, "2026-10-30")]).bayarBerikutnya === 60_000);
cek("belum dibayar sama sekali: lewat tempo", satu(tetap(), []).lewatTempo);
cek("angsuran dengan sen dibulatkan benar", satu(tetap({ nominalAngsuran: 33.33, kaliAngsuran: 3, jumlah: 99.99 }), [1, 2, 3].map((i) => trx(`s${i}`, "Paylater HP", 33.33, `2026-1${i - 1}-05`))).lunas);
cek("tambah bulan tidak meluap", tambahBulan("2027-01-31", 1) === "2027-02-28" && tambahBulan("2026-12-15", 1) === "2027-01-15");

cek("nama mirip tidak ikut terhitung", satu(tetap(), [trx("a", "Paylater HP 2", 100_000, "2026-10-30")]).dibayar === 0);
cek("pemasukan, Pindah Dana, dan tersensor tidak dihitung", satu(tetap(), [
  trx("a", "Paylater HP", 1, "2026-10-30", { jenis: "pemasukan" }),
  trx("b", "Paylater HP", 1, "2026-10-30", { kategori: "Pindah Dana" }),
  trx("c", "Paylater HP", 1, "2026-10-30", { tersensor: true }),
]).dibayar === 0);
cek("transaksi sebelum tanggal hitung diabaikan", satu(tetap(), [trx("a", "Paylater HP", 100_000, "2026-09-30")]).dibayar === 0);
cek("transaksi diubah: sisa ikut berubah", satu(tetap(), [{ ...dua[0], jumlah: 250_000 }]).sisa === 950_000);
cek("transaksi dihapus: sisa kembali", satu(tetap(), []).sisa === 1_200_000);

const biasa: ItemHutangPiutang = { id: "x", jenis: "utang", namaOrang: "Paylater HP", jumlah: 500_000, jatuhTempo: "2026-12-30", cicilan: [{ id: "c", tanggal: "2020-01-01", jumlah: 100_000 }], dibuat: "2026-01-01" };
cek("pinjaman biasa tidak tersentuh transaksi, cicilan lama utuh", satu(biasa, dua).sisa === 400_000);
cek("piutang tidak tersambung", satu({ ...tetap(), jenis: "piutang" }, dua).dibayar === 0);

const kembar = hitungUtangPiutang(
  [tetap({ id: "B", jumlah: 100_000, kaliAngsuran: 1, hitungSejak: "2026-10-02" }), tetap({ id: "A", jumlah: 100_000, kaliAngsuran: 1 })],
  dua, HARI
);
cek("dua catatan bernama sama: tiap pembayaran masuk satu catatan, yang lama dulu",
  kembar.get("A")!.pembayaran.map((p) => p.id).join() === "a" && kembar.get("B")!.pembayaran.map((p) => p.id).join() === "b");

const ganti = tetap({ namaOrang: "Paylater Laptop", namaSebelumnya: namaSebelumnyaSetelahUbah(tetap(), "Paylater Laptop") });
cek("ganti nama: pembayaran lama tetap terhitung", satu(ganti, dua).dibayar === 200_000);
cek("nama dikembalikan: tidak tercatat sebagai nama lama", !namaSebelumnyaSetelahUbah(ganti, "paylater hp")?.includes("Paylater HP"));

const bayarKartu = [trx("a", "Kartu Contoh", 300_000, "2026-12-10")];
cek("kartu: bayar sebagian", satu(kartu(), bayarKartu).sisa === 600_000);
cek("tagihan baru: pembayaran tagihan lama tidak mengurangi", satu(kartu({ jumlah: 1_000_000, hitungSejak: "2026-12-18" }), bayarKartu).sisa === 1_000_000);

const rutin: TransaksiBerulang = {
  id: "r", nama: "Paylater HP", jenis: "pengeluaran", dana: "Dana Pribadi", jumlah: 100_000, kategori: "Belanja Harian", metode: "QRIS", kaitan: "", catatan: "", frekuensi: "bulanan", tanggalMulai: "2026-10-01", hariDalamBulan: 15, aktif: true,
};
const dibuat = buatTransaksiPembayaran(tetap(), { jumlah: 100_000, tanggal: "2026-12-15" }, [rutin]);
cek("pembayaran dari Utang Piutang dikenali Rutin, tidak diingatkan lagi", sudahAdaTransaksiPeriode(rutin, [dibuat], new Date(2026, 11, 20)), dibuat);
cek("pembayaran itu terhitung sekali", satu(tetap(), [dibuat]).dibayar === 100_000);

const saran = susunSaranKeuangan({ hariIni: HARI, transaksi: dua, utangPiutang: [tetap()] }).map((s) => s.id);
cek("saran tidak menyebut lewat tempo bila angsuran sudah dibayar", !saran.some((s) => s.startsWith("utang-lewat")), saran);

console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lolos");
process.exit(gagal ? 1 : 0);
