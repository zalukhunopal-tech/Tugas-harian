/**
 * Pemutar gerak Cuan. Setiap pose adalah selembar gambar berisi bingkai-bingkai utuh yang diputar berurutan seperti film,
 * jadi tangan, kaki, dan wajahnya benar-benar berpindah; tidak ada gambar yang dilenturkan.
 */
export interface LembarBingkai {
  src: string;
  /** Ukuran satu bingkai (piksel) dan banyaknya bingkai per baris lembar. */
  l: number;
  t: number;
  kolom: number;
  /** Lembar hiasan seukuran `src` yang ditempel di atasnya. */
  hiasan?: string;
}
/** Satu langkah: nomor bingkai dan lamanya tampil (milidetik). */
export type Langkah = readonly [bingkai: number, ms: number];

/** Bingkai dari a sampai b (boleh mundur), masing-masing selama ms. */
export function urut(a: number, b: number, ms: number): Langkah[] {
  const arah = b >= a ? 1 : -1;
  return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => [a + i * arah, ms] as const);
}

export const lamaLangkah = (langkah: readonly Langkah[]): number => langkah.reduce((n, [, ms]) => n + ms, 0);

type Gambar = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
/** Hanya beberapa lembar terakhir yang disimpan dalam keadaan terurai, supaya memori HP tidak penuh. */
const BATAS_LEMBAR = 6;
const lembarSiap = new Map<string, Promise<Gambar>>();

async function uraikan(src: string): Promise<HTMLImageElement> {
  const gambar = new Image();
  gambar.src = src;
  await gambar.decode();
  return gambar;
}

async function susunLembar(src: string, hiasan?: string): Promise<Gambar> {
  // Hiasan yang gagal dimuat tidak menghentikan gerak; Cuan tampil seperti biasa.
  const [gambar, atas] = await Promise.all([uraikan(src), hiasan ? uraikan(hiasan).catch(() => null) : null]);
  if (atas) {
    const kanvas = document.createElement("canvas");
    kanvas.width = gambar.naturalWidth;
    kanvas.height = gambar.naturalHeight;
    const ctx = kanvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(gambar, 0, 0);
      ctx.drawImage(atas, 0, 0);
      return kanvas;
    }
  }
  return typeof createImageBitmap === "function" ? createImageBitmap(gambar).catch(() => gambar) : gambar;
}

export function muatLembar({ src, hiasan }: Pick<LembarBingkai, "src" | "hiasan">): Promise<Gambar> {
  const kunci = `${src} ${hiasan ?? ""}`;
  let janji = lembarSiap.get(kunci);
  if (!janji) {
    janji = susunLembar(src, hiasan);
    janji.catch(() => lembarSiap.delete(kunci));
  }
  // Dipasang ulang di urutan terakhir: yang paling lama tidak dipakai dibuang lebih dulu.
  lembarSiap.delete(kunci);
  lembarSiap.set(kunci, janji);
  if (lembarSiap.size > BATAS_LEMBAR) lembarSiap.delete(lembarSiap.keys().next().value as string);
  return janji;
}

/** Bidang lukis bersama: beberapa lembar yang ukurannya berbeda dilukis di tempatnya masing-masing. */
export interface Bidang {
  l: number;
  t: number;
  x: number;
  y: number;
}

/** Melukis satu bingkai. Tanpa bidang, ukuran kanvas mengikuti ukuran bingkainya. */
export function lukisBingkai(kanvas: HTMLCanvasElement, gambar: Gambar, lembar: LembarBingkai, bingkai: number, bidang?: Bidang): void {
  const { l, t, x, y } = bidang ?? { l: lembar.l, t: lembar.t, x: 0, y: 0 };
  if (kanvas.width !== l || kanvas.height !== t) {
    kanvas.width = l;
    kanvas.height = t;
  }
  const ctx = kanvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, l, t);
  const sx = (bingkai % lembar.kolom) * lembar.l;
  const sy = Math.floor(bingkai / lembar.kolom) * lembar.t;
  ctx.drawImage(gambar, sx, sy, lembar.l, lembar.t, x, y, lembar.l, lembar.t);
}

export interface OpsiPutar {
  bidang?: Bidang;
  /** Banyaknya putaran; tanpa ini gerak diulang terus. */
  putaran?: number;
  /** Dipanggil setiap satu langkah dilukis. */
  padaLangkah?: (ke: number, putaran: number) => void;
  selesai?: () => void;
}
export interface Pemutaran {
  henti: () => void;
  /** Menyelesaikan putaran yang sedang berjalan dengan cepat, lalu selesai. Geraknya tetap bersambung, tidak terpotong. */
  tuntaskan: () => void;
}

/** Memutar langkah berurutan pada kanvas. */
export function putarBingkai(kanvas: HTMLCanvasElement, lembar: LembarBingkai, langkah: readonly Langkah[], opsi: OpsiPutar = {}): Pemutaran {
  let berhenti = false;
  let pewaktu: number | undefined;
  let batas = opsi.putaran ?? Infinity;
  let cepat = 1;
  let i = 0;
  let putaran = 0;
  void muatLembar(lembar).then(
    (gambar) => {
      let jatuhTempo = performance.now();
      const maju = () => {
        if (berhenti) return;
        if (i >= langkah.length) {
          i = 0;
          putaran += 1;
          if (putaran >= batas) return opsi.selesai?.();
        }
        const [bingkai, ms] = langkah[i];
        lukisBingkai(kanvas, gambar, lembar, bingkai, opsi.bidang);
        opsi.padaLangkah?.(i, putaran);
        i += 1;
        // Dihitung dari jadwal, bukan dari saat pewaktu terpanggil, supaya iramanya tidak melar.
        const kini = performance.now();
        jatuhTempo = Math.max(jatuhTempo + ms / cepat, kini + 8);
        pewaktu = window.setTimeout(maju, jatuhTempo - kini);
      };
      maju();
    },
    // Gambar gagal dimuat: giliran tetap berlanjut ke pose berikutnya.
    () => {
      if (!berhenti && opsi.selesai) pewaktu = window.setTimeout(opsi.selesai, 1500);
    }
  );
  return {
    henti: () => {
      berhenti = true;
      window.clearTimeout(pewaktu);
    },
    tuntaskan: () => {
      batas = Math.min(batas, putaran + 1);
      cepat = 2.4;
    },
  };
}
