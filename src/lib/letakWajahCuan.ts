/**
 * Letak lapisan wajah di atas setiap lembar gerak Cuan. Wajahnya digambar terpisah dari badannya, jadi satu lembar gerak
 * cukup untuk keempat fase: assets/cuan/jenggot/<pose>-<fase>.webp untuk cowok, assets/cuan/cewek/<pose>-<fase>.webp untuk cewek.
 */
import type { LembarWajah } from "./bingkaiCuan";

type Letak = Omit<LembarWajah, "src">;

/** Bayangan jenggot, jenggot pendek, dan brewok. */
export const LETAK_JENGGOT: Record<string, Letak> = {
  lompat: { l: 71, t: 84, kolom: 10, x: 106, y: 114 },
  tangkap: { l: 62, t: 54, kolom: 15, x: 143, y: 82 },
  tulis: { l: 69, t: 43, kolom: 4, x: 65, y: 106 },
  siram: { l: 76, t: 40, kolom: 12, x: 143, y: 79 },
  intip: { l: 118, t: 49, kolom: 21, x: 0, y: 79 },
  tepuk: { l: 73, t: 51, kolom: 11, x: 116, y: 84 },
  jempol: { l: 80, t: 63, kolom: 7, x: 108, y: 79 },
  nabung: { l: 69, t: 54, kolom: 6, x: 111, y: 93 },
  joget: { l: 53, t: 45, kolom: 12, x: 148, y: 73 },
  koin: { l: 91, t: 67, kolom: 21, x: 157, y: 85 },
  syok: { l: 69, t: 53, kolom: 11, x: 103, y: 85 },
  kaget: { l: 69, t: 49, kolom: 5, x: 110, y: 85 },
  dompet: { l: 67, t: 41, kolom: 12, x: 237, y: 77 },
  garuk: { l: 69, t: 39, kolom: 7, x: 86, y: 91 },
  cari: { l: 62, t: 50, kolom: 11, x: 64, y: 108 },
  lemas: { l: 115, t: 152, kolom: 12, x: 81, y: 91 },
  bangkit: { l: 82, t: 59, kolom: 10, x: 139, y: 211 },
  "tepuk-lompat": { l: 59, t: 47, kolom: 7, x: 195, y: 142 },
  "nabung-joget": { l: 59, t: 70, kolom: 7, x: 193, y: 99 },
  "jempol-koin": { l: 82, t: 53, kolom: 7, x: 193, y: 131 },
  "tangkap-tepuk": { l: 58, t: 94, kolom: 7, x: 192, y: 152 },
  "syok-dompet": { l: 144, t: 67, kolom: 7, x: 191, y: 136 },
  "garuk-cari": { l: 128, t: 87, kolom: 7, x: 196, y: 178 },
  "lemas-tulis": { l: 80, t: 69, kolom: 7, x: 150, y: 226 },
  "bangkit-kaget": { l: 142, t: 201, kolom: 7, x: 147, y: 125 },
  "lompat-nabung": { l: 65, t: 34, kolom: 7, x: 193, y: 148 },
  "joget-jempol": { l: 55, t: 71, kolom: 7, x: 196, y: 97 },
  "koin-tangkap": { l: 56, t: 109, kolom: 7, x: 201, y: 140 },
  "kaget-syok": { l: 71, t: 54, kolom: 7, x: 178, y: 126 },
  "dompet-garuk": { l: 60, t: 41, kolom: 7, x: 283, y: 164 },
  "cari-lemas": { l: 96, t: 135, kolom: 7, x: 171, y: 132 },
  "tulis-bangkit": { l: 95, t: 132, kolom: 7, x: 156, y: 191 },
  "koin-joget": { l: 57, t: 57, kolom: 7, x: 199, y: 98 },
};

/** Rona pipi, garis senyum, serta kerutan dan uban. */
export const LETAK_WAJAH_CEWEK: Record<string, Letak> = {
  tepuk: { l: 120, t: 91, kolom: 12, x: 84, y: 58 },
  kepal: { l: 54, t: 22, kolom: 7, x: 104, y: 88 },
  nabung: { l: 127, t: 120, kolom: 14, x: 77, y: 43 },
  jempol: { l: 107, t: 91, kolom: 6, x: 107, y: 42 },
  lompat: { l: 118, t: 103, kolom: 11, x: 113, y: 19 },
  duduk: { l: 144, t: 121, kolom: 15, x: 111, y: 49 },
  siram: { l: 84, t: 61, kolom: 12, x: 136, y: 36 },
  intip: { l: 82, t: 72, kolom: 21, x: 0, y: 43 },
  struk: { l: 107, t: 76, kolom: 7, x: 145, y: 44 },
  dompet: { l: 130, t: 160, kolom: 7, x: 120, y: 83 },
  bangkit: { l: 133, t: 197, kolom: 16, x: 125, y: 61 },
  "jempol-nabung": { l: 66, t: 21, kolom: 7, x: 107, y: 84 },
  "duduk-tepuk": { l: 65, t: 15, kolom: 7, x: 129, y: 86 },
  "bangkit-struk": { l: 137, t: 141, kolom: 7, x: 141, y: 53 },
};
