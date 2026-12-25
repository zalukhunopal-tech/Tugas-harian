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
}
/** Satu langkah: nomor bingkai dan lamanya tampil (milidetik). */
export type Langkah = readonly [bingkai: number, ms: number];

/** Bingkai dari a sampai b (boleh mundur), masing-masing selama ms. */
export function urut(a: number, b: number, ms: number): Langkah[] {
  const arah = b >= a ? 1 : -1;
  return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => [a + i * arah, ms] as const);
}

export const lamaLangkah = (langkah: readonly Langkah[]): number => langkah.reduce((n, [, ms]) => n + ms, 0);

type Gambar = ImageBitmap | HTMLImageElement;
/** Hanya beberapa lembar terakhir yang disimpan dalam keadaan terurai, supaya memori HP tidak penuh. */
const BATAS_LEMBAR = 5;
const lembarSiap = new Map<string, Promise<Gambar>>();

export function muatLembar(src: string): Promise<Gambar> {
  let janji = lembarSiap.get(src);
  if (!janji) {
    const gambar = new Image();
    gambar.src = src;
    janji = gambar.decode().then(() => (typeof createImageBitmap === "function" ? createImageBitmap(gambar).catch(() => gambar) : gambar));
    janji.catch(() => lembarSiap.delete(src));
  }
  // Dipasang ulang di urutan terakhir: yang paling lama tidak dipakai dibuang lebih dulu.
  lembarSiap.delete(src);
  lembarSiap.set(src, janji);
  if (lembarSiap.size > BATAS_LEMBAR) lembarSiap.delete(lembarSiap.keys().next().value as string);
  return janji;
}

/** Melukis satu bingkai; ukuran kanvas mengikuti ukuran bingkainya. */
export function lukisBingkai(kanvas: HTMLCanvasElement, gambar: Gambar, lembar: LembarBingkai, bingkai: number): void {
  if (kanvas.width !== lembar.l || kanvas.height !== lembar.t) {
    kanvas.width = lembar.l;
    kanvas.height = lembar.t;
  }
  const ctx = kanvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, lembar.l, lembar.t);
  const x = (bingkai % lembar.kolom) * lembar.l;
  const y = Math.floor(bingkai / lembar.kolom) * lembar.t;
  ctx.drawImage(gambar, x, y, lembar.l, lembar.t, 0, 0, lembar.l, lembar.t);
}

/** Memutar langkah berurutan. Tanpa `selesai`, putarannya diulang terus. Mengembalikan fungsi untuk menghentikannya. */
export function putarBingkai(kanvas: HTMLCanvasElement, lembar: LembarBingkai, langkah: readonly Langkah[], selesai?: () => void): () => void {
  let berhenti = false;
  let pewaktu: number | undefined;
  void muatLembar(lembar.src).then(
    (gambar) => {
      let i = 0;
      let jatuhTempo = performance.now();
      const maju = () => {
        if (berhenti) return;
        if (i >= langkah.length) {
          if (selesai) return selesai();
          i = 0;
        }
        const [bingkai, ms] = langkah[i++];
        lukisBingkai(kanvas, gambar, lembar, bingkai);
        // Dihitung dari jadwal, bukan dari saat pewaktu terpanggil, supaya iramanya tidak melar.
        const kini = performance.now();
        jatuhTempo = Math.max(jatuhTempo + ms, kini + 8);
        pewaktu = window.setTimeout(maju, jatuhTempo - kini);
      };
      maju();
    },
    // Gambar gagal dimuat: giliran tetap berlanjut ke pose berikutnya.
    () => {
      if (!berhenti && selesai) pewaktu = window.setTimeout(selesai, 1500);
    }
  );
  return () => {
    berhenti = true;
    window.clearTimeout(pewaktu);
  };
}
