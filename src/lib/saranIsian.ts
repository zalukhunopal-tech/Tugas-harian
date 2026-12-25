import type {
  AsetItem,
  DataKegiatan,
  ItemHutangPiutang,
  ItemPenyusutan,
  NamaDana,
  TargetTabunganItem,
  Transaksi,
  TransaksiBerulang,
} from "../types";

/**
 * Saran samar di dalam kotak isian (permintaan pemilik, Des 2026): saat huruf yang diketik sama dengan awal isian yang
 * pernah dicatat, lanjutannya tampil samar dan Enter memilihnya. Tampilannya ada di components/IsianSaran.tsx.
 *
 * Isian transaksi dipisah per dana, supaya catatan Dana Pribadi tidak muncul saat mengisi Dana Kegiatan (dan sebaliknya).
 * Sumbernya hanya data pemilik perangkat, tidak pernah data keluarga yang sedang dilihat. Nomor telepon tidak disarankan.
 */
export type KolomTransaksi = "uraian" | "kaitan" | "catatan" | "talangan";
export type KolomSaran =
  | `${KolomTransaksi}|${NamaDana}`
  /** Uraian pengeluaran: nama utang lebih dulu, lalu riwayat uraian. */
  | `uraianKeluar|${NamaDana}`
  | "cariTransaksi"
  | "penyedia"
  | "satuan"
  | "labelDokumen"
  | "keteranganLaporan"
  | "alasanJustifikasi"
  | "overBudget"
  | "moda"
  | "kota"
  | "lokasi"
  | "orang"
  | "noPolisi"
  | "kendaraan"
  | "pekerjaan"
  | "alamat"
  | "ruteRental"
  | "aktivitasRental"
  | "ketPerdiem"
  | "namaKegiatan"
  | "lokasiKegiatan"
  | "penandatangan"
  | "namaUtang"
  | "cariUtang"
  | "catatanUtang"
  | "catatanCicilan"
  | "namaTarget"
  | "catatanTarget"
  | "namaAset"
  | "catatanAset"
  | "namaBarang";

export interface DataSaran {
  transaksi: Transaksi[];
  utangPiutang?: ItemHutangPiutang[];
  targetTabungan?: TargetTabunganItem[];
  berulang?: TransaksiBerulang[];
  aset?: AsetItem[];
  kegiatan?: DataKegiatan[];
  penyusutan?: ItemPenyusutan[];
}

export type SumberSaran = (kolom: KolomSaran) => string[];

const rapikan = (teks: string) => teks.replace(/\s+/g, " ").trim();

/** Isian yang paling sering dipakai lebih dulu; bila sama sering, yang terakhir dipakai. */
class Penghitung {
  private data = new Map<string, { teks: string; kali: number; terakhir: string }>();

  tambah(nilai: unknown, waktu = ""): void {
    if (typeof nilai !== "string") return;
    const teks = rapikan(nilai);
    if (teks.length < 2 || /^\*+$/.test(teks)) return;
    const kunci = teks.toLowerCase();
    const lama = this.data.get(kunci);
    if (!lama) this.data.set(kunci, { teks, kali: 1, terakhir: waktu });
    else {
      lama.kali += 1;
      if (waktu >= lama.terakhir) {
        lama.teks = teks;
        lama.terakhir = waktu;
      }
    }
  }

  daftar(): string[] {
    return [...this.data.values()]
      .sort((a, b) => b.kali - a.kali || b.terakhir.localeCompare(a.terakhir))
      .map((x) => x.teks);
  }
}

