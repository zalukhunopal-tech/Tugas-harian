import React, { useEffect, useRef, useState } from "react";
import { gerakDikurangi } from "../lib/perayaan";
import type { SuasanaJago } from "../lib/suasanaJago";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

/**
 * Si Jago, celengan ayam milik aplikasi (gambar buatan sendiri, SVG). Semua gerak ada di styles/kreasi.css, hanya
 * memakai transform dan opacity supaya ringan di HP, dan berhenti bila Hemat Gerak menyala.
 */
const TINTA = "#141414";

export const Koin: React.FC<{ ukuran?: number; className?: string }> = ({ ukuran = 26, className = "" }) => (
  <svg className={`jg-koin ${className}`} width={ukuran} height={ukuran} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="17" fill="#FFD43B" stroke={TINTA} strokeWidth="4" />
    <circle cx="20" cy="20" r="11" fill="none" stroke="#C98A00" strokeWidth="2" />
    <text x="20" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fill={TINTA} fontFamily="inherit">
      Rp
    </text>
  </svg>
);

interface JagoProps {
  suasana?: SuasanaJago;
  ukuran?: number;
  /** Kaki melangkah. */
  berjalan?: boolean;
  /** Membawa gembor untuk menyiram. */
  menyiram?: boolean;
  className?: string;
}

export const Jago: React.FC<JagoProps> = ({ suasana = "senang", ukuran = 84, berjalan = false, menyiram = false, className = "" }) => (
  <svg
    className={`jg jg--${suasana}${berjalan ? " jg--jalan" : ""} ${className}`}
    width={ukuran}
    height={ukuran}
    viewBox="0 0 120 112"
    aria-hidden="true"
    stroke={TINTA}
    strokeWidth="4"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    <g className="jg-kaki jg-kaki--belakang">
      <path d="M52 88V104H61" fill="none" stroke={TINTA} strokeWidth="8" />
      <path d="M52 88V104H61" fill="none" stroke="#FFB020" strokeWidth="3" />
    </g>
    <g className="jg-kaki jg-kaki--depan">
      <path d="M68 88V104H77" fill="none" stroke={TINTA} strokeWidth="8" />
      <path d="M68 88V104H77" fill="none" stroke="#FFB020" strokeWidth="3" />
    </g>
    <g className="jg-tubuh">
      <g className="jg-ekor">
        <path d="M34 62C16 62 6 50 10 40C20 40 32 48 38 58Z" fill="#2CC990" />
        <path d="M35 56C18 48 12 32 20 23C30 27 40 42 42 54Z" fill="#59C3FF" />
        <path d="M40 52C28 38 28 22 38 16C46 24 50 40 48 52Z" fill="#FF85B3" />
      </g>
      <path className="jg-jengger" d="M75 18C70 7 79 3 83 9C85 0 95 1 95 9C102 5 106 13 101 21Z" fill="#FF5449" />
      <path d="M103 34C111 37 109 49 102 48C98 46 99 38 103 34Z" fill="#FF5449" />
      <path d="M28 62C27 44 42 39 56 41C67 42 70 33 72 24C75 11 98 10 103 24C107 35 101 44 100 56C98 82 82 94 62 94C42 94 29 82 28 62Z" fill="#FFFFFF" />
      <path d="M101 21L116 28L102 34Z" fill="#FFB020" />
      <path d="M45 43.5H60" strokeWidth="6" />
      <g stroke="none">
        <circle cx="80" cy="66" r="3.4" fill="#FF85B3" />
        <circle cx="87" cy="75" r="3.4" fill="#2CC990" />
        <circle cx="77" cy="81" r="3.4" fill="#59C3FF" />
        <circle cx="86" cy="36" r="4.4" fill="#FFB3CC" />
      </g>
      <path className="jg-sayap" d="M39 60C48 50 68 52 72 63C68 80 45 80 39 60Z" fill="#FFD43B" />
      {suasana === "tidur" ? (
        <path d="M86 25C88 28 93 28 95 25" fill="none" strokeWidth="3.4" />
      ) : (
        <g className="jg-mata" stroke="none">
          <circle cx="91" cy="24" r="4.4" fill={TINTA} />
          <circle cx="92.6" cy="22.4" r="1.5" fill="#FFFFFF" />
        </g>
      )}
      {suasana === "cemas" && (
        <>
          <path d="M84 16L92 13.5" strokeWidth="3.2" />
          <path className="jg-keringat" d="M74 24C69 31 70 35 74 35C78 35 79 31 74 24Z" fill="#59C3FF" strokeWidth="2.6" />
        </>
      )}
      {menyiram && (
        <g className="jg-gembor">
          <path d="M106 34H122L120 52H104Z" fill="#59C3FF" transform="translate(-4 0)" />
          <path d="M116 44L130 34" transform="translate(-2 2)" />
        </g>
      )}
    </g>
    {suasana === "tidur" && (
      <g className="jg-zzz" stroke="none" fill="currentColor" fontWeight="800" fontFamily="inherit">
        <text x="104" y="14" fontSize="14">z</text>
        <text x="111" y="4" fontSize="18">Z</text>
      </g>
    )}
  </svg>
);

