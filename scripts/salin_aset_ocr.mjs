// Menyalin mesin OCR Tesseract (worker, inti WebAssembly LSTM, dan model bahasa ind/eng) ke public/ocr/ sebelum
// `vite build`, supaya scan struk tidak bergantung pada CDN dan bisa jalan offline di APK.
// Dipanggil oleh workflow pages.yml dan build-android.yml. Folder public/ocr/ tidak di-commit (.gitignore).
// Tanpa folder ini (mis. di AI Studio), src/lib/ocrStruk.ts otomatis memakai CDN bawaan Tesseract.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const tujuan = join(akar, "public", "ocr");
mkdirSync(tujuan, { recursive: true });

const berkas = [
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
console.log(`Mesin OCR Tesseract ${versi} disalin ke public/ocr/ (${berkas.length} berkas).`);
