/**
 * MESIN OCR PADDLE (PP-OCRv6 small, Des 2026)
 *
 * Dua model kecil dijalankan di perangkat dengan ONNX Runtime Web (WebAssembly), tanpa mengirim foto ke mana pun:
 * 1. model deteksi menandai letak setiap potongan teks, 2. model baca mengubah tiap potongan menjadi huruf.
 * Berkas ini tidak menyentuh DOM, jadi alur yang sama dipakai worker aplikasi (ocrPaddle.worker.ts) dan uji Node
 * (scripts/uji_ocr_foto_hp.ts). Hasilnya memakai bentuk DataOcrTerstruktur, sama seperti Tesseract.
 */
import { ubahUkuran, type CitraAbu } from "./ocrCitra";
import type { BarisOcrTerstruktur, DataOcrTerstruktur, KataOcrTerstruktur } from "./ocrParser";

/** Bagian ONNX Runtime yang dipakai (tipe ringkas supaya paketnya tidak ikut ke bundel utama). */
interface TensorOrt {
  data: unknown;
  dims: readonly number[];
}
export interface SesiOrt {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(masukan: Record<string, unknown>): Promise<Record<string, TensorOrt>>;
}
export interface ModulOrt {
  Tensor: new (jenis: "float32", data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(model: Uint8Array, opsi?: unknown): Promise<unknown> };
}

export interface MesinPaddle {
  ort: ModulOrt;
  deteksi: SesiOrt;
  baca: SesiOrt;
  /** Daftar huruf model baca; indeks 0 adalah tanda kosong CTC. */
  huruf: string[];
}

export async function bukaModel(ort: ModulOrt, model: Uint8Array): Promise<SesiOrt> {
  return (await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" })) as SesiOrt;
}

/** Potongan teks pada gambar: titik tengah, ukuran, dan kemiringan garisnya (dy/dx). */
export interface KotakTeks {
  cx: number;
  cy: number;
  lebar: number;
  tinggi: number;
  miring: number;
}

const AMBANG_PIKSEL = 0.3;
const AMBANG_KOTAK = 0.5;
/** Model deteksi menandai inti huruf saja; kotak dilebarkan sebesar luas/keliling dikali angka ini. */
const PELEBARAN = 1.6;

/** Mengubah peta peluang model deteksi menjadi kotak teks pada koordinat gambar masukan. */
export function kotakDariPeta(peta: Float32Array, w: number, h: number, skalaX: number, skalaY: number): KotakTeks[] {
  const sudah = new Uint8Array(w * h);
  const antre = new Int32Array(w * h);
  const kotak: KotakTeks[] = [];
  for (let awal = 0; awal < peta.length; awal++) {
    if (sudah[awal] || peta[awal] <= AMBANG_PIKSEL) continue;
    let kepala = 0;
    let ekor = 0;
    antre[ekor++] = awal;
    sudah[awal] = 1;
    let jumlahPeluang = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    while (kepala < ekor) {
      const i = antre[kepala++];
      const x = i % w;
      const y = (i - x) / w;
      jumlahPeluang += peta[i];
      sx += x;
      sy += y;
      sxx += x * x;
      sxy += x * y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const j = yy * w + xx;
          if (!sudah[j] && peta[j] > AMBANG_PIKSEL) {
            sudah[j] = 1;
            antre[ekor++] = j;
          }
        }
      }
    }
    const n = ekor;
    if (n < 12 || jumlahPeluang / n < AMBANG_KOTAK) continue;
    const mx = sx / n;
    const my = sy / n;
    const ragam = sxx / n - mx * mx;
    let miring = ragam > 1 ? (sxy / n - mx * my) / ragam : 0;
    let x0 = Infinity;
    let x1 = -Infinity;
    let a = Infinity;
    let b = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = antre[k] % w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
    // Kemiringan potongan pendek tidak bisa dipercaya, dan gambar sudah diluruskan ocrCitra.
    if (x1 - x0 < 40 || Math.abs(miring) > 0.15) miring = 0;
    for (let k = 0; k < n; k++) {
      const x = antre[k] % w;
      const y = (antre[k] - x) / w - miring * (x - mx);
      if (y < a) a = y;
      if (y > b) b = y;
    }
    const lebar = x1 - x0 + 1;
    const tinggi = b - a + 1;
    if (tinggi < 3 || lebar < 3) continue;
    const lebih = (PELEBARAN * (lebar * tinggi)) / (2 * (lebar + tinggi));
    const cx = (x0 + x1 + 1) / 2;
    kotak.push({
      cx: cx * skalaX,
      cy: ((a + b + 1) / 2 + miring * (cx - mx)) * skalaY,
      lebar: (lebar + 2 * lebih) * skalaX,
      tinggi: (tinggi + 2 * lebih) * skalaY,
      miring: (miring * skalaY) / skalaX,
    });
  }
  return kotak;
}

