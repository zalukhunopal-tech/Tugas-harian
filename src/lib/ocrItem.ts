import type { HasilOcrLokal } from "./ocrStruk";

/** Membaca nama item belanja serta nama dan alamat toko dari teks OCR struk, dalam ejaan yang wajar dibaca. */

// Palu dan Padang sengaja tidak ada: di struk keduanya lebih sering nama barang dan masakan.
const KOTA = [
  "Tanjung Selor", "Tanjung Palas", "Tana Tidung", "Tanjung Redeb", "Bulungan", "Tarakan", "Malinau", "Nunukan", "Sebatik",
  "Berau", "Samarinda", "Balikpapan", "Bontang", "Kutai Kartanegara", "Tenggarong", "Banjarmasin", "Banjarbaru",
  "Palangka Raya", "Pontianak", "Singkawang", "Makassar", "Manado", "Kendari", "Jakarta", "Bogor", "Depok",
  "Tangerang", "Bekasi", "Bandung", "Semarang", "Yogyakarta", "Surakarta", "Surabaya", "Malang", "Denpasar", "Jambi",
  "Palembang", "Medan", "Pekanbaru", "Batam", "Bandar Lampung", "Bengkulu",
];

/** Merek yang di struk biasa diikuti nama cabang. */
const MEREK = [
  "Mie Gacoan", "Momoyo", "Alfamart", "Alfamidi", "Indomaret", "Super Indo", "Mixue", "Kopi Kenangan", "Janji Jiwa",
  "Point Coffee", "Chatime", "Fore Coffee", "KFC", "McDonald's", "Richeese Factory", "Solaria", "HokBen",
];

const SINGKATAN = new Set(["ATK", "UD", "CV", "PT", "TB", "RM", "SPBU", "KFC", "HVS", "LED", "AC", "USB", "BBM", "UHT"]);

