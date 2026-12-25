import { bulatkanSen, DESIMAL_UANG } from "./angkaIndonesia";
/**
 * Preferensi aplikasi terpusat: Tampilan (Siang / Malam / Ikuti Sistem), Bahasa (ID / EN),
 * Kurs & Mata Uang tampilan, Gaya & Ukuran Font, Getar (Haptic), Suara interaksi,
 * Format nominal ringkas, Hemat gerak, serta preferensi pusat harga aset.
 *
 * Catatan integritas data: semua angka transaksi dan aset tetap disimpan kanonik dalam IDR
 * agar spreadsheet Google Drive dan dokumen SPJ tidak pernah tercampur atau berubah kurs.
 */

export type ModeTampilan = "siang" | "malam" | "sistem";
export type BahasaId = "id" | "en";
export type KodeMataUang = "IDR" | "USD" | "SGD" | "MYR" | "EUR" | "JPY";
export type GayaFont = "jakarta" | "grotesk" | "struk";
export type UkuranTeks = "kecil" | "normal" | "besar";
export type IntensitasGetar = "ringan" | "sedang" | "tegas";
export type ProfilSuara = "kasir" | "minimal" | "arcade";
/** Karakter yang menemani di aplikasi. */
export type TokohCuan = "cowok" | "cewek";
export type IntervalHargaMenit = 0 | 15 | 30 | 60;
export type ModeValuasiEmas = "jual" | "buyback";

export interface PreferensiAplikasi {
  modeTampilan: ModeTampilan;
  bahasa: BahasaId;
  mataUang: KodeMataUang;
  /** Nilai 1 IDR dalam mata uang tersebut (mis. USD ≈ 1/16200). */
  kursPerIdr: Record<KodeMataUang, number>;
  waktuKurs?: string;
  gayaFont: GayaFont;
  ukuranTeks: UkuranTeks;
  getarAktif: boolean;
  intensitasGetar: IntensitasGetar;
  suaraAktif: boolean;
  volumeSuara: number;
  profilSuara: ProfilSuara;
  tokohCuan: TokohCuan;
  formatRingkas: boolean;
  hematGerak: boolean;
  intervalHargaMenit: IntervalHargaMenit;
  modeValuasiEmas: ModeValuasiEmas;
}

export const PREFERENSI_KEY = "keuangan-preferensi-aplikasi";

export interface InfoMataUang {
  kode: KodeMataUang;
  simbol: string;
  nama: string;
  desimal: number;
  defaultIdrPerUnit: number;
}

export const DAFTAR_MATA_UANG: InfoMataUang[] = [
  { kode: "IDR", simbol: "Rp", nama: "Rupiah Indonesia", desimal: 0, defaultIdrPerUnit: 1 },
  { kode: "USD", simbol: "$", nama: "Dolar AS", desimal: 2, defaultIdrPerUnit: 16200 },
  { kode: "SGD", simbol: "S$", nama: "Dolar Singapura", desimal: 2, defaultIdrPerUnit: 12100 },
  { kode: "MYR", simbol: "RM", nama: "Ringgit Malaysia", desimal: 2, defaultIdrPerUnit: 3650 },
  { kode: "EUR", simbol: "€", nama: "Euro", desimal: 2, defaultIdrPerUnit: 17600 },
  { kode: "JPY", simbol: "¥", nama: "Yen Jepang", desimal: 0, defaultIdrPerUnit: 106 },
];

export const KURS_DEFAULT: Record<KodeMataUang, number> = {
  IDR: 1,
  USD: 1 / 16200,
  SGD: 1 / 12100,
  MYR: 1 / 3650,
  EUR: 1 / 17600,
  JPY: 1 / 106,
};

export const PREFERENSI_DEFAULT: PreferensiAplikasi = {
  modeTampilan: "siang",
  bahasa: "id",
  mataUang: "IDR",
  kursPerIdr: { ...KURS_DEFAULT },
  gayaFont: "jakarta",
  ukuranTeks: "normal",
  getarAktif: true,
  intensitasGetar: "sedang",
  suaraAktif: true,
  volumeSuara: 0.7,
  profilSuara: "kasir",
  tokohCuan: "cowok",
  formatRingkas: false,
  hematGerak: false,
  intervalHargaMenit: 30,
  modeValuasiEmas: "jual",
};

type PendengarPreferensi = (p: PreferensiAplikasi) => void;
const pendengar = new Set<PendengarPreferensi>();
let cachePreferensi: PreferensiAplikasi | null = null;

