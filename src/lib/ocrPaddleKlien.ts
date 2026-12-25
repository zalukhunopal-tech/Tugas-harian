/**
 * Penghubung aplikasi dengan mesin OCR Paddle: memuat berkas mesin dari folder ocr/ aplikasi, menyiapkan beberapa
 * worker, dan membagi potongan teks ke worker yang sedang kosong. Foto tidak pernah dikirim ke luar perangkat.
 */
import { Capacitor } from "@capacitor/core";
import type { CitraAbu } from "./ocrCitra";
import {
  potongKotak,
  rakitHasil,
  SISI_DETEKSI,
  type KataPotongan,
  type KotakTeks,
} from "./ocrPaddle";
import type { AsetPaddle, JawabanPaddle, PermintaanPaddle } from "./ocrPaddle.worker";
import type { DataOcrTerstruktur } from "./ocrParser";

/** Harus sama dengan VERSI_PADDLE di scripts/salin_aset_ocr.mjs. Naikkan bila model atau ONNX Runtime diganti. */
const VERSI_PADDLE = "paddle-v1";
const BERKAS = {
  skripOrt: `${VERSI_PADDLE}-ort.js`,
  skripWasm: `${VERSI_PADDLE}-ort-wasm.js`,
  wasm: `${VERSI_PADDLE}-ort.wasm`,
  deteksi: `${VERSI_PADDLE}-deteksi.onnx`,
  baca: `${VERSI_PADDLE}-baca.onnx`,
  huruf: `${VERSI_PADDLE}-huruf.json`,
};
const NAMA_CACHE = `mesin-ocr-${VERSI_PADDLE}`;
/** Mesin dilepas dari memori bila tidak dipakai selama ini. */
const LEPAS_SETELAH_MS = 3 * 60_000;
/** Satu langkah tidak boleh menggantung selamanya; bila lewat, scan pindah ke Tesseract. */
const BATAS_LANGKAH_MS = 30_000;

type TanpaId<T> = T extends unknown ? Omit<T, "id"> : never;

class PekerjaOcr {
  private worker = new Worker(new URL("./ocrPaddle.worker.ts", import.meta.url), { type: "module" });
  private nomor = 0;
  private tunggu = new Map<number, { selesai: (h: any) => void; gagal: (e: Error) => void; jam: number }>();

  constructor() {
    this.worker.onmessage = (e: MessageEvent<JawabanPaddle>) => {
      const t = this.tunggu.get(e.data.id);
      if (!t) return;
      this.tunggu.delete(e.data.id);
      window.clearTimeout(t.jam);
      if (e.data.galat !== undefined) t.gagal(new Error(e.data.galat));
      else t.selesai(e.data.hasil);
    };
    this.worker.onerror = (e) => this.gagalkanSemua(new Error(e.message || "Worker OCR berhenti."));
  }

  minta<T>(p: TanpaId<PermintaanPaddle>, pindah: Transferable[] = []): Promise<T> {
    const id = ++this.nomor;
    return new Promise<T>((selesai, gagal) => {
      const jam = window.setTimeout(() => {
        this.tunggu.delete(id);
        gagal(new Error("Mesin OCR terlalu lama menjawab."));
      }, BATAS_LANGKAH_MS);
      this.tunggu.set(id, { selesai, gagal, jam });
      this.worker.postMessage({ ...p, id }, pindah);
    });
  }

  private gagalkanSemua(e: Error) {
    for (const t of this.tunggu.values()) {
      window.clearTimeout(t.jam);
      t.gagal(e);
    }
    this.tunggu.clear();
  }

  hentikan() {
    this.worker.terminate();
    this.gagalkanSemua(new Error("Mesin OCR dihentikan."));
  }
}

/** Jumlah worker menurut kemampuan HP: tiap worker perlu satu inti prosesor dan memori sendiri. */
export function jumlahPekerja(inti = 2, memoriGb = 4): number {
  if (memoriGb < 3 || inti < 4) return 1;
  return inti >= 6 ? 3 : 2;
}

async function ambilBerkas(nama: string): Promise<Response> {
  const alamat = new URL(`ocr/${nama}`, document.baseURI).href;
  const periksa = (r: Response) => {
    // Server pengembangan menjawab halaman HTML untuk berkas yang tidak ada.
    if (!r.ok || (r.headers.get("content-type") || "").includes("text/html")) throw new Error(`Berkas mesin OCR tidak ada: ${nama}`);
    return r;
  };
  // Di APK berkas sudah ada di dalam aplikasi. Di web, berkas disimpan supaya tidak diunduh lagi dan bisa offline.
  if (Capacitor.isNativePlatform() || typeof caches === "undefined") return periksa(await fetch(alamat));
  const simpanan = await caches.open(NAMA_CACHE).catch(() => null);
  const ada = await simpanan?.match(alamat);
  if (ada) return ada;
  const r = periksa(await fetch(alamat));
  await simpanan?.put(alamat, r.clone()).catch(() => undefined);
  return r;
}

