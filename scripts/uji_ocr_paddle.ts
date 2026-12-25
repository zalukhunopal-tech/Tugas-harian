/**
 * Uji mesin OCR PaddleOCR: fungsi murni ocrPaddle.ts, dua bukti latihan dibaca dengan model asli, dan isian yang
 * dihasilkan parser dari teksnya. Jalankan: npx tsx scripts/uji_ocr_paddle.ts
 */
import path from "path";
import sharp from "sharp";
import { olahCitraOcr, rgbaKeAbu } from "../src/lib/ocrCitra";
import { bacaDenganPaddle, kotakDariPeta, susunBaris, uraikanCtc } from "../src/lib/ocrPaddle";
import { jumlahPekerja } from "../src/lib/ocrPaddleKlien";
import { uraiStrukturOcrTransaksi, uraiTeksOcrTransaksi } from "../src/lib/ocrParser";
import { muatPaddle } from "./uji_ocr_foto_hp";

let gagal = 0;
function cek(nama: string, ok: boolean, didapat?: unknown) {
  console.log(`${ok ? "  ok   " : "  GAGAL"} ${nama}${ok ? "" : ` (didapat: ${JSON.stringify(didapat)})`}`);
  if (!ok) gagal++;
}

console.log("== 1. Peta deteksi menjadi kotak teks");
{
  const w = 200;
  const h = 64;
  const peta = new Float32Array(w * h);
  for (let y = 10; y < 18; y++) for (let x = 20; x < 100; x++) peta[y * w + x] = 0.9;
  for (let y = 40; y < 48; y++) for (let x = 20; x < 100; x++) peta[(y + Math.round((x - 60) * 0.1)) * w + x] = 0.9;
  peta[5 * w + 180] = 0.9;
  const k = kotakDariPeta(peta, w, h, 2, 2);
  cek("dua kotak, bintik satu piksel diabaikan", k.length === 2, k.length);
  cek("letak dikembalikan ke ukuran gambar asli", Math.abs(k[0].cx - 120) < 2 && Math.abs(k[0].cy - 28) < 2, k[0]);
  cek("kemiringan baris terbaca", Math.abs(k[1].miring - 0.1) < 0.02 && k[0].miring === 0, k.map((x) => x.miring));
}

console.log("== 2. Keluaran model menjadi kata");
{
  const huruf = ["", "T", "i", "m", "W", "a", " "];
  const susun = (urut: number[]) => {
    const v = new Float32Array(urut.length * huruf.length);
    urut.forEach((m, t) => (v[t * huruf.length + m] = 0.9));
    return uraikanCtc(v, urut.length, huruf.length, huruf).map((k) => k.teks);
  };
  cek("spasi memisahkan kata", susun([1, 0, 2, 0, 3, 6, 4, 0, 5]).join("|") === "Tim|Wa", susun([1, 0, 2, 0, 3, 6, 4, 0, 5]));
  cek("huruf berulang disatukan", susun([1, 1, 0, 2, 2, 0, 3]).join("|") === "Tim");
  cek("spasi yang terlewat dikembalikan dari celah", susun([1, 0, 2, 0, 3, 0, 0, 0, 4, 0, 5]).join("|") === "Tim|Wa");
  cek("celah biasa tidak dipisah", susun([1, 0, 2, 0, 3, 0, 4, 0, 5]).join("|") === "TimWa");
}

