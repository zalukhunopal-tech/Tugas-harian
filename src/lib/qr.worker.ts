/** Mencari kode QR pada foto bukti di luar utas tampilan, bersamaan dengan pembacaan teks. */
import { dekodeQRDariPiksel } from "./qr";

self.onmessage = (e: MessageEvent<{ piksel: Uint8ClampedArray; lebar: number; tinggi: number }>) => {
  const { piksel, lebar, tinggi } = e.data;
  let teks: string | null = null;
  try {
    teks = dekodeQRDariPiksel(piksel, lebar, tinggi) || null;
  } catch {
    // Foto tanpa kode QR yang utuh: bukan galat.
  }
  (self as unknown as { postMessage(p: string | null): void }).postMessage(teks);
};
