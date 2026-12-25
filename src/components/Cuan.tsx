import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import gerakBangkit from "../assets/cuan/gerak/bangkit.webp";
import gerakSiram from "../assets/cuan/gerak/siram.webp";
import gerakPohon from "../assets/cuan/gerak/pohon.webp";
import gerakJoget from "../assets/cuan/gerak/joget.webp";
import gerakKepal from "../assets/cuan/gerak/kepal.webp";
import gerakGaruk from "../assets/cuan/gerak/garuk.webp";
import gerakCari from "../assets/cuan/gerak/cari.webp";
import gerakPeluk from "../assets/cuan/gerak/peluk.webp";
import gerakTulis from "../assets/cuan/gerak/tulis.webp";
import { PelukisCuan, RUANG_GERAK, type GerakGambar } from "../lib/gerakCuan";
import { gerakDikurangi } from "../lib/perayaan";
import { muatPreferensiAplikasi } from "../lib/preferensiAplikasi";
import type { SuasanaCuan } from "../lib/suasanaCuan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

/**
 * Cuan, karakter aplikasi pilihan pemilik (gambar WebP tembus pandang di assets/cuan). Gerak tubuhnya dilukis oleh
 * lib/gerakCuan.ts, gerak lainnya ada di styles/kreasi.css. Semuanya berhenti bila Hemat Gerak menyala.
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

interface Gerak extends GerakGambar {
  src: string;
  /** Tinggi dalam persen kotak pembungkusnya. */
  tinggi: number;
}
/** Letak sendi diukur dari gambar masing-masing pose (piksel). */
const GERAK = {
  tepuk: { src: gerakTepuk, l: 338, t: 525, n: 6, msBingkai: 42, tinggi: 92, napas: 0.012, lama: 0.84, sendi: [{ di: [160, 150], ke: [160, 30], r: 90, putar: 2.5, t: 0.84 }] },
  semangat: {
    src: gambarLompat, l: 457, t: 560, tinggi: 82, lompat: 26, lama: 1.5,
    sendi: [
      { di: [130, 220], ke: [80, 50], r: 85, putar: 8, t: 0.75 },
      { di: [290, 240], ke: [410, 120], r: 80, putar: -9, t: 0.75 },
      { di: [160, 390], ke: [80, 440], r: 65, putar: 10, t: 0.75 },
      { di: [260, 430], ke: [265, 520], r: 60, putar: -9, t: 0.75 },
    ],
  },
  nabung: {
    src: gerakNabung, l: 328, t: 534, tinggi: 93, napas: 0.012,
    sendi: [
      { di: [140, 150], ke: [145, 30], r: 85, putar: 3, t: 1.6 },
      { di: [88, 168], r: 34, dy: 11, t: 0.8 },
      { di: [110, 245], r: 70, dy: 3, t: 0.8, f: 0.7 },
      { di: [205, 230], ke: [285, 140], r: 70, putar: 5, t: 1.2 },
    ],
  },
  jempol: {
    src: gerakJempol, l: 294, t: 526, tinggi: 92, napas: 0.014, lama: 1.2,
    sendi: [
      { di: [175, 150], ke: [185, 30], r: 88, putar: 4, t: 1.2 },
      { di: [108, 190], r: 62, dy: 8, t: 0.6 },
      { di: [212, 205], r: 62, dy: 8, t: 0.6, f: 0.5 },
    ],
  },
  tangkap: {
    src: gerakTangkap, l: 366, t: 370, tinggi: 78, lompat: 14, lama: 1.2,
    sendi: [
      { di: [215, 135], ke: [310, 40], r: 70, putar: 7, t: 0.6 },
      { di: [115, 120], ke: [65, 200], r: 50, putar: -9, t: 0.6 },
      { di: [130, 235], ke: [30, 285], r: 60, putar: 9, t: 0.6 },
    ],
  },
  koin: {
    src: gerakKoin, l: 332, t: 532, tinggi: 93, napas: 0.012,
    sendi: [
      { di: [140, 150], ke: [145, 30], r: 85, putar: 3.5, t: 1.6 },
      { di: [205, 230], ke: [285, 140], r: 70, putar: 6, t: 1.1 },
      { di: [105, 255], r: 80, putar: 5, dy: 3, t: 1.1 },
    ],
  },
  duduk: {
    src: gambarDuduk, l: 488, t: 640, tinggi: 90,
    sendi: [
      { di: [230, 170], ke: [250, 30], r: 95, putar: 3.5, t: 1.8 },
      { di: [275, 220], r: 48, dx: 7, dy: -4, t: 0.5 },
      { di: [370, 370], ke: [430, 455], r: 75, putar: 8, t: 0.9 },
    ],
  },
  joget: {
    src: gerakJoget, l: 462, t: 604, tinggi: 90, ayun: 16, lompat: 14, lama: 1.1,
    sendi: [
      { di: [150, 210], ke: [40, 145], r: 60, putar: 14, t: 0.55 },
      { di: [250, 235], ke: [420, 200], r: 75, putar: 12, t: 0.55 },
      { di: [200, 190], ke: [225, 40], r: 100, putar: 6, t: 1.1 },
      { di: [190, 350], ke: [140, 470], r: 80, putar: 9, t: 0.55 },
    ],
  },
  kepal: {
    src: gerakKepal, l: 368, t: 626, tinggi: 95, napas: 0.02, lama: 0.8,
    sendi: [
      { di: [110, 280], ke: [95, 45], r: 65, putar: 5, dy: 14, t: 0.8 },
      { di: [205, 240], ke: [225, 90], r: 95, putar: 4, t: 1.6 },
      { di: [305, 310], r: 60, dy: -9, t: 0.8 },
    ],
  },
  kaget: {
    src: gerakKaget, l: 348, t: 544, tinggi: 95, gemetar: 1.3, napas: 0.012, lama: 1.2,
    sendi: [
      { di: [150, 150], ke: [150, 30], r: 90, putar: 3, t: 0.6 },
      { di: [230, 250], ke: [305, 140], r: 70, putar: 6, t: 0.5 },
      { di: [185, 220], ke: [170, 380], r: 55, putar: 5, t: 1.3 },
    ],
  },
  dompet: {
    src: gerakDompet, l: 330, t: 546, tinggi: 95, napas: 0.014,
    sendi: [
      { di: [155, 150], ke: [155, 30], r: 88, putar: 5, t: 1.5 },
      { di: [240, 235], r: 75, dy: 5, putar: 3, t: 1 },
      { di: [278, 155], r: 48, dx: 9, dy: -8, t: 0.7 },
      { di: [240, 380], ke: [255, 480], r: 50, putar: -3, t: 1.8 },
    ],
  },
  garuk: {
    src: gerakGaruk, l: 356, t: 620, tinggi: 95, napas: 0.012,
    sendi: [
      { di: [190, 200], ke: [190, 40], r: 95, putar: 4, t: 2.2 },
      { di: [98, 85], r: 58, dx: 5, dy: 8, t: 0.32 },
    ],
  },
  cari: {
    src: gerakCari, l: 402, t: 614, tinggi: 93, ayun: 9, lama: 2.8,
    sendi: [
      { di: [185, 230], ke: [215, 40], r: 100, putar: 3, t: 2.8 },
      { di: [150, 300], ke: [300, 180], r: 62, putar: 5, dx: 5, t: 1.4 },
      { di: [265, 290], ke: [340, 310], r: 85, putar: -5, t: 1.4 },
    ],
  },
  lemas: {
    src: gerakLemas, l: 354, t: 420, tinggi: 73, napas: 0.025,
    sendi: [{ di: [160, 150], ke: [135, 20], r: 105, putar: 4.5, t: 2.4 }],
  },
  peluk: {
    src: gerakPeluk, l: 362, t: 510, tinggi: 79, napas: 0.03, ayun: 8, lama: 3,
    sendi: [{ di: [180, 220], ke: [185, 40], r: 115, putar: 3.5, t: 3 }],
  },
  tulis: {
    src: gerakTulis, l: 294, t: 620, tinggi: 95, napas: 0.012,
    sendi: [
      { di: [145, 190], ke: [150, 40], r: 92, putar: 3, t: 2 },
      { di: [145, 255], r: 50, dx: 6, dy: 4, t: 0.38 },
    ],
  },
  bangkit: {
    src: gerakBangkit, l: 388, t: 598, tinggi: 98, api: [195, 360, 105, 190],
    sendi: [
      { di: [165, 240], ke: [150, 110], r: 80, putar: 3, t: 1.2 },
      { di: [175, 510], r: 190, dy: 5, putar: 2, t: 0.6 },
      { di: [285, 65], r: 65, putar: 9, t: 0.6 },
    ],
  },
  siram: {
    src: gerakSiram, l: 372, t: 606, tinggi: 100, napas: 0.012,
    sendi: [
      { di: [215, 290], ke: [30, 265], r: 130, dasar: -17, putar: 2.5, t: 1.6 },
      { di: [245, 190], ke: [255, 40], r: 95, putar: 3.5, t: 1.6 },
    ],
  },
  pohon: {
    src: gerakPohon, l: 476, t: 584, tinggi: 100, napas: 0.01, ayun: 9, lama: 3,
    sendi: [
      { di: [235, 215], r: 85, putar: 6, t: 2 },
      { di: [135, 130], r: 60, putar: 8, t: 1.7, f: 0.3 },
      { di: [365, 168], r: 60, putar: 8, t: 1.9, f: 0.6 },
      { di: [375, 305], r: 60, putar: 8, t: 1.6, f: 0.1 },
      { di: [88, 260], r: 60, putar: 8, t: 1.8, f: 0.8 },
    ],
  },
} satisfies Record<string, Gerak>;
export type PoseCuan = keyof typeof GERAK;

