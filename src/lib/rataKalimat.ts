import { berupaKalimat, sisipkanHubungLunak } from "./pemenggalanKata";

/**
 * Semua teks kalimat di aplikasi dibuat rata kiri-kanan dengan jarak antarkata yang wajar (permintaan pemilik, Des 2026).
 *
 * Dipasang sekali di main.tsx dan bekerja untuk teks yang muncul kemudian, jadi tampilan baru tidak perlu kelas khusus:
 * 1. Kotak teks yang isinya kalimat diberi atribut `data-rata` (gayanya di style.css).
 * 2. Katanya diberi titik penggal suku kata, supaya sisa ruang di tiap baris kecil.
 * 3. Jarak antarkata diukur; bila masih terlalu lebar, dicoba kerapatan huruf yang sedikit berbeda. Kolom yang tetap
 *    terlalu sempit untuk rata kiri-kanan kembali ke rata biasa.
 *
 * Tombol, judul, isian, teks yang ditandai `data-tanpa-rata`, dan sel tabel, dan dokumen cetak/SPJ (punya tata letak sendiri) dilewati.
 */
const DILEWATI =
  "button, a, strong, dt, td, h1, h2, h3, h4, h5, h6, input, textarea, select, option, summary, th, pre, code, script, style, svg, nav, " +
  "[contenteditable], [role=button], [role=option], [role=tab], [data-tanpa-rata], .dsc-kertas, .dlk-lembar";

/** Spasi terlebar yang masih enak dibaca, dalam em (spasi normal sekitar 0,25em). */
const BATAS_SPASI_EM = 0.62;
/** Kerapatan huruf yang dicoba berurutan; bedanya terlalu kecil untuk terlihat. */
const KERAPATAN = ["", "-0.008em", "0.008em", "-0.016em", "0.016em"];

const lebarTerakhir = new WeakMap<Element, number>();

function kotakTeks(simpul: Text): HTMLElement | null {
  let el = simpul.parentElement;
  while (el && getComputedStyle(el).display.startsWith("inline") && !getComputedStyle(el).display.includes("-")) {
    el = el.parentElement;
  }
  return el;
}

function simpulTeks(el: Element): Text[] {
  const hasil: Text[] = [];
  const jalan = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (jalan.nextNode()) hasil.push(jalan.currentNode as Text);
  return hasil;
}

/** Spasi terlebar di dalam kotak, dalam em. */
function spasiTerlebar(el: HTMLElement): number {
  const ukuran = parseFloat(getComputedStyle(el).fontSize) || 14;
  const rentang = document.createRange();
  let maks = 0;
  for (const s of simpulTeks(el)) {
    for (const m of s.data.matchAll(/\S(\s+)(?=\S)/g)) {
      const awal = (m.index ?? 0) + 1;
      rentang.setStart(s, awal);
      rentang.setEnd(s, awal + m[1].length);
      for (const r of rentang.getClientRects()) maks = Math.max(maks, r.width);
    }
  }
  return maks / ukuran;
}

function ratakan(el: HTMLElement): void {
  el.style.letterSpacing = "";
  el.dataset.rata = el.dataset.rataTengah ? "tengah" : "penuh";
  let terbaik = { kerapatan: "", spasi: Infinity };
  for (const kerapatan of KERAPATAN) {
    el.style.letterSpacing = kerapatan;
    const spasi = spasiTerlebar(el);
    if (spasi < terbaik.spasi) terbaik = { kerapatan, spasi };
    if (spasi <= BATAS_SPASI_EM) break;
  }
  el.style.letterSpacing = terbaik.kerapatan;
  if (import.meta.env.DEV) el.dataset.spasi = terbaik.spasi.toFixed(2);
  if (terbaik.spasi > BATAS_SPASI_EM) {
    el.style.letterSpacing = "";
    el.dataset.rata = "biasa";
  }
}

let pengamatUkuran: ResizeObserver | null = null;

function olahSimpul(simpul: Text): void {
  const teks = simpul.data;
  if (!teks.trim() || !simpul.isConnected || simpul.parentElement?.closest(DILEWATI)) return;
  const el = kotakTeks(simpul);
  if (!el || el.closest(DILEWATI) || !berupaKalimat(el.textContent ?? "")) return;
  // Kotak yang berisi susunan lain (kartu, baris ikon + tombol) bukan satu kalimat; anak-anaknya diperiksa sendiri.
  const anak = [...el.children];
  if (anak.some((a) => a.matches("ul, ol, div, p, section, table, label"))) return;
  if (anak.some((a) => a.matches("button, input")) && /flex|grid/.test(getComputedStyle(el).display)) return;
  if (!el.dataset.rata) {
    const gaya = getComputedStyle(el);
    // Label kapital dan teks tebal adalah judul kecil, bukan kalimat.
    if (gaya.textTransform === "uppercase" || Number(gaya.fontWeight) >= 700) return;
    const rata = gaya.textAlign;
    if (rata === "center") el.dataset.rataTengah = "ya";
    if (rata === "right" || rata === "end") return;
  }
  const baru = sisipkanHubungLunak(teks);
  if (baru !== teks) simpul.data = baru;
  lebarTerakhir.delete(el);
  if (!el.dataset.rata) el.dataset.rata = "penuh";
  // Dilepas lalu diamati lagi supaya jaraknya diukur ulang walau lebarnya sama (teksnya yang berubah).
  pengamatUkuran?.unobserve(el);
  pengamatUkuran?.observe(el);
}

export function pasangRataKalimat(akar: HTMLElement = document.body): void {
  if (typeof MutationObserver === "undefined" || typeof ResizeObserver === "undefined") return;
  pengamatUkuran = new ResizeObserver((daftar) => {
    for (const { target, contentRect } of daftar) {
      if (contentRect.width === 0 || lebarTerakhir.get(target) === contentRect.width) continue;
      lebarTerakhir.set(target, contentRect.width);
      ratakan(target as HTMLElement);
    }
  });

  const antrean = new Set<Node>();
  let terjadwal = false;
  const kerjakan = () => {
    terjadwal = false;
    const daftar = [...antrean];
    antrean.clear();
    for (const n of daftar) {
      if (n instanceof Text) olahSimpul(n);
      else if (n instanceof Element && n.isConnected) simpulTeks(n).forEach(olahSimpul);
    }
  };
  const jadwalkan = (n: Node) => {
    antrean.add(n);
    if (!terjadwal) {
      terjadwal = true;
      requestAnimationFrame(kerjakan);
    }
  };
  new MutationObserver((perubahan) => {
    for (const p of perubahan) {
      if (p.type === "characterData") {
        // Sisipan tanda penggal dari sini sendiri tidak perlu diolah lagi.
        if (p.target instanceof Text && sisipkanHubungLunak(p.target.data) !== p.target.data) jadwalkan(p.target);
        else if (p.target instanceof Text && !p.target.data.includes("\u00AD")) jadwalkan(p.target);
      } else p.addedNodes.forEach(jadwalkan);
    }
  }).observe(akar, { childList: true, characterData: true, subtree: true });
  jadwalkan(akar);
}
