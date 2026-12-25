import React from "react";
import { Download, RefreshCw } from "lucide-react";
import {
  JEDA_CEK_MS,
  pasangApkTerunduh,
  muatUlangKeVersiBaru,
  periksaPembaruanSekarang,
  unduhPembaruan,
  useStatusPembaruan,
} from "../lib/pembaruanAplikasi";

function ukuranMb(byte?: number): string {
  if (!byte || byte <= 0) return "";
  return ` (${(byte / (1024 * 1024)).toFixed(1).replace(".", ",")} MB)`;
}

function jam(waktu?: number): string {
  if (!waktu) return "";
  return new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

/** Menu Akun: versi aplikasi, status pembaruan otomatis, dan tombol periksa pembaruan manual. */
export const KartuPembaruanAplikasi: React.FC = () => {
  const s = useStatusPembaruan();
  const menit = Math.round(JEDA_CEK_MS / 60000);
  const persen = s.total > 0 ? Math.min(100, Math.round((s.diterima / s.total) * 100)) : 0;

  let keadaan: string;
  switch (s.tahap) {
    case "memeriksa":
      keadaan = "Memeriksa pembaruan…";
      break;
    case "terbaru":
      keadaan = `Sudah versi terbaru${s.diperiksaPada ? `, diperiksa ${jam(s.diperiksaPada)}` : ""}.`;
      break;
    case "mengunduh":
      keadaan = s.total > 0 ? `Mengunduh versi baru… ${persen}%` : "Mengunduh versi baru…";
      break;
    case "apk_mengunduh":
      keadaan = s.total > 0 ? `Mengunduh APK baru… ${persen}%` : "Mengunduh APK baru…";
      break;
    case "siap":
      keadaan = "Versi baru sudah terunduh (tanpa instal ulang). Muat ulang untuk langsung memakainya.";
      break;
    case "web_tersedia":
      keadaan = `Pembaruan ${s.versiBaru ?? ""} tersedia${ukuranMb(s.ukuran)} dan dipasang langsung tanpa instal ulang.`;
      break;
    case "apk_tersedia":
      keadaan = s.perluCopot
        ? `APK versi ${s.versiBaru ?? ""} tersedia${ukuranMb(s.ukuran)} dengan kunci tanda tangan tetap yang baru. Sinkronkan data ke Google Drive, pasang APK ini satu kali saja, lalu semua pembaruan berikutnya akan otomatis berjalan tanpa instal ulang.`
        : `Pembaruan APK ${s.versiBaru ?? ""} tersedia${ukuranMb(s.ukuran)}. Pembaruan dipasang langsung menimpa versi lama tanpa hapus data.`;
      break;
    case "apk_siap":
      keadaan = `APK ${s.versiBaru ?? ""} sudah terunduh. Ketuk Pasang, lalu Perbarui di pemasang Android. Data tidak hilang.`;
      break;
    case "galat":
      keadaan = s.pesan || "Pemeriksaan gagal. Coba lagi.";
      break;
    default:
      keadaan = `Pembaruan diperiksa saat aplikasi dibuka dan setiap ${menit} menit, lalu dipasang otomatis.`;
  }

  const sibuk = s.tahap === "memeriksa" || s.tahap === "mengunduh" || s.tahap === "apk_mengunduh";

  return (
    <section className="akun-kartu" aria-labelledby="judul-pembaruan">
      <h3 className="akun-kartu__judul" id="judul-pembaruan">
        <RefreshCw size={18} aria-hidden="true" /> Pembaruan aplikasi
      </h3>
      <p className="akun-kartu__isi">
        Versi {s.versiBerjalan} · {s.jenis === "apk" ? "aplikasi Android" : "aplikasi web"}
      </p>
      <p className="akun-kartu__isi" aria-live="polite" aria-atomic="true">
        {keadaan}
      </p>
      {(s.tahap === "apk_tersedia" || s.tahap === "apk_siap") && !s.perluCopot && s.pesan && <p className="akun-kartu__isi">{s.pesan}</p>}
      {(s.tahap === "mengunduh" || s.tahap === "apk_mengunduh") && s.total > 0 && (
        <progress className="akun-kartu__progres" max={100} value={persen} aria-label="Kemajuan unduhan" />
      )}
      <div className="akun-kartu__tombol">
        {s.tahap === "siap" ? (
          <button type="button" className="btn-primary akun-tombol tombol-penuh" onClick={() => void muatUlangKeVersiBaru()}>
            <RefreshCw size={18} aria-hidden="true" /> Muat ulang sekarang
          </button>
        ) : s.tahap === "apk_siap" ? (
          <button type="button" className="btn-primary akun-tombol tombol-penuh" onClick={() => void pasangApkTerunduh()}>
            <Download size={18} aria-hidden="true" /> Pasang pembaruan
          </button>
        ) : s.tahap === "web_tersedia" || (s.tahap === "apk_tersedia" && !s.perluCopot) ? (
          <button type="button" className="btn-primary akun-tombol tombol-penuh" onClick={() => void unduhPembaruan()}>
            <Download size={18} aria-hidden="true" /> {s.tahap === "web_tersedia" ? "Perbarui tanpa instal ulang" : "Perbarui APK sekarang"}
          </button>
        ) : (
          <button
            type="button"
            className="btn-secondary akun-tombol tombol-penuh"
            disabled={sibuk}
            onClick={() => void periksaPembaruanSekarang()}
          >
            <RefreshCw size={18} aria-hidden="true" /> {sibuk ? "Sedang berjalan…" : "Periksa pembaruan"}
          </button>
        )}
      </div>
    </section>
  );
};
