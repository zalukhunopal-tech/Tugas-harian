/**
 * Uji OCR pada "foto HP" tiruan (Tahap 12, Des 2026).
 *
 * Bukti latihan di public/latihan-ocr bersih seperti hasil pindai. Skrip ini membuat salinan yang mirip foto HP:
 * diperbesar ke resolusi kamera, diletakkan di atas meja, miring 2 sampai 8 derajat, bayangan/cahaya tidak rata,
 * sedikit buram, berbintik, dan disimpan sebagai JPEG. Lalu membandingkan:
 *   lama : mesin cadangan Tesseract (olahCitraOcr + bacaan kedua hitam-putih bila bacaan pertama meragukan)
 *   baru : mesin utama PaddleOCR (olahCitraOcr + bacaan kedua yang lebih teliti bila meragukan), satu utas
 * Semua acak pakai benih tetap, jadi hasilnya bisa diulang.
 *
 * Jalankan: npx tsx scripts/uji_ocr_foto_hp.ts [jumlah=100] [mulai=0] [bersih]
 * Dibagi ke beberapa proses: OCR_BAGIAN=1/3 (hasil per bagian ditulis ke /tmp/uji_foto_hp_1.json).
 * "bersih" memakai gambar asli (seperti hasil pindai) untuk memastikan gambar bersih tidak jadi lebih buruk.
 * Hasil ringkas: public/latihan-ocr/ringkasan_uji_foto_hp.json (atau ringkasan_uji_bersih.json)
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { createWorker } from "tesseract.js";
import { uraiStrukturOcrTransaksi, type DataOcrTerstruktur } from "../src/lib/ocrParser";
import { bacaDenganPaddle, bukaModel, SISI_DETEKSI, SISI_DETEKSI_TELITI, type MesinPaddle } from "../src/lib/ocrPaddle";
import { olahCitraOcr, rgbaKeAbu, type CitraAbu } from "../src/lib/ocrCitra";
import { perluBacaanKedua, pilihBacaanTerbaik, type BacaanOcr } from "../src/lib/ocrPilihBacaan";

interface ItemLatihan {
  nomor: number;
  berkas: string;
  judul: string;
  tag: string;
  nominalTeks: string;
}

function acak(benih: number) {
  let s = benih >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** Buat "foto HP" tiruan dari gambar bersih. */
export async function buatFotoHp(berkas: string, benih: number): Promise<Buffer> {
  const r = acak(benih * 7919 + 13);
  const meta = await sharp(berkas).metadata();
  const skala = 2.4 + r() * 1.2;
  const w = Math.round((meta.width || 500) * skala);
  const h = Math.round((meta.height || 600) * skala);
  const margin = Math.round(Math.max(w, h) * (0.06 + r() * 0.08));
  const meja = { r: Math.round(70 + r() * 70), g: Math.round(60 + r() * 60), b: Math.round(50 + r() * 50), alpha: 1 };
  const sudut = (r() < 0.5 ? -1 : 1) * (2 + r() * 6);
  const kabur = 1.0 + r() * 1.6;
  let img = sharp(berkas)
    .flatten({ background: { r: 250, g: 248, b: 240 } })
    .resize(w, h, { kernel: "cubic" })
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background: meja })
    .rotate(sudut, { background: meja })
    .blur(kabur);
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  // Cahaya tidak rata: gradien ke satu arah + sudut gelap + bintik.
  const arah = r() * Math.PI * 2;
  const kuat = 0.25 + r() * 0.35;
  const ax = Math.cos(arah);
  const ay = Math.sin(arah);
  const kuning = r() * 18;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const nx = x / info.width - 0.5;
      const ny = y / info.height - 0.5;
      const g = 1 - kuat * (0.5 + nx * ax + ny * ay);
      const v = 1 - 0.35 * (nx * nx + ny * ny);
      const f = Math.max(0.2, g * v);
      const i = (y * info.width + x) * info.channels;
      const bintik = (r() - 0.5) * 22;
      data[i] = Math.max(0, Math.min(255, data[i] * f + bintik));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] * f + bintik));
      data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - kuning) * f + bintik));
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels as 3 | 4 } })
    .jpeg({ quality: 55 + Math.round(r() * 20) })
    .toBuffer();
}