const TINGGI_BACA = 48;
/** Lebar potongan dirapatkan sedikit: ketepatan tetap (diukur), waktu baca turun karena sebanding dengan lebar. */
const RAPAT = 0.8;

/** Potongan teks siap baca: citra 3 kanal setinggi 48 piksel. */
export interface PotonganSiapBaca {
  data: Float32Array;
  lebar: number;
}

/** Memotong satu kotak teks, meluruskannya, dan mengubah tingginya menjadi 48 piksel untuk model baca. */
export function potongKotak(c: CitraAbu, k: KotakTeks): PotonganSiapBaca {
  const skala = k.tinggi / TINGGI_BACA;
  const lebar = Math.max(16, Math.min(3200, Math.ceil((k.lebar / skala) * RAPAT / 8) * 8));
  const luas = lebar * TINGGI_BACA;
  const data = new Float32Array(luas * 3);
  const langkahX = k.lebar / lebar;
  // Potongan yang diperkecil dirata-rata beberapa titik supaya garis tipis tidak hilang.
  const titik = Math.max(1, Math.min(3, Math.round(skala)));
  for (let y = 0; y < TINGGI_BACA; y++) {
    for (let x = 0; x < lebar; x++) {
      let s = 0;
      for (let ty = 0; ty < titik; ty++) {
        for (let tx = 0; tx < titik; tx++) {
          const dx = (x + (tx + 0.5) / titik) * langkahX - k.lebar / 2;
          const px = k.cx + dx - 0.5;
          const py = k.cy + (y + (ty + 0.5) / titik) * skala - k.tinggi / 2 + k.miring * dx - 0.5;
          const fx = Math.min(c.lebar - 1, Math.max(0, px));
          const fy = Math.min(c.tinggi - 1, Math.max(0, py));
          const ax = Math.floor(fx);
          const ay = Math.floor(fy);
          const bx = Math.min(c.lebar - 1, ax + 1);
          const by = Math.min(c.tinggi - 1, ay + 1);
          const ux = fx - ax;
          const uy = fy - ay;
          s +=
            (c.data[ay * c.lebar + ax] * (1 - ux) + c.data[ay * c.lebar + bx] * ux) * (1 - uy) +
            (c.data[by * c.lebar + ax] * (1 - ux) + c.data[by * c.lebar + bx] * ux) * uy;
        }
      }
      const v = s / (titik * titik) / 127.5 - 1;
      const i = y * lebar + x;
      data[i] = v;
      data[luas + i] = v;
      data[2 * luas + i] = v;
    }
  }
  return { data, lebar };
}

/** Kata hasil baca; letaknya 0 sampai 1 dari lebar potongan. */
export interface KataPotongan {
  teks: string;
  keyakinan: number;
  mulai: number;
  akhir: number;
}

