/**
 * Worker mesin OCR Paddle: menjalankan model di luar utas tampilan supaya layar tetap lancar.
 * Semua berkas (ONNX Runtime dan model) dikirim oleh ocrPaddleKlien.ts, jadi worker tidak mengunduh apa pun.
 */
import {
  bacaPotongan,
  bukaModel,
  deteksiTeks,
  type KataPotongan,
  type KotakTeks,
  type ModulOrt,
  type PotonganSiapBaca,
  type SesiOrt,
} from "./ocrPaddle";
import type { CitraAbu } from "./ocrCitra";

export interface AsetPaddle {
  skripOrt: Blob;
  skripWasm: Blob;
  wasm: ArrayBuffer;
  deteksi?: ArrayBuffer;
  baca: ArrayBuffer;
  huruf: string[];
}
export type PermintaanPaddle =
  | { id: number; jenis: "siapkan"; aset: AsetPaddle }
  | { id: number; jenis: "deteksi"; citra: CitraAbu; sisi: number }
  | { id: number; jenis: "baca"; potongan: PotonganSiapBaca };
export type JawabanPaddle = { id: number; hasil?: KotakTeks[] | KataPotongan[] | true; galat?: string };

let ort: ModulOrt | null = null;
let sesiDeteksi: SesiOrt | null = null;
let sesiBaca: SesiOrt | null = null;
let huruf: string[] = [];

async function siapkan(aset: AsetPaddle): Promise<true> {
  const alamat = URL.createObjectURL(aset.skripOrt);
  const modul = await import(/* @vite-ignore */ alamat);
  URL.revokeObjectURL(alamat);
  // Tanpa isolasi lintas asal (situs biasa dan APK) WebAssembly hanya boleh satu utas; kecepatan didapat dari
  // beberapa worker yang membaca potongan berbeda.
  modul.env.wasm.numThreads = 1;
  modul.env.wasm.wasmBinary = aset.wasm;
  modul.env.wasm.wasmPaths = { mjs: URL.createObjectURL(aset.skripWasm) };
  ort = modul as ModulOrt;
  huruf = aset.huruf;
  sesiBaca = await bukaModel(ort, new Uint8Array(aset.baca));
  if (aset.deteksi) sesiDeteksi = await bukaModel(ort, new Uint8Array(aset.deteksi));
  return true;
}

async function kerjakan(p: PermintaanPaddle): Promise<JawabanPaddle["hasil"]> {
  if (p.jenis === "siapkan") return siapkan(p.aset);
  if (!ort || !sesiBaca) throw new Error("Mesin OCR belum siap.");
  if (p.jenis === "baca") return bacaPotongan(ort, sesiBaca, huruf, p.potongan);
  if (!sesiDeteksi) throw new Error("Model deteksi tidak ada di worker ini.");
  return deteksiTeks(ort, sesiDeteksi, p.citra, p.sisi);
}

self.onmessage = async (e: MessageEvent<PermintaanPaddle>) => {
  const { id } = e.data;
  let jawaban: JawabanPaddle;
  try {
    jawaban = { id, hasil: await kerjakan(e.data) };
  } catch (err) {
    jawaban = { id, galat: err instanceof Error ? err.message : String(err) };
  }
  (self as unknown as { postMessage(p: JawabanPaddle): void }).postMessage(jawaban);
};
