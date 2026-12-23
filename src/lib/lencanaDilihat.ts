import { useEffect, useMemo, useState } from "react";

/**
 * Lencana angka (notifikasi) yang hilang setelah dibuka (permintaan pemilik, Des 2026).
 * Tiap lencana punya daftar kunci isi (mis. id barang + keadaannya). Saat tempatnya dibuka, semua kunci yang tampil
 * dicatat sebagai sudah dilihat; lencana baru muncul lagi bila ada kunci yang belum pernah dilihat, dan angkanya
 * menghitung yang baru saja.
 */

export const KUNCI_LENCANA_DILIHAT = "keuangan-lencana-dilihat";

type CatatanDilihat = Record<string, string[]>;

function bacaCatatan(): CatatanDilihat {
  try {
    const raw = localStorage.getItem(KUNCI_LENCANA_DILIHAT);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as CatatanDilihat) : {};
  } catch {
    return {};
  }
}

function tulisCatatan(c: CatatanDilihat): void {
  try {
    localStorage.setItem(KUNCI_LENCANA_DILIHAT, JSON.stringify(c));
  } catch {
    // penyimpanan penuh atau tidak tersedia: lencana tetap tampil seperti biasa
  }
}

/** Jumlah kunci yang belum pernah dilihat untuk lencana bernama `nama`. */
export function hitungBelumDilihat(nama: string, kunci: string[], catatan: CatatanDilihat = bacaCatatan()): number {
  const dilihat = new Set(catatan[nama] ?? []);
  return kunci.filter((k) => !dilihat.has(k)).length;
}

/** Catat semua kunci yang sedang tampil sebagai sudah dilihat. Kunci lama yang sudah tidak ada dibuang. */
export function tandaiDilihat(nama: string, kunci: string[]): void {
  const c = bacaCatatan();
  c[nama] = Array.from(new Set(kunci)).slice(0, 500);
  tulisCatatan(c);
  // Beri tahu lencana lain yang memakai nama sama (mis. ubin Depresiasi dan kartu di Riwayat) supaya ikut hilang.
  try {
    window.dispatchEvent(new CustomEvent(PERISTIWA_LENCANA, { detail: nama }));
  } catch {
    // di luar browser (uji) tidak ada window
  }
}

export const PERISTIWA_LENCANA = "keuangan-lencana-dilihat";

/**
 * Angka lencana: 0 setelah tempatnya dibuka, lalu jumlah isi baru bila ada yang bertambah atau berubah keadaan.
 * `sedangDibuka` = tempat lencana sedang tampil di layar (mis. tab Saya aktif).
 */
export function useLencanaBaru(nama: string, kunci: string[], sedangDibuka: boolean): number {
  const tanda = useMemo(() => kunci.slice().sort().join("|"), [kunci]);
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    const dengar = (e: Event) => {
      if ((e as CustomEvent).detail === nama) setVersi((v) => v + 1);
    };
    window.addEventListener(PERISTIWA_LENCANA, dengar);
    return () => window.removeEventListener(PERISTIWA_LENCANA, dengar);
  }, [nama]);

  useEffect(() => {
    if (!sedangDibuka) return;
    tandaiDilihat(nama, kunci);
    setVersi((v) => v + 1);
    // kunci diwakili oleh `tanda`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nama, tanda, sedangDibuka]);

  return useMemo(
    () => (sedangDibuka ? 0 : hitungBelumDilihat(nama, kunci)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nama, tanda, sedangDibuka, versi]
  );
}
