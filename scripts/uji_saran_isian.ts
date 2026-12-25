/**
 * Uji saran samar di dalam kotak isian (src/lib/saranIsian.ts).
 * Jalankan: npx tsx scripts/uji_saran_isian.ts
 */
import assert from "node:assert/strict";
import { buatSumberSaran, cariSaran } from "../src/lib/saranIsian";
import type { ItemHutangPiutang, Transaksi } from "../src/types";

let nomor = 0;
const trx = (o: Partial<Transaksi>): Transaksi => ({
  id: `t${++nomor}`,
  jenis: "pengeluaran",
  dana: "Dana Pribadi",
  tanggal: "2026-12-01",
  deskripsi: "Makan siang",
  kategori: "Makanan & Minuman",
  jumlah: 10000,
  metode: "Tunai",
  kaitan: "",
  catatan: "",
  ...o,
});

// Pencocokan
assert.equal(cariSaran("war", ["Warung Contoh"]), "Warung Contoh", "besar kecil huruf diabaikan");
assert.equal(cariSaran("Contoh", ["Warung Contoh"]), null, "hanya awal isian");
assert.equal(cariSaran("warung contoh", ["Warung Contoh"]), null, "ketikan lengkap tidak menahan Enter");
assert.equal(cariSaran("", ["Warung Contoh"]), null);
assert.equal(cariSaran("  ", ["Warung Contoh"]), null);
assert.equal(cariSaran("war", ["Warung Contoh"], 5), null, "melebihi batas panjang kotak");

// Urutan: paling sering, lalu paling baru
const urut = buatSumberSaran({
  transaksi: [
    trx({ kaitan: "Toko Sekali", tanggal: "2026-12-09" }),
    trx({ kaitan: "Toko Langganan", tanggal: "2026-11-01" }),
    trx({ kaitan: "toko  langganan ", tanggal: "2026-11-02" }),
    trx({ kaitan: "Toko Lama", tanggal: "2026-10-01" }),
  ],
});
assert.deepEqual(urut("kaitan|Dana Pribadi"), ["toko langganan", "Toko Sekali", "Toko Lama"]);

// Dana terpisah, dan yang disensor tidak pernah ikut
const pisah = buatSumberSaran({
  transaksi: [
    trx({ kaitan: "Klinik Rahasia", deskripsi: "Periksa", catatan: "Pribadi sekali" }),
    trx({ kaitan: "Bocor", deskripsi: "Bocor", tersensor: true }),
    trx({ kaitan: "*****", deskripsi: "*****" }),
    trx({ dana: "Dana Kegiatan", kaitan: "Pemetaan Desa", deskripsi: "Sewa perahu" }),
  ],
});
assert.deepEqual(pisah("kaitan|Dana Kegiatan"), ["Pemetaan Desa"]);
assert.deepEqual(pisah("uraian|Dana Kegiatan"), ["Sewa perahu"]);
assert.deepEqual(pisah("catatan|Dana Kegiatan"), []);
assert.deepEqual(pisah("kaitan|Dana Pribadi"), ["Klinik Rahasia"]);
assert.ok(!pisah("cariTransaksi").some((s) => /Bocor|\*/.test(s)));

// Tulisan buatan aplikasi sendiri dilewati
const otomatis = buatSumberSaran({
  transaksi: [trx({ kategori: "Pindah Dana", deskripsi: "Pindah Dana (A → B)" }), trx({ catatan: "Otomatis Rutin bulanan" })],
});
assert.deepEqual(otomatis("uraian|Dana Pribadi"), ["Makan siang"]);
assert.deepEqual(otomatis("catatan|Dana Pribadi"), []);

// Nama utang disarankan di Uraian pengeluaran (di situ pembayarannya dikenali), bukan di Sumber / Tujuan
const utang: ItemHutangPiutang = {
  id: "u1", jenis: "utang", namaOrang: "Kartu Kredit Contoh", jumlah: 1, jatuhTempo: "2026-12-31", cicilan: [], dibuat: "2026-12-01T00:00:00Z",
};
const silang = buatSumberSaran({
  transaksi: [trx({ kaitan: "Toko Contoh" }), ...[1, 2, 3].map(() => trx({ deskripsi: "Kartu Kredit Contoh Desember" }))],
  utangPiutang: [utang, { ...utang, id: "u2", jenis: "piutang", namaOrang: "Teman Contoh" }],
});
const keluar = silang("uraianKeluar|Dana Pribadi");
assert.equal(cariSaran("kartu", keluar), "Kartu Kredit Contoh", "nama utang didahulukan dari uraian yang mirip");
assert.equal(cariSaran("kartu kredit contoh", keluar), null, "nama yang sudah lengkap tidak ditambahi");
assert.equal(cariSaran("teman", keluar), null, "piutang bukan pengeluaran");
assert.equal(cariSaran("kartu", silang("kaitan|Dana Pribadi")), null);
assert.deepEqual(silang("uraianKeluar|Dana Kegiatan"), []);
assert.equal(cariSaran("tok", silang("namaUtang")), "Toko Contoh");

console.log("uji_saran_isian: semua lolos");
