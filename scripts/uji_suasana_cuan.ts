/** Raut dan kalimat Cuan di Riwayat. Jalankan: npx tsx scripts/uji_suasana_cuan.ts */
import assert from "node:assert/strict";
import { bacaSuasanaCuan, faseKeuangan, type KeadaanKeuangan } from "../src/lib/suasanaCuan";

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
const baca = (ubah: Partial<KeadaanKeuangan>) => bacaSuasanaCuan({ ...dasar, ...ubah });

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
// Empat fase wajah: makin sehat keuangannya makin muda.
const fase = (ubah: Partial<KeadaanKeuangan>) => faseKeuangan({ ...dasar, ...ubah });
assert.equal(fase({}), 1, "sisa 60% dari uang masuk");
assert.equal(fase({ keluarBulanIni: 700_000 }), 1, "sisa tepat 30%");
assert.equal(fase({ keluarBulanIni: 800_000 }), 2, "sisa tinggal 20%");
assert.equal(fase({ keluarHariIni: 130_000 }), 3, "hari ini lewat anggaran");
assert.equal(fase({ keluarBulanIni: 1_100_000 }), 3, "tekor sedikit");
assert.equal(fase({ keluarBulanIni: 1_250_000 }), 4, "tekor berat");
assert.equal(fase({ keluarBulanIni: 1_100_000, keluarHariIni: 130_000 }), 4, "tekor dan lewat anggaran");
assert.equal(fase({ masukBulanIni: 0, keluarBulanIni: 50_000 }), 3, "belum gajian, tidak langsung brewokan penuh");
assert.equal(fase({ masukBulanIni: 0, keluarBulanIni: 0, keluarHariIni: 0 }), 2, "belum ada data");
// Fase wajah selalu cocok dengan gerak yang ditampilkan.
for (const keluarHariIni of [0, 90_000, 130_000])
  for (const keluarBulanIni of [0, 400_000, 900_000, 1_100_000, 3_000_000])
    for (const masukBulanIni of [0, 1_000_000]) {
      const hasil = baca({ keluarHariIni, keluarBulanIni, masukBulanIni });
      assert.equal(hasil.suasana === "cemas", hasil.fase >= 3);
    }

console.log("Lulus: suasana dan kalimat Cuan.");
