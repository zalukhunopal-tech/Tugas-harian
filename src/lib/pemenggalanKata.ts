/**
 * Pemenggalan kata bahasa Indonesia (logika murni). Browser tidak punya kamus pemenggalan untuk bahasa Indonesia, jadi
 * tanda hubung lunak (U+00AD) disisipkan di batas suku kata. Tanda itu tidak terlihat kecuali saat kata dipotong di ujung
 * baris, dan itulah yang membuat teks rata kiri-kanan tidak berjarak lebar di layar HP.
 */
export const HUBUNG_LUNAK = "\u00AD";

const VOKAL = /[aiueo]/;
const DIGRAF = /^(ng|ny|sy|kh)/;
/** Gugus yang mengawali suku kata: kon-trak, sin-kro-ni-sa-si, pu-blik. */
const GUGUS_AWAL = /^[pbtdkgfs][rl]$/;

/** Kata asing (spreadsheet, speedboat) tidak mengikuti suku kata bahasa Indonesia. */
const EJAAN_ASING = /ee|oo|ea|sh|th|ck|ph|gh|[qxw][^aiueo]/;

function satuanKonsonan(teks: string): string[] {
  const hasil: string[] = [];
  let sisa = teks;
  while (sisa) {
    const n = DIGRAF.test(sisa) ? 2 : 1;
    hasil.push(sisa.slice(0, n));
    sisa = sisa.slice(n);
  }
  return hasil;
}

/** "menghapus" -> ["meng", "ha", "pus"]. Potongan depan minimal 2 huruf, belakang minimal 3 huruf. */
export function penggalKata(kata: string): string[] {
  if (kata.length < 6 || !/^[a-z]+$/.test(kata) || EJAAN_ASING.test(kata)) return [kata];
  const batas: number[] = [];
  const pola = /[aiueo]+([^aiueo]+)(?=[aiueo])/g;
  let m: RegExpExecArray | null;
  while ((m = pola.exec(kata))) {
    const mulai = m.index + m[0].length - m[1].length;
    const satuan = satuanKonsonan(m[1]);
    let geser = 0;
    if (satuan.length > 1) {
      const duaAkhir = satuan.slice(-2).join("");
      const kepala = GUGUS_AWAL.test(duaAkhir) ? 2 : 1;
      geser = satuan.slice(0, satuan.length - kepala).join("").length;
    }
    const titik = mulai + geser;
    // meng-/peng- di depan vokal (mengubah, pengaturan) tidak dipotong di tengah imbuhannya.
    if (/^[mp]eng[aiueo]/.test(kata) && titik === 2) continue;
    // Akhiran -an tidak membawa huruf dasar ke baris berikutnya (catat-an, bukan cata-tan).
    if (/an$/.test(kata) && titik >= kata.length - 4 && geser === 0) continue;
    if (titik >= 2 && kata.length - titik >= 3 && VOKAL.test(kata.slice(0, titik))) batas.push(titik);
  }
  const hasil: string[] = [];
  let awal = 0;
  for (const b of batas) {
    hasil.push(kata.slice(awal, b));
    awal = b;
  }
  hasil.push(kata.slice(awal));
  return hasil;
}

/** Hanya kata biasa; nama pendek, alamat email, nama file, dan angka dibiarkan utuh. */
export function sisipkanHubungLunak(teks: string): string {
  return teks.replace(
    /(^|[\s(“"'/])([A-Z]?[a-z]{5,})(?=$|[\s,;:!?)”"'/]|\.(?:\s|$))/g,
    (_, depan: string, kata: string) => {
      const berkapital = /^[A-Z]/.test(kata);
      // Kata berkapital yang pendek biasanya nama (Google, Budi); yang panjang hampir selalu awal kalimat atau istilah.
      if (berkapital && kata.length < 8) return depan + kata;
      const bagian = penggalKata(kata.toLowerCase());
      if (berkapital) bagian[0] = kata[0] + bagian[0].slice(1);
      return depan + bagian.join(HUBUNG_LUNAK);
    }
  );
}

export function buangHubungLunak(teks: string): string {
  return teks.split(HUBUNG_LUNAK).join("");
}

/** Label pendek ("Dana Pribadi", "Simpan") bukan kalimat. */
export function berupaKalimat(teks: string): boolean {
  const t = buangHubungLunak(teks).replace(/\s+/g, " ").trim();
  return t.length >= 32 && t.split(" ").length >= 5;
}
