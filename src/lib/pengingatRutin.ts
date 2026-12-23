/**
 * Pengingat transaksi rutin (Tahap 17, Des 2026).
 *
 * Hanya pengeluaran rutin yang aktif (pemasukan tidak diingatkan, permintaan pemilik). Dua bagian:
 * - `rencanaPengingat`: fungsi murni yang menyusun daftar notifikasi pukul 08.00 di hari jatuh tempo untuk beberapa
 *   minggu ke depan. Kejadian yang transaksinya sudah dicatat dilewati.
 * - `jadwalkanPengingatRutin`: mengirim daftar itu ke plugin native PengingatKeuangan di APK. Di browser/PWA tidak
 *   melakukan apa-apa (angka di aplikasi tetap tampil).
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Transaksi, TransaksiBerulang } from "../types";
import { formatRupiah } from "./constants";
import { formatTanggalIso, sudahAdaTransaksiPeriode } from "./transaksiBerulang";

export const JAM_PENGINGAT = 8;
export const HARI_KE_DEPAN = 40;
export const BATAS_PENGINGAT = 60;
export const JUDUL_PENGINGAT = "Pengingat transaksi rutin";

export interface Pengingat {
  id: number;
  judul: string;
  isi: string;
  /** Waktu tampil (epoch milidetik). */
  waktu: number;
}

/** Pengeluaran rutin aktif yang sudah jatuh tempo tetapi belum dicatat: angka di ubin Rutin dan tab Saya. */
export function pengeluaranRutinBelumDicatat(rutinBelumDicatat: TransaksiBerulang[]): TransaksiBerulang[] {
  return rutinBelumDicatat.filter((r) => r.jenis === "pengeluaran");
}

function hashId(teks: string): number {
  let h = 0;
  for (let i = 0; i < teks.length; i++) h = (Math.imul(h, 31) + teks.charCodeAt(i)) | 0;
  return (h & 0x7fffffff) || 1;
}

const keHari = (iso: string): Date => {
  const [t, b, h] = iso.slice(0, 10).split("-").map(Number);
  return new Date(t, (b || 1) - 1, h || 1);
};

const selisihHari = (a: Date, b: Date): number =>
  Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86_400_000);

/** Apakah jadwal ini jatuh pada tanggal `d` (tanpa melihat apakah sudah dicatat). */
export function jatuhPada(item: TransaksiBerulang, d: Date): boolean {
  const mulai = item.tanggalMulai ? keHari(item.tanggalMulai) : null;
  if (mulai && selisihHari(d, mulai) < 0) return false;
  if (item.frekuensi === "harian") return true;
  if (item.frekuensi === "mingguan") {
    const terakhir = item.terakhirDiterapkan ? keHari(item.terakhirDiterapkan) : null;
    const jangkar = terakhir ?? mulai ?? d;
    const s = selisihHari(d, jangkar);
    return s % 7 === 0 && (terakhir ? s > 0 : s >= 0);
  }
  if (item.frekuensi === "bulanan") {
    const target = item.hariDalamBulan || (mulai ? mulai.getDate() : 1) || 1;
    const akhir = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return d.getDate() === Math.min(target, akhir);
  }
  if (item.frekuensi === "tahunan") {
    if (!mulai) return false;
    return d.getMonth() === mulai.getMonth() && d.getDate() === mulai.getDate();
  }
  return false;
}

/** Apakah kejadian pada tanggal `d` sudah tercatat (lewat Catat sekarang atau dicatat sendiri). */
function sudahDicatat(item: TransaksiBerulang, d: Date, transaksi: Transaksi[]): boolean {
  const iso = formatTanggalIso(d);
  const t = item.terakhirDiterapkan?.slice(0, 10);
  if (t) {
    if (item.frekuensi === "harian" && t === iso) return true;
    if (item.frekuensi === "bulanan" && t.slice(0, 7) === iso.slice(0, 7)) return true;
    if (item.frekuensi === "tahunan" && t.slice(0, 4) === iso.slice(0, 4)) return true;
    if (item.frekuensi === "mingguan") {
      const s = selisihHari(d, keHari(t));
      if (s >= 0 && s < 7) return true;
    }
  }
  return sudahAdaTransaksiPeriode(item, transaksi, d);
}

/** Susun pengingat untuk pengeluaran rutin aktif, mulai dari `kini` sampai `hariKeDepan` hari ke depan. */
export function rencanaPengingat(
  daftar: TransaksiBerulang[],
  transaksi: Transaksi[],
  kini: Date = new Date(),
  hariKeDepan: number = HARI_KE_DEPAN
): Pengingat[] {
  const hasil: Pengingat[] = [];
  const awal = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate());
  for (const item of daftar) {
    if (!item.aktif || item.jenis !== "pengeluaran") continue;
    for (let i = 0; i <= hariKeDepan; i++) {
      const d = new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + i);
      const waktu = new Date(d.getFullYear(), d.getMonth(), d.getDate(), JAM_PENGINGAT, 0, 0, 0).getTime();
      if (waktu <= kini.getTime()) continue;
      if (!jatuhPada(item, d) || sudahDicatat(item, d, transaksi)) continue;
      const iso = formatTanggalIso(d);
      hasil.push({
        id: hashId(`${item.id}|${iso}`),
        judul: JUDUL_PENGINGAT,
        isi: item.jumlahBervariasi
          ? `${item.nama} jatuh tempo hari ini, isi jumlahnya saat mencatat`
          : `${item.nama} · ${formatRupiah(Number(item.jumlah) || 0, { paksaIdr: true })} jatuh tempo hari ini`,
        waktu,
      });
    }
  }
  return hasil.sort((a, b) => a.waktu - b.waktu).slice(0, BATAS_PENGINGAT);
}

interface PluginPengingatKeuangan {
  statusIzin(): Promise<{ izin: "granted" | "denied" }>;
  mintaIzin(): Promise<{ izin: "granted" | "denied" }>;
  jadwalkan(o: { daftar: Pengingat[] }): Promise<{ dijadwalkan: number }>;
}

const PengingatKeuangan = registerPlugin<PluginPengingatKeuangan>("PengingatKeuangan");
const KUNCI_SUDAH_MINTA_IZIN = "keuangan_pengingat_izin_diminta";

export function pengingatNativeAda(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("PengingatKeuangan");
  } catch {
    return false;
  }
}

/**
 * Pasang ulang semua pengingat di HP. Izin notifikasi Android 13+ diminta sekali saja, pada saat pertama ada
 * pengeluaran rutin yang perlu diingatkan; bila ditolak, Android sendiri yang menyimpan pilihannya.
 */
export async function jadwalkanPengingatRutin(daftar: TransaksiBerulang[], transaksi: Transaksi[]): Promise<number> {
  if (!pengingatNativeAda()) return 0;
  const rencana = rencanaPengingat(daftar, transaksi);
  try {
    if (rencana.length > 0) {
      const status = await PengingatKeuangan.statusIzin();
      if (status.izin !== "granted" && !localStorage.getItem(KUNCI_SUDAH_MINTA_IZIN)) {
        localStorage.setItem(KUNCI_SUDAH_MINTA_IZIN, "1");
        await PengingatKeuangan.mintaIzin();
      }
    }
    const h = await PengingatKeuangan.jadwalkan({ daftar: rencana });
    return h.dijadwalkan;
  } catch (err) {
    console.warn("Pengingat transaksi rutin tidak bisa dijadwalkan:", err);
    return 0;
  }
}
