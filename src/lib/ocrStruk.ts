/**
 * Modul OCR Lokal Terpadu untuk Scan Struk Belanja: PaddleOCR (utama) dan Tesseract.js (cadangan).
 * Berjalan sepenuhnya di sisi klien (browser / PWA) tanpa API Key, tanpa token Gemini,
 * dan tanpa mengirimkan gambar ke server.
 */

import type { HasilBacaStruk } from "./geminiStruk";
import { praProsesGambarStruk, validasiBerkasGambar } from "./ocrPraPemrosesan";
import {
  uraiTeksOcrTransaksi,
  uraiStrukturOcrTransaksi,
  uraikanQrisEMVCo,
  KandidatNominal,
  StatusKeyakinan,
  type DataOcrTerstruktur,
  RincianTransferBank,
} from "./ocrParser";
import { dekodeQRDariPiksel } from "./qr";
import { perluBacaanKedua, pilihBacaanTerbaik, type BacaanOcr } from "./ocrPilihBacaan";
import { bacaPaddle, lepasPaddle, siapkanPaddle } from "./ocrPaddleKlien";
import type { CitraAbu } from "./ocrCitra";
import { SISI_DETEKSI, SISI_DETEKSI_TELITI } from "./ocrPaddle";
import type { NamaDana, JenisTransaksi } from "../types";

export interface ProgressOcrInfo {
  status: string; // Deskripsi langkah yang sedang berlangsung (mis. "Membaca teks...")
  progres: number; // Nilai 0.0 - 1.0
}

export interface OpsiProsesStrukLokal {
  onProgress?: (info: ProgressOcrInfo) => void;
  dana?: NamaDana;
  jenisTransaksi?: JenisTransaksi;
}

export interface HasilOcrLokal extends HasilBacaStruk {
  kandidatJumlah?: KandidatNominal[];
  peringatan?: string[];
  teksMentah?: string;
  statusKeyakinan?: {
    jumlah: StatusKeyakinan;
    tanggal: StatusKeyakinan;
    namaPenyedia: StatusKeyakinan;
    metode: StatusKeyakinan;
  };
  rincianTransfer?: RincianTransferBank;
  pemeriksaanAritmetika?: {
    konsisten: boolean;
    selisih?: number;
    keterangan: string;
  };
}

// Singleton Worker untuk efisiensi memori dan waktu inisialisasi
let workerInstance: any = null;
let bahasaTerpasang = "";
let sedangMemproses = false;

/**
 * Menghentikan dan membersihkan worker OCR lokal dari memori jika diperlukan.
 */
export async function bersihkanWorkerOcr(): Promise<void> {
  lepasPaddle();
  await bersihkanTesseract();
}

async function bersihkanTesseract(): Promise<void> {
  if (workerInstance) {
    try {
      await workerInstance.terminate();
    } catch (e) {
      console.warn("Gagal menghentikan worker OCR:", e);
    } finally {
      workerInstance = null;
      bahasaTerpasang = "";
      sedangMemproses = false;
    }
  }
}

interface JalurOcrLokal {
  workerPath: string;
  corePath: string;
  langPath: string;
}

let jalurOcrLokalCache: JalurOcrLokal | null | undefined;

/** Mencari folder ocr/ yang ikut dibangun bersama aplikasi (ditandai ocr/versi.json). */
async function cariAsetOcrLokal(): Promise<JalurOcrLokal | null> {
  if (jalurOcrLokalCache !== undefined) return jalurOcrLokalCache;
  jalurOcrLokalCache = null;
  try {
    if (typeof document === "undefined" || typeof fetch === "undefined") return null;
    const dasar = new URL("ocr/", document.baseURI).href;
    const res = await fetch(`${dasar}versi.json`, { cache: "no-store" });
    if (!res.ok) return null;
    const tanpaGaris = dasar.replace(/\/$/, "");
    jalurOcrLokalCache = { workerPath: `${dasar}worker.min.js`, corePath: tanpaGaris, langPath: tanpaGaris };
  } catch {
    jalurOcrLokalCache = null;
  }
  return jalurOcrLokalCache;
}

