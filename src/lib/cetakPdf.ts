/**
 * Tahap 21: simpan laporan sebagai PDF.
 * - APK: plugin NavigasiKeuangan.cetak membuka layanan cetak Android (pilih "Simpan sebagai PDF").
 * - Browser/PWA: jendela cetak bawaan (window.print), lalu pilih "Simpan sebagai PDF".
 * APK lama yang belum punya cetak() mengembalikan "perlu-apk-baru" supaya halaman bisa memberi tahu.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";

const Navigasi = registerPlugin<{ cetak(o: { judul: string }): Promise<void> }>("NavigasiKeuangan");

export type HasilCetak = "dibuka" | "perlu-apk-baru" | "gagal";

export async function cetakSebagaiPdf(judul: string): Promise<HasilCetak> {
  let native = false;
  try {
    native = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NavigasiKeuangan");
  } catch {
    native = false;
  }
  if (!native) {
    try {
      window.print();
      return "dibuka";
    } catch {
      return "gagal";
    }
  }
  try {
    await Navigasi.cetak({ judul });
    return "dibuka";
  } catch (err) {
    const pesan = String((err as { message?: string })?.message ?? err);
    return /not implemented|tidak diimplementasikan|UNIMPLEMENTED/i.test(pesan) ? "perlu-apk-baru" : "gagal";
  }
}
