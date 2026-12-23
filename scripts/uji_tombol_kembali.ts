/**
 * Uji tumpukan tombol kembali (Tahap 9, Des 2026).
 * Jalankan: npx tsx scripts/uji_tombol_kembali.ts
 */
import { daftarkanPenutup, jalankanPenutupTeratas, jumlahPenutup, tambahRiwayatMenu } from "../src/lib/tombolKembali";

function pastikan(kondisi: boolean, pesan: string) {
  if (!kondisi) {
    console.error("GAGAL:", pesan);
    process.exit(1);
  }
  console.log("ok -", pesan);
}

const ditutup: string[] = [];
const cabutPanel = daftarkanPenutup(() => ditutup.push("panel"));
daftarkanPenutup(() => ditutup.push("dialog"));
pastikan(jumlahPenutup() === 2, "dua penutup terdaftar");
pastikan(jalankanPenutupTeratas() && ditutup[0] === "dialog", "yang terakhir dibuka ditutup lebih dulu");
cabutPanel();
pastikan(jalankanPenutupTeratas() === false, "penutup yang dicabut tidak dijalankan");

let r: string[] = [];
r = tambahRiwayatMenu(r, "riwayat");
r = tambahRiwayatMenu(r, "aset");
r = tambahRiwayatMenu(r, "aset");
pastikan(JSON.stringify(r) === JSON.stringify(["riwayat", "aset"]), "menu berurutan yang sama tidak dobel");
for (let i = 0; i < 30; i++) r = tambahRiwayatMenu(r, i % 2 ? "saya" : "grafik");
pastikan(r.length === 20, "riwayat menu dibatasi 20");
console.log("SEMUA UJI TOMBOL KEMBALI LULUS");