/**
 * Mengubah hasil Tesseract (blok > paragraf > baris > kata) menjadi daftar baris dan kata.
 * Tesseract.js 6+ hanya mengembalikan teks kecuali `blocks: true` diminta.
 */
export function ratakanBlokOcr(data: any): { lines: any[]; words: any[] } {
  const lines: any[] = [];
  const words: any[] = [];
  for (const blok of data?.blocks ?? []) {
    for (const par of blok?.paragraphs ?? []) {
      for (const baris of par?.lines ?? []) {
        lines.push(baris);
        for (const kata of baris?.words ?? []) words.push(kata);
      }
    }
  }
  if (lines.length === 0 && Array.isArray(data?.lines)) lines.push(...data.lines);
  if (words.length === 0 && Array.isArray(data?.words)) words.push(...data.words);
  return { lines, words };
}

/**
 * Menginisialisasi Tesseract Worker dengan penanganan offline dan fallback bahasa.
 */
async function dapatkanWorkerOcr(
  bahasaTarget: string = "ind+eng",
  onProgress?: (info: ProgressOcrInfo) => void
): Promise<any> {
  // Jika worker sudah aktif dengan bahasa yang sama, gunakan kembali
  if (workerInstance && bahasaTerpasang === bahasaTarget) {
    return workerInstance;
  }

  // Jika bahasa berbeda atau belum ada worker, buat baru
  const sedang = sedangMemproses;
  await bersihkanTesseract();
  sedangMemproses = sedang;

  onProgress?.({
    status: "Menyiapkan mesin OCR lokal...",
    progres: 0.1,
  });

  // Lazy loading Tesseract.js agar tidak membebani initial bundle
  const { createWorker } = await import("tesseract.js");

  const tanganiLogger = (m: any) => {
    if (!m) return;
    let labelStatus = "Memproses teks struk...";
    let p = m.progress || 0;

    if (m.status === "loading tesseract core") {
      labelStatus = "Memuat modul inti OCR...";
    } else if (m.status === "initializing tesseract") {
      labelStatus = "Menginisialisasi mesin pengenal...";
    } else if (m.status === "loading language traineddata") {
      labelStatus = `Mengunduh/memuat model bahasa (${Math.round(p * 100)}%)...`;
    } else if (m.status === "initializing api") {
      labelStatus = "Menyiapkan antarmuka pembaca...";
    } else if (m.status === "recognizing text") {
      labelStatus = `Membaca teks dari struk (${Math.round(p * 100)}%)...`;
    }

    // Tahap 13: kemajuan memuat mesin dipetakan ke 0,3–0,55 supaya bilah di layar scan tidak melompat ke penuh.
    onProgress?.({
      status: labelStatus,
      progres: 0.3 + Math.max(0, Math.min(1, p)) * 0.25,
    });
  };

  // Mesin OCR (worker, inti WebAssembly, dan model bahasa) disimpan di dalam aplikasi pada folder ocr/ (lihat
  // scripts/salin_aset_ocr.mjs) supaya scan tidak bergantung pada CDN dan bekerja offline di APK. Bila folder itu
  // tidak ada (mis. saat dijalankan dari AI Studio), Tesseract memakai CDN bawaannya.
  const jalurLokal = await cariAsetOcrLokal();
  const buatWorker = (lokal: JalurOcrLokal | null) =>
    createWorker(bahasaTarget, 1, {
      ...(lokal ? { workerPath: lokal.workerPath, corePath: lokal.corePath, langPath: lokal.langPath, gzip: false } : {}),
      logger: tanganiLogger,
      errorHandler: (err: any) => {
        console.warn("Peringatan internal Tesseract Worker:", err);
      },
    });

  try {
    let worker: any;
    try {
      worker = await buatWorker(jalurLokal);
    } catch (errLokal) {
      if (!jalurLokal) throw errLokal;
      console.warn("Mesin OCR di dalam aplikasi gagal dimuat, mencoba CDN:", errLokal);
      worker = await buatWorker(null);
    }

    // Tahap 13: bukti transaksi selalu teks gelap di atas kertas terang (sudah dirapikan ocrCitra), jadi pemeriksaan
    // teks terbalik (putih di atas hitam) dilewati supaya pembacaan lebih cepat.
    try {
      await worker.setParameters({ tessedit_do_invert: "0" });
    } catch (e) {
      console.warn("Parameter OCR tidak terpasang:", e);
    }
    workerInstance = worker;
    bahasaTerpasang = bahasaTarget;
    return worker;
  } catch (err: any) {
    console.warn(`Gagal memuat worker dengan bahasa ${bahasaTarget}:`, err);

    // Cek apakah perangkat offline dan model belum ada di cache
    const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
    const isNetworkErr = err?.message && /fetch|network|failed to load/i.test(err.message);

    if (isOffline || isNetworkErr) {
      throw new Error(
        "Dukungan OCR lokal offline belum siap karena model bahasa (ind/eng) belum terunduh. " +
        "Sambungkan perangkat ke internet sekali untuk mengunduh modul pengenal teks."
      );
    }

    // Jika gagal pada gabungan 'ind+eng', coba fallback ke 'eng' saja
    if (bahasaTarget.includes("+")) {
      console.info("Mencoba fallback bahasa OCR ke 'eng'...");
      return dapatkanWorkerOcr("eng", onProgress);
    }

    throw new Error(
      `Gagal menginisialisasi mesin OCR lokal: ${err?.message || "Kesalahan memuat worker"}`
    );
  }
}