export function normalisasiPreferensi(raw: Partial<PreferensiAplikasi> | null | undefined): PreferensiAplikasi {
  const src = raw && typeof raw === "object" ? raw : {};
  const modeValid: ModeTampilan[] = ["siang", "malam", "sistem"];
  const bahasaValid: BahasaId[] = ["id", "en"];
  const mataUangValid: KodeMataUang[] = ["IDR", "USD", "SGD", "MYR", "EUR", "JPY"];
  const fontValid: GayaFont[] = ["jakarta", "grotesk", "struk"];
  const ukuranValid: UkuranTeks[] = ["kecil", "normal", "besar"];
  const getarValid: IntensitasGetar[] = ["ringan", "sedang", "tegas"];
  const suaraValid: ProfilSuara[] = ["kasir", "minimal", "arcade"];
  const intervalValid: IntervalHargaMenit[] = [0, 15, 30, 60];
  const valValid: ModeValuasiEmas[] = ["jual", "buyback"];

  const kursGabung: Record<KodeMataUang, number> = { ...KURS_DEFAULT };
  if (src.kursPerIdr && typeof src.kursPerIdr === "object") {
    for (const kode of mataUangValid) {
      const v = Number((src.kursPerIdr as Record<string, unknown>)[kode]);
      if (Number.isFinite(v) && v > 0) kursGabung[kode] = v;
    }
  }
  kursGabung.IDR = 1;

  const vol = Number(src.volumeSuara);

  return {
    modeTampilan: modeValid.includes(src.modeTampilan as ModeTampilan) ? (src.modeTampilan as ModeTampilan) : PREFERENSI_DEFAULT.modeTampilan,
    bahasa: bahasaValid.includes(src.bahasa as BahasaId) ? (src.bahasa as BahasaId) : PREFERENSI_DEFAULT.bahasa,
    mataUang: mataUangValid.includes(src.mataUang as KodeMataUang) ? (src.mataUang as KodeMataUang) : PREFERENSI_DEFAULT.mataUang,
    kursPerIdr: kursGabung,
    waktuKurs: typeof src.waktuKurs === "string" ? src.waktuKurs : undefined,
    gayaFont: fontValid.includes(src.gayaFont as GayaFont) ? (src.gayaFont as GayaFont) : PREFERENSI_DEFAULT.gayaFont,
    ukuranTeks: ukuranValid.includes(src.ukuranTeks as UkuranTeks) ? (src.ukuranTeks as UkuranTeks) : PREFERENSI_DEFAULT.ukuranTeks,
    getarAktif: typeof src.getarAktif === "boolean" ? src.getarAktif : PREFERENSI_DEFAULT.getarAktif,
    intensitasGetar: getarValid.includes(src.intensitasGetar as IntensitasGetar) ? (src.intensitasGetar as IntensitasGetar) : PREFERENSI_DEFAULT.intensitasGetar,
    suaraAktif: typeof src.suaraAktif === "boolean" ? src.suaraAktif : PREFERENSI_DEFAULT.suaraAktif,
    volumeSuara: Number.isFinite(vol) ? Math.max(0.1, Math.min(1, vol)) : PREFERENSI_DEFAULT.volumeSuara,
    profilSuara: suaraValid.includes(src.profilSuara as ProfilSuara) ? (src.profilSuara as ProfilSuara) : PREFERENSI_DEFAULT.profilSuara,
    tokohCuan: src.tokohCuan === "cewek" ? "cewek" : PREFERENSI_DEFAULT.tokohCuan,
    formatRingkas: typeof src.formatRingkas === "boolean" ? src.formatRingkas : PREFERENSI_DEFAULT.formatRingkas,
    hematGerak: typeof src.hematGerak === "boolean" ? src.hematGerak : PREFERENSI_DEFAULT.hematGerak,
    intervalHargaMenit: intervalValid.includes(src.intervalHargaMenit as IntervalHargaMenit) ? (src.intervalHargaMenit as IntervalHargaMenit) : PREFERENSI_DEFAULT.intervalHargaMenit,
    modeValuasiEmas: valValid.includes(src.modeValuasiEmas as ModeValuasiEmas) ? (src.modeValuasiEmas as ModeValuasiEmas) : PREFERENSI_DEFAULT.modeValuasiEmas,
  };
}

export function muatPreferensiAplikasi(): PreferensiAplikasi {
  if (cachePreferensi) return cachePreferensi;
  try {
    if (typeof localStorage !== "undefined") {
      const mentah = localStorage.getItem(PREFERENSI_KEY);
      if (mentah) {
        cachePreferensi = normalisasiPreferensi(JSON.parse(mentah));
        return cachePreferensi;
      }
    }
  } catch {
    /* abaikan galat parse storage */
  }
  cachePreferensi = { ...PREFERENSI_DEFAULT, kursPerIdr: { ...KURS_DEFAULT } };
  return cachePreferensi;
}

export function simpanPreferensiAplikasi(baru: PreferensiAplikasi): PreferensiAplikasi {
  const bersih = normalisasiPreferensi(baru);
  cachePreferensi = bersih;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PREFERENSI_KEY, JSON.stringify(bersih));
    }
  } catch {
    /* abaikan kuota storage */
  }
  terapkanPreferensiKeDokumen(bersih);
  pendengar.forEach((fn) => fn(bersih));
  return bersih;
}

