import React, { useEffect, useRef, useState } from "react";
import gambarCelengan from "../assets/cuan/celengan.webp";
import gambarPohon from "../assets/cuan/gerak/pohon.webp";
import gerakTepuk from "../assets/cuan/gerak/tepuk.webp";
import gerakJempol from "../assets/cuan/gerak/jempol.webp";
import gerakLompat from "../assets/cuan/gerak/lompat.webp";
import gerakNabung from "../assets/cuan/gerak/nabung.webp";
import gerakJoget from "../assets/cuan/gerak/joget.webp";
import gerakKoin from "../assets/cuan/gerak/koin.webp";
import gerakTangkap from "../assets/cuan/gerak/tangkap.webp";
import gerakSyok from "../assets/cuan/gerak/syok.webp";
import gerakKaget from "../assets/cuan/gerak/kaget.webp";
import gerakDompet from "../assets/cuan/gerak/dompet.webp";
import gerakGaruk from "../assets/cuan/gerak/garuk.webp";
import gerakCari from "../assets/cuan/gerak/cari.webp";
import gerakLemas from "../assets/cuan/gerak/lemas.webp";
import gerakTulis from "../assets/cuan/gerak/tulis.webp";
import gerakBangkit from "../assets/cuan/gerak/bangkit.webp";
import gerakSiram from "../assets/cuan/gerak/siram.webp";
import gerakIntip from "../assets/cuan/gerak/intip.webp";
import { lamaLangkah, lukisBingkai, muatLembar, putarBingkai, urut, type Bidang, type Langkah, type LembarBingkai, type Pemutaran } from "../lib/bingkaiCuan";
import { gerakDikurangi } from "../lib/perayaan";
import { muatPreferensiAplikasi } from "../lib/preferensiAplikasi";
import type { SuasanaCuan } from "../lib/suasanaCuan";
import { bunyikanCuan, type BunyiCuan } from "../lib/suaraCuan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

