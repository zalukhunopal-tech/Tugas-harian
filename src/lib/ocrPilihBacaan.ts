/**
 * MEMILIH BACAAN OCR TERBAIK (Tahap 12, Des 2026)
 *
 * Foto yang sama dibaca dengan citra abu-abu bersih lebih dulu. Bila hasilnya meragukan (nominal belum pasti,
 * hitungan subtotal + pajak tidak cocok dengan total, atau keyakinan Tesseract rendah), aplikasi membaca lagi dari
 * citra hitam-putih adaptif, lalu memilih bacaan dengan nilai tertinggi. Dipakai ocrStruk.ts dan
 * scripts/uji_ocr_foto_hp.ts, supaya angka akurasi di uji sama dengan yang berjalan di HP.
 */
import type { DataOcrTerstruktur, HasilOcrTransaksi } from "./ocrParser";

export interface BacaanOcr {
  data: DataOcrTerstruktur;
  hasil: HasilOcrTransaksi;
}

/** Nilai satu bacaan: makin tinggi makin bisa dipercaya. */
export function nilaiBacaan(b: BacaanOcr): number {
  const h = b.hasil;
  let n = 0;
  if (h.jumlah && h.jumlah > 0) n += 2;
  if (h.statusKeyakinan?.jumlah === "terbaca") n += 3;
  if (h.pemeriksaanAritmetika?.konsisten) n += 3;
  else if (h.pemeriksaanAritmetika && !h.pemeriksaanAritmetika.konsisten) n -= 2;
  if (h.tanggal) n += 1;
  if (h.statusKeyakinan?.tanggal === "terbaca") n += 0.5;
  if (h.namaPenjualPenyedia && h.statusKeyakinan?.namaPenyedia !== "tidak_ditemukan") n += 0.5;
  // Kandidat lain yang sama dengan nominal terpilih (mis. TOTAL dan BAYAR NON TUNAI) menambah keyakinan.
  const setuju = (h.kandidatJumlah || []).filter((k) => k.nominal === h.jumlah).length;
  n += Math.min(2, Math.max(0, setuju - 1)) * 0.5;
  n += Math.max(0, Math.min(100, b.data.confidence ?? 0)) / 50;
  return n;
}

/** Perlu bacaan kedua bila bacaan pertama belum meyakinkan. */
export function perluBacaanKedua(b: BacaanOcr): boolean {
  const h = b.hasil;
  if (!h.jumlah || h.jumlah <= 0) return true;
  if (h.statusKeyakinan?.jumlah !== "terbaca") return true;
  if (h.pemeriksaanAritmetika && !h.pemeriksaanAritmetika.konsisten) return true;
  if ((b.data.confidence ?? 100) < 70) return true;
  return false;
}

/** Pilih bacaan dengan nilai tertinggi; bila seri, yang pertama (abu-abu) dipertahankan. */
export function pilihBacaanTerbaik(daftar: BacaanOcr[]): BacaanOcr {
  let terbaik = daftar[0];
  let nilai = nilaiBacaan(terbaik);
  for (const b of daftar.slice(1)) {
    const v = nilaiBacaan(b);
    if (v > nilai + 0.25) {
      terbaik = b;
      nilai = v;
    }
  }
  return terbaik;
}