/** Tepuk tangan dan semangat dulu, lalu kegiatan lain. */
const POSE_BAGUS: PoseCuan[] = ["tepuk", "kepal", "nabung", "joget", "jempol", "semangat", "koin", "tangkap", "duduk"];
/** Diakhiri dengan mencatat dan BANGKIT, supaya kabar buruk pun ditutup dengan semangat. */
const POSE_BURUK: PoseCuan[] = ["kaget", "dompet", "garuk", "cari", "lemas", "peluk", "tulis", "bangkit"];

const LAMA_POSE_MS = 3600;

const gambarPose = new Map<string, HTMLImageElement>();
function muatGambar(src: string): HTMLImageElement {
  let gambar = gambarPose.get(src);
  if (!gambar) {
    gambar = new Image();
    gambar.src = src;
    gambarPose.set(src, gambar);
  }
  return gambar;
}

/** Cuan bergerak dan berganti pose sendiri. Dengan Hemat Gerak, atau tanpa WebGL, pose pertama tampil sebagai gambar diam. */
export const CuanBergerak: React.FC<{ daftar: PoseCuan[]; loncati?: number }> = ({ daftar, loncati = 0 }) => {
  const [ke, setKe] = useState(0);
  const [hidup, setHidup] = useState(false);
  const kotak = useRef<HTMLSpanElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const pelukis = useRef<PelukisCuan | null>(null);
  const kunci = daftar.join();
  const kini = daftar[ke % daftar.length];
  const lanjut = daftar[(ke + 1) % daftar.length];
  const g: Gerak = GERAK[kini];

  useEffect(() => setKe(0), [kunci]);
  useEffect(() => {
    if (loncati > 0) setKe((n) => n + 1);
  }, [loncati]);

  useLayoutEffect(() => {
    if (gerakDikurangi() || !kanvas.current) return;
    const p = new PelukisCuan(kanvas.current, () => setHidup(false));
    pelukis.current = p;
    return () => {
      pelukis.current = null;
      p.hapus();
    };
  }, []);
  // Sebelum layar digambar, supaya pose lama tidak sempat tampil dalam kotak pose baru.
  useLayoutEffect(() => {
    if (!pelukis.current) return;
    let batal = false;
    const gambar = muatGambar(g.src);
    const pasang = () => {
      if (!batal) setHidup(pelukis.current?.pasang(gambar, g) ?? false);
    };
    if (gambar.complete && gambar.naturalWidth > 0) pasang();
    else {
      setHidup(false);
      gambar.decode().then(pasang, () => undefined);
    }
    if (ke > 0)
      kotak.current?.animate?.([{ opacity: 0, transform: "translateY(5px) scale(0.93)" }, { opacity: 1, transform: "none" }], {
        duration: 260,
        easing: "cubic-bezier(0.22, 1.3, 0.36, 1)",
      });
    return () => {
      batal = true;
    };
  }, [kini, ke]);

  useEffect(() => {
    if (daftar.length < 2 || gerakDikurangi()) return;
    let batal = false;
    let pewaktu: number | undefined;
    // Gambar pose berikutnya ditunggu dulu, jadi pergantiannya tidak pernah menampilkan kotak kosong.
    const siap = muatGambar(GERAK[lanjut].src).decode().catch(() => undefined);
    const ganti = () => {
      if (document.hidden) {
        pewaktu = window.setTimeout(ganti, LAMA_POSE_MS);
        return;
      }
      void siap.then(() => {
        if (!batal) setKe((n) => n + 1);
      });
    };
    pewaktu = window.setTimeout(ganti, LAMA_POSE_MS);
    return () => {
      batal = true;
      window.clearTimeout(pewaktu);
    };
  }, [ke, kunci]);

  const n = g.n ?? 1;
  return (
    <span className="cb" aria-hidden="true">
      <span
        ref={kotak}
        className={`cb-pose${hidup ? " is-hidup" : ""}`}
        data-pose={kini}
        style={{ height: `${g.tinggi}%`, aspectRatio: `${g.l} / ${g.t}` }}
      >
        <span className="cb-diam">
          <img src={g.src} width={g.l * n} height={g.t} alt="" draggable={false} style={{ width: `${n * 100}%` }} />
        </span>
        <canvas
          ref={kanvas}
          className="cb-kanvas"
          style={{ inset: `${-RUANG_GERAK * 100}% ${(-RUANG_GERAK * 100 * g.t) / g.l}%`, width: `${100 + (RUANG_GERAK * 200 * g.t) / g.l}%`, height: `${100 + RUANG_GERAK * 200}%` }}
        />
      </span>
    </span>
  );
};

