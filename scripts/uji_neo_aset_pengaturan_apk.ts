/**
 * Pengujian terpadu untuk fitur baru:
 * 1. Preferensi Aplikasi (Siang/Malam/Sistem, Bahasa, Kurs, formatRupiahIdr tidak terpengaruh kurs UI, update kurs otomatis).
 * 2. Pusat Update Harga Aset (fallback CoinGecko -> jsDelivr Currency CDN -> Coinbase, Jual vs Buyback, manual Emas & Kripto, alokasi).
 * 3. Prasyarat & Bukti Klaim Dana Kegiatan (Pengeluaran & Pemasukan).
 * 4. Validasi & Callback OAuth Google Drive untuk APK Android (LayarAuthApk).
 */
import assert from "node:assert/strict";
import {
  muatPreferensiAplikasi,
  perbaruiPreferensiAplikasi,
  resetPreferensiAplikasi,
  resolusiModeTampilan,
  formatUangPreferensi,
  perbaruiKursOtomatis,
  teks,
} from "../src/lib/preferensiAplikasi";
import { formatRupiah, formatRupiahIdr } from "../src/lib/constants";
import {
  ambilHargaPasarLengkap,
  hargaBasi,
  hargaEmasEfektif,
  hargaKoin,
  hitungAlokasiAset,
  ringkasAset,
} from "../src/lib/aset";
import { ringkasStatusKlaimKegiatan } from "../src/lib/ketentuanKegiatan";
import {
  validasiStateApk,
  bangunIntentCallbackApk,
  bangunSchemeCallbackApk,
} from "../src/components/LayarAuthApk";
import type { AsetItem, DataHarga } from "../src/types";

// Mock localStorage untuk lingkungan Node
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => store.set(k, String(v)),
  removeItem: (k: string) => store.delete(k),
  clear: () => store.clear(),
};

