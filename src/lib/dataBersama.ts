/**
 * TAHAP 27 (Des 2026): kelola data bersama. Dua akun Google memakai SATU folder Keuangan yang sama.
 *
 * - Pemilik memberi izin ubah atas folder Keuangan miliknya kepada akun lain (menu Keluarga). Akun lain itu menyetujuinya
 *   dengan "Sambungkan"; sejak itu aplikasinya membaca dan menulis folder pemilik, bukan foldernya sendiri.
 * - Data akun yang menyambung TIDAK disentuh: data bersama disimpan di partisi lokal terpisah dan folder Keuangan
 *   miliknya sendiri dibiarkan. Saat sambungan diputus, aplikasi kembali ke data itu.
 * - PIN, foto profil, dan pengaturan pribadi lain tetap memakai partisi akun masing-masing.
 *
 * Modul ini hanya logika lokal (tanpa Google); pemanggilan Drive ada di dataBersamaDrive.ts.
 */
import { ambilIdAkunAktif } from "./multiAkun";

export const KUNCI_DATA_BERSAMA = "keuangan_data_bersama";

export interface TautanBersama {
  folderId: string;
  pemilikEmail: string;
  pemilikNama: string;
  /** Waktu ISO saat disambungkan. */
  sejak: string;
  /** Data milik sendiri menunggu disalin ke data bersama sesudah tarik pertama berhasil lengkap. */
  gabungTertunda?: boolean;
}

/** Kunci yang isinya data keuangan bersama. Selain ini (PIN, foto profil, selera) selalu milik akun sendiri. */
const KUNCI_BERSAMA = new Set([
  "pengeluaran-harian",
  "pengeluaran-harian-anggaran",
  "keuangan-aset",
  "keuangan-aset-cadangan",
  "keuangan-harga",
  "keuangan-transaksi-berulang",
  "keuangan-pengaturan",
  "keuangan-utang-piutang",
  "keuangan-target-tabungan",
  "keuangan-profil-pelapor",
  "keuangan-daftar-kegiatan",
  "keuangan-laporan-kegiatan",
  "keuangan-laporan-agenda",
  "keuangan-daftar-staf",
  "keuangan_terhapus_ids",
  "keuangan_item_terhapus",
  "keuangan-timesheet-indeks",
  "keuangan-jejak-timesheet",
  "keuangan-mencurigakan-diabaikan",
  "keuangan-ganda-diabaikan",
]);

function muatPeta(): Record<string, TautanBersama> {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_DATA_BERSAMA) || "{}");
    return d && typeof d === "object" && !Array.isArray(d) ? d : {};
  } catch {
    return {};
  }
}

/** Sambungan akun yang sedang aktif, atau null bila akun memakai datanya sendiri. */
export function tautanBersamaAktif(): TautanBersama | null {
  const id = ambilIdAkunAktif();
  if (!id) return null;
  const t = muatPeta()[id];
  return t && typeof t.folderId === "string" && t.folderId ? t : null;
}

export function simpanTautanBersama(tautan: TautanBersama): void {
  const id = ambilIdAkunAktif();
  if (!id) throw new Error("Belum masuk Google.");
  localStorage.setItem(KUNCI_DATA_BERSAMA, JSON.stringify({ ...muatPeta(), [id]: tautan }));
}

function awalanPartisi(idAkun: string, folderId: string): string {
  return `keuangan_u_${idAkun}_bersama_${folderId}_`;
}

/** Awalan kunci lokal untuk data bersama; null bila kunci itu harus memakai partisi akun sendiri. */
export function awalanKunciBersama(kunci: string): string | null {
  if (!KUNCI_BERSAMA.has(kunci)) return null;
  const t = tautanBersamaAktif();
  const id = ambilIdAkunAktif();
  return t && id ? awalanPartisi(id, t.folderId) : null;
}

/** Putuskan di perangkat ini: buang salinan lokal data bersama lalu kembali ke data milik sendiri. */
export function hapusTautanBersama(): void {
  const id = ambilIdAkunAktif();
  const t = tautanBersamaAktif();
  if (!id || !t) return;
  const peta = muatPeta();
  delete peta[id];
  localStorage.setItem(KUNCI_DATA_BERSAMA, JSON.stringify(peta));
  const awalan = awalanPartisi(id, t.folderId);
  const kunci: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(awalan)) kunci.push(k);
  }
  kunci.forEach((k) => localStorage.removeItem(k));
}

/** Jalankan pembacaan dengan partisi milik sendiri walau sedang tersambung (sinkron, tanpa await di dalamnya). */
export function denganDataSendiri<T>(baca: () => T): T {
  const mentah = localStorage.getItem(KUNCI_DATA_BERSAMA);
  if (!mentah) return baca();
  localStorage.removeItem(KUNCI_DATA_BERSAMA);
  try {
    return baca();
  } finally {
    localStorage.setItem(KUNCI_DATA_BERSAMA, mentah);
  }
}

/**
 * Item milik sendiri yang belum ada di data bersama, diberi waktu sekarang supaya tidak dianggap data lama. Yang id-nya
 * sudah ada atau sudah pernah dihapus di data bersama tidak disalin, jadi isi pemilik tidak pernah tertimpa.
 */
export function pilihUntukDigabung<T extends { id: string; diubah?: string }>(
  milikSendiri: T[] | undefined,
  bersama: T[] | undefined,
  terhapus: Iterable<string> = [],
  waktu: string = new Date().toISOString()
): T[] {
  const lewati = new Set<string>([...(bersama ?? []).map((x) => x.id), ...terhapus]);
  return (milikSendiri ?? []).filter((x) => x?.id && !lewati.has(x.id)).map((x) => ({ ...x, diubah: waktu }));
}

interface BerWaktu {
  id: string;
  diubah?: string;
}

/** Ada item di `gabungan` yang belum ada di Drive, atau yang di sini lebih baru? */
export function adaYangBelumTerkirim(gabungan: BerWaktu[] | undefined, drive: BerWaktu[] | undefined): boolean {
  const peta = new Map((drive ?? []).map((x) => [x.id, x.diubah ?? ""]));
  return (gabungan ?? []).some((x) => !peta.has(x.id) || (x.diubah ?? "") > peta.get(x.id)!);
}
