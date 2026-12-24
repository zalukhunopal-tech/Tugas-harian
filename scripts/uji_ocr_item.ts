/** Uji pembacaan item dan toko dari teks struk rekaan. npx tsx scripts/uji_ocr_item.ts */
import { ekstrakItemBelanja, ekstrakToko } from "../src/lib/ocrItem";

let gagal = 0;
const sama = (n: string, hasil: unknown, harap: unknown) => {
  const ok = JSON.stringify(hasil) === JSON.stringify(harap);
  console.log(`  ${ok ? "ok  " : "GAGAL"} ${n}${ok ? "" : ` hasil ${JSON.stringify(hasil)}, harap ${JSON.stringify(harap)}`}`);
  if (!ok) gagal++;
};

const gacoan = `MIE GACOAN
CABANG BULUNGAN - SENGKAWIT
TABLE: 15 (DINE IN) 23/10/2026 19:40
MIE IBLIS LEVEL 2 (3) 36.000
DIMSUM UDANG KEJU (2) 23.000
SUBTOTAL 59.000
PAJAK RESTO PB1 10% 5.900
TOTAL PEMBAYARAN Rp 64.900`;
sama("jumlah dalam kurung", ekstrakItemBelanja(gacoan), ["Mie Iblis Level 2", "Dimsum Udang Keju"]);
sama("cabang", ekstrakToko(gacoan, "MIE GACOAN"), { nama: "Mie Gacoan", lengkap: "Mie Gacoan Bulungan - Sengkawit" });
sama("cabang di nama", ekstrakToko("Mie Gacoan Tanjung Selor", "Mie Gacoan Tanjung Selor"), { nama: "Mie Gacoan", lengkap: "Mie Gacoan Tanjung Selor" });
sama("jalan", ekstrakToko("ALFAMART\nJL. NANGKA NO. 14 TARAKAN", "Alfamart"), { nama: "Alfamart", lengkap: "Alfamart Jalan Nangka" });
sama("kota saja", ekstrakToko("WARUNG BU SRI\nTARAKAN", "WARUNG BU SRI"), { nama: "Warung Bu Sri", lengkap: "Warung Bu Sri Tarakan" });
sama("tanpa alamat", ekstrakToko("WARUNG BU SRI\nKOPI 5.000", "WARUNG BU SRI"), { nama: "Warung Bu Sri", lengkap: "Warung Bu Sri" });
sama("jumlah dan harga satuan di ujung", ekstrakItemBelanja("AQUA 600ML 2 3500 7,000\nROTI TAWAR 1 16.000\nTOTAL 23,000"), ["Aqua 600ML", "Roti Tawar"]);
sama("nama di atas, harga di bawah", ekstrakItemBelanja("KOPI SUSU\n2 x 10.000 20.000\nTOTAL 20.000"), ["Kopi Susu"]);
sama("nota tulis tangan", ekstrakItemBelanja("2 Kg Tomat Merah 14.000 28.000\nSKg Gula Pasir 18.000 90.000\nJUMLAH RP. 118.000"), ["Tomat Merah", "Gula Pasir"]);
sama("harga ber-Rp dan nama merek", ekstrakItemBelanja("ICED CAFE LATTE POINT Rp 23.000\nService Charge 2.000\nTOTAL 25.000"), ["Iced Cafe Latte Point"]);
sama("sisa harga rusak dibuang", ekstrakItemBelanja("Kampas Rem Honda.000 | 45.000\nLampu LED \\W@t000 168.000"), ["Kampas Rem Honda", "Lampu LED"]);
sama("bukti QRIS tanpa item", ekstrakItemBelanja("QRIS\nWarung Bu Sri\nTotal Bayar Rp 25.000\nBiaya Admin 1.000"), []);

if (gagal) process.exit(1);
console.log("\nSemua uji lolos");