/**
 * Cuan, karakter aplikasi pilihan pemilik (lembar bingkai tembus pandang di assets/cuan/gerak). Gerak tubuhnya diputar
 * oleh lib/bingkaiCuan.ts, gerak lainnya ada di styles/kreasi.css. Semuanya berhenti bila Hemat Gerak menyala.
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

interface Gerak extends LembarBingkai {
  /** Satu putaran gerak. */
  langkah: Langkah[];
  /** Banyaknya putaran sebelum berganti pose (bawaan 1). */
  putaran?: number;
  /** Bingkai yang mewakili pose ini saat Hemat Gerak menyala (bawaan 0). */
  diam?: number;
  /** Jarak dari tepi kiri panggung bersama, supaya badannya sejajar dengan pose lain. */
  kiri: number;
  /** Bunyi pada langkah ke sekian. */
  bunyi?: Record<number, BunyiCuan[]>;
  /** Bunyinya cukup pada putaran pertama. */
  bunyiSekali?: boolean;
}
const GERAK = {
  tepuk: { src: gerakTepuk, l: 302, t: 467, kolom: 11, kiri: 67, langkah: urut(0, 10, 45), putaran: 7, diam: 6, bunyi: { 0: ["tepuk"] } },
  jempol: {
    src: gerakJempol, l: 292, t: 464, kolom: 7, kiri: 79, diam: 6,
    langkah: [...urut(0, 1, 90), ...urut(1, 0, 90), ...urut(0, 5, 65), [6, 420], [5, 90], [4, 110], [5, 90], [6, 420], [5, 90], [4, 110], [5, 90], [6, 620]],
    bunyi: { 0: ["tepuk"], 8: ["oke"] },
  },
  lompat: {
    src: gerakLompat, l: 275, t: 513, kolom: 10, kiri: 90, putaran: 4, diam: 6,
    langkah: [[0, 110], ...urut(1, 6, 48), [6, 60], ...urut(7, 9, 48), ...urut(3, 1, 45)],
    bunyi: { 1: ["lompat"], 13: ["mendarat"] },
  },
  nabung: { src: gerakNabung, l: 302, t: 471, kolom: 6, kiri: 73, langkah: [...urut(0, 2, 85), [3, 130], [4, 160], [5, 280], [4, 150], [3, 150]], putaran: 3, diam: 5, bunyi: { 3: ["celengan"] } },
  joget: { src: gerakJoget, l: 344, t: 512, kolom: 11, kiri: 52, langkah: [...urut(0, 11, 55), ...urut(10, 1, 55)], putaran: 3, diam: 5, bunyi: { 0: ["joget"] }, bunyiSekali: true },
  koin: {
    src: gerakKoin, l: 373, t: 483, kolom: 10, kiri: 25, diam: 15,
    // Bingkai 16 sampai 20 menyambung larinya dengan berhenti menghadap depan.
    langkah: [...urut(0, 11, 60), ...urut(16, 20, 50), ...urut(12, 15, 90), [15, 500], [14, 110], [13, 110], [14, 110], [15, 900]],
    bunyi: { 0: ["lempar"], 2: ["langkah"], 6: ["langkah"], 10: ["langkah"], 17: ["celengan"] },
  },
  tangkap: {
    src: gerakTangkap, l: 337, t: 374, kolom: 11, kiri: 60, diam: 12,
    langkah: [...urut(0, 9, 52), ...urut(10, 14, 85), ...urut(13, 10, 85), ...urut(11, 14, 85), [14, 260]],
    bunyi: { 1: ["langkah"], 5: ["langkah"], 10: ["kilau"] },
  },
  syok: {
    src: gerakSyok, l: 302, t: 471, kolom: 11, kiri: 75, putaran: 2, diam: 10,
    langkah: [...urut(0, 10, 75), ...urut(9, 7, 85), ...urut(8, 10, 85), ...urut(9, 7, 85), ...urut(8, 10, 85)],
    bunyi: { 0: ["lempar"], 5: ["gemetar"] },
  },
  kaget: {
    src: gerakKaget, l: 306, t: 478, kolom: 5, kiri: 71, putaran: 2, diam: 4,
    langkah: [[0, 260], ...urut(1, 4, 85), [4, 240], [3, 90], [4, 90], [3, 90], [4, 420], ...urut(3, 1, 70)],
    bunyi: { 0: ["kaget"], 1: ["kertas"] },
  },
  dompet: {
    src: gerakDompet, l: 353, t: 428, kolom: 11, kiri: 47, diam: 8,
    langkah: [...urut(0, 11, 80), ...urut(10, 6, 80), ...urut(7, 11, 80), ...urut(10, 6, 80), ...urut(7, 11, 80)],
    bunyi: { 0: ["kertas"], 5: ["lalat"], 16: ["lalat"] },
  },
  garuk: {
    src: gerakGaruk, l: 212, t: 438, kolom: 7, kiri: 188, diam: 6,
    langkah: [[0, 160], ...urut(1, 6, 80), ...urut(5, 3, 75), ...urut(4, 6, 75), ...urut(5, 3, 75), ...urut(4, 6, 75), [6, 380], ...urut(5, 3, 75), ...urut(4, 6, 75), [6, 420]],
    bunyi: { 0: ["hmm"], 7: ["garuk"], 20: ["garuk"] },
  },
  cari: {
    src: gerakCari, l: 282, t: 399, kolom: 11, kiri: 118, diam: 8,
    langkah: [...urut(0, 10, 95), [10, 260], ...urut(9, 4, 95), ...urut(5, 10, 95), [10, 260]],
    bunyi: { 0: ["kertas"], 4: ["hmm"] },
  },
  lemas: {
    src: gerakLemas, l: 311, t: 483, kolom: 12, kiri: 69, diam: 6,
    // Bingkai 7 sampai 11 menyambung berdiri goyah dengan jatuh berlutut.
    langkah: [[0, 320], ...urut(1, 5, 95), ...urut(7, 11, 50), [6, 1300]],
    bunyi: { 0: ["sedih"], 11: ["mendarat"] },
  },
  tulis: { src: gerakTulis, l: 270, t: 358, kolom: 4, kiri: 89, langkah: [...urut(0, 3, 105), ...urut(2, 1, 105)], putaran: 5, bunyi: { 0: ["tulis"] } },
  bangkit: {
    src: gerakBangkit, l: 354, t: 515, kolom: 10, kiri: 31, putaran: 2, diam: 9,
    langkah: [...urut(0, 9, 80), ...urut(8, 6, 80), ...urut(7, 9, 80), ...urut(8, 6, 80), ...urut(7, 9, 80)],
    bunyi: { 0: ["bangkit"] }, bunyiSekali: true,
  },
  siram: {
    src: gerakSiram, l: 263, t: 432, kolom: 12, kiri: 0, diam: 8,
    langkah: [[0, 180], ...urut(1, 6, 75), ...[1, 2, 3, 4].flatMap(() => [...urut(7, 11, 105), ...urut(10, 8, 105)]), ...urut(6, 1, 80)],
    bunyi: { 6: ["air"], 22: ["air"] },
  },
} satisfies Record<string, Gerak>;
export type PoseCuan = keyof typeof GERAK;

/** Tepuk tangan dan semangat dulu, lalu kegiatan lain. */
const POSE_BAGUS: PoseCuan[] = ["tepuk", "lompat", "nabung", "joget", "jempol", "koin", "tangkap"];
/** Diakhiri dengan mencatat dan BANGKIT, supaya kabar buruk pun ditutup dengan semangat. */
const POSE_BURUK: PoseCuan[] = ["kaget", "syok", "dompet", "garuk", "cari", "lemas", "tulis", "bangkit"];