export function perbaruiPreferensiAplikasi(sebagian: Partial<PreferensiAplikasi>): PreferensiAplikasi {
  const sekarang = muatPreferensiAplikasi();
  return simpanPreferensiAplikasi({
    ...sekarang,
    ...sebagian,
    kursPerIdr: sebagian.kursPerIdr
      ? { ...sekarang.kursPerIdr, ...sebagian.kursPerIdr }
      : sekarang.kursPerIdr,
  });
}

export function resetPreferensiAplikasi(): PreferensiAplikasi {
  return simpanPreferensiAplikasi({ ...PREFERENSI_DEFAULT, kursPerIdr: { ...KURS_DEFAULT } });
}

export function langganPreferensiAplikasi(fn: PendengarPreferensi): () => void {
  pendengar.add(fn);
  return () => {
    pendengar.delete(fn);
  };
}

/** Resolusi mode tampilan aktual ("siang" atau "malam") termasuk bila pengguna memilih "sistem". */
export function resolusiModeTampilan(mode: ModeTampilan): "siang" | "malam" {
  if (mode === "siang" || mode === "malam") return mode;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "malam" : "siang";
  }
  return "siang";
}

/** Pasang atribut tema Neo-Brutalism solid ke elemen <html>. */
export function terapkanPreferensiKeDokumen(p: PreferensiAplikasi): void {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  const modeAktual = resolusiModeTampilan(p.modeTampilan);
  html.dataset.tema = "neobrutalism";
  html.dataset.mode = modeAktual;
  html.dataset.font = p.gayaFont;
  html.dataset.ukuranTeks = p.ukuranTeks;
  html.dataset.hematGerak = p.hematGerak ? "ya" : "tidak";
  html.lang = p.bahasa;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", modeAktual === "malam" ? "#232836" : "#FFD43B");
  }
}

/**
 * Mengambil kurs terbaru dari CDN currency-api (CORS terbuka, tanpa kunci API).
 * Mengembalikan peta kursPerIdr lengkap (1 IDR -> mata uang target).
 */
export async function perbaruiKursOtomatis(
  fetchImpl: typeof fetch = fetch
): Promise<{ kursPerIdr: Record<KodeMataUang, number>; waktu: string }> {
  const res = await fetchImpl(
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/idr.json",
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`Gagal memuat kurs (HTTP ${res.status})`);
  const data = (await res.json()) as { idr?: Record<string, number> };
  const idr = data?.idr || {};
  const hasil: Record<KodeMataUang, number> = { ...KURS_DEFAULT };
  const peta: Array<[KodeMataUang, string]> = [
    ["USD", "usd"],
    ["SGD", "sgd"],
    ["MYR", "myr"],
    ["EUR", "eur"],
    ["JPY", "jpy"],
  ];
  for (const [kode, kunci] of peta) {
    const val = Number(idr[kunci]);
    if (Number.isFinite(val) && val > 0) hasil[kode] = val;
  }
  hasil.IDR = 1;
  return { kursPerIdr: hasil, waktu: new Date().toISOString() };
}

/**
 * Format angka IDR menjadi string mata uang sesuai preferensi aktif pengguna.
 * Untuk dokumen resmi SPJ / cetak, tetap gunakan formatRupiahIdr() agar selalu Rupiah.
 */