async function keRgba(buf: Buffer): Promise<{ data: Uint8Array; width: number; height: number }> {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function citraKePng(c: CitraAbu): Promise<Buffer> {
  return sharp(Buffer.from(c.data.buffer, c.data.byteOffset, c.data.length), {
    raw: { width: c.lebar, height: c.tinggi, channels: 1 },
  })
    .png()
    .toBuffer();
}

function keDataOcr(ret: any): DataOcrTerstruktur {
  const d = ret?.data || {};
  const lines: any[] = [];
  const words: any[] = [];
  for (const b of d.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
    lines.push(l);
    for (const w of l.words || []) words.push(w);
  }
  const peta = (w: any) => ({ teks: w.text || "", confidence: w.confidence || 0, bbox: w.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 } });
  return {
    teks: d.text || "",
    lines: lines.map((l) => ({ ...peta(l), words: (l.words || []).map(peta) })),
    words: words.map(peta),
    confidence: d.confidence,
  };
}

/** Mesin PaddleOCR yang sama dengan aplikasi (model-ocr/), dijalankan di Node satu utas. */
export async function muatPaddle(akar: string): Promise<MesinPaddle> {
  const ort: any = await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = 1;
  const model = (n: string) => fs.readFileSync(path.join(akar, "model-ocr", `paddle-v1-${n}`));
  return {
    ort,
    deteksi: await bukaModel(ort, model("deteksi.onnx")),
    baca: await bukaModel(ort, model("baca.onnx")),
    huruf: JSON.parse(model("huruf.json").toString("utf8")),
  };
}