console.log("== 3. Potongan sejajar menjadi satu baris");
{
  const p = (teks: string, cx: number, cy: number, lebar = 80) => ({
    kotak: { cx, cy, lebar, tinggi: 20, miring: 0 },
    kata: [{ teks, confidence: 90, bbox: { x0: cx - lebar / 2, y0: cy - 10, x1: cx + lebar / 2, y1: cy + 10 } }],
  });
  const b = susunBaris([p("28.500", 400, 52), p("Telur", 60, 50), p("Roti", 60, 75), p("16.000", 400, 77)]).map((x) => x.teks);
  // Foto yang gagal diluruskan (-5,7 derajat): label dan nominal berbeda tinggi, tetapi tetap satu baris.
  const m = (teks: string, cx: number, cy: number, lebar: number) => ({ ...p(teks, cx, cy, lebar), kotak: { cx, cy, lebar, tinggi: 40, miring: -0.1 } });
  const t = susunBaris([m("JUMLAH TRANSFER", 400, 300, 300), m("Rp 750.000", 1200, 220, 250), m("BIAYA ADMIN", 400, 360, 300), m("Rp 2.500", 1200, 280, 250)]);
  cek("baris miring tetap berpasangan", t.map((x) => x.teks).join("/") === "JUMLAH TRANSFER Rp 750.000/BIAYA ADMIN Rp 2.500", t.map((x) => x.teks));
  cek("nama barang dan harga sebaris", b.join("/") === "Telur 28.500/Roti 16.000", b);
}

console.log("== 4. Jumlah worker mengikuti kemampuan HP");
cek("HP kecil satu, menengah dua, kuat tiga", [jumlahPekerja(4, 2), jumlahPekerja(4, 4), jumlahPekerja(8, 8)].join() === "1,2,3");

console.log("== 5. Isian dari teks bukti");
{
  const nama = (t: string) => uraiTeksOcrTransaksi(t).namaPenjualPenyedia;
  const kuitansi =
    "KWITANSI TANDA TERIMA\nNo. 1/KW/XI/2026\nTelah diterima dari Tim Contoh\nUang Sejumlah Dua Ratus Ribu Rupiah\n" +
    "Yang Menerima,\n=Rp. 200.000,-== LUNAS TF\nUNAS / VERIFIE\n( Depot Air Contoh )";
  cek("kuitansi: penerima dari nama dalam kurung, bukan cap lunas", nama(kuitansi) === "Depot Air Contoh", nama(kuitansi));
  const transfer = "TRANSAKSI BERHASIL\n09 Nov 2026\nRekening Tujuan BCA 1234567890 a.n TOKO CONTOH\nNominal Transfer Rp 550.000\nBiaya Administrasi Rp 0";
  cek("transfer: penerima dari a.n", nama(transfer) === "TOKO CONTOH", nama(transfer));
  const tiket = "NO TIKET : AB-1\nNAMA PENUMPANG :\nBUDI CONTOH\nRUTE : A - B\nTOTAL BAYAR Rp 320.000";
  cek("tiket: nama penumpang tidak menjadi tempat", nama(tiket) === undefined, nama(tiket));
  const tgl = uraiTeksOcrTransaksi("TOKO CONTOH\n27 Ok1 2026 16:45\nTOTAL Rp 10.000").tanggal;
  cek("tanggal: Ok1 dibaca Oktober", tgl === "2026-10-27", tgl);
}

async function main() {
  console.log("== 6. Model asli pada bukti latihan");
  const mesin = await muatPaddle(process.cwd());
  for (const [berkas, jumlah, tanggal, kata] of [
    ["01_alfamart_harian.png", 82140, "2026-10-18", "TELUR AYAM"],
    ["06_familymart_lunch.png", 58000, "2026-10-22", "Crispy Chicken"],
  ] as const) {
    const { data, info } = await sharp(path.join("public/latihan-ocr", berkas)).flatten({ background: "#fff" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const teks = await bacaDenganPaddle(mesin, olahCitraOcr(rgbaKeAbu(data, info.width, info.height)).abu);
    const h = uraiStrukturOcrTransaksi(teks);
    cek(`${berkas}: jumlah, tanggal, dan nama barang`, h.jumlah === jumlah && h.tanggal === tanggal && teks.teks.toLowerCase().includes(kata.toLowerCase()), [h.jumlah, h.tanggal, teks.teks]);
  }
  console.log(gagal ? `\n${gagal} uji GAGAL` : "\nSemua uji lolos");
  process.exit(gagal ? 1 : 0);
}
void main();