const AnakAyam: React.FC<{ className?: string }> = ({ className = "" }) => (
  <svg className={`jg-anak ${className}`} width="28" height="28" viewBox="0 0 40 40" aria-hidden="true" stroke={TINTA} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 32V38M24 32V38" />
    <circle cx="19" cy="20" r="14" fill="#FFD43B" />
    <path d="M32 16L39 20L32 23Z" fill="#FF8A3D" />
    <path d="M9 20C13 16 19 18 20 23C16 28 10 26 9 20Z" fill="#FFB020" />
    <circle cx="26" cy="15" r="2.4" fill={TINTA} stroke="none" />
  </svg>
);

/** Latar bersama: langit, matahari atau bulan, awan, bukit, dan tanah. */
const Latar: React.FC = () => (
  <span className="pg-latar" aria-hidden="true">
    <span className="pg-surya" />
    <span className="pg-awan pg-awan--1" />
    <span className="pg-awan pg-awan--2" />
    <span className="pg-bukit pg-bukit--1" />
    <span className="pg-bukit pg-bukit--2" />
    <span className="pg-tanah" />
  </span>
);

/** Ketukan: Si Jago melompat dan sekeping koin masuk ke celahnya. */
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

/** Panggung di atas Riwayat: Si Jago berjalan sambil mengabarkan keadaan uang. Ketuk untuk kalimat berikutnya. */
export const PanggungJago: React.FC<{ suasana: SuasanaJago; kalimat: string[] }> = ({ suasana, kalimat }) => {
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
      data-testid="panggung-jago"
      onClick={() => {
        mulaiLompat();
        setUrutan((n) => n + 1);
      }}
    >
      <Latar />
      <span className="pg-balon" key={isi} aria-live="polite">
        {isi}
      </span>
      <span className="pg-lintasan">
        <span className="pg-pejalan">
          <span className="pg-arah">
            <Koin className="pg-koin-jatuh" ukuran={22} />
            <Jago suasana={suasana} berjalan={suasana !== "tidur"} ukuran={80} />
          </span>
        </span>
      </span>
    </button>
  );
};

/** Halaman di bawah menu Saya: Si Jago berjalan diikuti dua anaknya. */
export const HalamanJago: React.FC = () => {
  const [lompat, mulaiLompat] = useLompat();
  return (
    <button type="button" className={`panggung panggung--halaman no-print${lompat ? " is-lompat" : ""}`} aria-label="Sapa Si Jago" onClick={mulaiLompat}>
      <Latar />
      <span className="pg-pagar" aria-hidden="true" />
      <span className="pg-lintasan">
        <span className="pg-pejalan">
          <span className="pg-arah">
            <AnakAyam className="jg-anak--2" />
            <AnakAyam />
            <span className="pg-induk">
              <Koin className="pg-koin-jatuh" ukuran={24} />
              <Jago berjalan ukuran={92} />
            </span>
          </span>
        </span>
      </span>
    </button>
  );
};

const POSISI_BUAH = [
  [32, 26], [70, 44], [44, 50], [62, 20], [24, 48], [82, 28],
];

/** Kebun aset: Si Jago menyiram pohon koin; satu koin untuk tiap aset (paling banyak enam). */
export const KebunAset: React.FC<{ jumlahAset: number }> = ({ jumlahAset }) => {
  const buah = POSISI_BUAH.slice(0, Math.min(POSISI_BUAH.length, jumlahAset));
  return (
    <div className="panggung panggung--kebun no-print" aria-hidden="true">
      <Latar />
      <span className="pg-penyiram">
        <Jago menyiram ukuran={84} />
        <span className="pg-tetes pg-tetes--1" />
        <span className="pg-tetes pg-tetes--2" />
        <span className="pg-tetes pg-tetes--3" />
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

/** Si Jago berlari di atas bilah target tabungan; letaknya mengikuti persen yang sudah terkumpul. */
export const PelariTarget: React.FC<{ persen: number; tercapai: boolean }> = ({ persen, tercapai }) => (
  <div className={`pelari${tercapai ? " is-tercapai" : ""}`} aria-hidden="true">
    <span className="pelari__lintas" style={{ transform: `translateX(${Math.max(0, Math.min(100, persen))}%)` }}>
      <Jago berjalan={!tercapai} ukuran={42} />
    </span>
    <svg className="pelari__bendera" width="26" height="36" viewBox="0 0 26 36" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M4 34V3" />
      <path className="pelari__kain" d="M5 4H23L18 10L23 16H5Z" fill="#FF5449" />
    </svg>
  </div>
);

/** Gambar kecil untuk daftar yang masih kosong. */
export const JagoKosong: React.FC = () => (
  <div className="jago-kosong" aria-hidden="true">
    <Jago suasana="tidur" ukuran={92} />
  </div>
);
