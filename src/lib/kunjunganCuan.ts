/** Isyarat dari formulir transaksi kepada Cuan yang mengintip di tepi layar (components/PengintipCuan.tsx). */
export type IsyaratCuan = "sapa" | "oke";

export const PERISTIWA_CUAN = "keuangan-cuan";

export function panggilCuan(isyarat: IsyaratCuan): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<IsyaratCuan>(PERISTIWA_CUAN, { detail: isyarat }));
}
