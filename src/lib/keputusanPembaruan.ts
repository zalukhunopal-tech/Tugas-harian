/**
 * Keputusan pembaruan APK Android dari versi.json rilis android-latest (fungsi murni, tanpa plugin).
 * Diuji di scripts/uji_pembaruan_aplikasi.ts; dipakai lib/pembaruanAplikasi.ts.
 */

export const NAMA_BERKAS_AMAN = /^[A-Za-z0-9._-]+$/;

export interface BerkasRilis {
  berkas: string;
  sha256: string;
  ukuran: number;
}

export interface ManifesVersi {
  skema: number;
  versionCode: number;
  versionName: string;
  versiWeb: number;
  sidikNative: string;
  /** SHA-256 sertifikat penanda tangan APK rilis ini; beda dengan yang terpasang = harus copot dulu. */
  sertifikat?: string;
  dibuatPada?: string;
  catatan?: string[];
  apk: BerkasRilis;
  web?: BerkasRilis & { tandaTangan: string };
}

export interface InfoAplikasiNative {
  versionCode: number;
  versionName: string;
  sidikNative: string;
  sertifikat: string;
  versiGagal: number;
  jaringanTerukur: boolean;
  bisaPasangPaket: boolean;
  versiSiap: number;
}

export type KeputusanApk =
  | { jenis: "web"; siapDipakai: boolean }
  | { jenis: "apk"; perluCopot: boolean }
  | { jenis: "terbaru" };

export function putuskanPembaruanApk(m: ManifesVersi, info: InfoAplikasiNative, versiWeb: number): KeputusanApk {
  const sidikSama = !!m.sidikNative && m.sidikNative === info.sidikNative;
  const sertifikatSama = !m.sertifikat || !info.sertifikat || m.sertifikat.toLowerCase() === info.sertifikat.toLowerCase();
  if (sidikSama && sertifikatSama && m.web && m.versiWeb > versiWeb && m.versiWeb !== info.versiGagal) {
    return { jenis: "web", siapDipakai: info.versiSiap >= m.versiWeb };
  }
  // Paket web sudah dipakai (atau tidak ada) dan APK terpasang tidak lebih lama dari rilis: tidak ada yang perlu dipasang.
  if (m.versionCode > info.versionCode && (!sidikSama || !m.web || !sertifikatSama)) {
    return { jenis: "apk", perluCopot: !sertifikatSama };
  }
  return { jenis: "terbaru" };
}

export function uraikanManifes(teks: string): ManifesVersi | null {
  try {
    const m = JSON.parse(teks) as ManifesVersi;
    if (!m || typeof m.versionCode !== "number" || typeof m.versiWeb !== "number" || !m.apk) return null;
    if (!NAMA_BERKAS_AMAN.test(m.apk.berkas) || !/^[0-9a-f]{64}$/i.test(m.apk.sha256)) return null;
    if (m.web && (!NAMA_BERKAS_AMAN.test(m.web.berkas) || !/^[0-9a-f]{64}$/i.test(m.web.sha256) || !m.web.tandaTangan)) {
      delete m.web;
    }
    return m;
  } catch {
    return null;
  }
}