/** Cuan berlari mengejar koin; lima belas bingkai dalam satu lembar gambar (public/cuan/lari.webp, dipakai juga oleh layar pembuka). */
export const CuanLari: React.FC = () => (
  <span className="cl" aria-hidden="true">
    <img className="cl-lembar" src={`${import.meta.env.BASE_URL}cuan/lari.webp`} width={4620} height={380} alt="" draggable={false} />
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

/** Kata-kata Cuan. Angka rupiah dan persen diberi stabilo supaya langsung terbaca. */
const Balon: React.FC<{ teks: string }> = ({ teks }) => (
  <span className="pg-balon">
    {teks.split(/((?:-?Rp\s?[\d.,]*\d|\d+(?:[.,]\d+)?%)[.,!?]?)/).map((bagian, i) => (i % 2 ? <mark key={i}>{bagian}</mark> : bagian))}
    <svg className="pg-balon__ekor" width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
      <path d="M0 2C8 3 15 7 22 16C14 17 6 16 0 13" fill="#FFFFFF" stroke={TINTA} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  </span>
);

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
      <span className="pg-ucapan" key={isi} aria-live="polite">
        <Balon teks={isi} />
      </span>
      <span className="pg-tokoh" aria-hidden="true">
        {suasana === "tidur" ? (
          <>
            <CuanBergerak daftar={["duduk"]} />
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
              <img className="cn" src={gambarLompat} width={457} height={560} alt="" />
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
    <div className={`panggung panggung--kebun no-print${jumlahAset === 0 ? " is-bibit" : ""}`} data-testid="kebun-aset">
      <span className="pg-ucapan">
        <Balon teks={teks} />
      </span>
      <span className="kb" aria-hidden="true">
        <span className="kb-genangan" />
        <span className="kb-pohon">
          <CuanBergerak daftar={["pohon"]} />
        </span>
        <span className="kb-cuan">
          <CuanBergerak daftar={["siram"]} />
        </span>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="kb-tetes" style={{ animationDelay: `${i * -0.15}s` }}>
            <svg width="9" height="13" viewBox="0 0 9 13" style={{ animationDelay: `${i * -0.15}s` }}>
              <path d="M4.5 1C6 4 8 6 8 8.5A3.5 3.5 0 0 1 1 8.5C1 6 3 4 4.5 1Z" fill="#4CC9F0" stroke={TINTA} strokeWidth="1.5" />
            </svg>
          </span>
        ))}
        {[0, 1, 2].map((i) => (
          <svg key={i} className={`kb-kilau kb-kilau--${i}`} width="18" height="18" viewBox="0 0 18 18">
            <path d="M9 1L11 7L17 9L11 11L9 17L7 11L1 9L7 7Z" fill="#FFF3C4" stroke={TINTA} strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        ))}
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
