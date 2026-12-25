import React from "react";
import type { JenisAset } from "../types";
import logoAntam from "../assets/logo/antam.webp";
import logoBitcoin from "../assets/logo/bitcoin.webp";
import logoJmo from "../assets/logo/jmo.webp";

/**
 * Tahap 24: ikon aset bergaya neo-brutalism (garis hitam tebal, bayangan geser, isi warna cerah).
 * Emas, Bitcoin, dan JHT memakai logo yang dikenal pengguna (Antam, Bitcoin seperti di CoinGecko, JMO)
 * di dalam bingkai yang sama. Logo adalah merek milik pemiliknya masing-masing dan hanya dipakai sebagai penanda jenis aset.
 * Koin selain Bitcoin dan investasi tetap memakai gambar sendiri.
 */
const ISI: Record<JenisAset, string> = {
  emas: "#ffffff",
  crypto: "#fb923c",
  jmo: "#2aa5df",
  investasi: "#c4b5fd",
};

const GARIS = "#111111";

/** Logo untuk jenis aset ini, atau null bila memakai gambar sendiri. Logo Bitcoin hanya untuk koin Bitcoin. */
function logoAset(jenis: JenisAset, koin?: string): string | null {
  if (jenis === "emas") return logoAntam;
  if (jenis === "jmo") return logoJmo;
  if (jenis === "crypto" && koin?.toLowerCase() === "bitcoin") return logoBitcoin;
  return null;
}

export function IkonAset({
  jenis,
  koin,
  ukuran = 44,
}: {
  jenis: JenisAset;
  /** ID CoinGecko untuk aset kripto, mis. "bitcoin". */
  koin?: string;
  ukuran?: number;
}): React.ReactElement {
  const bulat = jenis === "crypto";
  const logo = logoAset(jenis, koin);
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
      {logo &&
        (bulat ? (
          <>
            <image href={logo} x="2" y="2" width="46" height="46" />
            <circle cx="25" cy="25" r="23" fill="none" stroke={GARIS} strokeWidth="3" />
          </>
        ) : (
          <>
            <image href={logo} x="3" y="3" width="45" height="45" />
            <rect x="2" y="2" width="47" height="47" rx="9" fill="none" stroke={GARIS} strokeWidth="3" />
          </>
        ))}
      {jenis === "crypto" && !logo && (
        <text x="25" y="34" textAnchor="middle" fontSize="26" fontWeight={900} fill={GARIS} fontFamily="system-ui, sans-serif">
          ₿
        </text>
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
