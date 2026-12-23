import { useEffect, useRef, useState } from "react";

/**
 * Tahap 21: tarik layar ke bawah (saat halaman di paling atas) untuk memperbarui. Hanya gerakan vertikal yang
 * dihitung, jadi gesekan menu ke kiri/kanan tidak terganggu.
 */
export const AMBANG_TARIK = 70;

export type KeadaanTarik = "diam" | "menarik" | "siap" | "memperbarui";

export function keadaanDariJarak(jarak: number, sedang: boolean): KeadaanTarik {
  if (sedang) return "memperbarui";
  if (jarak <= 0) return "diam";
  return jarak >= AMBANG_TARIK ? "siap" : "menarik";
}

export function useTarikSegarkan(onSegarkan: () => Promise<unknown> | void): { jarak: number; keadaan: KeadaanTarik } {
  const [jarak, setJarak] = useState(0);
  const [sedang, setSedang] = useState(false);
  const awal = useRef<{ x: number; y: number } | null>(null);
  const jarakRef = useRef(0);
  const fnRef = useRef(onSegarkan);
  fnRef.current = onSegarkan;

  useEffect(() => {
    const mulai = (e: TouchEvent) => {
      if (window.scrollY > 0 || e.touches.length !== 1) {
        awal.current = null;
        return;
      }
      awal.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const gerak = (e: TouchEvent) => {
      if (!awal.current) return;
      const dy = e.touches[0].clientY - awal.current.y;
      const dx = Math.abs(e.touches[0].clientX - awal.current.x);
      if (dy <= 0 || dx > dy) {
        jarakRef.current = 0;
        setJarak(0);
        return;
      }
      const d = Math.min(120, dy * 0.5);
      jarakRef.current = d;
      setJarak(d);
    };
    const selesai = () => {
      const d = jarakRef.current;
      awal.current = null;
      jarakRef.current = 0;
      setJarak(0);
      if (d >= AMBANG_TARIK) {
        setSedang(true);
        Promise.resolve(fnRef.current()).finally(() => setSedang(false));
      }
    };
    window.addEventListener("touchstart", mulai, { passive: true });
    window.addEventListener("touchmove", gerak, { passive: true });
    window.addEventListener("touchend", selesai);
    window.addEventListener("touchcancel", selesai);
    return () => {
      window.removeEventListener("touchstart", mulai);
      window.removeEventListener("touchmove", gerak);
      window.removeEventListener("touchend", selesai);
      window.removeEventListener("touchcancel", selesai);
    };
  }, []);

  return { jarak, keadaan: keadaanDariJarak(jarak, sedang) };
}
