/**
 * Uji angka di belakang koma untuk nilai uang: ketikan, tampilan, hitungan, scan struk, dan perjalanan lewat Google Drive
 * tiruan ke HP kedua. Data rekaan. Jalankan: npx tsx scripts/uji_desimal_uang.ts
 */
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { DrivePalsu, SHEET } from "./bantu/drive_palsu";

const penyimpanan = () => {
  const d = new Map<string, string>();
  return {
    getItem: (k: string) => d.get(k) ?? null,
    setItem: (k: string, v: string) => void d.set(k, String(v)),
    removeItem: (k: string) => void d.delete(k),
    clear: () => d.clear(),
    key: (i: number) => [...d.keys()][i] ?? null,
    get length() {
      return d.size;
    },
  };
};
(globalThis as any).localStorage = penyimpanan();

let gagal = 0;
const sama = (nama: string, hasil: unknown, harap: unknown) => {
  const lolos = JSON.stringify(hasil) === JSON.stringify(harap);
  console.log(`  ${lolos ? "ok  " : "GAGAL"} ${nama}${lolos ? "" : ` ${JSON.stringify(hasil)} != ${JSON.stringify(harap)}`}`);
  if (!lolos) gagal++;
};
const rapi = (s: string) => s.replace(/\s/g, " ");

