# Model mesin OCR scan struk

- `paddle-v1-deteksi.onnx` mencari letak teks, `paddle-v1-baca.onnx` membaca hurufnya, `paddle-v1-huruf.json` daftar hurufnya.
- Asal: PP-OCRv6 small dari proyek PaddleOCR (hak cipta PaddlePaddle/Baidu), versi ONNX dari paket `rapidocr` 3.10.1.
  Lisensi Apache 2.0, lihat `LICENSE`.
- Berkas ini sudah diubah dari aslinya: daftar huruf dipangkas ke huruf Latin dan bobot disimpan 16-bit
  (`buat_model.py`).
- `scripts/salin_aset_ocr.mjs` menyalinnya ke `public/ocr/` saat build. Bila model diganti, naikkan nama versinya
  (`paddle-v1`) di skrip itu dan di `src/lib/ocrPaddleKlien.ts`.
- Ukur ketepatan dan kecepatan: `npx tsx scripts/uji_ocr_foto_hp.ts` dan `npx tsx scripts/uji_ocr_paddle.ts`.
