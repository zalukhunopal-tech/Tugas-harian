import { useEffect, useRef } from "react";

/**
 * Tahap 19: pilihan Kategori Dana kembali ke Semua Dana (Default) saat pengguna mengetuk di mana saja selain kotak
 * Dana Kegiatan / Dana Pribadi. Memakai peristiwa "click" (bukan pointerdown) supaya menggeser atau menggulir layar
 * tidak dihitung sebagai ketukan.
 */
export const PEMILIH_KOTAK_DANA = ".dana-filter-dua-pilihan";

export function ketukDiLuarKotakDana(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return true;
  return !(target as Element).closest(PEMILIH_KOTAK_DANA);
}

export function useResetKetukLuar(aktif: boolean, reset: () => void): void {
  const resetRef = useRef(reset);
  resetRef.current = reset;
  useEffect(() => {
    if (!aktif) return;
    const saatKlik = (e: MouseEvent) => {
      if (ketukDiLuarKotakDana(e.target)) resetRef.current();
    };
    document.addEventListener("click", saatKlik);
    return () => document.removeEventListener("click", saatKlik);
  }, [aktif]);
}
