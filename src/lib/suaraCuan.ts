/**
 * Suara gerak Cuan. Mengikuti sakelar dan volume Suara yang sudah ada di Pengaturan. Empat suara berupa berkas kecil yang
 * ikut terpasang, sisanya dibuat langsung dengan Web Audio, jadi semuanya berjalan tanpa internet.
 */
import berkasCelengan from "../assets/cuan/suara/celengan.mp3?inline";
import berkasHmm from "../assets/cuan/suara/hmm.mp3?inline";
import berkasJoget from "../assets/cuan/suara/joget.mp3?inline";
import berkasLempar from "../assets/cuan/suara/lempar.mp3?inline";
import { muatPreferensiAplikasi } from "./preferensiAplikasi";
import { ambilAudioContext } from "./umpanBalik";

const BERKAS = { celengan: berkasCelengan, hmm: berkasHmm, joget: berkasJoget, lempar: berkasLempar };

interface Alat {
  ctx: AudioContext;
  tujuan: AudioNode;
  t: number;
}

/** Nada yang meluncur dari f0 ke f1. */
function nada({ ctx, tujuan, t }: Alat, bentuk: OscillatorType, f0: number, f1: number, mulai: number, lama: number, keras: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = bentuk;
  osc.frequency.setValueAtTime(f0, t + mulai);
  osc.frequency.exponentialRampToValueAtTime(f1, t + mulai + lama);
  gain.gain.setValueAtTime(0.0001, t + mulai);
  gain.gain.exponentialRampToValueAtTime(keras, t + mulai + Math.min(0.02, lama / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + mulai + lama);
  osc.connect(gain).connect(tujuan);
  osc.start(t + mulai);
  osc.stop(t + mulai + lama + 0.02);
}

let derauSiap: AudioBuffer | null = null;
/** Desis yang disaring di sekitar f0 lalu bergeser ke f1: tepukan, kertas, air, api. */
function desis({ ctx, tujuan, t }: Alat, f0: number, f1: number, q: number, mulai: number, lama: number, keras: number, naik = 0.004): void {
  if (!derauSiap || derauSiap.sampleRate !== ctx.sampleRate) {
    derauSiap = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const isi = derauSiap.getChannelData(0);
    for (let i = 0; i < isi.length; i++) isi[i] = Math.random() * 2 - 1;
  }
  const sumber = ctx.createBufferSource();
  sumber.buffer = derauSiap;
  sumber.loop = true;
  const saring = ctx.createBiquadFilter();
  saring.type = "bandpass";
  saring.Q.value = q;
  saring.frequency.setValueAtTime(f0, t + mulai);
  saring.frequency.exponentialRampToValueAtTime(f1, t + mulai + lama);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t + mulai);
  gain.gain.exponentialRampToValueAtTime(keras, t + mulai + Math.min(naik, lama / 2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + mulai + lama);
  sumber.connect(saring).connect(gain).connect(tujuan);
  sumber.start(t + mulai, Math.random() * 0.5);
  sumber.stop(t + mulai + lama + 0.02);
}

const RACIKAN = {
  tepuk: (a: Alat) => {
    desis(a, 1500, 1100, 1.1, 0, 0.09, 0.9, 0.002);
    desis(a, 2600, 2000, 2, 0.008, 0.05, 0.5, 0.002);
  },
  lompat: (a: Alat) => nada(a, "triangle", 230, 720, 0, 0.24, 0.35),
  mendarat: (a: Alat) => {
    nada(a, "sine", 150, 60, 0, 0.12, 0.6);
    desis(a, 700, 300, 0.8, 0, 0.06, 0.25);
  },
  langkah: (a: Alat) => {
    nada(a, "sine", 170, 90, 0, 0.06, 0.35);
    desis(a, 1800, 900, 0.9, 0, 0.035, 0.18);
  },
  kilau: (a: Alat) => [1046, 1318, 1568, 2093].forEach((f, i) => nada(a, "sine", f, f, i * 0.07, 0.32, 0.22)),
  oke: (a: Alat) => {
    nada(a, "triangle", 784, 784, 0, 0.14, 0.3);
    nada(a, "triangle", 1175, 1175, 0.1, 0.3, 0.32);
  },
  muncul: (a: Alat) => nada(a, "sine", 320, 860, 0, 0.11, 0.35),
  kaget: (a: Alat) => {
    nada(a, "triangle", 420, 980, 0, 0.13, 0.32);
    nada(a, "triangle", 980, 760, 0.14, 0.2, 0.2);
  },
  gemetar: (a: Alat) => [0, 1, 2, 3, 4].forEach((i) => nada(a, "triangle", i % 2 ? 460 : 520, i % 2 ? 440 : 500, i * 0.075, 0.07, 0.2)),
  kertas: (a: Alat) => [0, 1, 2, 3, 4, 5].forEach((i) => desis(a, 3800 + (i % 3) * 700, 2600, 1.4, i * 0.055, 0.05, 0.22, 0.01)),
  lalat: (a: Alat) => [0, 1, 2].forEach((i) => nada(a, "sawtooth", i % 2 ? 215 : 185, i % 2 ? 180 : 225, i * 0.19, 0.22, 0.07)),
  garuk: (a: Alat) => [0, 1, 2, 3].forEach((i) => desis(a, i % 2 ? 2300 : 3000, i % 2 ? 3000 : 2300, 2.2, i * 0.1, 0.08, 0.24, 0.02)),
  sedih: (a: Alat) => [311, 294, 277, 233].forEach((f, i) => nada(a, "sawtooth", f, i === 3 ? f * 0.86 : f * 0.985, i * 0.27, i === 3 ? 0.7 : 0.25, 0.12)),
  tulis: (a: Alat) => [0, 1, 2, 3, 4].forEach((i) => desis(a, i % 2 ? 4200 : 5200, i % 2 ? 5200 : 4000, 3, i * 0.1, 0.075, 0.38, 0.02)),
  bangkit: (a: Alat) => {
    desis(a, 260, 1500, 0.7, 0, 0.9, 0.55, 0.35);
    [196, 294, 392].forEach((f) => nada(a, "sawtooth", f, f * 1.5, 0.15, 0.75, 0.07));
  },
  air: (a: Alat) => {
    desis(a, 2600, 2100, 0.6, 0, 1.5, 0.1, 0.3);
    [0.1, 0.32, 0.5, 0.78, 0.95, 1.2].forEach((m, i) => nada(a, "sine", 700 + (i % 3) * 190, 1250 + (i % 3) * 160, m, 0.07, 0.1));
  },
  wus: (a: Alat) => desis(a, 500, 1700, 1, 0, 0.26, 0.16, 0.13),
};
export type BunyiCuan = keyof typeof RACIKAN | keyof typeof BERKAS;

const terurai = new Map<string, AudioBuffer>();
async function urai(ctx: AudioContext, nama: keyof typeof BERKAS): Promise<AudioBuffer> {
  const ada = terurai.get(nama);
  if (ada) return ada;
  const biner = atob(BERKAS[nama].slice(BERKAS[nama].indexOf(",") + 1));
  const bait = Uint8Array.from(biner, (c) => c.charCodeAt(0));
  const hasil = await ctx.decodeAudioData(bait.buffer);
  terurai.set(nama, hasil);
  return hasil;
}

/** Lebih pelan daripada bunyi tombol, karena gerak Cuan berlangsung terus di latar. */
const KERAS_CUAN = 0.42;

export function bunyikanCuan(nama: BunyiCuan): void {
  const pref = muatPreferensiAplikasi();
  if (!pref.suaraAktif || document.hidden) return;
  try {
    const ctx = ambilAudioContext();
    // Sebelum layar disentuh, peramban belum mengizinkan suara. Bunyinya dilewati supaya tidak menumpuk lalu berbunyi sekaligus.
    if (!ctx || ctx.state !== "running") return;
    const tujuan = ctx.createGain();
    tujuan.gain.value = Math.max(0.05, Math.min(1, pref.volumeSuara)) * KERAS_CUAN;
    tujuan.connect(ctx.destination);
    if (nama in BERKAS) {
      void urai(ctx, nama as keyof typeof BERKAS)
        .then((isi) => {
          const sumber = ctx.createBufferSource();
          sumber.buffer = isi;
          sumber.connect(tujuan);
          sumber.start();
        })
        .catch(() => undefined);
    } else {
      RACIKAN[nama as keyof typeof RACIKAN]({ ctx, tujuan, t: ctx.currentTime + 0.005 });
    }
  } catch {
    /* suara tidak boleh mengganggu gerak bila perangkat menolaknya */
  }
}

/** Sentuhan pertama membuka izin suara, supaya gerak berikutnya langsung berbunyi. */
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => muatPreferensiAplikasi().suaraAktif && ambilAudioContext(), { once: true, capture: true });
}
