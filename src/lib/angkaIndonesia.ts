/**
 * Angka desimal cara Indonesia: koma untuk pecahan, titik untuk ribuan.
 * Nilai "baku" adalah teks yang aman untuk Number(): tanpa ribuan, pecahan memakai titik ("2.5").
 */

/** Ketikan pengguna -> nilai baku. `uang`: "2.180" dibaca dua ribu seratus delapan puluh, bukan 2,18. */
export function bakukanDesimal(ketikan: string, uang = false): string {
  let s = ketikan.replace(/[^\d.,]/g, "");
  if (s.includes(",")) {
    const batas = s.lastIndexOf(",");
    s = `${s.slice(0, batas).replace(/[.,]/g, "")}.${s.slice(batas + 1).replace(/[.,]/g, "")}`;
  } else if ((uang && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) || (s.match(/\./g) || []).length > 1) {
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
  return pecahan ? `${depan},${pecahan}` : depan;
}
