/** Uji penggabungan hasil scan beberapa struk ke satu transaksi. npx tsx scripts/uji_gabung_struk.ts */
import {
  aturDihitung,
  gabungNama,
  lepasFoto,
  RINCIAN_KOSONG,
  tambahStruk,
  uraianTanpaTempat,
  type HasilGabung,
  type IsianStruk,
} from "../src/lib/gabungStruk";

let gagal = 0;
const sama = (n: string, hasil: unknown, harap: unknown) => {
  const ok = JSON.stringify(hasil) === JSON.stringify(harap);
  console.log(`  ${ok ? "ok  " : "GAGAL"} ${n}${ok ? "" : ` hasil ${JSON.stringify(hasil)}, harap ${JSON.stringify(harap)}`}`);
  if (!ok) gagal++;
};

const kosong: HasilGabung = {
  struk: [],
  isian: { jumlah: "", tempat: "", uraian: "", catatan: "", keterangan: "", rincian: RINCIAN_KOSONG },
};
const pindai = (h: HasilGabung, id: string, jumlahOcr: number, tempat: string, lain: { uraian?: string; tanggal?: string; item?: string[]; toko?: string } = {}) =>
  tambahStruk(h.struk, h.isian, {
    id,
    buktiId: `b-${id}`,
    terbaca: jumlahOcr > 0,
    jumlahOcr,
    tempat,
    toko: lain.toko ?? tempat,
    item: lain.item ?? [],
    uraian: lain.uraian ?? "Belanja",
    keterangan: "",
    rincian: RINCIAN_KOSONG,
    tanggal: lain.tanggal,
  });
const ubah = (h: HasilGabung, isian: Partial<IsianStruk>): HasilGabung => ({ ...h, isian: { ...h.isian, ...isian } });
const hapus = (h: HasilGabung, id: string): HasilGabung => ({ ...h, struk: lepasFoto(h.struk, h.isian, `b-${id}`) });
const batal = (h: HasilGabung, id: string) => aturDihitung(h.struk, h.isian, id, false);
const inti = (h: HasilGabung) => [h.isian.jumlah, h.isian.tempat];

sama("dua tempat memakai dan", gabungNama(["A", "B"]), "A dan B");
sama("tiga tempat memakai koma", gabungNama(["A", "B", "C"]), "A, B, C");
sama("tempat yang sama sekali saja", gabungNama(["Toko A", "TOKO  A.", ""]), "Toko A");
sama("uraian tanpa tempat", uraianTanpaTempat("Mie Gacoan Bulungan - Sengkawit - Konsumsi Makanan", "Mie Gacoan Bulungan - Sengkawit"), "Konsumsi Makanan");
sama("uraian tanpa penyedia", uraianTanpaTempat("Penyedia - Belanja"), "Belanja");
sama("uraian khusus utuh", uraianTanpaTempat("KTP - Budi (Identitas Penerima)", "Budi"), "KTP - Budi (Identitas Penerima)");

const satu = pindai(kosong, "1", 50000, "Toko A");
const dua = pindai(satu, "2", 20000, "Toko B", { uraian: "Bensin" });
const tiga = pindai(dua, "3", 5000, "Toko C");
sama("foto pertama", inti(satu), ["50000", "Toko A"]);
sama("foto kedua dijumlah", inti(dua), ["70000", "Toko A dan Toko B"]);
sama("uraian berbeda digabung", dua.isian.uraian, "Belanja dan Bensin");
sama("foto ketiga dijumlah", inti(tiga), ["75000", "Toko A, Toko B, Toko C"]);
sama("batal hitung struk kedua", inti(batal(tiga, "2")), ["55000", "Toko A dan Toko C"]);
sama("batal semua mengosongkan", inti(batal(batal(dua, "1"), "2")), ["", ""]);

