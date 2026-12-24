import type { AppLockConfig } from "../types";
import { verifyPin } from "./appLock";
import { masukDenganTitikTapak, type AkunTitikTapak, type HasilMasuk } from "./akunTitikTapak";

/**
 * Syarat "Reset ulang data": password aplikasi, bukan lagi mengetik kata RESET.
 * - "sandi": masuk dengan akun Titik Tapak, jadi kata sandinya diperiksa ulang ke server yang sama dengan layar masuk.
 * - "pin": tanpa akun Titik Tapak tetapi Kunci Aplikasi aktif, jadi PIN-nya yang diperiksa (di perangkat, tanpa internet).
 * - "belum": tidak punya keduanya; reset ditahan sampai PIN dibuat.
 */
export type CaraVerifikasiReset = "sandi" | "pin" | "belum";

export function caraVerifikasiReset(
  akun: AkunTitikTapak | null,
  masukAktif: boolean,
  kunci: AppLockConfig | null | undefined
): CaraVerifikasiReset {
  if (akun && masukAktif) return "sandi";
  if (kunci?.enabled && kunci.pinHash) return "pin";
  return "belum";
}

export type HasilVerifikasiReset = { status: "cocok" } | { status: "perlu-kode" } | { status: "gagal"; pesan: string };

interface BahanVerifikasi {
  cara: CaraVerifikasiReset;
  isian: string;
  kode?: string;
  akun: AkunTitikTapak | null;
  kunci: AppLockConfig | null | undefined;
}

/** Hanya "cocok" yang boleh dilanjutkan dengan penghapusan; galat apa pun dianggap gagal. */
export async function verifikasiReset(
  { cara, isian, kode = "", akun, kunci }: BahanVerifikasi,
  periksaSandi: (email: string, sandi: string, kode: string) => Promise<HasilMasuk> = masukDenganTitikTapak
): Promise<HasilVerifikasiReset> {
  try {
    if (cara === "sandi" && akun) {
      if (!isian) return { status: "gagal", pesan: "Isi kata sandi aplikasi." };
      const hasil = await periksaSandi(akun.email, isian, kode);
      if (hasil.status === "berhasil") return { status: "cocok" };
      if (hasil.status === "perlu-kode") return { status: "perlu-kode" };
      return {
        status: "gagal",
        pesan: hasil.pesan === "Email atau kata sandi salah." ? "Kata sandi salah. Tidak ada data yang dihapus." : hasil.pesan,
      };
    }
    if (cara === "pin" && kunci) {
      if (!isian) return { status: "gagal", pesan: "Isi PIN aplikasi." };
      return (await verifyPin(isian, kunci))
        ? { status: "cocok" }
        : { status: "gagal", pesan: "PIN salah. Tidak ada data yang dihapus." };
    }
    return { status: "gagal", pesan: "Buat PIN aplikasi dulu sebelum mereset data." };
  } catch {
    return { status: "gagal", pesan: "Password belum bisa diperiksa. Tidak ada data yang dihapus." };
  }
}
