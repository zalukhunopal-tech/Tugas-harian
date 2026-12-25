/** Raut dan kalimat Si Jago di Riwayat. Jalankan: npx tsx scripts/uji_suasana_jago.ts */
import assert from "node:assert/strict";
import { bacaSuasanaJago, type KeadaanKeuangan } from "../src/lib/suasanaJago";

const dasar: KeadaanKeuangan = {
  jam: 10,
  jumlahCatatanHariIni: 2,
  keluarHariIni: 48_000,
  anggaran: 100_000,
  masukBulanIni: 1_000_000,
  keluarBulanIni: 400_000,
  formatUang: (n) => `Rp ${n}`,
  bahasa: "id",
};
const baca = (ubah: Partial<KeadaanKeuangan>) => bacaSuasanaJago({ ...dasar, ...ubah });

assert.equal(baca({}).suasana, "senang");
assert.match(baca({}).kalimat[0], /terpakai 48%/);
assert.ok(baca({}).kalimat.includes("Bulan ini masih tersisa Rp 600000."));

const lebih = baca({ keluarHariIni: 130_000 });
assert.equal(lebih.suasana, "cemas");
assert.match(lebih.kalimat[0], /lewat anggaran Rp 30000/);
assert.ok(!lebih.kalimat.join(" ").includes("Mantap"), "tidak memuji saat anggaran terlewati");

const tekor = baca({ keluarBulanIni: 2_000_000 });
assert.equal(tekor.suasana, "cemas");
assert.match(tekor.kalimat[0], /uang keluar lebih besar/);
assert.ok(!tekor.kalimat.join(" ").includes("tersisa"));

assert.equal(baca({ jam: 23 }).suasana, "tidur");
assert.equal(baca({ jam: 3 }).suasana, "tidur");
assert.equal(baca({ jam: 5 }).suasana, "senang");
assert.match(baca({ jumlahCatatanHariIni: 0, keluarHariIni: 0 }).kalimat[0], /belum ada catatan/);

// Tanpa anggaran harian tidak boleh ada persen atau pembagian dengan nol.
const tanpa = baca({ anggaran: 0 });
assert.equal(tanpa.suasana, "senang");
assert.ok(!/NaN|Infinity|%/.test(tanpa.kalimat.join(" ")));
// Data benar-benar kosong tetap punya kalimat.
assert.ok(baca({ jumlahCatatanHariIni: 0, keluarHariIni: 0, anggaran: 0, masukBulanIni: 0, keluarBulanIni: 0 }).kalimat.length >= 2);
assert.match(baca({ bahasa: "en" }).kalimat[0], /budget used/);
console.log("Lulus: suasana dan kalimat Si Jago.");
