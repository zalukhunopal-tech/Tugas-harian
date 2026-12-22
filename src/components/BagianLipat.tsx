import React from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

interface PropsBagianLipat {
  judul: React.ReactNode;
  ikon?: LucideIcon;
  /** Tertutup secara bawaan: isi baru tampil setelah judul diketuk. */
  terbukaAwal?: boolean;
  className?: string;
  id?: string;
  /** Teks singkat di kanan judul (mis. status), opsional. */
  ringkas?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Bagian yang terlipat: hanya judul yang tampil, isinya muncul saat judul diketuk.
 * Dipakai di semua menu supaya fitur tersembunyi sampai dibutuhkan (permintaan pemilik, Des 2026).
 */
export function BagianLipat({ judul, ikon: Ikon, terbukaAwal = false, className, id, ringkas, children }: PropsBagianLipat) {
  return (
    <details
      className={`bagian-lipat${className ? ` ${className}` : ""}`}
      id={id}
      open={terbukaAwal || undefined}
      onToggle={() => mainkanUmpanBalik("ketuk")}
    >
      <summary className="bagian-lipat__judul">
        {Ikon && (
          <span className="bagian-lipat__ikon" aria-hidden="true">
            <Ikon size={16} strokeWidth={2.5} />
          </span>
        )}
        <span className="bagian-lipat__teks">{judul}</span>
        {ringkas && <span className="bagian-lipat__ringkas">{ringkas}</span>}
        <ChevronDown className="bagian-lipat__panah" size={18} strokeWidth={2.6} aria-hidden="true" />
      </summary>
      <div className="bagian-lipat__isi">{children}</div>
    </details>
  );
}

export default BagianLipat;