/** Membaca keluaran CTC menjadi kata beserta letaknya. */
export function uraikanCtc(nilai: Float32Array, langkah: number, jumlahHuruf: number, huruf: string[]): KataPotongan[] {
  const terbaca: { h: string; p: number; awal: number; akhir: number }[] = [];
  let lalu = 0;
  for (let t = 0; t < langkah; t++) {
    const b = t * jumlahHuruf;
    let m = 0;
    for (let j = 1; j < jumlahHuruf; j++) if (nilai[b + j] > nilai[b + m]) m = j;
    if (m !== 0 && m === lalu) terbaca[terbaca.length - 1].akhir = t + 1;
    else if (m !== 0) terbaca.push({ h: huruf[m], p: nilai[b + m], awal: t, akhir: t + 1 });
    lalu = m;
  }
  const jarak: number[] = [];
  for (let i = 1; i < terbaca.length; i++) {
    if (terbaca[i].h !== " " && terbaca[i - 1].h !== " ") jarak.push(terbaca[i].awal - terbaca[i - 1].awal);
  }
  jarak.sort((a, b) => a - b);
  const jarakBiasa = jarak[Math.floor(jarak.length / 2)] || 0;

  const kata: KataPotongan[] = [];
  let isi: typeof terbaca = [];
  const tutup = () => {
    if (isi.length) {
      kata.push({
        teks: isi.map((x) => x.h).join(""),
        keyakinan: (isi.reduce((s, x) => s + x.p, 0) / isi.length) * 100,
        mulai: isi[0].awal / langkah,
        akhir: isi[isi.length - 1].akhir / langkah,
      });
    }
    isi = [];
  };
  for (const x of terbaca) {
    if (x.h === " ") {
      tutup();
      continue;
    }
    const sebelum = isi[isi.length - 1];
    // Model kadang melewatkan spasi ("TimWilayah"). Spasi dikembalikan bila hurufnya berganti jenis dan celahnya lebar.
    if (sebelum && /[a-z][A-Z]|[0-9][A-Z][a-z]?|[a-z][0-9]/.test(sebelum.h + x.h) && x.awal - sebelum.awal > 1.4 * jarakBiasa) tutup();
    isi.push(x);
  }
  tutup();
  return kata;
}

interface PotonganTerbaca {
  kotak: KotakTeks;
  kata: KataOcrTerstruktur[];
}

/** Sisa kemiringan seluruh gambar: median dari potongan panjang (yang pendek tidak bisa dipercaya). */
function miringUmum(kotak: KotakTeks[]): number {
  const m = kotak.filter((k) => k.lebar > 5 * k.tinggi).map((k) => k.miring).sort((a, b) => a - b);
  return m.length >= 3 ? m[Math.floor(m.length / 2)] : 0;
}

/** Menyatukan potongan yang sejajar menjadi baris (mis. nama barang di kiri dan harga di kanan). */
export function susunBaris(potongan: PotonganTerbaca[]): BarisOcrTerstruktur[] {
  const umum = miringUmum(potongan.map((p) => p.kotak));
  // Tinggi baris setelah sisa kemiringan dihilangkan, supaya label di kiri dan angka di kanan bertemu.
  const tegak = (p: PotonganTerbaca) => p.kotak.cy - umum * p.kotak.cx;
  const urut = potongan.filter((p) => p.kata.length > 0).sort((a, b) => tegak(a) - tegak(b));
  const kelompok: PotonganTerbaca[][] = [];
  for (const p of urut) {
    let cocok: PotonganTerbaca[] | null = null;
    let jarakTerdekat = Infinity;
    for (const g of kelompok) {
      let dekat = g[0];
      let sela = Infinity;
      for (const q of g) {
        const d = Math.abs(q.kotak.cx - p.kotak.cx) - (q.kotak.lebar + p.kotak.lebar) / 2;
        if (d < sela) {
          sela = d;
          dekat = q;
        }
      }
      const tinggi = Math.min(dekat.kotak.tinggi, p.kotak.tinggi);
      if (sela < -0.75 * tinggi) continue; // bertumpuk mendatar: baris lain di atas atau bawahnya
      const dy = Math.abs(tegak(dekat) - tegak(p));
      if (dy < 0.5 * tinggi && dy < jarakTerdekat) {
        cocok = g;
        jarakTerdekat = dy;
      }
    }
    if (cocok) cocok.push(p);
    else kelompok.push([p]);
  }
  return kelompok.map((g) => {
    g.sort((a, b) => a.kotak.cx - b.kotak.cx);
    const words = g.flatMap((p) => p.kata);
    const hurufTotal = words.reduce((s, k) => s + k.teks.length, 0);
    return {
      teks: words.map((k) => k.teks).join(" "),
      confidence: words.reduce((s, k) => s + k.confidence * k.teks.length, 0) / hurufTotal,
      bbox: {
        x0: Math.min(...words.map((k) => k.bbox.x0)),
        y0: Math.min(...words.map((k) => k.bbox.y0)),
        x1: Math.max(...words.map((k) => k.bbox.x1)),
        y1: Math.max(...words.map((k) => k.bbox.y1)),
      },
      words,
    };
  });
}

