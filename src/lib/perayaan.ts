import { muatPreferensiAplikasi } from "./preferensiAplikasi";

/** Kejadian yang dirayakan sebentar oleh Si Jago (components/Perayaan.tsx). */
export type JenisPerayaan = "masuk" | "keluar" | "aset" | "target";

export const PERISTIWA_PERAYAAN = "keuangan-perayaan";

/** Benar bila pengguna menyalakan Hemat Gerak di Pengaturan atau mengurangi animasi di setelan HP. */
export function gerakDikurangi(): boolean {
  if (muatPreferensiAplikasi().hematGerak) return true;
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export function rayakan(jenis: JenisPerayaan): void {
  if (typeof window === "undefined" || gerakDikurangi()) return;
  window.dispatchEvent(new CustomEvent<JenisPerayaan>(PERISTIWA_PERAYAAN, { detail: jenis }));
}
