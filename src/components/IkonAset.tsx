import React from "react";
import type { JenisAset } from "../types";
import logoAntam from "../assets/logo/antam.webp";
import logoCoinGecko from "../assets/logo/coingecko.webp";
import logoJmo from "../assets/logo/jmo.webp";

/**
 * Tahap 24: ikon aset bergaya neo-brutalism (garis hitam tebal, bayangan geser, isi warna cerah).
 * Emas, Bitcoin, dan JHT memakai logo pilihan pemilik (Antam, CoinGecko, JMO). Gambarnya sudah bergaris tebal dan
 * berbayangan, jadi tampil tanpa bingkai. Logo adalah merek milik pemiliknya masing-masing dan hanya penanda jenis aset.
 * Koin selain Bitcoin dan investasi tetap memakai gambar sendiri.
 */
const ISI = { crypto: "#fb923c", investasi: "#c4b5fd" };

const GARIS = "#111111";

/** Logo untuk jenis aset ini, atau null bila memakai gambar sendiri. Logo CoinGecko hanya untuk koin Bitcoin. */
function logoAset(jenis: JenisAset, koin?: string): string | null {
  if (jenis === "emas") return logoAntam;
  if (jenis === "jmo") return logoJmo;
  if (jenis === "crypto" && koin?.toLowerCase() === "bitcoin") return logoCoinGecko;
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
  if (logo) {
    return (
      <img
        className={`ikon-aset ikon-aset--${jenis}`}
        src={logo}
        width={ukuran}
        height={ukuran}
        alt=""
        aria-hidden="true"
        data-testid={`ikon-aset-${jenis}`}
      />
    );
  }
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
          <circle cx="25" cy="25" r="23" fill={ISI.crypto} stroke={GARIS} strokeWidth="3" />
        </>
      ) : (
        <>
          <rect x="6" y="6" width="47" height="47" rx="9" fill={GARIS} />
          <rect x="2" y="2" width="47" height="47" rx="9" fill={ISI.investasi} stroke={GARIS} strokeWidth="3" />
        </>
      )}
      {jenis === "crypto" && (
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
