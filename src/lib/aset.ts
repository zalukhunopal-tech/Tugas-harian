import { AsetItem, DataHarga, HasilHitungAset, RingkasanAset, HargaEmas, HargaKoin } from "../types";
import { bulatkanSen, bulatkanUang } from "./angkaIndonesia";
import { formatRupiah, formatGram, formatKoin } from "./constants";
import type { ModeValuasiEmas } from "./preferensiAplikasi";

export const JENIS_ASET = ["emas", "crypto", "jmo", "investasi"] as const;
/** Pusat update harga hanya menampilkan BTC (ETH dihapus agar pas empat kotak: Emas, BTC, IHSG, JMO). Koin lain tetap diambil bila dimiliki. */
export const KOIN_DEFAULT = ["bitcoin"];
export const HARGA_BASI_MS = 30 * 60 * 1000; // 30 menit (interval bawaan update harga aset)
export const GRAM_PER_TROY_OUNCE = 31.1034768;

/** Peta ID CoinGecko -> simbol ticker untuk sumber cadangan (Currency CDN & Coinbase). */
export const PETA_SIMBOL_KOIN: Record<string, string> = {
  bitcoin: "btc",
  ethereum: "eth",
  solana: "sol",
  binancecoin: "bnb",
  ripple: "xrp",
  cardano: "ada",
  dogecoin: "doge",
  tether: "usdt",
  "usd-coin": "usdc",
  "the-open-network": "ton",
  litecoin: "ltc",
  polkadot: "dot",
  chainlink: "link",
  avalanche: "avax",
  tron: "trx",
  "shiba-inu": "shib",
  "matic-network": "matic",
};

export function waktuMs(w?: string): number {
  if (!w) return 0;
  const t = Date.parse(w);
  return Number.isNaN(t) ? 0 : t;
}

export function bulanAntara(iso?: string, kini: Date = new Date()): number {
  if (!iso) return 0;
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return 0;
  const th = Number(m[1]);
  const bl = Number(m[2]) - 1;
  const tg = Number(m[3]);
  let n = (kini.getFullYear() - th) * 12 + (kini.getMonth() - bl);
  if (kini.getDate() < tg) n -= 1;
  return Math.max(0, n);
}

/**
 * Mengembalikan harga emas aktif: bila pengguna mengisi harga manual, manual diprioritaskan
 * (kecuali pengguna menekan "Reset ke Otomatis" yang menghapus manual.emas).
 */
export function hargaEmasEfektif(harga?: DataHarga): (HargaEmas & { sumber?: string; adalahManual?: boolean }) | null {
  const otomatis = harga?.emas && harga.emas.jual > 0 ? harga.emas : null;
  const manual = harga?.manual?.emas && harga.manual.emas.jual > 0 ? harga.manual.emas : null;
  if (manual) {
    return { ...manual, sumber: manual.sumber || "manual", adalahManual: true };
  }
  return otomatis ? { ...otomatis, adalahManual: false } : null;
}

export function hargaKoin(harga?: DataHarga, koin?: string): (HargaKoin & { adalahManual?: boolean }) | null {
  if (!koin) return null;
  const id = koin.toLowerCase();
  const manual = harga?.manual?.crypto?.[id];
  if (manual && manual.idr > 0) {
    return { ...manual, sumber: manual.sumber || "manual", adalahManual: true };
  }
  const otomatis = harga?.crypto?.[id];
  return otomatis && otomatis.idr > 0 ? { ...otomatis, adalahManual: false } : null;
}

/** Harga pasar otomatis ditampilkan dalam rupiah utuh; harga yang diketik sendiri tampil persis dengan sennya. */
export function hargaTampil(k: { idr: number; adalahManual?: boolean }): number {
  return k.adalahManual ? k.idr : Math.round(k.idr);
}

export function proyeksiJmo(a: AsetItem, kini: Date = new Date()) {
  const bulan = bulanAntara(a.tanggalSaldo, kini);
  const iuran = (Number(a.gaji) || 0) * ((Number(a.iuranPersen) || 0) / 100) + (Number(a.iuranTambahan) || 0);
  const r = (Number(a.hasilPersen) || 0) / 100 / 12;
  let saldo = Number(a.saldoAwal) || 0;
  for (let i = 0; i < bulan; i++) {
    saldo = saldo * (1 + r) + iuran;
  }
  const modal = (Number(a.saldoAwal) || 0) + iuran * bulan;
  return {
    nilai: bulatkanUang(saldo, a.saldoAwal, a.gaji, a.iuranTambahan),
    modal: bulatkanUang(modal, a.saldoAwal, a.gaji, a.iuranTambahan),
    bulan,
    iuranBulanan: bulatkanUang(iuran, a.gaji, a.iuranTambahan),
  };
}

