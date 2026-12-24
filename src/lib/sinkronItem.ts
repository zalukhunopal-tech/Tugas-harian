/**
 * TAHAP 25 (Des 2026): hapus, ubah dan tambah ikut ke Drive untuk data selain transaksi
 * (aset, utang piutang, target tabungan, depresiasi, jadwal Rutin).
 *
 * - Setiap item mendapat `diubah` (ISO) saat isinya berubah; saat menyatukan HP dan Drive, yang diubah paling akhir menang.
 * - Item yang dihapus dicatat per jenis (catatan hapus hanya bertambah) dan ikut ke Sinkron.json, jadi tidak muncul lagi
 *   dari Drive atau dari HP lain.
 * Fungsi di sini murni (tanpa penyimpanan) supaya mudah diuji.
 */

export type JenisItemSinkron = "aset" | "utang" | "target" | "penyusutan" | "rutin";
export const JENIS_ITEM_SINKRON: JenisItemSinkron[] = ["aset", "utang", "target", "penyusutan", "rutin"];
export type RekamTerhapus = Partial<Record<JenisItemSinkron, string[]>>;

interface ItemBerId {
  id: string;
  diubah?: string;
}

function isiTanpaWaktu(x: unknown): string {
  if (!x || typeof x !== "object") return JSON.stringify(x);
  const { diubah: _d, ...sisa } = x as Record<string, unknown>;
  return JSON.stringify(sisa);
}

/**
 * Memberi `diubah` pada item yang baru atau isinya berubah dibanding daftar tersimpan. Item yang isinya sama memakai
 * waktu lama (supaya simpan ulang tanpa perubahan tidak membuatnya tampak lebih baru). Item yang sudah membawa waktu
 * berbeda (mis. hasil tarik dari Drive) dibiarkan.
 */
export function stempelPerubahan<T extends ItemBerId>(lama: T[] | undefined, baru: T[], waktu: string = new Date().toISOString()): T[] {
  if (!Array.isArray(baru)) return baru;
  const peta = new Map<string, T>();
  for (const x of Array.isArray(lama) ? lama : []) if (x && x.id) peta.set(x.id, x);
  return baru.map((x) => {
    if (!x || !x.id) return x;
    const sebelum = peta.get(x.id);
    if (sebelum && isiTanpaWaktu(sebelum) === isiTanpaWaktu(x)) {
      return sebelum.diubah && x.diubah !== sebelum.diubah ? { ...x, diubah: sebelum.diubah } : x;
    }
    if (sebelum && x.diubah && x.diubah !== sebelum.diubah) return x;
    if (!sebelum && x.diubah) return x;
    return { ...x, diubah: waktu };
  });
}

/** ID yang ada di daftar lama tetapi tidak ada lagi di daftar baru. */
export function idYangHilang(lama: ItemBerId[] | undefined, baru: ItemBerId[] | undefined): string[] {
  const ada = new Set((baru ?? []).map((x) => x?.id).filter(Boolean));
  return (lama ?? []).map((x) => x?.id).filter((id): id is string => Boolean(id) && !ada.has(id));
}

/**
 * Menyatukan daftar di HP dan di Drive per item: item yang tercatat dihapus dibuang, yang hanya ada di satu sisi tetap
 * ada, dan bila ada di keduanya yang `diubah`-nya paling akhir menang (tanpa waktu di kedua sisi: isi HP didahulukan).
 */
export function gabungDaftarItem<T extends ItemBerId>(lokal: T[] | undefined, remote: T[] | undefined, terhapus?: Iterable<string>): T[] {
  const mati = new Set(terhapus ?? []);
  const petaRemote = new Map<string, T>();
  for (const r of Array.isArray(remote) ? remote : []) if (r && r.id && !mati.has(r.id)) petaRemote.set(r.id, r);
  const hasil: T[] = [];
  const sudah = new Set<string>();
  for (const l of Array.isArray(lokal) ? lokal : []) {
    if (!l || !l.id || mati.has(l.id) || sudah.has(l.id)) continue;
    sudah.add(l.id);
    const r = petaRemote.get(l.id);
    if (!r) {
      hasil.push(l);
      continue;
    }
    const wl = l.diubah ?? "";
    const wr = r.diubah ?? "";
    hasil.push(wr > wl ? r : wl > wr ? l : ({ ...r, ...l } as T));
  }
  for (const [id, r] of petaRemote) if (!sudah.has(id)) hasil.push(r);
  return hasil;
}

/** Menyatukan dua catatan hapus per jenis (hanya bertambah). */
export function gabungRekamTerhapus(...daftar: Array<RekamTerhapus | undefined | null>): RekamTerhapus {
  const hasil: RekamTerhapus = {};
  for (const jenis of JENIS_ITEM_SINKRON) {
    const s = new Set<string>();
    for (const r of daftar) for (const id of Array.isArray(r?.[jenis]) ? r![jenis]! : []) if (typeof id === "string" && id) s.add(id);
    if (s.size) hasil[jenis] = Array.from(s);
  }
  return hasil;
}

/** Membuang item yang tercatat dihapus. */
export function saringTerhapus<T extends ItemBerId>(daftar: T[] | undefined, terhapus?: string[]): T[] {
  const mati = new Set(terhapus ?? []);
  return (Array.isArray(daftar) ? daftar : []).filter((x) => x && !mati.has(x.id));
}
