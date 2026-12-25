/**
 * Dandanan Cuan selama bulan Agustus: cat merah putih di pipi, sepatu merah putih, dan lambang garuda di baju dalam.
 * Menyala sendiri mengikuti tanggal HP dan hilang sendiri pada 1 September.
 */
const HIASAN = import.meta.glob<string>("../assets/cuan/agustus/*.webp", { eager: true, query: "?url", import: "default" });
/** Hanya untuk mencoba di luar bulan Agustus; dibaca juga oleh layar pembuka di index.html. */
const KUNCI_UJI = "keuangan-uji-agustus";

export function sedangAgustus(kini: Date = new Date()): boolean {
  if (kini.getMonth() === 7) return true;
  try {
    return localStorage.getItem(KUNCI_UJI) === "1";
  } catch {
    return false;
  }
}

/** Lembar hiasan untuk satu gerak, seukuran lembar aslinya dan tembus pandang di luar bagian yang berubah. */
export const hiasanAgustus = (nama: string): string | undefined => (sedangAgustus() ? HIASAN[`../assets/cuan/agustus/${nama}.webp`] : undefined);

/** Nama berkas di public/cuan yang punya versi Agustus. */
export const berkasMusim = (nama: string): string => (sedangAgustus() ? `${nama}-agustus` : nama);