/** Ringkasan semua aset JMO/JHT untuk ubin di Pusat update harga aset. */
export interface RingkasanJmo {
  jumlahAset: number;
  /** Perkiraan saldo hari ini (saldo tercatat + iuran + hasil pengembangan). */
  nilai: number;
  /** Saldo tercatat + iuran yang sudah masuk (tanpa hasil pengembangan). */
  modal: number;
  /** Hasil pengembangan sejak tanggal saldo tercatat. */
  hasil: number;
  /** Iuran bulanan gabungan. */
  iuranBulanan: number;
  /** Perkiraan saldo 12 bulan dari hari ini. */
  proyeksi12: number;
}

export function ringkasJmo(daftar: AsetItem[], kini: Date = new Date()): RingkasanJmo {
  const jmo = (daftar || []).filter((a) => a.jenis === "jmo");
  const nanti = new Date(kini.getFullYear(), kini.getMonth() + 12, kini.getDate());
  let nilai = 0;
  let modal = 0;
  let iuranBulanan = 0;
  let proyeksi12 = 0;
  for (const a of jmo) {
    const p = proyeksiJmo(a, kini);
    nilai += p.nilai;
    modal += p.modal;
    iuranBulanan += p.iuranBulanan;
    proyeksi12 += proyeksiJmo(a, nanti).nilai;
  }
  return { jumlahAset: jmo.length, nilai, modal, hasil: nilai - modal, iuranBulanan, proyeksi12 };
}

export function nilaiInvestasi(a: AsetItem, kini: Date = new Date()) {
  const bulan = bulanAntara(a.tanggalMulai, kini);
  const modal = Number(a.modal) || 0;
  const r = (Number(a.bungaPersen) || 0) / 100;
  let nilai: number;
  if (a.skema === "sederhana") {
    nilai = modal * (1 + (r * bulan) / 12);
  } else if (a.skema === "majemuk-tahunan") {
    nilai = modal * Math.pow(1 + r, bulan / 12);
  } else {
    // majemuk-bulanan
    nilai = modal * Math.pow(1 + r / 12, bulan);
  }
  return { nilai: bulatkanUang(nilai, modal), modal: bulatkanSen(modal), bulan };
}

