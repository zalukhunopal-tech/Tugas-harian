import React, { useEffect, useRef, useState } from "react";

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

/**
 * Tahap 22: tarik untuk memperbarui berlaku di semua tab. Layar yang punya data sendiri (Laporan, Keluarga)
 * mendaftarkan penyegarnya di sini; App memanggil semuanya sekaligus saat layar ditarik.
 */
type Penyegar = () => Promise<unknown> | void;
const daftarPenyegar = new Set<Penyegar>();

export function daftarkanPenyegar(fn: Penyegar): () => void {
  daftarPenyegar.add(fn);
  return () => {
    daftarPenyegar.delete(fn);
  };
}

export async function jalankanPenyegarTerdaftar(): Promise<void> {
  await Promise.allSettled(Array.from(daftarPenyegar, (fn) => Promise.resolve().then(fn)));
}

export function jumlahPenyegar(): number {
  return daftarPenyegar.size;
}

/** Daftarkan penyegar layar selama komponen tampil. Fungsi terbaru selalu dipakai. */
export function useSaatSegarkan(fn: Penyegar): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => daftarkanPenyegar(() => ref.current()), []);
}

/** Jendela, lembar bawah, atau menu yang sedang terbuka: tarikan di dalamnya dipakai untuk menggulir, bukan refresh. */
const PEMILIH_LAPISAN =
  '[aria-modal="true"], [role="dialog"], .modal-backdrop, .modal-overlay, .lembar-backdrop, .dep-latar, .kel-lembar, .app-lock-overlay';

function sedangDiLapisan(target: EventTarget | null): boolean {
  if (typeof document !== "undefined" && document.querySelector(PEMILIH_LAPISAN)) return true;
  let el = target instanceof Element ? target : null;
  // Kotak yang bisa digulir sendiri dan belum di paling atas: biarkan kotak itu yang menggulir.
  while (el && el !== document.body) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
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
      if (window.scrollY > 0 || e.touches.length !== 1 || sedangDiLapisan(e.target)) {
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

/** Penanda di atas layar: ikon dan tulisan di tengah. */
export function IndikatorTarikSegarkan({ jarak, keadaan }: { jarak: number; keadaan: KeadaanTarik }): React.ReactElement | null {
  if (keadaan === "diam") return null;
  const teks = keadaan === "memperbarui" ? "Memperbarui…" : keadaan === "siap" ? "Lepaskan untuk memperbarui" : "Tarik untuk memperbarui";
  return React.createElement(
    "div",
    {
      className: `tarik-segarkan tarik-segarkan--${keadaan} no-print`,
      style: { height: keadaan === "memperbarui" ? 64 : Math.max(32, jarak) },
      role: "status",
      "aria-live": "polite",
    },
    React.createElement(
      "svg",
      {
        className: "tarik-segarkan__ikon",
        width: 20,
        height: 20,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2.5,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        style: keadaan === "memperbarui" ? undefined : { transform: `rotate(${jarak * 3}deg)` },
      },
      React.createElement("path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }),
      React.createElement("path", { d: "M21 3v5h-5" }),
      React.createElement("path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" }),
      React.createElement("path", { d: "M8 16H3v5" })
    ),
    React.createElement("span", null, teks)
  );
}
