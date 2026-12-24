/** Pilihan "Periode Cepat" di Parameter Laporan Kegiatan, dihitung memakai tanggal setempat (bukan UTC). */
export type PeriodeCepat = "bulan-ini" | "bulan-lalu" | "tahun-ini" | "semua";

export const PILIHAN_PERIODE: { value: PeriodeCepat; label: string }[] = [
  { value: "bulan-ini", label: "Bulan Ini" },
  { value: "bulan-lalu", label: "Bulan Lalu" },
  { value: "tahun-ini", label: "Tahun Ini" },
  { value: "semua", label: "Sepanjang Waktu" },
];

const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function rentangPeriode(tipe: PeriodeCepat, kini: Date = new Date()): { mulai: string; selesai: string } {
  const th = kini.getFullYear();
  const bl = kini.getMonth();
  switch (tipe) {
    case "bulan-ini":
      return { mulai: iso(new Date(th, bl, 1)), selesai: iso(kini) };
    case "bulan-lalu":
      return { mulai: iso(new Date(th, bl - 1, 1)), selesai: iso(new Date(th, bl, 0)) };
    case "tahun-ini":
      return { mulai: `${th}-01-01`, selesai: iso(kini) };
    case "semua":
      return { mulai: "2020-01-01", selesai: iso(kini) };
  }
}