export function formatUangPreferensi(
  nominalIdr: number,
  opsi?: {
    preferensi?: PreferensiAplikasi;
    ringkas?: boolean;
    bertanda?: boolean;
    paksaIdr?: boolean;
  }
): string {
  const pref = opsi?.preferensi ?? muatPreferensiAplikasi();
  const nilai = Number(nominalIdr) || 0;
  const kode: KodeMataUang = opsi?.paksaIdr ? "IDR" : pref.mataUang;
  const info = DAFTAR_MATA_UANG.find((m) => m.kode === kode) ?? DAFTAR_MATA_UANG[0];
  const faktor = kode === "IDR" ? 1 : pref.kursPerIdr[kode] || KURS_DEFAULT[kode];
  const dikonversi = nilai * faktor;
  const abs = Math.abs(dikonversi);
  const negatif = nilai < 0;
  const tanda = opsi?.bertanda ? (negatif ? "−" : nilai > 0 ? "+" : "") : negatif ? "−" : "";
  const lokal = pref.bahasa === "en" ? "en-US" : "id-ID";
  const pakaiRingkas = Boolean(opsi?.ringkas ?? false);

  if (pakaiRingkas && kode === "IDR") {
    if (abs >= 1_000_000_000) {
      return `${tanda}Rp ${(abs / 1_000_000_000).toLocaleString(lokal, { maximumFractionDigits: 2 })} M`;
    }
    if (abs >= 1_000_000) {
      return `${tanda}Rp ${(abs / 1_000_000).toLocaleString(lokal, { maximumFractionDigits: 2 })} jt`;
    }
  } else if (pakaiRingkas && kode !== "IDR" && abs >= 1_000_000) {
    const spasi = info.simbol.length > 1 ? " " : "";
    return `${tanda}${info.simbol}${spasi}${(abs / 1_000_000).toLocaleString(lokal, { maximumFractionDigits: 2 })}M`;
  }

  const spasi = info.kode === "IDR" || info.kode === "MYR" ? " " : "";
  // Rupiah bulat tampil tanpa pecahan; sen hanya tampil bila memang ada.
  const desimal = kode === "IDR" && !Number.isInteger(bulatkanSen(abs)) ? DESIMAL_UANG : info.desimal;
  const teksAngka = (desimal === 0 ? Math.round(abs) : abs).toLocaleString(lokal, {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
  return `${tanda}${info.simbol}${spasi}${teksAngka}`;
}

export function lokalBahasa(bahasa?: BahasaId): string {
  const b = bahasa ?? muatPreferensiAplikasi().bahasa;
  return b === "en" ? "en-US" : "id-ID";
}

/* ---------- Kamus Bahasa Indonesia & English ---------- */

const KAMUS = {
  id: {
    nav_riwayat: "Riwayat",
    nav_aset: "Aset",
    nav_grafik: "Grafik",
    nav_pengaturan: "Pengaturan",
    nav_saya: "Saya",
    nav_tambah: "Tambah transaksi",
    topbar_keluar: "Keluar",
    topbar_masuk: "Masuk",
    topbar_saldo: "Saldo",
    topbar_drive: "Drive",
    topbar_akun: "Akun",
    tab_transaksi: "Transaksi",
    tab_utang: "Utang Piutang",
    tab_target: "Target Tabungan",
    semua_dana: "Semua Dana",
    dana_pribadi: "Dana Pribadi",
    dana_kegiatan: "Dana Kegiatan",
    ringkasan_harian: "Ringkasan Harian (Ketuk untuk rincian)",
    buka_semua: "Buka Semua",
    tutup_semua: "Tutup Semua",
    lihat_rincian: "Lihat rincian",
    tutup_rincian: "Tutup rincian",
    menu_pengaturan: "Pengaturan",
    menu_dokumen_spj: "Laporan Kegiatan",
    menu_sinkron: "Sinkron",
    menu_akun: "Akun",
    menu_depresiasi: "Depresiasi",
    menu_keluarga: "Keluarga",
    menu_rutin: "Rutin",
    menu_keamanan: "Keamanan",
    aset_total: "Total Nilai Aset",
    aset_pusat_harga: "Pusat Update Harga Aset",
    aset_perbarui: "Perbarui",
    aset_tambah: "+ Tambah Aset",
    mode_siang: "Siang",
    mode_malam: "Malam",
    mode_sistem: "Sistem",
  },
  en: {
    nav_riwayat: "History",
    nav_aset: "Assets",
    nav_grafik: "Charts",
    nav_pengaturan: "Settings",
    nav_saya: "Me",
    nav_tambah: "Add transaction",
    topbar_keluar: "Expense",
    topbar_masuk: "Income",
    topbar_saldo: "Balance",
    topbar_drive: "Drive",
    topbar_akun: "Account",
    tab_transaksi: "History",
    tab_utang: "Debts",
    tab_target: "Goals",
    semua_dana: "All Funds",
    dana_pribadi: "Personal Fund",
    dana_kegiatan: "Activity Fund",
    ringkasan_harian: "Daily Overview (tap for details)",
    buka_semua: "Expand All",
    tutup_semua: "Collapse All",
    lihat_rincian: "Show details",
    tutup_rincian: "Hide details",
    menu_pengaturan: "Settings",
    menu_dokumen_spj: "Activity Report",
    menu_sinkron: "Sync",
    menu_akun: "Account",
    menu_depresiasi: "Depreciation",
    menu_keluarga: "Family",
    menu_rutin: "Recurring",
    menu_keamanan: "Security",
    aset_total: "Total Asset Value",
    aset_pusat_harga: "Asset Price Update Center",
    aset_perbarui: "Update Prices",
    aset_tambah: "+ Add Asset",
    mode_siang: "Day",
    mode_malam: "Night",
    mode_sistem: "System",
  },
} as const;

export type KunciKamus = keyof (typeof KAMUS)["id"];

export function teks(kunci: KunciKamus, bahasa?: BahasaId): string {
  const b = bahasa ?? muatPreferensiAplikasi().bahasa;
  return KAMUS[b][kunci] ?? KAMUS.id[kunci];
}
