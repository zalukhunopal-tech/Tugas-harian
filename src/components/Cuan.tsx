import React, { useEffect, useRef, useState } from "react";
import gambarDuduk from "../assets/cuan/duduk.webp";
import gambarLompat from "../assets/cuan/lompat.webp";
import gambarCelengan from "../assets/cuan/celengan.webp";
import gambarPanah from "../assets/cuan/panah.webp";
import { gerakDikurangi } from "../lib/perayaan";
import type { SuasanaCuan } from "../lib/suasanaCuan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

/**
 * Cuan, karakter aplikasi pilihan pemilik (gambar WebP tembus pandang di assets/cuan). Semua gerak ada di
 * styles/kreasi.css, hanya memakai transform dan opacity supaya ringan di HP, dan berhenti bila Hemat Gerak menyala.
 */
const TINTA = "#141414";

export const Koin: React.FC<{ ukuran?: number; className?: string }> = ({ ukuran = 26, className = "" }) => (
  <svg className={`cn-koin ${className}`} width={ukuran} height={ukuran} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="17" fill="#FFD43B" stroke={TINTA} strokeWidth="4" />
    <circle cx="20" cy="20" r="11" fill="none" stroke="#C98A00" strokeWidth="2" />
    <text x="20" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fill={TINTA} fontFamily="inherit">
      Rp
    </text>
  </svg>
);

/** Tinggi gambar mengikuti kotak pembungkusnya. */
export const Cuan: React.FC<{ pose: "duduk" | "lompat"; className?: string }> = ({ pose, className = "" }) => (
  <img
    className={`cn cn--${pose} ${className}`}
    src={pose === "duduk" ? gambarDuduk : gambarLompat}
    width={pose === "duduk" ? 488 : 457}
    height={pose === "duduk" ? 640 : 560}
    alt=""
    draggable={false}
  />
);

/** Ketukan: Cuan melompat gembira sebentar. */
function useLompat(): [boolean, () => void] {
  const [lompat, setLompat] = useState(false);
  const pewaktu = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pewaktu.current), []);
  const mulai = () => {
    mainkanUmpanBalik("ketuk");
    if (gerakDikurangi()) return;
    window.clearTimeout(pewaktu.current);
    setLompat(true);
    pewaktu.current = window.setTimeout(() => setLompat(false), 950);
  };
  return [lompat, mulai];
}

/** Panggung di atas Riwayat: Cuan duduk di tumpukan koin sambil mengabarkan keadaan uang. Ketuk untuk kalimat berikutnya. */
export const PanggungCuan: React.FC<{ suasana: SuasanaCuan; kalimat: string[] }> = ({ suasana, kalimat }) => {
  const [urutan, setUrutan] = useState(0);
  const [lompat, mulaiLompat] = useLompat();
  const isi = kalimat[urutan % kalimat.length];
  // Kabar terpenting selalu tampil lagi saat keadaannya berubah.
  useEffect(() => setUrutan(0), [kalimat[0]]);
  return (
    <button
      type="button"
      className={`panggung panggung--kabar no-print${lompat ? " is-lompat" : ""}`}
      data-suasana={suasana}
      data-testid="panggung-cuan"
      onClick={() => {
        mulaiLompat();
        setUrutan((n) => n + 1);
      }}
    >
      <span className="pg-balon" key={isi} aria-live="polite">
        {isi}
      </span>
      <span className="pg-tokoh" aria-hidden="true">
        {/* Kedua pose dipasang sejak awal supaya pergantiannya tidak berkedip. */}
        <Cuan pose="duduk" />
        <Cuan pose="lompat" />
        {suasana === "senang" && <img className="pg-stiker pg-stiker--panah" src={gambarPanah} width={119} height={132} alt="" />}
        {suasana === "cemas" && <span className="pg-stiker pg-stiker--awas">!</span>}
        {suasana === "tidur" && (
          <span className="pg-stiker pg-stiker--zzz">
            <span>z</span>
            <span>Z</span>
          </span>
        )}
      </span>
    </button>
  );
};