let pemanasanBerjalan: Promise<void> | null = null;

/** Bahasa model OCR (Tahap 13: diukur dengan scripts/uji_ocr_foto_hp.ts). */
export const BAHASA_OCR = "ind+eng";

const BATAS_QR_MS = 8_000;

/** Mencari kode QR di worker; bila worker tidak bisa dibuat, dikerjakan di utas utama seperti sebelumnya. */
async function cariQr(piksel: Uint8ClampedArray, lebar: number, tinggi: number): Promise<string | null> {
  let worker: Worker;
  try {
    worker = new Worker(new URL("./qr.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return dekodeQRDariPiksel(piksel, lebar, tinggi) || null;
  }
  try {
    return await new Promise<string | null>((selesai) => {
      const jam = setTimeout(() => selesai(null), BATAS_QR_MS);
      const tutup = (teks: string | null) => {
        clearTimeout(jam);
        selesai(teks);
      };
      worker.onmessage = (e: MessageEvent<string | null>) => tutup(e.data);
      worker.onerror = () => tutup(null);
      worker.postMessage({ piksel, lebar, tinggi });
    });
  } finally {
    worker.terminate();
  }
}

/** Menjadi true bila PaddleOCR tidak bisa jalan di perangkat ini; scan berikutnya langsung memakai Tesseract. */
let paddleGagal = false;

/**
 * Tahap 13: siapkan mesin OCR (worker, inti WebAssembly, model) di latar belakang sebelum pengguna memotret,
 * supaya scan pertama tidak menunggu pemuatan. Aman dipanggil berkali-kali; galat diabaikan (scan akan mencoba lagi).
 */
export function siapkanMesinOcr(): Promise<void> {
  if (workerInstance || sedangMemproses) return Promise.resolve();
  if (!pemanasanBerjalan) {
    pemanasanBerjalan = (paddleGagal ? Promise.reject(new Error("PaddleOCR tidak tersedia.")) : siapkanPaddle())
      .catch(async (e) => {
        paddleGagal = true;
        console.warn("Mesin OCR utama tidak bisa disiapkan, memakai Tesseract:", e);
        await dapatkanWorkerOcr(BAHASA_OCR);
      })
      .catch((e) => console.warn("Pemanasan mesin OCR gagal:", e))
      .finally(() => {
        pemanasanBerjalan = null;
      });
  }
  return pemanasanBerjalan;
}

/**
 * Memproses berkas foto struk secara lokal di browser:
 * 1. Validasi berkas
 * 2. Pra-pemrosesan Canvas (resize, grayscale, contrast enhancement)
 * 3. Ekstraksi teks via PaddleOCR di beberapa Web Worker; Tesseract.js bila mesin itu tidak bisa jalan
 * 4. Parsing deterministik via ocrParser
 */
export async function prosesStrukLokal(
  file: File | Blob,
  opsi: OpsiProsesStrukLokal = {}
): Promise<HasilOcrLokal> {
  // Cegah pemrosesan paralel yang tidak terkendali
  if (sedangMemproses) {
    throw new Error("Proses scan struk sedang berjalan. Harap tunggu hingga selesai.");
  }

  const validasi = validasiBerkasGambar(file);
  if (!validasi.valid) {
    return {
      sukses: false,
      pesan: validasi.pesan,
    };
  }

  sedangMemproses = true;
  let canvasDipakai: HTMLCanvasElement | null = null;

  try {
    opsi.onProgress?.({
      status: "Mengoptimalkan gambar struk...",
      progres: 0.15,
    });

    // 1. Pra-pemrosesan gambar menggunakan Canvas
    const pra = await praProsesGambarStruk(file, {
      maxDimensi: 2200,
      tingkatkanKontras: true,
      ubahGrayscale: true,
      tanpaPratinjau: true,
    });
    canvasDipakai = pra.canvas;

    // 2. Bacaan pertama dan pencarian kode QR berjalan bersamaan di worker, jadi tidak saling menunggu.
    const laporkan = (status: string, awal: number, rentang: number) => (porsi: number) =>
      opsi.onProgress?.({ status, progres: awal + porsi * rentang });
    if (pemanasanBerjalan) await pemanasanBerjalan;
    let bacaanPertama: Promise<DataOcrTerstruktur> | null = null;
    if (pra.abu && !paddleGagal) {
      const lapor = laporkan("Membaca teks dari struk belanja...", 0.3, 0.5);
      lapor(0);
      bacaanPertama = bacaPaddle(pra.abu, { sisi: SISI_DETEKSI, onProgress: lapor });
      bacaanPertama.catch(() => undefined);
    }

    // 3. Dekode kode QR jika ada di struk/layar (khususnya bukti QRIS dinamis)
    let nominalQris: number | undefined;
    let merchantQris: string | undefined;
    try {
      const kanvasQr = pra.canvasAsli ?? pra.canvas;
      const ctx = kanvasQr.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, kanvasQr.width, kanvasQr.height);
        const teksQR = await cariQr(imgData.data, kanvasQr.width, kanvasQr.height);
        if (teksQR) {
          const infoQris = uraikanQrisEMVCo(teksQR);
          if (infoQris?.amount) {
            nominalQris = infoQris.amount;
          }
          if (infoQris?.merchantName) {
            merchantQris = infoQris.merchantName;
          }
        }
      }
    } catch (e) {
      // Dekode QR bersifat progressive enhancement
    }

    // 4. Jalankan pengenalan teks pada canvas hasil pra-pemrosesan
    const opsiParser = {
      dana: opsi.dana,
      jenisTransaksi: opsi.jenisTransaksi,
      nominalQrisTerverifikasi: nominalQris,
      merchantQrisTerverifikasi: merchantQris,
    };
    const denganPaddle = async (abu: CitraAbu, janji: Promise<DataOcrTerstruktur>): Promise<BacaanOcr> => {
      const urai = (data: DataOcrTerstruktur): BacaanOcr => ({ data, hasil: uraiStrukturOcrTransaksi(data, opsiParser) });
      const pertama = urai(await janji);
      if (!perluBacaanKedua(pertama)) return pertama;
      const lapor = laporkan("Memeriksa ulang angka dengan bacaan kedua...", 0.8, 0.14);
      lapor(0);
      try {
        const kedua = urai(await bacaPaddle(abu, { sisi: SISI_DETEKSI_TELITI, onProgress: lapor }));
        return pilihBacaanTerbaik([pertama, kedua]);
      } catch (e) {
        console.warn("Bacaan kedua OCR gagal, memakai bacaan pertama:", e);
        return pertama;
      }
    };

    const bacaTesseract = async (worker: any, kanvas: HTMLCanvasElement): Promise<BacaanOcr> => {
      const res = await worker.recognize(kanvas, {}, { text: true, blocks: true });
      const teksMentah = res?.data?.text || "";
      const rata = ratakanBlokOcr(res?.data);
      const petaKata = (w: any) => ({
        teks: w.text || "",
        confidence: w.confidence || 0,
        bbox: w.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 },
      });
      const data = {
        teks: teksMentah,
        lines: rata.lines.map((l: any) => ({ ...petaKata(l), words: l.words?.map(petaKata) })),
        words: rata.words.map(petaKata),
        confidence: res?.data?.confidence,
      };
      return { data, hasil: uraiStrukturOcrTransaksi(data, opsiParser) };
    };

    const denganTesseract = async (): Promise<BacaanOcr> => {
      const worker = await dapatkanWorkerOcr(BAHASA_OCR, opsi.onProgress);
      opsi.onProgress?.({
        status: "Membaca teks dari struk belanja...",
        progres: 0.6,
      });
      const pertama = await bacaTesseract(worker, pra.canvas);
      // Tahap 12: bila bacaan pertama meragukan, baca lagi dari citra hitam-putih adaptif dan pilih yang terbaik.
      if (!pra.buatCanvasBiner || !perluBacaanKedua(pertama)) return pertama;
      opsi.onProgress?.({
        status: "Memeriksa ulang angka dengan bacaan kedua...",
        progres: 0.8,
      });
      try {
        const kanvasBiner = pra.buatCanvasBiner();
        const kedua = await bacaTesseract(worker, kanvasBiner);
        kanvasBiner.width = 1;
        kanvasBiner.height = 1;
        return pilihBacaanTerbaik([pertama, kedua]);
      } catch (e) {
        console.warn("Bacaan kedua OCR gagal, memakai bacaan pertama:", e);
        return pertama;
      }
    };

    // 5. PaddleOCR lebih dulu; bila perangkat tidak mampu menjalankannya, scan tetap selesai dengan Tesseract.
    let bacaan: BacaanOcr | null = null;
    if (pra.abu && bacaanPertama) {
      try {
        bacaan = await denganPaddle(pra.abu, bacaanPertama);
      } catch (e) {
        paddleGagal = true;
        console.warn("Mesin OCR utama gagal, memakai Tesseract:", e);
      }
    }
    bacaan ??= await denganTesseract();

    opsi.onProgress?.({
      status: "Menganalisis rincian transaksi...",
      progres: 0.95,
    });

    const hasilParse = bacaan.hasil;

    opsi.onProgress?.({
      status: "Selesai",
      progres: 1.0,
    });

    return {
      sukses: hasilParse.sukses,
      pesan: hasilParse.pesan,
      deskripsi: hasilParse.deskripsi,
      jumlah: hasilParse.jumlah,
      tanggal: hasilParse.tanggal,
      kategori: hasilParse.kategori,
      kategoriDanaKegiatan: hasilParse.kategoriDanaKegiatan,
      metode: hasilParse.metode,
      catatan: hasilParse.catatan,
      ringkasan: hasilParse.ringkasan,
      jenisBukti: hasilParse.jenisBukti,
      namaPenjualPenyedia: hasilParse.namaPenjualPenyedia,
      rincian: hasilParse.rincian,
      keteranganLaporan: hasilParse.keteranganLaporan,
      kandidatJumlah: hasilParse.kandidatJumlah,
      peringatan: hasilParse.peringatan,
      teksMentah: hasilParse.teksMentah,
      statusKeyakinan: hasilParse.statusKeyakinan,
      rincianTransfer: hasilParse.rincianTransfer,
      pemeriksaanAritmetika: hasilParse.pemeriksaanAritmetika,
    };
  } catch (err: any) {
    console.error("Kesalahan dalam proses OCR lokal:", err);
    return {
      sukses: false,
      pesan: err?.message || "Gagal memproses struk dengan OCR lokal.",
    };
  } finally {
    sedangMemproses = false;
    // Bersihkan referensi canvas
    if (canvasDipakai) {
      canvasDipakai.width = 1;
      canvasDipakai.height = 1;
      canvasDipakai = null;
    }
  }
}