async function main() {
  const akar = process.cwd();
  const dir = path.join(akar, "public/latihan-ocr");
  const daftar: ItemLatihan[] = JSON.parse(fs.readFileSync(path.join(dir, "daftar_latihan.json"), "utf8"));
  const jumlah = Number(process.argv[2] || 100);
  const mulai = Number(process.argv[3] || 0);
  const bersih = process.argv[4] === "bersih";
  const langkah = Math.max(1, Math.floor((daftar.length - mulai) / jumlah));
  const semuaContoh = daftar.slice(mulai).filter((_, i) => i % langkah === 0).slice(0, jumlah);
  const acuanTanggal = new Map<string, string>();
  try {
    for (const x of JSON.parse(fs.readFileSync(path.join(dir, "ringkasan_uji_250.json"), "utf8")))
      // 2026-11-01 adalah tanggal pengisi untuk bukti yang tanggalnya tidak terbaca saat acuan dibuat, jadi dilewati.
      if (x?.parsed?.tanggal && x.parsed.tanggal !== "2026-11-01") acuanTanggal.set(x.berkas, x.parsed.tanggal);
  } catch {}

  const BAHASA = process.env.OCR_BAHASA || "ind+eng";
  const TINGGI = Number(process.env.OCR_TINGGI || 32);
  const MAKS = Number(process.env.OCR_MAKS || 2200);
  // Lewati mesin cadangan (Tesseract) supaya uji lebih cepat, atau uji sebagian foto saja: OCR_BAGIAN=1/3
  const LEWATI_LAMA = process.env.OCR_LEWATI_LAMA === "1";
  const [bagian, dari] = (process.env.OCR_BAGIAN || "1/1").split("/").map(Number);
  const contoh = semuaContoh.filter((_, i) => i % dari === bagian - 1);
  const worker = await createWorker(BAHASA, 1, { langPath: akar, gzip: false, cachePath: "/tmp/tess-cache" } as any);
  if (process.env.OCR_TANPA_INVERT === "1") await worker.setParameters({ tessedit_do_invert: "0" } as any);
  const baca = async (png: Buffer): Promise<BacaanOcr> => {
    const ret = await worker.recognize(png, {}, { text: true, blocks: true });
    const dataOcr = keDataOcr(ret);
    return { data: dataOcr, hasil: uraiStrukturOcrTransaksi(dataOcr) };
  };

  const paddle = await muatPaddle(akar);
  const bacaPaddle = async (abu: CitraAbu, sisi: number): Promise<BacaanOcr> => {
    const data = await bacaDenganPaddle(paddle, abu, sisi);
    return { data, hasil: uraiStrukturOcrTransaksi(data) };
  };

  const hasil: any[] = [];
  const tally = { lama: 0, baru: 0, lamaTgl: 0, baruTgl: 0, nTgl: 0, bacaanKedua: 0 };
  const t0 = Date.now();
  let waktuBaru = 0;
  let waktuLama = 0;
  for (const [i, item] of contoh.entries()) {
    const target = parseInt(item.nominalTeks.replace(/[^0-9]/g, ""), 10);
    const foto = bersih
      ? await sharp(path.join(dir, item.berkas)).flatten({ background: "#ffffff" }).png().toBuffer()
      : await buatFotoHp(path.join(dir, item.berkas), item.nomor);
    const cocok = (h: any) =>
      h?.jumlah === target || h?.rincianTransfer?.nilaiTransfer === target || h?.rincianTransfer?.totalDebit === target;

    const rgba = await keRgba(foto);
    const tOlah = Date.now();
    const olah = olahCitraOcr(rgbaKeAbu(rgba.data, rgba.width, rgba.height), MAKS, TINGGI);
    const msOlah = Date.now() - tOlah;

    // Lama: Tesseract dengan bacaan kedua hitam-putih. Baru: PaddleOCR satu utas dengan bacaan kedua yang lebih teliti.
    let lama = { hasil: { jumlah: null }, data: {} } as any;
    if (!LEWATI_LAMA) {
      const tLama = Date.now();
      lama = await baca(await citraKePng(olah.abu));
      if (perluBacaanKedua(lama)) lama = pilihBacaanTerbaik([lama, await baca(await citraKePng(olah.biner()))]);
      waktuLama += msOlah + Date.now() - tLama;
    }
    const tBaru = Date.now();
    let pilih = await bacaPaddle(olah.abu, SISI_DETEKSI);
    if (perluBacaanKedua(pilih)) {
      tally.bacaanKedua++;
      pilih = pilihBacaanTerbaik([pilih, await bacaPaddle(olah.abu, SISI_DETEKSI_TELITI)]);
    }
    waktuBaru += msOlah + Date.now() - tBaru;
    const okLama = cocok(lama.hasil);
    const okBaru = cocok(pilih.hasil);
    if (okLama) tally.lama++;
    if (okBaru) tally.baru++;
    const acuan = acuanTanggal.get(item.berkas);
    if (acuan) {
      tally.nTgl++;
      if (lama.hasil.tanggal === acuan) tally.lamaTgl++;
      if (pilih.hasil.tanggal === acuan) tally.baruTgl++;
    }
    hasil.push({
      berkas: item.berkas,
      tag: item.tag,
      target,
      lama: lama.hasil.jumlah ?? null,
      baru: pilih.hasil.jumlah ?? null,
      acuanTanggal: acuan ?? null,
      tanggalLama: lama.hasil.tanggal ?? null,
      tanggalBaru: pilih.hasil.tanggal ?? null,
      okLama,
      okBaru,
      kemiringan: olah.kemiringan,
      dipotong: olah.dipotong,
      skala: Math.round(olah.skala * 100) / 100,
    });
    if ((i + 1) % 10 === 0)
      console.log(`[${i + 1}/${contoh.length}] lama ${tally.lama}  baru ${tally.baru}  (${Math.round((Date.now() - t0) / 1000)} dtk)`);
  }
  await worker.terminate();
  const n = contoh.length;
  const persen = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  const ringkas = {
    dibuat: new Date().toISOString(),
    jenis: bersih ? "bersih" : "foto_hp",
    jumlah: n,
    nominalLama: persen(tally.lama, n),
    nominalBaru: persen(tally.baru, n),
    tanggalLama: persen(tally.lamaTgl, tally.nTgl),
    tanggalBaru: persen(tally.baruTgl, tally.nTgl),
    bacaanKedua: tally.bacaanKedua,
    msPerFotoLama: Math.round(waktuLama / n),
    msPerFotoBaru: Math.round(waktuBaru / n),
    bahasa: BAHASA,
    tinggiHuruf: TINGGI,
    maksDimensi: MAKS,
    detik: Math.round((Date.now() - t0) / 1000),
  };
  console.log(JSON.stringify(ringkas, null, 2));
  if (dari > 1) {
    fs.writeFileSync(`/tmp/uji_foto_hp_${bagian}.json`, JSON.stringify({ ringkas, hasil }, null, 2));
    return;
  }
  fs.writeFileSync(path.join(dir, bersih ? "ringkasan_uji_bersih.json" : "ringkasan_uji_foto_hp.json"), JSON.stringify({ ringkas, hasil }, null, 2));
}

if (process.argv[1] && /uji_ocr_foto_hp/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