(async () => {
  const { bakukanDesimal, tampilkanDesimal, batasiPecahan, bulatkanSen, bulatkanUang } = await import("../src/lib/angkaIndonesia");
  const { formatRupiah, formatRupiahIdr, formatAngka } = await import("../src/lib/constants");
  const { hitungPenyelesaian } = await import("../src/lib/penyelesaianDana");
  const { hitungTotalHarian } = await import("../src/lib/totalHarian");
  const { proyeksiJmo, nilaiInvestasi } = await import("../src/lib/aset");
  const { tambahStruk, RINCIAN_KOSONG } = await import("../src/lib/gabungStruk");
  const { uraikanNominalRupiah, uraikanQrisEMVCo } = await import("../src/lib/ocrParser");

  console.log("Ketikan");
  for (const [ketik, harap] of [
    ["12500", "12500"], ["12.500", "12500"], ["12500,5", "12500.5"], ["12.500,50", "12500.50"], ["1.250.000,75", "1250000.75"],
    ["12500.50", "12500.50"], ["1250.505", "1250505"], [",5", "0.5"], ["12,", "12"], ["", ""],
  ]) sama(`"${ketik}"`, bakukanDesimal(ketik, true), harap);
  sama("maksimal dua angka", batasiPecahan("12.500,505", 2), "12.500,50");
  sama("dibuka lagi", [12500, 12500.5, 1250000.75].map((n) => tampilkanDesimal(String(n), true)), ["12.500", "12.500,50", "1.250.000,75"]);

  console.log("Tampilan");
  sama("rupiah bulat tidak berubah", rapi(formatRupiah(12500)), "Rp 12.500");
  sama("rupiah dengan sen", [formatRupiah(12500.5), formatRupiahIdr(-0.75)].map(rapi), ["Rp 12.500,50", "-Rp 0,75"]);
  sama("tanpa Rp", [12500, 12500.5].map(formatAngka), ["12.500", "12.500,50"]);
  sama("sisa pecahan biner tidak tampil", rapi(formatRupiah(0.1 + 0.2 - 0.3)), "Rp 0");

  console.log("Hitungan");
  sama("bulatkan sen", [0.1 + 0.2, 1.005, -1.005, 2.675].map(bulatkanSen), [0.3, 1.01, -1.01, 2.68]);
  sama("hasil hitungan uang bulat tetap bulat", [bulatkanUang(2.5 * 10001, 10001), bulatkanUang(2.5 * 10000.5, 10000.5)], [25003, 25001.25]);
  const trx = (id: string, jenis: string, jumlah: number, kategori = "Konsumsi") =>
    ({ id, jenis, jumlah, kategori, dana: "Dana Kegiatan", tanggal: "2026-12-20", deskripsi: id }) as any;
  const p = hitungPenyelesaian([trx("a", "pemasukan", 0.3), trx("b", "pengeluaran", 0.1), trx("c", "pengeluaran", 0.2)]);
  sama("penyelesaian dana pas tetap nihil", [p.status, p.totalDiakui], ["nihil", 0.3]);
  sama("total harian", hitungTotalHarian([trx("a", "pengeluaran", 1000.1), trx("b", "pengeluaran", 2000.2)]), { masuk: 0, keluar: 3000.3, bersih: -3000.3 });
  const kini = new Date(2026, 11, 20);
  const jmo = (saldoAwal: number, tanggalSaldo: string) => proyeksiJmo({ saldoAwal, tanggalSaldo, gaji: 5000000, iuranPersen: 5.7, hasilPersen: 5.5 } as any, kini);
  sama("saldo JHT dengan sen", jmo(12500000.55, "2026-12-20").nilai, 12500000.55);
  sama("saldo JHT bulat tetap bulat", Number.isInteger(jmo(12500000, "2026-03-20").nilai), true);
  sama("modal investasi", nilaiInvestasi({ modal: 1000.25, tanggalMulai: "2026-12-20", bungaPersen: 6 } as any, kini).modal, 1000.25);

  console.log("Scan struk");
  sama("nominal struk", ["Rp 15.250,50", "Rp 15.250,00", "15.250", "Rp15,250"].map((t) => uraikanNominalRupiah(t)), [15250.5, 15250, 15250, 15250]);
  sama("QRIS", uraikanQrisEMVCo("000201540812500.505902AB")?.amount, 12500.5);
  const kosong = { jumlah: "", tempat: "", uraian: "", catatan: "", keterangan: "", rincian: RINCIAN_KOSONG };
  const struk = (id: string, jumlahOcr: number) => ({ id, buktiId: id, terbaca: true, jumlahOcr, tempat: id, toko: id, item: [id], uraian: "", keterangan: "", rincian: RINCIAN_KOSONG });
  const satu = tambahStruk([], kosong, struk("satu", 0.1));
  sama("total dua struk", tambahStruk(satu.struk, satu.isian, struk("dua", 0.2)).isian.jumlah, "0.3");

  console.log("Google Drive");
  const kode = buildSync({
    stdin: { contents: `export * as g from "./src/lib/gdriveSync"; export * as s from "./src/lib/storage"; export * as m from "./src/lib/multiAkun"; export * as setup from "./src/lib/setupDrive";`, resolveDir: process.cwd(), loader: "ts" },
    bundle: true, format: "cjs", platform: "node", write: false, logLevel: "error",
  }).outputFiles[0].text;
  const drive = new DrivePalsu();
  const email = "ani@example.com";
  const hp = () => {
    const modul = { exports: {} as any };
    new Function("localStorage", "fetch", "require", "module", "exports", kode)(penyimpanan(), drive.fetch, createRequire(import.meta.url), modul, modul.exports);
    const { g, s, m, setup } = modul.exports;
    m.tambahAtauPerbaruiAkun({ uid: email, email, displayName: email, photoURL: null, terakhirAktif: Date.now(), token: email, tokenTime: Date.now() });
    const tarik = async () => {
      const r = await g.tarikSemuaDariDrive(email, s.muatTransaksi(), s.muatAset(), {});
      s.simpanTransaksi(r.transaksi);
      s.simpanAset(r.aset);
      return r;
    };
    return { g, s, setup, tarik, kirim: () => g.kirimSemuaKeDrive(email, s.muatTransaksi(), s.muatAset(), s.muatPengaturan(), s.muatLaporanKegiatanFile()) };
  };
  const A = hp();
  const B = hp();
  await A.setup.siapkanFolderKeuangan(email, 2026);
  const isi = (id: string, jumlah: number) => ({ id, jenis: "pengeluaran", dana: "Dana Pribadi", tanggal: "2026-12-20", deskripsi: id, jumlah, diubah: new Date().toISOString() });
  await A.tarik();
  A.s.simpanTransaksi([isi("bulat", 10000), isi("sen", 12500.5), isi("sen2", 0.1)].map(A.s.normalisasiTransaksi));
  A.s.simpanAset([{ id: "jht", jenis: "jmo", nama: "JHT", catatan: "", saldoAwal: 12500000.55, tanggalSaldo: "2026-12-20", dibuat: new Date().toISOString() }]);
  await A.kirim();
  await B.tarik();
  const jumlah = Object.fromEntries(B.s.muatTransaksi().map((t: any) => [t.id, t.jumlah]));
  sama("HP kedua menerima nilai yang sama", [jumlah.bulat, jumlah.sen, jumlah.sen2], [10000, 12500.5, 0.1]);
  sama("aset di HP kedua", B.s.muatAset()[0]?.saldoAwal, 12500000.55);
  const saldo = [...drive.berkas.values()].filter((f) => f.mimeType === SHEET).flatMap((f) => f.sel).map((r) => r?.[5]).filter((v) => typeof v === "number");
  sama("saldo di sheet tanpa sisa pecahan", saldo.length > 0 && saldo.every((v: any) => bulatkanSen(v) === v), true);

  console.log(gagal ? `\n${gagal} pengujian GAGAL` : "\nSemua pengujian lolos");
  process.exit(gagal ? 1 : 0);
})();