/** Halaman di bawah menu Saya: Cuan melompat-lompat diikuti celengannya. */
export const HalamanCuan: React.FC = () => {
  const [lompat, mulaiLompat] = useLompat();
  return (
    <button type="button" className={`panggung panggung--halaman no-print${lompat ? " is-lompat" : ""}`} aria-label="Sapa Cuan" onClick={mulaiLompat}>
      <span className="pg-lintasan" aria-hidden="true">
        <span className="pg-pejalan">
          <span className="pg-arah">
            <img className="pg-celengan" src={gambarCelengan} width={215} height={200} alt="" />
            <Cuan pose="lompat" />
          </span>
        </span>
      </span>
    </button>
  );
};

const POSISI_BUAH = [
  [32, 26], [70, 44], [44, 50], [62, 20], [24, 48], [82, 28],
];

/** Kebun aset: Cuan duduk di samping pohon koin; satu koin untuk tiap aset (paling banyak enam). */
export const KebunAset: React.FC<{ jumlahAset: number }> = ({ jumlahAset }) => {
  const buah = POSISI_BUAH.slice(0, Math.min(POSISI_BUAH.length, jumlahAset));
  return (
    <div className="panggung panggung--kebun no-print" aria-hidden="true">
      <span className="pg-duduk">
        <Cuan pose="duduk" />
      </span>
      <svg className="pg-pohon" viewBox="0 0 100 112" width="100" height="112" stroke={TINTA} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
        <g className="pg-tajuk">
          <path d="M50 92V44" strokeWidth="9" />
          <path d="M50 92V44" stroke="#A8703A" strokeWidth="3.4" />
          {jumlahAset > 0 ? (
            <path d="M18 62C4 56 8 36 22 36C20 18 36 6 50 10C64 2 84 14 80 30C98 34 96 58 80 62C70 70 58 68 50 64C40 70 26 70 18 62Z" fill="#2CC990" />
          ) : (
            <>
              <path d="M50 56C34 56 30 44 32 38C44 38 50 46 50 56Z" fill="#2CC990" />
              <path d="M50 50C52 36 62 32 70 34C70 44 62 50 50 50Z" fill="#2CC990" />
            </>
          )}
          {buah.map(([x, y], i) => (
            <g key={i} className="pg-buah" style={{ animationDelay: `${i * 0.35}s` }}>
              <circle cx={x} cy={y} r="7.5" fill="#FFD43B" strokeWidth="3" />
              <path d={`M${x - 3.4} ${y - 0.6}Q${x - 2.6} ${y - 3.2} ${x} ${y - 3.6}`} fill="none" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          ))}
        </g>
        <path d="M30 88H70L65 109H35Z" fill="#FF5449" />
        <path d="M27 82H73V91H27Z" fill="#FF8A80" />
      </svg>
    </div>
  );
};

/** Cuan berlari di atas bilah target tabungan; letaknya mengikuti persen yang sudah terkumpul. */
export const PelariTarget: React.FC<{ persen: number; tercapai: boolean }> = ({ persen, tercapai }) => (
  <div className={`pelari${tercapai ? " is-tercapai" : ""}`} aria-hidden="true">
    <span className="pelari__lintas" style={{ transform: `translateX(${Math.max(0, Math.min(100, persen))}%)` }}>
      <Cuan pose="lompat" />
    </span>
    <svg className="pelari__bendera" width="26" height="36" viewBox="0 0 26 36" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M4 34V3" />
      <path className="pelari__kain" d="M5 4H23L18 10L23 16H5Z" fill="#FF5449" />
    </svg>
  </div>
);

/** Gambar kecil untuk daftar yang masih kosong. */
export const CuanKosong: React.FC = () => (
  <div className="cuan-kosong" aria-hidden="true">
    <Cuan pose="duduk" />
  </div>
);