async function hapusCacheLama(): Promise<void> {
  if (typeof caches === "undefined") return;
  for (const n of await caches.keys()) if (n.startsWith("mesin-ocr-paddle-") && n !== NAMA_CACHE) await caches.delete(n);
}

let armada: Promise<PekerjaOcr[]> | null = null;
let jamLepas = 0;
let sedangBaca = false;

async function bangunArmada(): Promise<PekerjaOcr[]> {
  if (typeof Worker === "undefined" || typeof WebAssembly === "undefined") throw new Error("Perangkat tidak mendukung mesin OCR ini.");
  const [skripOrt, skripWasm, wasm, deteksi, baca, huruf] = await Promise.all([
    ambilBerkas(BERKAS.skripOrt).then((r) => r.arrayBuffer()),
    ambilBerkas(BERKAS.skripWasm).then((r) => r.arrayBuffer()),
    ambilBerkas(BERKAS.wasm).then((r) => r.arrayBuffer()),
    ambilBerkas(BERKAS.deteksi).then((r) => r.arrayBuffer()),
    ambilBerkas(BERKAS.baca).then((r) => r.arrayBuffer()),
    ambilBerkas(BERKAS.huruf).then((r) => r.json() as Promise<string[]>),
  ]);
  void hapusCacheLama().catch(() => undefined);
  const skrip = (b: ArrayBuffer) => new Blob([b], { type: "text/javascript" });
  const nav = navigator as Navigator & { deviceMemory?: number };
  const pekerja: PekerjaOcr[] = [];
  const siapkan = (denganDeteksi: boolean) => {
    const p = new PekerjaOcr();
    pekerja.push(p);
    const aset: AsetPaddle = {
      skripOrt: skrip(skripOrt),
      skripWasm: skrip(skripWasm),
      wasm,
      deteksi: denganDeteksi ? deteksi : undefined,
      baca,
      huruf,
    };
    return p.minta<true>({ jenis: "siapkan", aset });
  };
  try {
    const jumlah = jumlahPekerja(nav.hardwareConcurrency, nav.deviceMemory);
    await Promise.all(Array.from({ length: jumlah }, (_, i) => siapkan(i === 0)));
    return pekerja;
  } catch (e) {
    pekerja.forEach((p) => p.hentikan());
    throw e;
  }
}

export function lepasPaddle(): void {
  window.clearTimeout(jamLepas);
  const lama = armada;
  armada = null;
  void lama?.then((d) => d.forEach((p) => p.hentikan())).catch(() => undefined);
}

function jadwalkanLepas() {
  window.clearTimeout(jamLepas);
  jamLepas = window.setTimeout(() => {
    if (!sedangBaca) lepasPaddle();
  }, LEPAS_SETELAH_MS);
}

/** Menyiapkan mesin (sekali); melempar galat bila tidak bisa, supaya pemanggil memakai Tesseract. */
export async function siapkanPaddle(): Promise<void> {
  if (!armada) {
    const baru = bangunArmada();
    armada = baru;
    baru.catch(() => {
      if (armada === baru) armada = null;
    });
  }
  await armada;
  jadwalkanLepas();
}

/** Membaca satu gambar (hasil olahCitraOcr) dengan semua worker yang ada. */
export async function bacaPaddle(
  citra: CitraAbu,
  opsi: { sisi?: number; onProgress?: (porsi: number) => void } = {}
): Promise<DataOcrTerstruktur> {
  sedangBaca = true;
  try {
    await siapkanPaddle();
    const pekerja = await armada!;
    const kotak = await pekerja[0].minta<KotakTeks[]>({ jenis: "deteksi", citra, sisi: opsi.sisi ?? SISI_DETEKSI });
    opsi.onProgress?.(0.25);
    const bacaan: KataPotongan[][] = kotak.map(() => []);
    // Potongan terpanjang lebih dulu supaya semua worker selesai hampir bersamaan.
    const antrean = kotak.map((_, i) => i).sort((a, b) => kotak[b].lebar / kotak[b].tinggi - kotak[a].lebar / kotak[a].tinggi);
    let selesai = 0;
    await Promise.all(
      pekerja.map(async (p) => {
        for (let i = antrean.shift(); i !== undefined; i = antrean.shift()) {
          const potongan = potongKotak(citra, kotak[i]);
          bacaan[i] = await p.minta<KataPotongan[]>({ jenis: "baca", potongan }, [potongan.data.buffer as ArrayBuffer]);
          selesai++;
          opsi.onProgress?.(0.25 + (0.75 * selesai) / kotak.length);
        }
      })
    );
    return rakitHasil(kotak, bacaan);
  } catch (e) {
    lepasPaddle();
    throw e;
  } finally {
    sedangBaca = false;
    if (armada) jadwalkanLepas();
  }
}
