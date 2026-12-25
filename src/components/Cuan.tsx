import React, { useEffect, useRef, useState } from "react";
import gambarDuduk from "../assets/cuan/duduk.webp";
import gambarLompat from "../assets/cuan/lompat.webp";
import gambarCelengan from "../assets/cuan/celengan.webp";
import gerakTepuk from "../assets/cuan/gerak/tepuk.webp";
import gerakJempol from "../assets/cuan/gerak/jempol.webp";
import gerakNabung from "../assets/cuan/gerak/nabung.webp";
import gerakKoin from "../assets/cuan/gerak/koin.webp";
import gerakTangkap from "../assets/cuan/gerak/tangkap.webp";
import gerakKaget from "../assets/cuan/gerak/kaget.webp";
import gerakDompet from "../assets/cuan/gerak/dompet.webp";
import gerakLemas from "../assets/cuan/gerak/lemas.webp";
import gerakMurung from "../assets/cuan/gerak/murung.webp";
import gerakBangkit from "../assets/cuan/gerak/bangkit.webp";
import gerakSiram from "../assets/cuan/gerak/siram.webp";
import gerakTumbuh from "../assets/cuan/gerak/tumbuh.webp";
import gerakLambai from "../assets/cuan/gerak/lambai.webp";
import { gerakDikurangi } from "../lib/perayaan";
import { muatPreferensiAplikasi } from "../lib/preferensiAplikasi";
import type { SuasanaCuan } from "../lib/suasanaCuan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

/**
 * Cuan, karakter aplikasi pilihan pemilik (gambar WebP tembus pandang di assets/cuan; lembar geraknya dari
 * video pemilik). Semua gerak ada di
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

interface Gerak {
  src: string;
  /** Jumlah bingkai yang berjajar mendatar, serta ukuran satu bingkai. */
  n: number;
  l: number;
  t: number;
  /** Lama satu putaran, dan lama pose ini tampil sebelum berganti. */
  ms: number;
  tampil?: number;
  /** Tinggi dalam persen, bila skala gambarnya berbeda dari yang lain. */
  tinggi?: number;
  /** bolak: maju lalu mundur; sekali: berhenti di bingkai terakhir. Tanpa cara: berulang dari awal. */
  cara?: "bolak" | "sekali";
}
/** Tinggi acuan: semua pose dari video memakai satu skala, jadi Cuan yang berlutut memang lebih pendek. */
const TINGGI_ACUAN = 420;
const GERAK = {
  tepuk: { src: gerakTepuk, n: 6, l: 252, t: 390, ms: 560 },
  jempol: { src: gerakJempol, n: 3, l: 218, t: 387, ms: 420, cara: "bolak" },
  nabung: { src: gerakNabung, n: 4, l: 248, t: 391, ms: 640, cara: "bolak" },
  koin: { src: gerakKoin, n: 2, l: 242, t: 390, ms: 520, cara: "bolak" },
  tangkap: { src: gerakTangkap, n: 1, l: 268, t: 277, ms: 0, tinggi: 78 },
  semangat: { src: gambarLompat, n: 1, l: 457, t: 560, ms: 0, tinggi: 84 },
  duduk: { src: gambarDuduk, n: 1, l: 488, t: 640, ms: 0, tinggi: 90 },
  kaget: { src: gerakKaget, n: 3, l: 254, t: 398, ms: 420, cara: "bolak" },
  dompet: { src: gerakDompet, n: 7, l: 240, t: 405, ms: 800, cara: "bolak" },
  lemas: { src: gerakLemas, n: 5, l: 248, t: 402, ms: 900, tampil: 2000, cara: "sekali" },
  murung: { src: gerakMurung, n: 1, l: 258, t: 307, ms: 0 },
  bangkit: { src: gerakBangkit, n: 3, l: 272, t: 420, ms: 420, cara: "bolak" },
  siram: { src: gerakSiram, n: 8, l: 338, t: 418, ms: 800 },
  tumbuh: { src: gerakTumbuh, n: 12, l: 338, t: 418, ms: 1800, tampil: 1800, cara: "sekali" },
  lambai: { src: gerakLambai, n: 3, l: 338, t: 418, ms: 600, cara: "bolak" },
} satisfies Record<string, Gerak>;
export type PoseCuan = keyof typeof GERAK;

