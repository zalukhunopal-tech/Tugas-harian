import React from "react";
import type { JenisAset } from "../types";

/**
 * Tahap 24: ikon aset bergaya neo-brutalism (garis hitam tebal, bayangan geser, isi warna cerah).
 * Gambar sendiri: batangan emas, koin bitcoin (simbol ₿), tameng JHT, dan grafik naik untuk investasi.
 * Ikon JHT sengaja bukan logo JMO karena logo itu milik BPJS Ketenagakerjaan.
 */
const ISI: Record<JenisAset, string> = {
  emas: "#fcd34d",
  crypto: "#fb923c",
  jmo: "#5eead4",
  investasi: "#c4b5fd",
};

const GARIS = "#111111";

export function IkonAset({ jenis, ukuran = 44 }: { jenis: JenisAset; ukuran?: number }): React.ReactElement {
  const bulat = jenis === "crypto";
  return (
    <svg
      className={`ikon-aset ikon-aset--${jenis}`}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 56 56"
      aria-hidden="true"
      data-testid={`ikon-aset-${jenis}`}
    >
      {bulat ? (
        <>
          <circle cx="29" cy="29" r="23" fill={GARIS} />
          <circle cx="25" cy="25" r="23" fill={ISI[jenis]} stroke={GARIS} strokeWidth="3" />
        </>
      ) : (
        <>
          <rect x="6" y="6" width="47" height="47" rx="9" fill={GARIS} />
          <rect x="2" y="2" width="47" height="47" rx="9" fill={ISI[jenis]} stroke={GARIS} strokeWidth="3" />
        </>
      )}
      {jenis === "emas" && (
        <>
          <polygon points="11,37 18,19 33,19 40,37" fill="#fbbf24" stroke={GARIS} strokeWidth="3" strokeLinejoin="round" />
          <line x1="20" y1="25" x2="31" y2="25" stroke={GARIS} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="14" y1="37" x2="37" y2="37" stroke={GARIS} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {jenis === "crypto" && (
        <text x="25" y="34" textAnchor="middle" fontSize="26" fontWeight={900} fill={GARIS} fontFamily="system-ui, sans-serif">
          ₿
        </text>
      )}
      {jenis === "jmo" && (
        <>
          <path
            d="M25.5 9 L38 14 V24.5 C38 32 32 37.5 25.5 41 C19 37.5 13 32 13 24.5 V14 Z"
            fill="#ffffff"
            stroke={GARIS}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <text x="25.5" y="29.5" textAnchor="middle" fontSize="10" fontWeight={900} fill={GARIS} fontFamily="system-ui, sans-serif">
            JHT
          </text>
        </>
      )}
      {jenis === "investasi" && (
        <>
          <polyline points="11,35 20,26 27,31 38,17" fill="none" stroke={GARIS} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="31,17 38,17 38,24" fill="none" stroke={GARIS} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