export function hitungAset(
  a: AsetItem,
  harga?: DataHarga,
  kini: Date = new Date(),
  modeValuasiEmas: ModeValuasiEmas = "jual"
): HasilHitungAset {
  const hasil: HasilHitungAset = {
    nilai: 0,
    modal: null,
    untung: null,
    persen: null,
    tersedia: true,
    keterangan: "",
  };

  if (a.jenis === "emas") {
    const h = hargaEmasEfektif(harga);
    const gram = Number(a.gram) || 0;
    if (!h) {
      hasil.tersedia = false;
      hasil.keterangan = "harga emas belum tersedia";
    } else {
      const hargaSatuan = modeValuasiEmas === "buyback" && h.buyback && h.buyback > 0 ? h.buyback : h.jual;
      hasil.nilai = bulatkanUang(gram * hargaSatuan, hargaSatuan);
      const labelMode = modeValuasiEmas === "buyback" && h.buyback ? "buyback" : "jual";
      hasil.keterangan = `${formatGram(gram)} gr × ${formatRupiah(hargaSatuan)}/gr (${labelMode})${
        modeValuasiEmas === "jual" && h.buyback ? ` · buyback ${formatRupiah(h.buyback)}/gr` : ""
      }${h.adalahManual ? " · manual" : ""}`;
    }
    if (Number(a.hargaBeli) && Number(a.hargaBeli)! > 0) {
      hasil.modal = bulatkanUang(gram * Number(a.hargaBeli), a.hargaBeli);
    }
  } else if (a.jenis === "crypto") {
    const k = hargaKoin(harga, a.koin);
    const jumlah = Number(a.jumlah) || 0;
    if (!k) {
      hasil.tersedia = false;
      hasil.keterangan = `harga ${a.koin || "koin"} belum tersedia`;
    } else {
      hasil.nilai = k.adalahManual ? bulatkanUang(jumlah * k.idr, k.idr) : Math.round(jumlah * k.idr);
      const ub =
        typeof k.perubahan24 === "number"
          ? ` · 24 jam ${k.perubahan24 >= 0 ? "+" : ""}${k.perubahan24.toFixed(2)}%`
          : "";
      hasil.keterangan = `${formatKoin(jumlah)} ${(a.simbol || a.koin || "").toUpperCase()} × ${formatRupiah(
        hargaTampil(k)
      )}${ub}${k.adalahManual ? " · manual" : ""}`;
    }
    if (Number(a.hargaBeli) && Number(a.hargaBeli)! > 0) {
      hasil.modal = bulatkanUang(jumlah * Number(a.hargaBeli), a.hargaBeli);
    }
  } else if (a.jenis === "jmo") {
    const p = proyeksiJmo(a, kini);
    hasil.nilai = p.nilai;
    hasil.modal = p.modal;
    hasil.keterangan = `saldo ${formatRupiah(a.saldoAwal || 0)} + iuran ${formatRupiah(
      p.iuranBulanan
    )}/bln × ${p.bulan} bln, hasil ${Number(a.hasilPersen) || 0}%/th`;
  } else if (a.jenis === "investasi") {
    const p = nilaiInvestasi(a, kini);
    hasil.nilai = p.nilai;
    hasil.modal = p.modal;
    const skemaLabel =
      a.skema === "sederhana"
        ? "bunga sederhana"
        : a.skema === "majemuk-tahunan"
        ? "majemuk tahunan"
        : "majemuk bulanan";
    hasil.keterangan = `modal ${formatRupiah(p.modal)}, ${
      Number(a.bungaPersen) || 0
    }%/th ${skemaLabel}, ${p.bulan} bln`;
  } else {
    hasil.tersedia = false;
    hasil.keterangan = "jenis aset tidak dikenal";
  }

  if (hasil.modal !== null && hasil.tersedia) {
    hasil.untung = hasil.nilai - hasil.modal;
    hasil.persen = hasil.modal > 0 ? (hasil.untung / hasil.modal) * 100 : 0;
  }

  return hasil;
}

export function ringkasAset(
  daftar: AsetItem[],
  harga?: DataHarga,
  kini: Date = new Date(),
  modeValuasiEmas: ModeValuasiEmas = "jual"
): RingkasanAset {
  const item = (daftar || []).map((a) => ({ aset: a, ...hitungAset(a, harga, kini, modeValuasiEmas) }));
  const total = item.reduce((s, x) => s + (x.tersedia ? x.nilai : 0), 0);
  const denganModal = item.filter((x) => x.tersedia && x.modal !== null);
  const modal = denganModal.reduce((s, x) => s + (x.modal || 0), 0);
  const nilaiBermodal = denganModal.reduce((s, x) => s + x.nilai, 0);

  return {
    item,
    total,
    modal,
    untung: denganModal.length ? nilaiBermodal - modal : null,
    persen: modal > 0 ? ((nilaiBermodal - modal) / modal) * 100 : null,
    belumTersedia: item.filter((x) => !x.tersedia).length,
  };
}

export function hitungAlokasiAset(ringkasan: RingkasanAset): Array<{
  jenis: (typeof JENIS_ASET)[number];
  nilai: number;
  persen: number;
}> {
  const perJenis = new Map<(typeof JENIS_ASET)[number], number>();
  for (const x of ringkasan.item) {
    if (!x.tersedia || x.nilai <= 0) continue;
    perJenis.set(x.aset.jenis, (perJenis.get(x.aset.jenis) || 0) + x.nilai);
  }
  const total = ringkasan.total > 0 ? ringkasan.total : 1;
  return JENIS_ASET.filter((j) => (perJenis.get(j) || 0) > 0).map((j) => {
    const nilai = perJenis.get(j) || 0;
    return {
      jenis: j,
      nilai,
      persen: Math.round((nilai / total) * 1000) / 10,
    };
  });
}

export function koinDipakai(daftar: AsetItem[]): string[] {
  const s = new Set<string>(KOIN_DEFAULT);
  for (const a of daftar || []) {
    if (a.jenis === "crypto" && a.koin) {
      s.add(String(a.koin).toLowerCase());
    }
  }
  return Array.from(s);
}