/** Tepuk tangan dan semangat dulu, lalu lima kegiatan lain. */
const POSE_BAGUS: PoseCuan[] = ["tepuk", "semangat", "nabung", "jempol", "tangkap", "koin", "duduk"];
/** Diakhiri dengan BANGKIT, supaya kabar buruk pun ditutup dengan semangat. */
const POSE_BURUK: PoseCuan[] = ["kaget", "dompet", "lemas", "murung", "bangkit"];

const LAMA_POSE_MS = 3200;

/** Cuan berganti pose sendiri. Dengan Hemat Gerak, hanya bingkai pertama pose pertama yang tampil. */
export const CuanBergerak: React.FC<{ daftar: PoseCuan[]; loncati?: number }> = ({ daftar, loncati = 0 }) => {
  const [ke, setKe] = useState(0);
  const kunci = daftar.join();
  const kini = daftar[ke % daftar.length];
  const lanjut = daftar[(ke + 1) % daftar.length];
  useEffect(() => setKe(0), [kunci]);
  useEffect(() => {
    if (loncati > 0) setKe((n) => n + 1);
  }, [loncati]);
  useEffect(() => {
    if (daftar.length < 2 || gerakDikurangi()) return;
    let batal = false;
    let pewaktu: number | undefined;
    // Gambar pose berikutnya ditunggu dulu, jadi pergantiannya tidak pernah menampilkan kotak kosong.
    const gambar = new Image();
    gambar.src = GERAK[lanjut].src;
    const siap = gambar.decode().catch(() => undefined);
    const ganti = () => {
      if (document.hidden) {
        pewaktu = window.setTimeout(ganti, LAMA_POSE_MS);
        return;
      }
      void siap.then(() => {
        if (!batal) setKe((n) => n + 1);
      });
    };
    pewaktu = window.setTimeout(ganti, (GERAK[kini] as Gerak).tampil ?? LAMA_POSE_MS);
    return () => {
      batal = true;
      window.clearTimeout(pewaktu);
    };
  }, [ke, kunci]);
  const g: Gerak = GERAK[kini];
  const tinggi = g.tinggi ?? (g.t / TINGGI_ACUAN) * 100;
  return (
    <span className="cb" aria-hidden="true">
      <span key={`${kini}-${ke}`} className={`cb-pose cb-pose--${kini}`} style={{ height: `${tinggi}%`, aspectRatio: `${g.l} / ${g.t}` }}>
        <img
          className={`cb-lembar${g.n > 1 ? ` cb-lembar--${g.cara ?? "ulang"}` : ""}`}
          src={g.src}
          width={g.l * g.n}
          height={g.t}
          alt=""
          draggable={false}
          style={
            {
              width: `${g.n * 100}%`,
              "--cb-ms": `${g.ms}ms`,
              "--cb-n": g.n,
              "--cb-akhir": `${(-100 * (g.n - 1)) / g.n}%`,
            } as React.CSSProperties
          }
        />
      </span>
    </span>
  );
};

/** Cuan berlari mengejar koin; delapan bingkai dalam satu lembar gambar (public/cuan/lari.webp, dipakai juga oleh layar pembuka). */
export const CuanLari: React.FC = () => (
  <span className="cl" aria-hidden="true">
    <img className="cl-lembar" src={`${import.meta.env.BASE_URL}cuan/lari.webp`} width={1808} height={283} alt="" draggable={false} />
  </span>
);