/** Bidang tempat semua pose dilukis dengan skala dan lantai yang sama; pose hanya berpindah gerak, tidak berpindah ukuran. */
const PANGGUNG = { l: 400, t: 516 };
const tempat = (g: Gerak): Bidang => ({ ...PANGGUNG, x: g.kiri, y: PANGGUNG.t - g.t });

/** Gerakan penghubung antar pose: tujuh bingkai yang mengubah akhir satu pose menjadi awal pose berikutnya. */
const LEMBAR_ANTAR = import.meta.glob<string>("../assets/cuan/antar/*.webp", { eager: true, query: "?url", import: "default" });
const LANGKAH_ANTAR = urut(0, 6, 46);
function antar(dari: PoseCuan, ke: PoseCuan): LembarBingkai | undefined {
  const src = LEMBAR_ANTAR[`../assets/cuan/antar/${dari}-${ke}.webp`];
  return src ? { src, ...PANGGUNG, kolom: 7 } : undefined;
}

/** Pose yang geraknya singkat diulang sampai sekurang-kurangnya selama ini sebelum berganti. */
const LAMA_POSE_MIN_MS = 2600;

const siapkan = (lembar?: LembarBingkai) => lembar && void muatLembar(lembar.src).catch(() => undefined);

/**
 * Cuan bergerak dan berubah dari satu pose ke pose berikutnya tanpa terputus. Dengan `bersuara`, setiap pose berbunyi pada
 * giliran pertamanya dan setelah diketuk, lalu bergerak tanpa suara. Dengan Hemat Gerak, pose pertama tampil sebagai gambar diam.
 */
export const CuanBergerak: React.FC<{ daftar: PoseCuan[]; loncati?: number; bersuara?: boolean }> = ({ daftar, loncati = 0, bersuara = false }) => {
  const kotak = useRef<HTMLSpanElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const kini = useRef<Pemutaran | null>(null);
  const terlihat = useRef(true);
  /** Banyaknya pose yang masih boleh berbunyi. */
  const jatahBunyi = useRef(0);
  const kunci = daftar.join();
  const satu: Gerak | null = daftar.length === 1 ? GERAK[daftar[0]] : null;
  const ukuran = satu ?? PANGGUNG;

  useEffect(() => {
    if (!bersuara || !kotak.current || typeof IntersectionObserver !== "function") return;
    const pengamat = new IntersectionObserver(([e]) => (terlihat.current = e.isIntersecting), { threshold: 0.4 });
    pengamat.observe(kotak.current);
    return () => pengamat.disconnect();
  }, [bersuara]);

  useEffect(() => {
    const k = kanvas.current;
    const wadah = kotak.current;
    if (!k || !wadah) return;
    let batal = false;
    jatahBunyi.current = daftar.length;
    if (gerakDikurangi()) {
      const pose: Gerak = GERAK[daftar[0]];
      wadah.dataset.pose = daftar[0];
      muatLembar(pose.src).then(
        (gambar) => !batal && lukisBingkai(k, gambar, pose, pose.diam ?? 0, satu ? undefined : tempat(pose)),
        () => undefined
      );
      return () => {
        batal = true;
      };
    }
    const bunyikan = (nama: BunyiCuan) => {
      if (bersuara && terlihat.current && jatahBunyi.current > 0) bunyikanCuan(nama);
    };
    const mainkan = (ke: number, masuk: boolean) => {
      if (batal) return;
      const nama = daftar[ke % daftar.length];
      const berikut = daftar[(ke + 1) % daftar.length];
      const pose: Gerak = GERAK[nama];
      const sambungan = antar(nama, berikut);
      if (!satu) {
        siapkan(sambungan);
        siapkan(GERAK[berikut]);
      }
      wadah.dataset.pose = nama;
      if (masuk)
        wadah.animate?.([{ opacity: 0, transform: "translateY(6px) scale(0.94)" }, { opacity: 1, transform: "none" }], {
          duration: 240,
          easing: "cubic-bezier(0.22, 1.3, 0.36, 1)",
        });
      kini.current = putarBingkai(k, pose, pose.langkah, {
        bidang: satu ? undefined : tempat(pose),
        putaran: satu ? undefined : Math.max(pose.putaran ?? 1, Math.ceil(LAMA_POSE_MIN_MS / lamaLangkah(pose.langkah))),
        padaLangkah: (i, putaran) => {
          if (putaran === 0 || !pose.bunyiSekali) pose.bunyi?.[i]?.forEach(bunyikan);
          // Pose tunggal yang diulang terus cukup berbunyi pada dua putaran pertama.
          if (satu && putaran === 1 && i === pose.langkah.length - 1) jatahBunyi.current = 0;
        },
        selesai: () => {
          jatahBunyi.current -= 1;
          if (!sambungan) return mainkan(ke + 1, true);
          bunyikan("wus");
          wadah.dataset.pose = `${nama}-${berikut}`;
          kini.current = putarBingkai(k, sambungan, LANGKAH_ANTAR, { putaran: 1, selesai: () => mainkan(ke + 1, false) });
        },
      });
    };
    mainkan(0, false);
    return () => {
      batal = true;
      kini.current?.henti();
    };
  }, [kunci, bersuara]);

  // Diketuk: pose yang sedang berjalan dituntaskan cepat, lalu berubah ke pose berikutnya.
  useEffect(() => {
    if (loncati < 1) return;
    jatahBunyi.current = daftar.length;
    kini.current?.tuntaskan();
  }, [loncati]);

  return (
    <span className="cb" aria-hidden="true">
      <span ref={kotak} className="cb-pose" style={{ height: `${(ukuran.t / PANGGUNG.t) * 100}%`, aspectRatio: `${ukuran.l} / ${ukuran.t}` }}>
        <canvas ref={kanvas} className="cb-kanvas" width={ukuran.l} height={ukuran.t} />
      </span>
    </span>
  );
};

