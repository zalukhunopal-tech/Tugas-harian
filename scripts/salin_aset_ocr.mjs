// Menyalin mesin OCR (PaddleOCR + ONNX Runtime sebagai mesin utama, Tesseract sebagai cadangan) ke public/ocr/ sebelum
// `vite build`, supaya scan struk tidak bergantung pada CDN dan bisa jalan offline di APK.
// Dipanggil oleh workflow pages.yml dan build-android.yml. Folder public/ocr/ tidak di-commit (.gitignore).
// Tanpa folder ini (mis. di AI Studio), src/lib/ocrStruk.ts otomatis memakai CDN bawaan Tesseract.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const tujuan = join(akar, "public", "ocr");
mkdirSync(tujuan, { recursive: true });

// Harus sama dengan VERSI_PADDLE di src/lib/ocrPaddleKlien.ts; naikkan bila model atau onnxruntime-web diganti supaya
// aplikasi web tidak memakai simpanan lama.
const VERSI_PADDLE = "paddle-v1";
const klien = readFileSync(join(akar, "src/lib/ocrPaddleKlien.ts"), "utf8");
if (!klien.includes(`VERSI_PADDLE = "${VERSI_PADDLE}"`)) {
  console.error("VERSI_PADDLE di salin_aset_ocr.mjs dan ocrPaddleKlien.ts berbeda.");
  process.exit(1);
}

const ort = "node_modules/onnxruntime-web/dist";
const berkas = [
  [`${ort}/ort.wasm.min.mjs`, `${VERSI_PADDLE}-ort.js`],
  [`${ort}/ort-wasm-simd-threaded.mjs`, `${VERSI_PADDLE}-ort-wasm.js`],
  [`${ort}/ort-wasm-simd-threaded.wasm`, `${VERSI_PADDLE}-ort.wasm`],
  [`model-ocr/${VERSI_PADDLE}-deteksi.onnx`, `${VERSI_PADDLE}-deteksi.onnx`],
  [`model-ocr/${VERSI_PADDLE}-baca.onnx`, `${VERSI_PADDLE}-baca.onnx`],
  [`model-ocr/${VERSI_PADDLE}-huruf.json`, `${VERSI_PADDLE}-huruf.json`],
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["ind.traineddata", "ind.traineddata"],
  ["eng.traineddata", "eng.traineddata"],
];

for (const [dari, ke] of berkas) {
  const sumber = join(akar, dari);
  if (!existsSync(sumber)) {
    console.error(`Berkas OCR tidak ditemukan: ${dari}`);
    process.exit(1);
  }
  copyFileSync(sumber, join(tujuan, ke));
}

const versi = JSON.parse(readFileSync(join(akar, "node_modules/tesseract.js/package.json"), "utf8")).version;
writeFileSync(join(tujuan, "versi.json"), JSON.stringify({ tesseract: versi, berkas: berkas.map(([, ke]) => ke) }, null, 2));
console.log(`Mesin OCR PaddleOCR (${VERSI_PADDLE}) dan Tesseract ${versi} disalin ke public/ocr/ (${berkas.length} berkas).`);