const isi = (h: HasilGabung) => [h.isian.uraian, h.isian.catatan, h.isian.tempat];
const gacoan = { toko: "Mie Gacoan", item: ["Mie Iblis", "Es Teh"] };
const alfa = { toko: "Alfamart", item: ["Roti Tawar"] };
const duaItem = pindai(kosong, "1", 30000, "Mie Gacoan Tanjung Selor", gacoan);
sama("dua item di Uraian", isi(duaItem), ["Mie Iblis dan Es Teh", "", "Mie Gacoan Tanjung Selor"]);
const tigaItem = pindai(duaItem, "2", 16000, "Alfamart Jalan Nangka", alfa);
sama("lebih dari dua item pindah ke Catatan", isi(tigaItem), [
  "Mie Gacoan dan Alfamart",
  "Mie Gacoan: Mie Iblis, Es Teh; Alfamart: Roti Tawar",
  "Mie Gacoan Tanjung Selor dan Alfamart Jalan Nangka",
]);
sama("batal hitung mengembalikan item ke Uraian", isi(batal(tigaItem, "2")), isi(duaItem));
sama("tiga item satu tempat", isi(pindai(kosong, "1", 1, "Toko A", { item: ["X1", "Y1", "Z1"] })), ["Toko A", "X1, Y1, Z1", "Toko A"]);
const bercatatan = pindai(ubah(duaItem, { catatan: "bersama tim" }), "2", 16000, "Alfamart Jalan Nangka", alfa);
sama("catatan pengguna dipertahankan", bercatatan.isian.catatan, "bersama tim; Mie Gacoan: Mie Iblis, Es Teh; Alfamart: Roti Tawar");
sama("batal hitung menyisakan catatan pengguna", batal(bercatatan, "2").isian.catatan, "bersama tim");
sama("uraian yang diubah tidak ditimpa", pindai(ubah(duaItem, { uraian: "Makan tim" }), "2", 1, "B", alfa).isian.uraian, "Makan tim");

const ulang = pindai(dua, "3", 20000, "Toko B");
sama("struk yang sama tidak dihitung dua kali", inti(ulang), ["70000", "Toko A dan Toko B"]);
sama("struk yang sama ditandai", ulang.struk[2].miripDengan, "2");
sama("dicentang lalu dihitung", inti(aturDihitung(ulang.struk, ulang.isian, "3", true)), ["90000", "Toko A dan Toko B"]);
sama("menghapus struk ganda tidak mengubah total", inti(hapus(ulang, "3")), ["70000", "Toko A dan Toko B"]);
sama("hapus foto mempertahankan semua isian", hapus(hapus(tigaItem, "1"), "2").isian, tigaItem.isian);
sama("scan setelah foto dihapus dijumlahkan", inti(pindai(hapus(satu, "1"), "2", 20000, "Toko B")), ["70000", "Toko A dan Toko B"]);
const fotoUlang = pindai(hapus(satu, "1"), "2", 50000, "Toko A");
sama("struk yang difoto ulang tidak dihitung dua kali", [fotoUlang.isian.jumlah, fotoUlang.struk.map((x) => x.dihitung)], ["50000", [true, false]]);
sama("foto gagal yang dihapus tidak berbekas", hapus(pindai(kosong, "1", 0, "", { uraian: "" }), "1").struk, []);
const bedaHari = pindai(pindai(kosong, "1", 20000, "Toko B", { tanggal: "2026-12-01" }), "2", 20000, "Toko B", { tanggal: "2026-12-02" });
sama("jumlah sama beda tanggal dihitung", bedaHari.isian.jumlah, "40000");

const koreksi = pindai(ubah(satu, { jumlah: "45000", tempat: "Warung A" }), "2", 20000, "Toko B");
sama("koreksi struk pertama dipertahankan", inti(koreksi), ["65000", "Warung A dan Toko B"]);
sama("koreksi ikut lepas bersama struknya", inti(batal(koreksi, "1")), ["20000", "Toko B"]);
const koreksiTotal = pindai(ubah(dua, { jumlah: "71000", tempat: "Pasar" }), "3", 5000, "Toko C");
sama("total yang diubah manual ditambah, bukan ditimpa", inti(koreksiTotal), ["76000", "Pasar, Toko C"]);

const buram = pindai(kosong, "1", 0, "");
sama("foto pertama tak terbaca, nominal diketik", inti(pindai(ubah(buram, { jumlah: "30000" }), "2", 20000, "Toko B")), ["50000", "Toko B"]);
sama("nominal diketik lalu struknya difoto ulang", pindai(ubah(buram, { jumlah: "30000" }), "2", 30000, "Toko B").isian.jumlah, "30000");
sama("foto kedua tak terbaca tidak mengubah isian", inti(pindai(satu, "2", 0, "coretan")), ["50000", "Toko A"]);
sama("tempat yang sudah diketik dipertahankan", pindai(ubah(kosong, { tempat: "Pasar Induk" }), "1", 1000, "Toko A").isian.tempat, "Pasar Induk");

if (gagal) process.exit(1);
console.log("\nSemua uji lolos");
