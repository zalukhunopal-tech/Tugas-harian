/** Rupa Cuan saat ini: tokoh pilihan pengguna dan fase wajahnya. Dipakai bersama oleh semua tempat Cuan muncul. */
import { useSyncExternalStore } from "react";
import { langganPreferensiAplikasi, muatPreferensiAplikasi, type TokohCuan } from "./preferensiAplikasi";
import type { FaseCuan } from "./suasanaCuan";

/** Fase terakhir disimpan supaya layar pembuka (index.html) langsung menampilkan wajah yang sama. */
const KUNCI_FASE = "keuangan-fase-cuan";

function bacaFase(): FaseCuan {
  try {
    const n = Number(localStorage.getItem(KUNCI_FASE));
    return n === 1 || n === 3 || n === 4 ? n : 2;
  } catch {
    return 2;
  }
}

let fase = bacaFase();
const pendengar = new Set<() => void>();

export function aturFaseCuan(baru: FaseCuan): void {
  if (baru === fase) return;
  fase = baru;
  try {
    localStorage.setItem(KUNCI_FASE, String(baru));
  } catch {
    /* penyimpanan penuh: fase tetap berlaku sampai aplikasi ditutup */
  }
  pendengar.forEach((fn) => fn());
}

function langgan(fn: () => void): () => void {
  pendengar.add(fn);
  const lepas = langganPreferensiAplikasi(fn);
  return () => {
    pendengar.delete(fn);
    lepas();
  };
}

export function useTampilanCuan(): { tokoh: TokohCuan; fase: FaseCuan } {
  return {
    tokoh: useSyncExternalStore(langgan, () => muatPreferensiAplikasi().tokohCuan),
    fase: useSyncExternalStore(langgan, () => fase),
  };
}
