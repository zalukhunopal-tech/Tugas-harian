/**
 * Uji cepat olah citra OCR (Tahap 12, tanpa Tesseract). Jalankan: npx tsx scripts/uji_ocr_citra.ts
 * Memeriksa: kemiringan buatan terdeteksi, kertas dipisahkan dari meja, cahaya diratakan, gambar bersih tidak dipotong.
 */
import sharp from "sharp";
import path from "path";
import { rgbaKeAbu, perkirakanKemiringan, pisahkanKertas, ratakanCahaya, olahCitraOcr, buatCitra } from "../src/lib/ocrCitra";
import { perluBacaanKedua, pilihBacaanTerbaik } from "../src/lib/ocrPilihBacaan";

let gagal = 0;
const cek = (nama: string, ok: boolean, info?: unknown) => {
  console.log(`${ok ? "  ok  " : "  GAGAL"} ${nama}${ok ? "" : " " + JSON.stringify(info)}`);
  if (!ok) gagal++;
};

async function abuDari(buf: Buffer) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return rgbaKeAbu(data, info.width, info.height);
}

(async () => {
  const sumber = path.resolve("public/latihan-ocr/01_alfamart_harian.png");
  const bersih = await sharp(sumber).flatten({ background: "#ffffff" }).resize(1440).png().toBuffer();

  for (const sudut of [-6, -3, 4, 7]) {
    const miring = await sharp(bersih).rotate(sudut, { background: "#ffffff" }).png().toBuffer();
    const est = perkirakanKemiringan(await abuDari(miring));
    cek(`kemiringan ${sudut} derajat terdeteksi (${est})`, Math.abs(est - sudut) <= 0.8, est);
  }
  cek("gambar lurus: kemiringan mendekati 0", Math.abs(perkirakanKemiringan(await abuDari(bersih))) <= 0.5);

  const diMeja = await sharp(bersih)
    .extend({ top: 200, bottom: 200, left: 200, right: 200, background: { r: 90, g: 70, b: 60 } })
    .png()
    .toBuffer();
  const abuMeja = await abuDari(diMeja);
  const pisah = pisahkanKertas(abuMeja);
  cek("kertas dipisahkan dari meja", pisah.dipotong && pisah.citra.lebar < abuMeja.lebar - 300, [pisah.citra.lebar, abuMeja.lebar]);
  cek("gambar bersih tidak dipotong", !pisahkanKertas(await abuDari(bersih)).dipotong);

  // Gradien cahaya: kiri terang, kanan gelap; setelah diratakan latar kanan dan kiri hampir sama.
  const g = buatCitra(400, 300, 0);
  for (let y = 0; y < 300; y++) for (let x = 0; x < 400; x++) g.data[y * 400 + x] = 240 - x * 0.3 - ((x % 40 < 4 && y % 30 < 10) ? 150 : 0);
  const r = ratakanCahaya(g);
  cek("cahaya tidak rata diratakan", Math.abs(r.data[150 * 400 + 20] - r.data[150 * 400 + 380]) < 25, [r.data[150 * 400 + 20], r.data[150 * 400 + 380]]);

  const o = olahCitraOcr(abuMeja);
  cek("alur lengkap menghasilkan citra dan bacaan hitam-putih", o.abu.lebar > 0 && o.biner().data.every((v) => v === 0 || v === 255));

  const dataOcr = { teks: "", confidence: 90 };
  const yakin = { data: dataOcr, hasil: { jumlah: 82140, statusKeyakinan: { jumlah: "terbaca" }, pemeriksaanAritmetika: { konsisten: true }, kandidatJumlah: [] } } as any;
  const ragu = { data: { teks: "", confidence: 55 }, hasil: { jumlah: 1210, statusKeyakinan: { jumlah: "perlu_diperiksa" }, kandidatJumlah: [] } } as any;
  cek("bacaan meyakinkan tidak perlu bacaan kedua", !perluBacaanKedua(yakin));
  cek("bacaan meragukan perlu bacaan kedua", perluBacaanKedua(ragu));
  cek("bacaan terbaik dipilih", pilihBacaanTerbaik([ragu, yakin]) === yakin);

  if (gagal) {
    console.error(`${gagal} uji gagal`);
    process.exit(1);
  }
  console.log("SEMUA UJI OLAH CITRA OCR LULUS");
})();