/** Sisi terpanjang gambar untuk model deteksi. Model baca tetap memakai gambar ukuran penuh. */
export const SISI_DETEKSI = 736;
/** Untuk bacaan kedua bila bacaan pertama meragukan: lebih lambat, tetapi huruf kecil lebih mudah ditemukan. */
export const SISI_DETEKSI_TELITI = 1152;

/** Langkah 1: mencari letak semua potongan teks. */
export async function deteksiTeks(ort: ModulOrt, sesi: SesiOrt, citra: CitraAbu, sisi = SISI_DETEKSI): Promise<KotakTeks[]> {
  const skala = Math.min(1, sisi / Math.max(citra.lebar, citra.tinggi));
  const w = Math.max(32, Math.round((citra.lebar * skala) / 32) * 32);
  const h = Math.max(32, Math.round((citra.tinggi * skala) / 32) * 32);
  const kecil = ubahUkuran(citra, w, h);
  const masuk = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const v = kecil.data[i] / 127.5 - 1;
    masuk[i] = v;
    masuk[w * h + i] = v;
    masuk[2 * w * h + i] = v;
  }
  const keluar = await sesi.run({ [sesi.inputNames[0]]: new ort.Tensor("float32", masuk, [1, 3, h, w]) });
  const peta = keluar[sesi.outputNames[0]].data as Float32Array;
  return kotakDariPeta(peta, w, h, citra.lebar / w, citra.tinggi / h);
}

/** Langkah 2: membaca satu potongan teks. */
export async function bacaPotongan(ort: ModulOrt, sesi: SesiOrt, huruf: string[], p: PotonganSiapBaca): Promise<KataPotongan[]> {
  const keluar = await sesi.run({ [sesi.inputNames[0]]: new ort.Tensor("float32", p.data, [1, 3, TINGGI_BACA, p.lebar]) });
  const o = keluar[sesi.outputNames[0]];
  return uraikanCtc(o.data as Float32Array, o.dims[1], o.dims[2], huruf);
}

/** Langkah 3: menyatukan semua potongan menjadi baris, kata, dan teks. */
export function rakitHasil(kotak: KotakTeks[], bacaan: KataPotongan[][]): DataOcrTerstruktur {
  // Letak kata diluruskan dari sisa kemiringan, karena parser mencocokkan label dan angka dari tinggi barisnya.
  const umum = miringUmum(kotak);
  const tengah = kotak.reduce((s, k) => s + k.cx, 0) / Math.max(1, kotak.length);
  const potongan = kotak.map((k, i): PotonganTerbaca => {
    const kata = (bacaan[i] ?? [])
      .filter((t) => t.keyakinan >= 50)
      .map((t): KataOcrTerstruktur => {
        const x0 = k.cx - k.lebar / 2 + t.mulai * k.lebar;
        const x1 = k.cx - k.lebar / 2 + t.akhir * k.lebar;
        const x = (x0 + x1) / 2;
        const cy = k.cy + k.miring * (x - k.cx) - umum * (x - tengah);
        return {
          teks: t.teks,
          confidence: t.keyakinan,
          bbox: {
            x0: Math.round(x0),
            y0: Math.round(cy - k.tinggi / 2),
            x1: Math.round(x1),
            y1: Math.round(cy + k.tinggi / 2),
          },
        };
      });
    return { kotak: k, kata };
  });
  const lines = susunBaris(potongan);
  const words = lines.flatMap((l) => l.words ?? []);
  const hurufTotal = words.reduce((s, k) => s + k.teks.length, 0);
  return {
    teks: lines.map((l) => l.teks).join("\n"),
    lines,
    words,
    confidence: hurufTotal ? words.reduce((s, k) => s + k.confidence * k.teks.length, 0) / hurufTotal : 0,
  };
}

/** Alur lengkap dalam satu utas (dipakai uji Node; aplikasi membagi langkah 2 ke beberapa worker). */
export async function bacaDenganPaddle(mesin: MesinPaddle, citra: CitraAbu, sisi = SISI_DETEKSI): Promise<DataOcrTerstruktur> {
  const kotak = await deteksiTeks(mesin.ort, mesin.deteksi, citra, sisi);
  const bacaan: KataPotongan[][] = [];
  for (const k of kotak) bacaan.push(await bacaPotongan(mesin.ort, mesin.baca, mesin.huruf, potongKotak(citra, k)));
  return rakitHasil(kotak, bacaan);
}
