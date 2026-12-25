/**
 * Hitungan utang piutang, termasuk kartu kredit dan paylater.
 *
 * Pembayaran kartu/paylater tidak disalin ke catatan utang: dibaca dari transaksi pengeluaran yang uraiannya sama dengan
 * nama catatan. Karena hanya ada satu sumber, pembayaran yang dicatat dari Rutin, formulir, atau Utang Piutang terhitung
 * sekali, dan mengubah atau menghapus transaksinya (juga dari HP lain) langsung mengubah sisa utang.
 */
import type { ItemHutangPiutang, Transaksi, TransaksiBerulang } from "../types";
import { bulatkanSen } from "./angkaIndonesia";
import { buatId } from "./storage";

export interface PembayaranUtang {
  id: string;
  tanggal: string;
  jumlah: number;
  catatan?: string;
  /** true: berasal dari transaksi di Riwayat, jadi diubah dan dihapus di sana. */
  dariRiwayat: boolean;
}

export interface HitunganUtang {
  pembayaran: PembayaranUtang[];
  dibayar: number;
  sisa: number;
  lunas: boolean;
  persen: number;
  /** Jatuh tempo yang berlaku sekarang; angsuran tetap maju sebulan tiap satu angsuran terbayar penuh. */
  jatuhTempo: string;
  lewatTempo: boolean;
  /** Hanya angsuran tetap. */
  angsuran?: { terbayar: number; kali: number; nominal: number };
  /** Isian awal saat membayar: kekurangan angsuran berjalan, atau seluruh sisa. */
  bayarBerikutnya: number;
}

export const normalkanNama = (teks: string): string => (teks || "").toLowerCase().replace(/\s+/g, " ").trim();

export const tersambungRiwayat = (item: ItemHutangPiutang): boolean => item.jenis === "utang" && item.kartuPaylater === true;

const sejak = (item: ItemHutangPiutang): string => item.hitungSejak || (item.dibuat || "").slice(0, 10);

/** Tambah bulan tanpa meluap: 31 Januari + 1 bulan = 28/29 Februari. */
export function tambahBulan(iso: string, bulan: number): string {
  const [th, bl, tg] = iso.slice(0, 10).split("-").map(Number);
  const akhir = new Date(Date.UTC(th, bl - 1 + bulan + 1, 0));
  return `${akhir.toISOString().slice(0, 8)}${String(Math.min(tg, akhir.getUTCDate())).padStart(2, "0")}`;
}

const adalahPembayaran = (t: Transaksi): boolean =>
  t.jenis === "pengeluaran" && t.kategori !== "Pindah Dana" && !t.tersensor && Number(t.jumlah) > 0;

/**
 * Bagikan transaksi ke catatan kartu/paylater. Satu transaksi hanya masuk ke satu catatan: bila ada beberapa catatan bernama
 * sama, yang paling lama dan belum lunas diisi lebih dulu.
 */
function bagikanTransaksi(daftar: ItemHutangPiutang[], transaksi: Transaksi[]): Map<string, PembayaranUtang[]> {
  const hasil = new Map<string, PembayaranUtang[]>();
  const kartu = daftar
    .filter(tersambungRiwayat)
    .sort((a, b) => sejak(a).localeCompare(sejak(b)) || (a.dibuat || "").localeCompare(b.dibuat || "") || a.id.localeCompare(b.id));
  if (kartu.length === 0) return hasil;

  const sisa = new Map<string, number>();
  for (const item of kartu) {
    hasil.set(item.id, []);
    const manual = cicilanTerhitung(item).reduce((s, c) => s + c.jumlah, 0);
    sisa.set(item.id, bulatkanSen(item.jumlah - manual));
  }

  const urut = transaksi
    .filter(adalahPembayaran)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id));
  for (const t of urut) {
    const nama = normalkanNama(t.deskripsi);
    if (!nama) continue;
    const berlaku = kartu.filter((k) => t.tanggal >= sejak(k));
    let cocok = berlaku.filter((k) => normalkanNama(k.namaOrang) === nama);
    if (cocok.length === 0) cocok = berlaku.filter((k) => (k.namaSebelumnya ?? []).some((n) => normalkanNama(n) === nama));
    if (cocok.length === 0) continue;
    const tujuan = cocok.find((k) => (sisa.get(k.id) ?? 0) > 0) ?? cocok[cocok.length - 1];
    const jumlah = Number(t.jumlah);
    sisa.set(tujuan.id, bulatkanSen((sisa.get(tujuan.id) ?? 0) - jumlah));
    hasil.get(tujuan.id)!.push({ id: t.id, tanggal: t.tanggal, jumlah, dariRiwayat: true });
  }
  return hasil;
}

