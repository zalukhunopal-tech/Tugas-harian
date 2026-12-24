/**
 * Tahap 26: reset data yang ikut mengosongkan isi folder Keuangan di Google Drive.
 *
 * Perangkat yang mereset menulis waktu reset (`resetPada`) ke Sinkron.json. Perangkat lain yang belum melihat waktu itu
 * membuang data lamanya saat tarik berikutnya (yang terakhir diubah sebelum reset) dan menahan kirim sampai sudah tarik,
 * supaya data lama tidak terkirim balik ke Drive. Waktu reset yang sudah terlihat dicatat per folder Keuangan.
 */

/** Kunci localStorage: peta id folder Keuangan -> waktu reset (ISO) yang sudah diterapkan di perangkat ini. */
export const KUNCI_RESET_DRIVE = "keuangan_reset_drive";

type PetaReset = Record<string, string>;

function muatPeta(): PetaReset {
  try {
    const raw = localStorage.getItem(KUNCI_RESET_DRIVE);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" && !Array.isArray(data) ? (data as PetaReset) : {};
  } catch {
    return {};
  }
}

export function muatResetTerlihat(folderId: string): string | undefined {
  const v = muatPeta()[folderId];
  return typeof v === "string" && v ? v : undefined;
}

export function simpanResetTerlihat(folderId: string, waktu: string): void {
  try {
    const peta = muatPeta();
    if (peta[folderId] && peta[folderId] >= waktu) return;
    peta[folderId] = waktu;
    localStorage.setItem(KUNCI_RESET_DRIVE, JSON.stringify(peta));
  } catch {
    // penyimpanan tak tersedia; tarik berikutnya menerapkan reset lagi, yang tidak merugikan
  }
}

/** Drive sudah direset sesudah yang terakhir diterapkan di perangkat ini? */
export function perluTerapkanReset(resetDrive: string | undefined, terlihat: string | undefined): boolean {
  return typeof resetDrive === "string" && resetDrive.length > 0 && (!terlihat || resetDrive > terlihat);
}

/** Hanya yang diubah sesudah reset yang dipertahankan; tanpa waktu ubah dianggap data lama. */
export function saringSetelahReset<T extends { diubah?: string }>(daftar: T[] | undefined | null, resetPada: string): T[] {
  return (Array.isArray(daftar) ? daftar : []).filter((x) => typeof x?.diubah === "string" && x.diubah > resetPada);
}

const dua = (n: number) => String(n).padStart(2, "0");

/** Nama file cadangan di folder Keuangan, memakai jam perangkat. Tidak memuat kata yang dikenali sebagai berkas data. */
export function namaFileCadanganReset(waktu: Date): string {
  const tgl = `${waktu.getFullYear()}-${dua(waktu.getMonth() + 1)}-${dua(waktu.getDate())}`;
  return `Cadangan sebelum reset ${tgl} ${dua(waktu.getHours())}.${dua(waktu.getMinutes())}.json`;
}