export async function ambilHargaCoinGecko(
  koinList: string[],
  fetchImpl: typeof fetch = fetch
): Promise<Record<string, HargaKoin>> {
  if (koinList.length === 0) return {};
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
    koinList.join(",")
  )}&vs_currencies=idr&include_24hr_change=true`;

  const res = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  const data = (await res.json()) as Record<string, { idr?: number; idr_24h_change?: number }>;

  const hasil: Record<string, HargaKoin> = {};
  const waktu = new Date().toISOString();
  for (const [id, v] of Object.entries(data)) {
    if (v && typeof v.idr === "number") {
      hasil[id.toLowerCase()] = {
        idr: v.idr,
        perubahan24: typeof v.idr_24h_change === "number" ? v.idr_24h_change : null,
        waktu,
        sumber: "CoinGecko",
      };
    }
  }
  return hasil;
}

/**
 * Cadangan 1 (CORS terbuka, bebas batas 429): jsDelivr Currency API — memuat XAU (emas spot)
 * sekaligus kripto populer (BTC, ETH, SOL, BNB, XRP, ADA, DOGE, USDT, dll.) dalam satu berkas JSON.
 */
export async function ambilHargaCadanganCdn(
  koinList: string[],
  fetchImpl: typeof fetch = fetch
): Promise<{ crypto: Record<string, HargaKoin>; emas?: HargaEmas }> {
  const url = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/idr.json";
  const res = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Currency CDN HTTP ${res.status}`);
  const payload = (await res.json()) as { idr?: Record<string, number> };
  const idrMap = payload?.idr || {};
  const waktu = new Date().toISOString();

  const crypto: Record<string, HargaKoin> = {};
  for (const idKoin of koinList) {
    const id = idKoin.toLowerCase();
    const ticker = PETA_SIMBOL_KOIN[id] || id;
    const rate = Number(idrMap[ticker]);
    if (Number.isFinite(rate) && rate > 0) {
      crypto[id] = {
        idr: Math.round(1 / rate),
        perubahan24: null,
        waktu,
        sumber: "Cadangan CDN",
      };
    }
  }

  let emas: HargaEmas | undefined;
  const xauRate = Number(idrMap.xau);
  if (Number.isFinite(xauRate) && xauRate > 0) {
    const gramIdr = Math.round(1 / xauRate / GRAM_PER_TROY_OUNCE);
    emas = {
      jual: gramIdr,
      buyback: Math.round(gramIdr * 0.91),
      waktu,
      sumber: "Cadangan CDN (Spot XAU)",
    };
  }

  return { crypto, emas };
}