/** Cuan mengintip dari tepi kiri layar: masuk, melambai, memberi tanda oke, lalu kembali bersembunyi. */
const INTIP: LembarBingkai = { src: gerakIntip, l: 205, t: 387, kolom: 19 };
const MASUK_INTIP = urut(0, 6, 55);
const LAMBAI = [...urut(7, 16, 60), ...urut(15, 8, 60)];
const OKE: Langkah[] = [[17, 80], [18, 80], [19, 200], [20, 150], [19, 650], [20, 150], [19, 700], [18, 80], [17, 80]];
const PERGI_INTIP = urut(6, 0, 50);
const ADEGAN_INTIP = {
  sapa: [...MASUK_INTIP, ...LAMBAI, ...LAMBAI, ...PERGI_INTIP],
  oke: [...MASUK_INTIP, ...urut(7, 13, 45), ...OKE, ...PERGI_INTIP],
} satisfies Record<string, Langkah[]>;
export type AdeganIntip = keyof typeof ADEGAN_INTIP;

export const CuanMengintip: React.FC<{ adegan: AdeganIntip; onSelesai: () => void }> = ({ adegan, onSelesai }) => {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const selesai = useRef(onSelesai);
  selesai.current = onSelesai;
  useEffect(() => {
    if (!kanvas.current) return;
    const saatOke = MASUK_INTIP.length + 9;
    const pemutaran = putarBingkai(kanvas.current, INTIP, ADEGAN_INTIP[adegan], {
      putaran: 1,
      padaLangkah: (i) => {
        if (i === 1) bunyikanCuan("muncul");
        if (adegan === "oke" && i === saatOke) bunyikanCuan("oke");
      },
      selesai: () => selesai.current(),
    });
    return pemutaran.henti;
  }, [adegan]);
  return <canvas ref={kanvas} className="cb-kanvas" width={INTIP.l} height={INTIP.t} />;
};

/** Ketukan: Cuan melompat gembira sekali. */
function useLompat(): [boolean, () => void] {
  const [lompat, setLompat] = useState(false);
  const pewaktu = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!gerakDikurangi()) void muatLembar(GERAK.lompat.src).catch(() => undefined);
    return () => window.clearTimeout(pewaktu.current);
  }, []);
  const mulai = () => {
    mainkanUmpanBalik("ketuk");
    if (gerakDikurangi()) return;
    window.clearTimeout(pewaktu.current);
    setLompat(true);
    pewaktu.current = window.setTimeout(() => setLompat(false), lamaLangkah(GERAK.lompat.langkah) * 2);
  };
  return [lompat, mulai];
}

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
            <CuanBergerak daftar={["tulis"]} bersuara />
            <span className="pg-stiker pg-stiker--zzz">
              <span>z</span>
              <span>Z</span>
            </span>
          </>
        ) : (
          <CuanBergerak daftar={suasana === "cemas" ? POSE_BURUK : POSE_BAGUS} loncati={urutan} bersuara />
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
              {lompat ? <CuanBergerak daftar={["lompat"]} bersuara /> : <CuanLari />}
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
          <img src={gambarPohon} width={476} height={584} alt="" draggable={false} />
        </span>
        <span className="kb-cuan">
          <CuanBergerak daftar={["siram"]} bersuara />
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
    <CuanBergerak daftar={["joget", "jempol", "koin"]} />
  </div>
);