/** "MIE IBLIS LEVEL 2" menjadi "Mie Iblis Level 2"; teks yang sudah berhuruf campuran dibiarkan. */
export function rapikanHuruf(teks: string): string {
  const bersih = teks.replace(/\s+/g, " ").trim();
  if (/[a-z]{2}/.test(bersih)) return bersih;
  return bersih
    .split(" ")
    .map((kata) => {
      const huruf = kata.replace(/[^A-Za-z]/g, "");
      if (/\d/.test(kata) || SINGKATAN.has(huruf.toUpperCase()) || !/[AIUEOY]/i.test(huruf)) return kata;
      return kata.toLowerCase().replace(/(^|[^a-z'’])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
    })
    .join(" ");
}

const HARGA = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,7}`;
const BARIS_BERHARGA = new RegExp(String.raw`^(.*?)(?:Rp\.?\s*)?(?:${HARGA})\s*[-|]?$`, "i");
const AKHIR_ITEM = /^\W*(?:SUB\s*-?\s*TOTAL|(?:GRAND\s*)?TOTAL|JUMLAH|HARGA\s*JUAL)\b/i;
const BUKAN_ITEM =
  /\b(?:NOTA|KONTAN|KEPADA|SPBU|TOTAL|JUMLAH|PAJAK|PPN|PB[1I]|DPP|TUNAI|CASH|KEMBALI(?:AN)?|BAYAR|DIBAYAR|DISKON|DISC(?:OUNT)?|POTONGAN|HEMAT|VOUCHER|PROMO|SERVICE\s*(?:CHARGE|TAX|FEE)|ADMIN|LAYANAN|ONGKIR|PEMBULATAN|ROUNDING|NOMINAL|SALDO|POIN\s*(?:MEMBER|ANDA|DIDAPAT)|DEBIT|KREDIT|QRIS|ORIS|KARTU|HARGA|KASIR|TANGGAL|TGL|TEL|TELP|HP|WA|NPWP|REFF?|INVOICE|FAKTUR|TRX|TRANSAKSI|ORDER|MEJA|TABLE|JL|JLN|JALAN|KABUPATEN|KOTA|CABANG|KODE\s*POS)\b/i;
const SATUAN = "x|pcs?|pes|bks|bungkus|porsi|ptg|potong|gls|gelas|btl|botol|kg|gr|ons|ltr|liter|lbr|lembar|rim|eks|dus|box|pak|pack|zak|sak|btg|batang|tray|ikat|ktk|kotak|unit|buah|bh|set|rol+|bail|pail|klg|kaleng|sachet|psg|m";

function rapikanItem(teks: string): string {
  let t = teks
    .replace(/^[^\p{L}\p{N}]+/u, "")
    // Angka jumlah kerap terbaca huruf: "SKg", "S5 Bks", "Sx".
    .replace(new RegExp(String.raw`^(?:x[si]{1,2}|[SOIl\d]{1,3}\s*(?:${SATUAN}))\b[.\s]*`, "i"), "")
    .replace(new RegExp(String.raw`^\d{1,3}\s*(?:(?:${SATUAN})\b[.\s]*|[xX.]\s+|\s)`, "i"), "")
    .replace(/^[^\p{L}\p{N}]+/u, "");
  // Jumlah dalam kurung menutup nama item: "Mie Iblis Level 2 (3)".
  const kurung = t.match(/^(.{3,}?)\s*\(\s*\d+(?:\s*[A-Za-z]+)?\s*\)/);
  if (kurung) {
    t = kurung[1];
  } else {
    // Buang jumlah dan harga satuan di ujung, tetapi "Level 2" tetap utuh.
    let lama = "";
    while (t !== lama) {
      lama = t;
      t = t
        .replace(new RegExp(String.raw`[\s@xX*]*(?:Rp\.?\s*)?(?:${HARGA})\s*$`, "i"), "")
        .replace(/\s+[xX@*]\s*$/, "")
        .replace(new RegExp(String.raw`(?<!\b(?:level|lvl?|no|tipe|type))\s+[xX@]?\d{1,3}(?:\s*[xX@]|\s+(?:${SATUAN}))?\s*$`, "i"), "");
    }
  }
  // Sisa harga yang menempel atau rusak: "Honda.000", "Lampu W@t000".
  t = t.replace(/[^\p{L}\p{N})]+$/u, "").replace(/\s+\S*[\\@]\S*$/, "").replace(/[.,]000$/, "");
  return rapikanHuruf(t.replace(/[^\p{L}\p{N})]+$/u, ""));
}

const layakItem = (nama: string) => {
  const huruf = nama.replace(/[^\p{L}]/gu, "").length;
  return huruf >= 3 && huruf / nama.replace(/\s/g, "").length >= 0.55;
};

export function ekstrakItemBelanja(teks: string): string[] {
  const baris = teks.split(/\r?\n/).map((b) => b.trim()).filter(Boolean);

  // Kuitansi menuliskan barangnya dalam satu kalimat.
  const kuitansi = teks.match(/(?:Untuk\s*Pembayaran|Guna\s*(?:Mem)?bayar)[:\s]*([^\r\n]{4,90})/i);
  if (kuitansi) {
    const isi = rapikanHuruf(kuitansi[1].replace(/\s+[^\p{L}\p{N}]*\p{L}?[^\p{L}\p{N}]*$/u, (ekor) => (/\p{L}{2}/u.test(ekor) ? ekor : "")));
    return layakItem(isi) ? [isi] : [];
  }

  const item: string[] = [];
  for (let i = 0; i < baris.length; i++) {
    if (AKHIR_ITEM.test(baris[i])) {
      if (item.length > 0) break;
      continue;
    }
    const cocok = baris[i].match(BARIS_BERHARGA);
    if (!cocok || BUKAN_ITEM.test(baris[i]) || /\d[\/:-]\d{2}[\/:-]?\d*/.test(baris[i])) continue;
    let nama = rapikanItem(cocok[1]);
    // Struk dua baris: nama di atas, "2 x 10.000  20.000" di bawahnya.
    if (!/\p{L}{3}/u.test(nama) && /\d/.test(cocok[1]) && i > 0) {
      const atas = baris[i - 1];
      if (BARIS_BERHARGA.test(atas) || BUKAN_ITEM.test(atas) || AKHIR_ITEM.test(atas) || /\d[\/:-]\d{2}/.test(atas)) continue;
      nama = rapikanItem(atas);
    }
    if (layakItem(nama) && !item.some((x) => x.toLowerCase() === nama.toLowerCase())) item.push(nama);
  }
  return item;
}

const lolos = (teks: string) => teks.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function cariAlamat(baris: string[]): string {
  for (const b of baris) {
    // "Jl." kerap terbaca "IL", "J1", atau "1."; bentuk itu hanya diterima bila diikuti nomor rumah.
    const m =
      b.match(/\b(?:JALAN|JLN|JL)\b[.\s]*([\p{L}][\p{L}.\s']*)/iu) ??
      b.match(/^(?:IL|J1|1\.|l\.)\s*([\p{L}][\p{L}\s']*?)\s+No\b/iu);
    const nama = m?.[1].replace(/\s+(?:NO|RT|RW|KM|KEL|KEC)\b.*$/i, "").replace(/[\s.]+$/, "");
    if (nama && nama.length >= 3) return `Jalan ${rapikanHuruf(nama)}`;
  }
  for (const b of baris) {
    const m = b.match(/^\W*(?:CABANG|CAB\.?|KABUPATEN|KAB\.?|KOTA)\s+([\p{L}][\p{L}\s-]{2,40})$/iu);
    if (m && !/KONTAN/i.test(m[1])) return rapikanHuruf(m[1]);
    if (/\bTJ\.?\s*SELOR\b/i.test(b)) return "Tanjung Selor";
    const kota = KOTA.find((k) => new RegExp(`\\b${k.replace(" ", "\\s*")}\\b`, "i").test(b) && !/\b(?:MASAKAN|NASI|RM|RUMAH MAKAN)\b/i.test(b));
    if (kota) return kota;
  }
  return "";
}

export interface TokoStruk {
  /** Nama saja, mis. "Alfamart". */
  nama: string;
  /** Nama dengan cabang, jalan, atau kota, mis. "Alfamart Jalan Nangka". */
  lengkap: string;
}

export function ekstrakToko(teks: string, namaPenyedia: string): TokoStruk {
  const penuh = rapikanHuruf(namaPenyedia.replace(/\s*\([^)]*$/, ""));
  const baris = teks.split(/\r?\n/).map((b) => b.trim()).filter(Boolean).slice(0, 7);
  const merek = MEREK.find((m) => penuh.toLowerCase().startsWith(m.toLowerCase()));

  if (merek) {
    const cabang = (sumber: string) => {
      const m = sumber.match(new RegExp(`${lolos(merek)}[\\s,-]+([\\p{L}][\\p{L}\\s.-]{2,40})$`, "iu"));
      return m ? rapikanHuruf(m[1]) : "";
    };
    const lokasi = cabang(penuh) || baris.map(cabang).find(Boolean) || cariAlamat(baris);
    return { nama: merek, lengkap: `${merek} ${lokasi}`.trim() };
  }

  const kota = KOTA.find((k) => new RegExp(`.{3,}[\\s,-]+${k}$`, "i").test(penuh));
  // Kota yang menjadi bagian nama ("RM Padang", "Soto Banjar") tidak dipisah kecuali ditulis setelah tanda hubung.
  const pisah = kota && new RegExp(`\\s+-\\s*${kota}$`, "i").test(penuh);
  const nama = pisah ? penuh.replace(new RegExp(`\\s+-\\s*${kota}$`, "i"), "") : penuh;
  const alamat = kota ? "" : cariAlamat(baris.filter((b) => !b.includes(namaPenyedia)));
  return { nama, lengkap: alamat && !penuh.toLowerCase().includes(alamat.toLowerCase()) ? `${penuh} ${alamat}` : penuh };
}

// Uraian jenis ini sudah spesifik (paket data, tiket, BBM) dan barisnya bukan daftar barang.
const KATEGORI_TANPA_ITEM = ["BBM", "Transportasi", "Komunikasi, Listrik & Kurir"];

/** Toko dan item dari satu hasil scan. */
export function uraikanBelanja(hasil: HasilOcrLokal): { toko?: TokoStruk; item: string[] } {
  const teks = hasil.teksMentah ?? "";
  const nama = hasil.statusKeyakinan?.namaPenyedia === "terbaca" ? hasil.namaPenjualPenyedia : undefined;
  // Bukti transfer dan KTP memuat nama orang serta alamat yang bukan tempat belanja.
  if (hasil.rincianTransfer || /^KTP\b/.test(hasil.deskripsi ?? "")) {
    return { toko: nama ? { nama, lengkap: nama } : undefined, item: [] };
  }
  return {
    toko: nama ? ekstrakToko(teks, nama) : undefined,
    item: KATEGORI_TANPA_ITEM.includes(hasil.kategoriDanaKegiatan ?? "") ? [] : ekstrakItemBelanja(teks),
  };
}