async function main() {
  console.log("=== 1. Uji Preferensi Aplikasi (Tampilan, Bahasa, Kurs) ===");
  resetPreferensiAplikasi();
  const def = muatPreferensiAplikasi();
  assert.equal(def.modeTampilan, "siang");
  assert.equal(def.bahasa, "id");
  assert.equal(def.mataUang, "IDR");
  assert.equal(resolusiModeTampilan("siang"), "siang");
  assert.equal(resolusiModeTampilan("malam"), "malam");
  assert.equal(teks("menu_pengaturan", "id"), "Pengaturan");
  assert.equal(teks("menu_dokumen_spj", "id"), "Laporan Kegiatan");
  assert.equal(teks("menu_pengaturan", "en"), "Settings");

  // Ganti mata uang UI ke USD -> formatRupiah berubah ke USD, tapi formatRupiahIdr TETAP Rp (SPJ aman!)
  perbaruiPreferensiAplikasi({ mataUang: "USD", kursPerIdr: { ...def.kursPerIdr, USD: 1 / 16000 } });
  const usdText = formatRupiah(320000);
  assert.ok(usdText.includes("$") && usdText.includes("20"), `Harus tampil $20, didapat: ${usdText}`);
  const idrResmi = formatRupiahIdr(320000);
  assert.ok(idrResmi.includes("Rp") && idrResmi.includes("320.000"), `SPJ harus tetap IDR: ${idrResmi}`);

  // Uji format ringkas IDR
  perbaruiPreferensiAplikasi({ mataUang: "IDR", formatRingkas: true });
  const ringkas = formatUangPreferensi(1_500_000, { preferensi: muatPreferensiAplikasi(), ringkas: true });
  assert.ok(ringkas.includes("jt"), `Format ringkas IDR harus memuat jt, didapat: ${ringkas}`);

  // Uji update kurs otomatis dengan fetch mock
  const origFetch = globalThis.fetch;
  const mockFetchKurs = (async () =>
    new Response(
      JSON.stringify({
        date: "2026-12-22",
        idr: { usd: 1 / 16250, sgd: 1 / 12100, myr: 1 / 3650, eur: 1 / 17600, jpy: 1 / 106 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )) as any;
  const hasilKurs = await perbaruiKursOtomatis(mockFetchKurs);
  assert.ok(Math.abs(1 / hasilKurs.kursPerIdr.USD - 16250) < 1);
  assert.ok(Math.abs(1 / hasilKurs.kursPerIdr.SGD - 12100) < 1);
  resetPreferensiAplikasi();

  console.log("=== 2. Uji Pusat Update Harga Aset (Multi-Source Fallback, Jual vs Buyback, Manual Emas & Kripto) ===");
  // Simulasi CoinGecko HTTP 429 -> otomatis fallback ke jsDelivr Currency CDN
  let panggilan = 0;
  globalThis.fetch = (async (url: string | URL) => {
    panggilan += 1;
    const s = String(url);
    if (s.includes("coingecko.com")) {
      return new Response("rate limit", { status: 429 });
    }
    if (s.includes("cdn.jsdelivr.net")) {
      return new Response(
        JSON.stringify({
          date: "2026-12-22",
          idr: {
            xau: 1 / 48_000_000, // ~Rp 1.543.235/gr
            btc: 1 / 1_500_000_000,
            eth: 1 / 52_000_000,
          },
        }),
        { status: 200 }
      );
    }
    return new Response("not found", { status: 404 });
  }) as any;

  const pasarFallback = await ambilHargaPasarLengkap(["bitcoin", "ethereum"]);
  assert.ok(panggilan >= 2, "Harus mencoba fallback setelah CoinGecko 429");
  assert.ok(pasarFallback.emas && pasarFallback.emas.jual > 1_000_000, "Emas spot harus terisi dari CDN");
  assert.ok(pasarFallback.crypto.bitcoin?.idr && pasarFallback.crypto.bitcoin.idr > 1_000_000_000, "BTC harus terisi dari CDN");
  assert.ok(pasarFallback.sumberPasar?.toLowerCase().includes("cdn"), `Sumber harus CDN cadangan, didapat: ${pasarFallback.sumberPasar}`);

  // Simulasi CoinGecko & CDN gagal -> fallback ke Coinbase
  globalThis.fetch = (async (url: string | URL) => {
    const s = String(url);
    if (s.includes("coinbase.com")) {
      return new Response(
        JSON.stringify({
          data: {
            currency: "IDR",
            rates: { BTC: String(1 / 1_600_000_000), SOL: String(1 / 3_200_000) },
          },
        }),
        { status: 200 }
      );
    }
    return new Response("error", { status: 503 });
  }) as any;

  const pasarCoinbase = await ambilHargaPasarLengkap(["bitcoin", "solana"]);
  assert.ok(pasarCoinbase.crypto.bitcoin?.idr && Math.abs(pasarCoinbase.crypto.bitcoin.idr - 1_600_000_000) < 10_000);
  assert.ok(pasarCoinbase.crypto.solana?.idr && Math.abs(pasarCoinbase.crypto.solana.idr - 3_200_000) < 5_000);
  globalThis.fetch = origFetch;

  // Uji Valuasi Emas Jual vs Buyback + Manual Emas & Kripto
  const hargaUji: DataHarga = {
    emas: { jual: 1_900_000, buyback: 1_750_000, sumber: "Spot" },
    crypto: { bitcoin: { idr: 1_500_000_000, ubah24j: 2.4 } },
    manual: {
      emas: { jual: 2_000_000, buyback: 1_850_000, waktu: new Date().toISOString() },
      crypto: { bitcoin: { idr: 1_650_000_000, waktu: new Date().toISOString() } },
    },
    waktu: new Date().toISOString(),
  };

  const emasEf = hargaEmasEfektif(hargaUji);
  assert.equal(emasEf?.jual, 2_000_000);
  assert.equal(emasEf?.buyback, 1_850_000);
  assert.equal(emasEf?.adalahManual, true);

  const btcEf = hargaKoin(hargaUji, "bitcoin");
  assert.equal(btcEf?.idr, 1_650_000_000);
  assert.equal(btcEf?.adalahManual, true);

  const daftarAset: AsetItem[] = [
    { id: "a1", jenis: "emas", nama: "Antam", gram: 10, hargaBeliPerGram: 1_500_000 },
    { id: "a2", jenis: "crypto", nama: "BTC", koin: "bitcoin", jumlah: 0.01, modal: 12_000_000 },
  ];
  const sekarang = new Date("2026-12-22T00:00:00Z");
  const ringkasJual = ringkasAset(daftarAset, hargaUji, sekarang, "jual");
  const ringkasBuyback = ringkasAset(daftarAset, hargaUji, sekarang, "buyback");
  assert.equal(ringkasJual.item[0].nilai, 20_000_000);
  assert.equal(ringkasBuyback.item[0].nilai, 18_500_000);
  assert.equal(ringkasJual.item[1].nilai, 16_500_000);

  const alokasi = hitungAlokasiAset(ringkasJual);
  assert.equal(alokasi.length, 2);
  const totalPersen = alokasi.reduce((s, x) => s + x.persen, 0);
  assert.ok(Math.abs(totalPersen - 100) < 0.2, `Total alokasi harus ~100%, didapat ${totalPersen}`);

  // Uji interval hargaBasi
  const kiniMs = Date.now();
  assert.equal(hargaBasi(hargaUji, kiniMs, 0), false, "Interval 0 (manual) tidak boleh basi otomatis");
  assert.equal(hargaBasi({ waktu: new Date(kiniMs - 20 * 60_000).toISOString() }, kiniMs, 15), true);
  assert.equal(hargaBasi({ waktu: new Date(kiniMs - 10 * 60_000).toISOString() }, kiniMs, 15), false);

  console.log("=== 3. Uji Prasyarat & Bukti Klaim Dana Kegiatan (Pengeluaran & Pemasukan) ===");
  const pemasukanKurang = ringkasStatusKlaimKegiatan({
    dana: "Dana Kegiatan",
    jenis: "pemasukan",
    kaitan: "Survei Lapangan Batch 5",
    bukti: [],
  });
  assert.equal(pemasukanKurang.siapKlaim, false);
  assert.equal(pemasukanKurang.terpenuhi, 1);
  assert.equal(pemasukanKurang.totalWajib, 2);

  const pemasukanLengkap = ringkasStatusKlaimKegiatan({
    dana: "Dana Kegiatan",
    jenis: "pemasukan",
    kaitan: "Survei Lapangan Batch 5",
    bukti: [{ id: "b1", nama: "slip-transfer.jpg", tipe: "image/jpeg", ukuran: 1024, waktu: new Date().toISOString() }],
  });
  assert.equal(pemasukanLengkap.siapKlaim, true);

  const pengeluaranKurang = ringkasStatusKlaimKegiatan({
    dana: "Dana Kegiatan",
    jenis: "pengeluaran",
    kategori: "Konsumsi",
    jumlah: 150000,
    kaitan: "",
    bukti: [],
  });
  assert.equal(pengeluaranKurang.siapKlaim, false);

  const pengeluaranLengkap = ringkasStatusKlaimKegiatan({
    dana: "Dana Kegiatan",
    jenis: "pengeluaran",
    kategori: "Konsumsi",
    jumlah: 150000,
    kaitan: "Survei Lapangan Batch 5",
    bukti: [{ id: "b2", nama: "nota.jpg", tipe: "image/jpeg", ukuran: 2048, waktu: new Date().toISOString() }],
    detailKegiatan: { jenisBukti: "Kuitansi", konsumsi: { jumlahPeserta: 10 } },
  });
  assert.equal(pengeluaranLengkap.siapKlaim, true);

  // Dana Pribadi tidak wajib prasyarat SPJ
  const pribadi = ringkasStatusKlaimKegiatan({ dana: "Dana Pribadi", jenis: "pengeluaran", jumlah: 50000 });
  assert.equal(pribadi.siapKlaim, true);
  assert.equal(pribadi.totalWajib, 0);

  console.log("=== 4. Uji Jembatan OAuth APK Android (LayarAuthApk) ===");
  const stateValid = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6";
  assert.equal(validasiStateApk(stateValid), true);
  assert.equal(validasiStateApk("terlalu-pendek"), false);
  assert.equal(validasiStateApk("mengandung spasi dan simbol!!"), false);

  const intentUrl = bangunIntentCallbackApk({
    state: stateValid,
    token: "tok_uji_123",
    uid: "uid-1",
    email: "pengguna@example.org",
  });
  assert.ok(intentUrl.startsWith("intent://auth-callback#Intent;"));
  assert.ok(intentUrl.includes("package=id.zalukhu.catatankeuangan;"));
  assert.ok(intentUrl.includes("scheme=catatankeuangan;"));
  assert.ok(intentUrl.includes(`S.state=${stateValid}`));
  assert.ok(intentUrl.includes("S.token=tok_uji_123"));

  const schemeUrl = bangunSchemeCallbackApk({
    state: stateValid,
    error: "access_denied",
  });
  assert.ok(schemeUrl.startsWith("catatankeuangan://auth-callback#"));
  assert.ok(schemeUrl.includes("error=access_denied"));

  console.log("SEMUA UJI NEO-BRUTALISM, ASET, PENGATURAN, SPJ & APK AUTH LULUS!");
}

main().catch((err) => {
  console.error("UJI GAGAL:", err);
  process.exit(1);
});
