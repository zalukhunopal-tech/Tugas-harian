/**
 * Modul OCR Lokal Terpadu (Tesseract.js) untuk Scan Struk Belanja.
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
  RincianTransferBank,
} from "./ocrParser";
import { dekodeQRDariPiksel } from "./qr";
import { perluBacaanKedua, pilihBacaanTerbaik, type BacaanOcr } from "./ocrPilihBacaan";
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
  await bersihkanWorkerOcr();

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

/**
 * Tahap 13: siapkan mesin OCR (worker, inti WebAssembly, model bahasa) di latar belakang sebelum pengguna memotret,
 * supaya scan pertama tidak menunggu pemuatan. Aman dipanggil berkali-kali; galat diabaikan (scan akan mencoba lagi).
 */
export function siapkanMesinOcr(): Promise<void> {
  if (workerInstance || sedangMemproses) return Promise.resolve();
  if (!pemanasanBerjalan) {
    pemanasanBerjalan = dapatkanWorkerOcr(BAHASA_OCR)
      .then(() => undefined)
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
 * 3. Ekstraksi teks via Tesseract.js Web Worker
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
    });
    canvasDipakai = pra.canvas;

    // 2. Dekode kode QR jika ada di struk/layar (khususnya bukti QRIS dinamis)
    let nominalQris: number | undefined;
    let merchantQris: string | undefined;
    try {
      const kanvasQr = pra.canvasAsli ?? pra.canvas;
      const ctx = kanvasQr.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, kanvasQr.width, kanvasQr.height);
        const teksQR = dekodeQRDariPiksel(imgData.data, kanvasQr.width, kanvasQr.height);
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

    opsi.onProgress?.({
      status: "Menghubungkan mesin OCR lokal...",
      progres: 0.3,
    });

    // 3. Dapatkan worker OCR (lazy load)
    // Bila mesin OCR sedang disiapkan di latar belakang, tunggu itu selesai daripada membuat mesin kedua.
    if (pemanasanBerjalan) await pemanasanBerjalan;
    const worker = await dapatkanWorkerOcr(BAHASA_OCR, opsi.onProgress);

    opsi.onProgress?.({
      status: "Membaca teks dari struk belanja...",
      progres: 0.6,
    });

    // 4. Jalankan pengenalan teks pada canvas hasil pra-pemrosesan
    const opsiParser = {
      dana: opsi.dana,
      jenisTransaksi: opsi.jenisTransaksi,
      nominalQrisTerverifikasi: nominalQris,
      merchantQrisTerverifikasi: merchantQris,
    };
    const baca = async (kanvas: HTMLCanvasElement): Promise<BacaanOcr> => {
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

    let bacaan = await baca(pra.canvas);

    // 5. Tahap 12: bila bacaan pertama meragukan, baca lagi dari citra hitam-putih adaptif dan pilih yang terbaik.
    if (pra.buatCanvasBiner && perluBacaanKedua(bacaan)) {
      opsi.onProgress?.({
        status: "Memeriksa ulang angka dengan bacaan kedua...",
        progres: 0.8,
      });
      try {
        const kanvasBiner = pra.buatCanvasBiner();
        const kedua = await baca(kanvasBiner);
        bacaan = pilihBacaanTerbaik([bacaan, kedua]);
        kanvasBiner.width = 1;
        kanvasBiner.height = 1;
      } catch (e) {
        console.warn("Bacaan kedua OCR gagal, memakai bacaan pertama:", e);
      }
    }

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