function cicilanTerhitung(item: ItemHutangPiutang) {
  const semua = item.cicilan || [];
  return tersambungRiwayat(item) ? semua.filter((c) => c.tanggal >= sejak(item)) : semua;
}

export function hitungUtangPiutang(daftar: ItemHutangPiutang[], transaksi: Transaksi[], hariIni: string): Map<string, HitunganUtang> {
  const dariTransaksi = bagikanTransaksi(daftar, transaksi);
  const hasil = new Map<string, HitunganUtang>();
  for (const item of daftar) {
    const pembayaran: PembayaranUtang[] = [
      ...cicilanTerhitung(item).map((c) => ({ id: c.id, tanggal: c.tanggal, jumlah: c.jumlah, catatan: c.catatan, dariRiwayat: false })),
      ...(dariTransaksi.get(item.id) ?? []),
    ];
    if (tersambungRiwayat(item)) pembayaran.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    const dibayar = bulatkanSen(pembayaran.reduce((s, c) => s + c.jumlah, 0));
    const sisa = bulatkanSen(Math.max(0, item.jumlah - dibayar));
    const lunas = sisa === 0;

    const nominal = item.nominalAngsuran ?? 0;
    const kali = item.kaliAngsuran ?? 0;
    const tetap = tersambungRiwayat(item) && item.sifatAngsuran === "tetap" && nominal > 0 && kali > 0;
    const terbayar = tetap ? (lunas ? kali : Math.min(kali - 1, Math.floor(bulatkanSen(dibayar) / nominal + 1e-9))) : 0;
    const jatuhTempo = tetap ? tambahBulan(item.jatuhTempo, Math.min(terbayar, kali - 1)) : item.jatuhTempo;

    hasil.set(item.id, {
      pembayaran,
      dibayar,
      sisa,
      lunas,
      persen: item.jumlah > 0 ? Math.min(100, Math.round((dibayar / item.jumlah) * 100)) : 100,
      jatuhTempo,
      lewatTempo: !lunas && jatuhTempo < hariIni,
      angsuran: tetap ? { terbayar, kali, nominal } : undefined,
      bayarBerikutnya: tetap ? bulatkanSen(Math.min(sisa, nominal * (terbayar + 1) - dibayar)) : sisa,
    });
  }
  return hasil;
}

/**
 * Transaksi pengeluaran untuk pembayaran yang dicatat dari Utang Piutang. Bila ada jadwal Rutin bernama sama, dana, kategori,
 * dan metodenya diikuti supaya Rutin mengenali tagihan bulan itu sudah dibayar dan tidak mencatatnya lagi.
 */
export function buatTransaksiPembayaran(
  item: ItemHutangPiutang,
  isi: { jumlah: number; tanggal: string; catatan?: string },
  daftarBerulang: TransaksiBerulang[] = []
): Transaksi {
  const rutin = daftarBerulang.find((r) => r.jenis === "pengeluaran" && normalkanNama(r.nama) === normalkanNama(item.namaOrang));
  return {
    id: buatId(),
    jenis: "pengeluaran",
    dana: rutin?.dana ?? item.dana ?? "Dana Pribadi",
    tanggal: isi.tanggal,
    deskripsi: item.namaOrang,
    kategori: rutin?.kategori ?? "Tagihan & Sewa",
    jumlah: isi.jumlah,
    metode: rutin?.metode ?? "Transfer",
    kaitan: rutin?.kaitan ?? "",
    catatan: isi.catatan ?? "",
  };
}

/** Nama lama yang perlu diingat setelah catatan diganti nama. */
export function namaSebelumnyaSetelahUbah(lama: ItemHutangPiutang, namaBaru: string): string[] | undefined {
  const baru = normalkanNama(namaBaru);
  const semua = [...(lama.namaSebelumnya ?? []), lama.namaOrang];
  const hasil = semua.filter((n, i) => normalkanNama(n) !== baru && semua.findIndex((x) => normalkanNama(x) === normalkanNama(n)) === i);
  return hasil.length > 0 ? hasil : undefined;
}
