/**
 * Uji lencana notifikasi yang hilang setelah dibuka (Tahap 5, Des 2026).
 * Jalankan: npx tsx scripts/uji_lencana.ts
 */
const simpan = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (simpan.has(k) ? simpan.get(k)! : null),
  setItem: (k: string, v: string) => void simpan.set(k, String(v)),
  removeItem: (k: string) => void simpan.delete(k),
};

const { hitungBelumDilihat, tandaiDilihat } = await import("../src/lib/lencanaDilihat");

function pastikan(kondisi: boolean, pesan: string) {
  if (!kondisi) {
    console.error("GAGAL:", pesan);
    process.exit(1);
  }
  console.log("ok -", pesan);
}

pastikan(hitungBelumDilihat("uji", ["a", "b"]) === 2, "belum dibuka: semua terhitung");
tandaiDilihat("uji", ["a", "b"]);
pastikan(hitungBelumDilihat("uji", ["a", "b"]) === 0, "setelah dibuka: lencana hilang");
pastikan(hitungBelumDilihat("uji", ["a", "b", "c"]) === 1, "ada isi baru: hanya yang baru terhitung");
pastikan(hitungBelumDilihat("uji", ["a"]) === 0, "isi berkurang: lencana tetap hilang");
pastikan(hitungBelumDilihat("uji", ["a:lewat", "b:aktif"]) === 2, "keadaan berubah (lewat jatuh tempo) terhitung baru");
pastikan(hitungBelumDilihat("lain", ["a"]) === 1, "lencana lain tidak ikut tertandai");
console.log("SEMUA UJI LENCANA LULUS");
