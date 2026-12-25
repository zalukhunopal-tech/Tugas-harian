/**
 * Salinan bersensor untuk keluarga yang terhubung.
 *
 * Pemilik tidak lagi membagikan spreadsheet aslinya. Aplikasi pemilik menulis satu berkas JSON khusus untuk setiap orang
 * yang terhubung dan hanya membagikan berkas itu (izin baca). Isinya: transaksi dari dana yang diizinkan apa adanya
 * (tanpa foto bukti dan tanpa rincian kegiatan), sedangkan transaksi dari dana yang tidak diizinkan hanya membawa tanggal,
 * jenis, dan nama dananya. Label dan nominalnya tidak pernah ikut dikirim, jadi orang itu melihat ***** dan tidak bisa
 * membukanya lewat Google Drive sekalipun.
 *
 * Modul ini logika murni (mudah diuji); pemanggilan Google ada di berbagiSalinanDrive.ts.
 */
import { NamaDana, Transaksi } from "../types";
import { bulatkanSen } from "./angkaIndonesia";
import { DanaBerbagi } from "./berbagi";

export const VERSI_SALINAN = 1;
export const SENSOR = "*****";

export interface PemilikSalinan {
  nama: string;
  email: string;
}

export interface TransaksiSalinan {
  id: string;
  jenis: Transaksi["jenis"];
  dana: NamaDana;
  tanggal: string;
  /** Kosong untuk transaksi yang disensor. */
  deskripsi?: string;
  kategori?: string;
  jumlah?: number;
  metode?: string;
  catatan?: string;
  tersensor?: true;
}

export interface SalinanBerbagi {
  versi: number;
  pemilik: PemilikSalinan;
  untuk: string;
  dibuat: string;
  izin: Record<DanaBerbagi, boolean>;
  transaksi: TransaksiSalinan[];
}

export function danaKeBerbagi(dana: NamaDana | string): DanaBerbagi {
  return String(dana).toLowerCase().includes("kegiatan") ? "kegiatan" : "pribadi";
}

/** Susun isi salinan dari data pemilik. Dana yang tidak diizinkan hanya menyisakan tanggal, jenis, dan nama dana. */
export function susunSalinan(
  transaksi: Transaksi[],
  izin: Record<DanaBerbagi, boolean>,
  pemilik: PemilikSalinan,
  untuk: string,
  kini: Date = new Date()
): SalinanBerbagi {
  const hasil: TransaksiSalinan[] = [];
  for (const t of transaksi) {
    if (!t || !t.tanggal) continue;
    if (izin[danaKeBerbagi(t.dana)]) {
      hasil.push({
        id: t.id,
        jenis: t.jenis,
        dana: t.dana,
        tanggal: t.tanggal,
        deskripsi: t.deskripsi,
        kategori: t.kategori,
        jumlah: t.jumlah,
        metode: t.metode,
        catatan: t.catatan,
      });
    } else {
      hasil.push({ id: t.id, jenis: t.jenis, dana: t.dana, tanggal: t.tanggal, tersensor: true });
    }
  }
  hasil.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  return {
    versi: VERSI_SALINAN,
    pemilik: { nama: pemilik.nama.trim() || pemilik.email.split("@")[0], email: pemilik.email.trim().toLowerCase() },
    untuk: untuk.trim().toLowerCase(),
    dibuat: kini.toISOString(),
    izin: { pribadi: Boolean(izin.pribadi), kegiatan: Boolean(izin.kegiatan) },
    transaksi: hasil,
  };
}

/** Baca salinan kiriman orang lain menjadi transaksi yang bisa ditampilkan (baca saja). Null bila bukan salinan sah. */
export function bacaSalinan(data: unknown): { salinan: SalinanBerbagi; transaksi: Transaksi[] } | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Partial<SalinanBerbagi>;
  if (typeof d.versi !== "number" || !Array.isArray(d.transaksi) || !d.pemilik || typeof d.pemilik.email !== "string") return null;
  const transaksi: Transaksi[] = [];
  for (const x of d.transaksi) {
    if (!x || typeof x.id !== "string" || typeof x.tanggal !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(x.tanggal)) continue;
    const jenis = x.jenis === "pemasukan" ? "pemasukan" : "pengeluaran";
    const dana = (typeof x.dana === "string" ? x.dana : "Dana Pribadi") as NamaDana;
    const sensor = x.tersensor === true;
    transaksi.push({
      id: x.id,
      jenis,
      dana,
      tanggal: x.tanggal.slice(0, 10),
      deskripsi: sensor ? SENSOR : String(x.deskripsi ?? ""),
      kategori: sensor ? SENSOR : String(x.kategori ?? ""),
      jumlah: sensor ? 0 : Number(x.jumlah) || 0,
      metode: sensor ? "" : String(x.metode ?? ""),
      kaitan: "",
      catatan: sensor ? "" : String(x.catatan ?? ""),
      ...(sensor ? { tersensor: true } : {}),
    });
  }
  const izin = {
    pribadi: Boolean(d.izin?.pribadi),
    kegiatan: Boolean(d.izin?.kegiatan),
  };
  return {
    salinan: {
      versi: d.versi,
      pemilik: { nama: String(d.pemilik.nama ?? d.pemilik.email), email: d.pemilik.email },
      untuk: String(d.untuk ?? ""),
      dibuat: String(d.dibuat ?? ""),
      izin,
      transaksi: d.transaksi as TransaksiSalinan[],
    },
    transaksi,
  };
}

export interface RingkasDana {
  dana: DanaBerbagi;
  /** Null bila dana ini tidak diizinkan pemilik: tampil Rp *****. */
  saldo: number | null;
}

/**
 * Tahap 15: saldo per dana untuk satu bulan pada tampilan data keluarga. Dana yang tidak diizinkan tidak pernah punya
 * nominal di salinan, jadi saldonya null (bukan 0) supaya tampil Rp ***** dan tidak terbaca seolah kosong.
 * Kategori Pindah Dana tidak dihitung, sama seperti ringkasan bulan di atas.
 */
export function ringkasDanaDibagikan(transaksi: Transaksi[], izin: Record<DanaBerbagi, boolean>, bulan: string): RingkasDana[] {
  return (["pribadi", "kegiatan"] as DanaBerbagi[]).map((dana) => {
    if (!izin[dana]) return { dana, saldo: null };
    let saldo = 0;
    for (const t of transaksi) {
      if (t.tersensor || danaKeBerbagi(t.dana) !== dana || !t.tanggal.startsWith(bulan) || t.kategori === "Pindah Dana") continue;
      saldo = bulatkanSen(saldo + (t.jenis === "pemasukan" ? t.jumlah : -t.jumlah));
    }
    return { dana, saldo };
  });
}

/** Ringkasan bulan (Keluar/Masuk/Saldo) di atas perlu disensor bila ada dana yang tidak diizinkan. */
export function adaDanaTersensor(izin: Record<DanaBerbagi, boolean>): boolean {
  return !izin.pribadi || !izin.kegiatan;
}

/** Nama berkas salinan di Drive pemilik. */
export function namaBerkasSalinan(untuk: string): string {
  return `Berbagi Keuangan - ${untuk.trim().toLowerCase()}.json`;
}