function kumpulkan(d: DataSaran): Map<KolomSaran, string[]> {
  const wadah = new Map<KolomSaran, Penghitung>();
  const catat = (kolom: KolomSaran, nilai: unknown, waktu?: string) => {
    let p = wadah.get(kolom);
    if (!p) wadah.set(kolom, (p = new Penghitung()));
    p.tambah(nilai, waktu);
  };

  for (const t of d.transaksi) {
    if (t.tersensor) continue;
    const w = t.tanggal;
    if (t.kategori !== "Pindah Dana") catat(`uraian|${t.dana}`, t.deskripsi, w);
    catat(`kaitan|${t.dana}`, t.kaitan, w);
    // Catatan yang ditulis aplikasi sendiri bukan ketikan pengguna.
    if (!/Otomatis Rutin/.test(t.catatan ?? "")) catat(`catatan|${t.dana}`, t.catatan, w);
    catat(`talangan|${t.dana}`, t.talanganUntuk, w);
    catat("cariTransaksi", t.deskripsi, w);
    catat("cariTransaksi", t.kaitan, w);
    const k = t.detailKegiatan;
    if (!k) continue;
    catat("penyedia", k.namaPenjualPenyedia, w);
    catat("penyedia", k.konsumsi?.penyedia, w);
    catat("satuan", k.rincian?.satuan, w);
    catat("keteranganLaporan", k.keteranganLaporan, w);
    catat("alasanJustifikasi", k.alasanJustifikasi, w);
    catat("overBudget", k.catatanOverBudget, w);
    for (const dok of k.dokumenPendukung ?? []) if (dok.jenis === "lainnya") catat("labelDokumen", dok.label, w);
    catat("moda", k.transportasi?.moda, w);
    for (const x of [k.transportasi?.dari, k.transportasi?.ke, k.bbm?.dari, k.bbm?.ke]) catat("kota", x, w);
    for (const x of [k.akomodasi?.lokasi, k.konsumsi?.lokasi]) catat("lokasi", x, w);
    for (const x of [k.transportasi?.namaSopir, k.rentalKendaraan?.namaPemilik, k.akomodasi?.namaPemilik, k.honorarium?.namaPenerima]) {
      catat("orang", x, w);
    }
    for (const x of k.penerimaManfaat ?? []) catat("orang", x, w);
    for (const x of [k.transportasi?.noPolisi, k.rentalKendaraan?.noPolisi, k.bbm?.noPolisi]) catat("noPolisi", x, w);
    catat("kendaraan", k.rentalKendaraan?.jenisMerk, w);
    catat("pekerjaan", k.rentalKendaraan?.pekerjaanPemilik, w);
    catat("alamat", k.rentalKendaraan?.alamatKtpPemilik, w);
    catat("alamat", k.rentalKendaraan?.alamatPenyewa, w);
    for (const b of k.rentalKendaraan?.timesheet ?? []) {
      catat("ruteRental", b.lokasiBasecampRute, w);
      catat("aktivitasRental", b.cakupanAktivitas, w);
    }
    catat("ketPerdiem", k.perdiem?.keterangan, w);
  }

  for (const b of d.berulang ?? []) {
    catat(`uraian|${b.dana}`, b.nama);
    catat(`kaitan|${b.dana}`, b.kaitan);
    catat(`catatan|${b.dana}`, b.catatan);
  }

  for (const u of d.utangPiutang ?? []) {
    const w = (u.diubah ?? u.dibuat ?? "").slice(0, 10);
    catat("namaUtang", u.namaOrang, w);
    catat("cariUtang", u.namaOrang, w);
    catat("catatanUtang", u.catatan, w);
    // Pembayaran dikenali dari uraian pengeluaran yang sama dengan nama utangnya, jadi namanya disarankan di Uraian.
    if (u.jenis === "utang") catat(`uraianKeluar|${u.dana ?? "Dana Pribadi"}`, u.namaOrang, w);
    for (const c of u.cicilan ?? []) catat("catatanCicilan", c.catatan, c.tanggal);
  }
  for (const t of d.transaksi) {
    if (!t.tersensor && t.dana === "Dana Pribadi") catat("namaUtang", t.kaitan, t.tanggal);
  }

  for (const t of d.targetTabungan ?? []) {
    catat("namaTarget", t.nama, t.dibuat);
    catat("catatanTarget", t.catatan, t.dibuat);
  }
  for (const a of d.aset ?? []) {
    catat("namaAset", a.nama, a.dibuat);
    catat("catatanAset", a.catatan, a.dibuat);
  }
  for (const p of d.penyusutan ?? []) catat("namaBarang", p.nama, p.dibuat);
  for (const k of d.kegiatan ?? []) {
    catat("namaKegiatan", k.nama, k.tanggalMulai);
    catat("kaitan|Dana Kegiatan", k.nama, k.tanggalMulai);
    catat("lokasiKegiatan", k.lokasi, k.tanggalMulai);
    catat("penandatangan", k.penandatangan?.dilaporkanOleh, k.tanggalMulai);
    catat("penandatangan", k.penandatangan?.disetujuiOleh, k.tanggalMulai);
  }

  const hasil = new Map([...wadah].map(([kolom, p]) => [kolom, p.daftar()]));
  for (const dana of ["Dana Pribadi", "Dana Kegiatan"] as const) {
    hasil.set(`uraianKeluar|${dana}`, [...(hasil.get(`uraianKeluar|${dana}`) ?? []), ...(hasil.get(`uraian|${dana}`) ?? [])]);
  }
  return hasil;
}

/** Dihitung sekali, baru saat isian pertama membutuhkannya. */
export function buatSumberSaran(data: DataSaran): SumberSaran {
  let hasil: Map<KolomSaran, string[]> | null = null;
  return (kolom) => (hasil ??= kumpulkan(data)).get(kolom) ?? [];
}

/**
 * Isian pertama yang berawalan sama dengan ketikan (besar kecil huruf diabaikan) dan lebih panjang; null bila tidak ada.
 * Ketikan yang sudah persis sama dengan salah satu isian dianggap selesai, supaya Enter tidak menambahinya.
 */
export function cariSaran(ketikan: string, daftar: readonly string[], maksPanjang = Infinity): string | null {
  if (!ketikan.trim()) return null;
  const kunci = ketikan.toLowerCase();
  if (daftar.some((s) => s.toLowerCase() === kunci)) return null;
  return (
    daftar.find((s) => s.length > ketikan.length && s.length <= maksPanjang && s.slice(0, ketikan.length).toLowerCase() === kunci) ??
    null
  );
}
