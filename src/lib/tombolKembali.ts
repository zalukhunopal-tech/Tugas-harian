import { useEffect, useRef } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * Tombol kembali (Tahap 9, Des 2026): tekan kembali menutup layar atau panel yang terakhir dibuka, mundur ke menu
 * yang terakhir dilihat, lalu di layar awal menanyakan "Keluar dari aplikasi?".
 *
 * Komponen yang membuka panel atau dialog mendaftarkan penutupnya di sini (paling akhir didaftarkan, paling dulu
 * ditutup). App.tsx memanggil `jalankanPenutupTeratas()` sebelum mundur antarmenu.
 * APK: MainActivity meneruskan tombol kembali sebagai peristiwa window "tombolKembaliAndroid".
 * PWA terpasang (layar penuh): satu entri riwayat penjaga menangkap tombol kembali lewat popstate.
 */

export const PERISTIWA_KEMBALI_ANDROID = "tombolKembaliAndroid";

interface Penutup {
  id: number;
  tutup: () => void;
}

let urutan = 0;
const tumpukan: Penutup[] = [];

/** Daftarkan penutup; kembalikan fungsi untuk mencabutnya. */
export function daftarkanPenutup(tutup: () => void): () => void {
  const entri = { id: ++urutan, tutup };
  tumpukan.push(entri);
  return () => {
    const i = tumpukan.findIndex((x) => x.id === entri.id);
    if (i >= 0) tumpukan.splice(i, 1);
  };
}

/** Jalankan penutup teratas bila ada; true bila ada yang ditutup. */
export function jalankanPenutupTeratas(): boolean {
  const entri = tumpukan.pop();
  if (!entri) return false;
  try {
    entri.tutup();
  } catch {
    // penutup yang gagal tidak boleh membuat tombol kembali macet
  }
  return true;
}

export function jumlahPenutup(): number {
  return tumpukan.length;
}

/** Selama `aktif`, tombol kembali memanggil `tutup` (mis. menutup panel menu atau dialog). */
export function usePenutupKembali(aktif: boolean, tutup: () => void): void {
  const tutupRef = useRef(tutup);
  tutupRef.current = tutup;
  useEffect(() => {
    if (!aktif) return;
    return daftarkanPenutup(() => tutupRef.current());
  }, [aktif]);
}

/** Tumpukan menu yang pernah dilihat (tanpa duplikat berurutan, paling banyak 20). */
export function tambahRiwayatMenu<T>(riwayat: T[], sebelumnya: T): T[] {
  if (riwayat[riwayat.length - 1] === sebelumnya) return riwayat;
  return [...riwayat, sebelumnya].slice(-20);
}

export function apakahPwaLayarPenuh(): boolean {
  try {
    return (
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.matchMedia?.("(display-mode: fullscreen)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

/** Plugin native APK: menutup aplikasi setelah pengguna memilih Ya. */
export const NavigasiKeuangan = registerPlugin<{ keluar(): Promise<void> }>("NavigasiKeuangan");

export function diAplikasiApk(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}