/** Cadangan 2 khusus kripto: Coinbase public exchange-rates (CORS terbuka, tanpa API key). */
export async function ambilHargaCadanganCoinbase(
  koinList: string[],
  fetchImpl: typeof fetch = fetch
): Promise<Record<string, HargaKoin>> {
  const res = await fetchImpl("https://api.coinbase.com/v2/exchange-rates?currency=IDR", {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Coinbase HTTP ${res.status}`);
  const payload = (await res.json()) as { data?: { rates?: Record<string, string> } };
  const rates = payload?.data?.rates || {};
  const waktu = new Date().toISOString();
  const crypto: Record<string, HargaKoin> = {};

  for (const idKoin of koinList) {
    const id = idKoin.toLowerCase();
    const ticker = (PETA_SIMBOL_KOIN[id] || id).toUpperCase();
    const rate = Number(rates[ticker]);
    if (Number.isFinite(rate) && rate > 0) {
      crypto[id] = {
        idr: Math.round(1 / rate),
        perubahan24: null,
        waktu,
        sumber: "Coinbase",
      };
    }
  }
  return crypto;
}

/**
 * Mengambil harga pasar Emas & Kripto secara tangguh:
 * 1. Utama: CoinGecko (harga IDR + perubahan 24 jam + pax-gold spot).
 * 2. Jika CoinGecko 429/gagal atau sebagian aset belum terisi: otomatis lanjut ke Cadangan CDN (XAU + kripto).
 * 3. Jika kripto masih kosong: otomatis coba Coinbase.
 */
export async function ambilHargaPasarLengkap(
  koinList: string[],
  fetchImpl: typeof fetch = fetch
): Promise<{
  crypto: Record<string, HargaKoin>;
  emas?: HargaEmas;
  sumberPasar: string;
}> {
  const cryptoHasil: Record<string, HargaKoin> = {};
  let emasHasil: HargaEmas | undefined;
  const sumberDipakai: string[] = [];
  let galatUtama: unknown = null;

  // 1. Coba CoinGecko terlebih dahulu
  try {
    const idsToFetch = Array.from(new Set([...koinList, "pax-gold"]));
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
      idsToFetch.join(",")
    )}&vs_currencies=idr&include_24hr_change=true`;

    const res = await fetchImpl(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const data = (await res.json()) as Record<string, { idr?: number; idr_24h_change?: number }>;
    const waktu = new Date().toISOString();

    for (const [id, v] of Object.entries(data)) {
      if (id !== "pax-gold" && v && typeof v.idr === "number") {
        cryptoHasil[id.toLowerCase()] = {
          idr: v.idr,
          perubahan24: typeof v.idr_24h_change === "number" ? v.idr_24h_change : null,
          waktu,
          sumber: "CoinGecko",
        };
      }
    }

    if (data["pax-gold"] && typeof data["pax-gold"].idr === "number" && data["pax-gold"].idr > 0) {
      const gramIdr = Math.round(data["pax-gold"].idr / GRAM_PER_TROY_OUNCE);
      emasHasil = {
        jual: gramIdr,
        buyback: Math.round(gramIdr * 0.91),
        waktu,
        sumber: "CoinGecko (Spot Gold)",
      };
    }

    if (Object.keys(cryptoHasil).length > 0 || emasHasil) {
      sumberDipakai.push("CoinGecko");
    }
  } catch (err) {
    galatUtama = err;
  }

  // 2. Cadangan CDN bila emas belum ada atau ada koin yang belum terisi
  const koinKurang = koinList.filter((k) => !cryptoHasil[k.toLowerCase()]);
  if (!emasHasil || koinKurang.length > 0) {
    try {
      const cdn = await ambilHargaCadanganCdn(koinKurang.length > 0 ? koinKurang : koinList, fetchImpl);
      let dipakai = false;
      if (!emasHasil && cdn.emas) {
        emasHasil = cdn.emas;
        dipakai = true;
      }
      for (const [id, v] of Object.entries(cdn.crypto)) {
        if (!cryptoHasil[id]) {
          cryptoHasil[id] = v;
          dipakai = true;
        }
      }
      if (dipakai) sumberDipakai.push("Cadangan CDN");
    } catch {
      /* lanjut ke cadangan berikutnya */
    }
  }

  // 3. Cadangan Coinbase bila masih ada koin belum terisi
  const masihKurang = koinList.filter((k) => !cryptoHasil[k.toLowerCase()]);
  if (masihKurang.length > 0) {
    try {
      const cb = await ambilHargaCadanganCoinbase(masihKurang, fetchImpl);
      let dipakai = false;
      for (const [id, v] of Object.entries(cb)) {
        if (!cryptoHasil[id]) {
          cryptoHasil[id] = v;
          dipakai = true;
        }
      }
      if (dipakai) sumberDipakai.push("Coinbase");
    } catch {
      /* biarkan */
    }
  }

  if (!emasHasil && Object.keys(cryptoHasil).length === 0) {
    throw galatUtama instanceof Error ? galatUtama : new Error("Semua sumber harga pasar sedang tidak terjangkau.");
  }

  return {
    crypto: cryptoHasil,
    emas: emasHasil,
    sumberPasar: sumberDipakai.join(" + ") || "Otomatis",
  };
}

export function hargaBasi(harga?: DataHarga, kini: number = Date.now(), intervalMenit: number = 30): boolean {
  if (intervalMenit <= 0) return false;
  const t = waktuMs(harga?.waktu);
  return !t || kini - t > intervalMenit * 60 * 1000;
}

/**
 * Tahap 24: baris kedua daftar aset, yaitu jumlah yang dimiliki (bukan rumus nilai).
 * Emas dalam gram, kripto dalam koin; JHT dan investasi tidak punya satuan, jadi iuran per bulan atau modal.
 */
export function jumlahDimiliki(a: AsetItem, kini: Date = new Date()): string {
  if (a.jenis === "emas") return `${formatGram(Number(a.gram) || 0)} gr`;
  if (a.jenis === "crypto") {
    const simbol = (a.simbol || a.koin || "").toUpperCase();
    return `${formatKoin(Number(a.jumlah) || 0)}${simbol ? ` ${simbol}` : ""}`;
  }
  if (a.jenis === "jmo") return `iuran ${formatRupiah(proyeksiJmo(a, kini).iuranBulanan)}/bln`;
  if (a.jenis === "investasi") return `modal ${formatRupiah(Number(a.modal) || 0)}`;
  return "";
}
