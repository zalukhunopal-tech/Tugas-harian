/**
 * Angka desimal cara Indonesia: koma untuk pecahan, titik untuk ribuan.
 * Nilai "baku" adalah teks yang aman untuk Number(): tanpa ribuan, pecahan memakai titik ("2.5").
 */

/** Angka di belakang koma untuk nilai uang (sen). */
export const DESIMAL_UANG = 2;

/** Bulatkan ke sen, supaya 0,1 + 0,2 tetap 0,3 saat disimpan atau dibandingkan. */
export function bulatkanSen(n: number): number {
  const v = Number(n) || 0;
  return Math.round((v + Math.sign(v) * Math.abs(v) * Number.EPSILON) * 100) / 100 + 0;
}

/**
 * Bulatkan hasil hitungan uang. Selama semua nilai uang asalnya bulat, hasilnya rupiah utuh seperti sebelumnya;
 * bila ada yang memakai sen, hasilnya sampai sen.
 */
export function bulatkanUang(hasil: number, ...asal: Array<number | undefined>): number {
  return asal.some((n) => !Number.isInteger(Number(n) || 0)) ? bulatkanSen(hasil) : Math.round(hasil);
}

/** Buang pecahan yang melebihi `maks` angka setelah `pemisah`, mis. "12,505" -> "12,50". */
export function batasiPecahan(teks: string, maks: number, pemisah = ","): string {
  const i = teks.lastIndexOf(pemisah);
  return i < 0 ? teks : teks.slice(0, i + 1 + maks);
}

/** Ketikan pengguna -> nilai baku. `uang`: "2.180" dibaca dua ribu seratus delapan puluh, bukan 2,18. */
export function bakukanDesimal(ketikan: string, uang = false): string {
  let s = ketikan.replace(/[^\d.,]/g, "");
  if (s.includes(",")) {
    const batas = s.lastIndexOf(",");
    s = `${s.slice(0, batas).replace(/[.,]/g, "")}.${s.slice(batas + 1).replace(/[.,]/g, "")}`;
  } else if ((uang && /^[1-9]\d*(\.\d{3})+$/.test(s)) || (s.match(/\./g) || []).length > 1) {
    s = s.replace(/\./g, "");
  }
  if (!/\d/.test(s)) return "";
  if (s.startsWith(".")) s = `0${s}`;
  return s.replace(/\.$/, "");
}

/** Nilai baku -> tampilan. Uang diberi titik ribuan, ukuran (gram, persen) tidak. */
export function tampilkanDesimal(baku: string, uang = false): string {
  if (!baku) return "";
  const polos = /e/i.test(baku) ? Number(baku).toFixed(12).replace(/\.?0+$/, "") : baku;
  const [bulat, pecahan] = polos.split(".");
  const depan = uang ? bulat.replace(/\B(?=(\d{3})+$)/g, ".") : bulat;
  return pecahan ? `${depan},${uang ? pecahan.padEnd(DESIMAL_UANG, "0") : pecahan}` : depan;
}
