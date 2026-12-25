import React, { useEffect, useRef, useState } from "react";
import { PERISTIWA_CUAN, type IsyaratCuan } from "../lib/kunjunganCuan";
import { PERISTIWA_PERAYAAN, gerakDikurangi } from "../lib/perayaan";
import { CuanLari, CuanMengintip } from "./Cuan";

type Kunjungan = "sapa" | "sapa-kanan" | "lari" | "oke";

/** Giliran kunjungan di luar formulir: mengintip dari kiri, berlari di atas menu bawah, mengintip dari kanan. */
const GILIRAN: Kunjungan[] = ["sapa", "lari", "sapa-kanan", "lari"];
const JEDA_PERTAMA_MS = 9000;
const JEDA_MS = 40000;

/** Benar saat pengguna sedang mengetik atau membaca dialog, supaya Cuan tidak mengganggu. */
function sedangSibuk(): boolean {
  if (document.hidden) return true;
  if (document.activeElement?.matches("input, textarea, select")) return true;
  return document.querySelector('[role="dialog"], [aria-modal="true"], .modal-backdrop') !== null;
}

/**
 * Cuan di luar kotaknya. Di formulir transaksi ia mengintip dari tepi layar lalu memberi tanda oke setelah isian pokoknya
 * lengkap; di halaman lain ia sesekali lewat. Tidak menghalangi sentuhan dan tidak muncul bila Hemat Gerak menyala.
 */
export const PengintipCuan: React.FC<{ halaman: string }> = ({ halaman }) => {
  const [tampil, setTampil] = useState<{ jenis: Kunjungan; ke: number } | null>(null);
  const giliran = useRef(0);
  const muncul = (jenis: Kunjungan) => {
    if (!gerakDikurangi()) setTampil((lama) => ({ jenis, ke: (lama?.ke ?? 0) + 1 }));
  };

  useEffect(() => {
    const isyarat = (e: Event) => muncul((e as CustomEvent<IsyaratCuan>).detail);
    // Perayaan setelah menyimpan juga menampilkan Cuan; cukup satu Cuan dalam satu waktu.
    const minggir = () => setTampil(null);
    window.addEventListener(PERISTIWA_CUAN, isyarat);
    window.addEventListener(PERISTIWA_PERAYAAN, minggir);
    return () => {
      window.removeEventListener(PERISTIWA_CUAN, isyarat);
      window.removeEventListener(PERISTIWA_PERAYAAN, minggir);
    };
  }, []);

  useEffect(() => {
    if (halaman === "tambah") return;
    setTampil(null);
    let pewaktu: number;
    const kunjungi = () => {
      if (!sedangSibuk()) muncul(GILIRAN[giliran.current++ % GILIRAN.length]);
      pewaktu = window.setTimeout(kunjungi, JEDA_MS);
    };
    pewaktu = window.setTimeout(kunjungi, JEDA_PERTAMA_MS);
    return () => window.clearTimeout(pewaktu);
  }, [halaman]);

  if (!tampil) return null;
  const selesai = () => setTampil(null);
  return (
    <div className={`tamu tamu--${tampil.jenis} no-print`} key={tampil.ke} data-testid="tamu-cuan" aria-hidden="true">
      {tampil.jenis === "lari" ? (
        <span className="tamu__lintas" onAnimationEnd={(e) => e.target === e.currentTarget && selesai()}>
          <CuanLari />
        </span>
      ) : (
        <span className="tamu__intip">
          <CuanMengintip adegan={tampil.jenis === "oke" ? "oke" : "sapa"} onSelesai={selesai} />
        </span>
      )}
    </div>
  );
};