/** Bilah loading: Cuan berlari mengejar koin sesuai persennya dan menangkapnya di 100%. Tanpa persen, ia berlari berulang. */
export const BilahCuan: React.FC<{ persen?: number; label: string }> = ({ persen, label }) => {
  const pasti = persen !== undefined;
  const nilai = pasti ? Math.max(0, Math.min(100, Math.round(persen))) : 0;
  return (
    <div
      className={`bilah-cuan${pasti ? "" : " bilah-cuan--terus"}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={pasti ? 0 : undefined}
      aria-valuemax={pasti ? 100 : undefined}
      aria-valuenow={pasti ? nilai : undefined}
    >
      <span className="bilah-cuan__lintas" style={pasti ? { transform: `translateX(${nilai}%)` } : undefined}>
        {pasti && nilai >= 100 ? <CuanBergerak daftar={["tangkap"]} /> : <CuanLari />}
      </span>
      <span className="bilah-cuan__rel">
        <span className="bilah-cuan__isi" style={pasti ? { transform: `scaleX(${nilai / 100})` } : undefined} />
      </span>
    </div>
  );
};

/** Panggung di atas Riwayat: Cuan berganti kegiatan sesuai keadaan uang sambil mengabarkannya. Ketuk untuk kabar berikutnya. */
export const PanggungCuan: React.FC<{ suasana: SuasanaCuan; kalimat: string[] }> = ({ suasana, kalimat }) => {
  const [urutan, setUrutan] = useState(0);
  const isi = kalimat[urutan % kalimat.length];
  // Kabar terpenting selalu tampil lagi saat keadaannya berubah.
  useEffect(() => setUrutan(0), [kalimat[0]]);
  return (
    <button
      type="button"
      className="panggung panggung--kabar no-print"
      data-suasana={suasana}
      data-testid="panggung-cuan"
      onClick={() => {
        mainkanUmpanBalik("ketuk");
        setUrutan((n) => n + 1);
      }}
    >
      <span className="pg-balon" key={isi} aria-live="polite">
        {isi}
      </span>
      <span className="pg-tokoh" aria-hidden="true">
        {suasana === "tidur" ? (
          <>
            <Cuan pose="duduk" />
            <span className="pg-stiker pg-stiker--zzz">
              <span>z</span>
              <span>Z</span>
            </span>
          </>
        ) : (
          <CuanBergerak daftar={suasana === "cemas" ? POSE_BURUK : POSE_BAGUS} loncati={urutan} />
        )}
      </span>
    </button>
  );
};

/** Halaman di bawah menu Saya: Cuan berlari-lari diikuti celengannya, melompat bila diketuk. */
export const HalamanCuan: React.FC = () => {
  const [lompat, mulaiLompat] = useLompat();
  return (
    <button type="button" className={`panggung panggung--halaman no-print${lompat ? " is-lompat" : ""}`} aria-label="Sapa Cuan" onClick={mulaiLompat}>
      <span className="pg-lintasan" aria-hidden="true">
        <span className="pg-pejalan">
          <span className="pg-arah">
            <img className="pg-celengan" src={gambarCelengan} width={215} height={200} alt="" />
            <span className="pg-pelari">
              <CuanLari />
              <Cuan pose="lompat" />
            </span>
          </span>
        </span>
      </span>
    </button>
  );
};

/** Kebun aset: Cuan menyiram pohon koin. Bila sudah ada aset, pohonnya tumbuh dan berbuah koin. */
export const KebunAset: React.FC<{ jumlahAset: number }> = ({ jumlahAset }) => {
  const en = muatPreferensiAplikasi().bahasa === "en";
  const teks =
    jumlahAset === 0
      ? en ? "Plant your first asset!" : "Yuk, tanam aset pertamamu!"
      : en ? `${jumlahAset} ${jumlahAset === 1 ? "asset is" : "assets are"} growing!` : `${jumlahAset} aset sedang tumbuh!`;
  return (
    <div className="panggung panggung--kebun no-print" data-testid="kebun-aset">
      <span className="pg-balon">{teks}</span>
      <span className="pg-penyiram">
        <CuanBergerak daftar={jumlahAset === 0 ? ["siram"] : ["siram", "tumbuh", "lambai"]} />
      </span>
    </div>
  );
};

/** Cuan berlari di atas bilah target tabungan; letaknya mengikuti persen yang sudah terkumpul. */
export const PelariTarget: React.FC<{ persen: number; tercapai: boolean }> = ({ persen, tercapai }) => (
  <div className={`pelari${tercapai ? " is-tercapai" : ""}`} aria-hidden="true">
    <span className="pelari__lintas" style={{ transform: `translateX(${Math.max(0, Math.min(100, persen))}%)` }}>
      {tercapai ? <CuanBergerak daftar={["tangkap"]} /> : <CuanLari />}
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
    <CuanBergerak daftar={["duduk", "koin", "jempol"]} />
  </div>
);
