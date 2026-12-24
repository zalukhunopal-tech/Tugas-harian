/**
 * Uji tahap 25: hapus, ubah dan tambah ikut ke Drive untuk aset, utang piutang, target, depresiasi dan jadwal Rutin.
 * Hanya data uji dan penyimpanan tiruan di memori; tidak menyentuh Google Drive. npx tsx scripts/uji_sinkron_hapus_ubah.ts
 */
const simpanan = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (simpanan.has(k) ? simpanan.get(k)! : null),
  setItem: (k: string, v: string) => void simpanan.set(k, String(v)),
  removeItem: (k: string) => void simpanan.delete(k),
  clear: () => simpanan.clear(),
  key: (i: number) => Array.from(simpanan.keys())[i] ?? null,
  get length() {
    return simpanan.size;
  },
};

let gagal = 0;
const cek = (n: string, k: boolean, info?: unknown) => {
  console.log(`  ${k ? "ok  " : "GAGAL"} ${n}${k ? "" : " " + JSON.stringify(info)}`);
  if (!k) gagal++;
};

(async () => {
  const { gabungDaftarItem, stempelPerubahan, idYangHilang, gabungRekamTerhapus } = await import("../src/lib/sinkronItem");
  const { gabungAset, gabungPengaturan, gabungSinkronMeta } = await import("../src/lib/gdriveSync");
  const st = await import("../src/lib/storage");

  // 1. Penggabungan per item
  const lokal = [{ id: "a", nama: "A baru", diubah: "2026-12-24T02:00:00Z" }, { id: "b", nama: "B lokal" }];
  const drive = [{ id: "a", nama: "A lama", diubah: "2026-12-24T01:00:00Z" }, { id: "c", nama: "C dari HP lain" }, { id: "x", nama: "X dihapus" }];
  const g = gabungDaftarItem(lokal, drive, ["x"]);
  cek("ubahan terbaru menang", g.find((i) => i.id === "a")?.nama === "A baru");
  cek("tambahan di HP yang belum terkirim tetap ada", g.some((i) => i.id === "b"));
  cek("tambahan dari HP lain ikut masuk", g.some((i) => i.id === "c"));
  cek("yang dihapus tidak muncul lagi", !g.some((i) => i.id === "x"));
  const g2 = gabungDaftarItem([{ id: "a", nama: "lama", diubah: "1" }], [{ id: "a", nama: "baru di Drive", diubah: "2" }]);
  cek("ubahan dari Drive yang lebih baru menang", g2[0].nama === "baru di Drive");

  // 2. Aset: hapus tidak hidup lagi, Aset.json kosong tidak mengosongkan HP
  const asetLokal = [{ id: "e1", jenis: "emas", nama: "Emas" }] as any;
  const asetDrive = [{ id: "e1", jenis: "emas", nama: "Emas" }, { id: "b1", jenis: "crypto", nama: "BTC dihapus" }] as any;
  cek("aset yang dihapus tidak kembali dari Aset.json", !gabungAset(asetLokal, asetDrive, ["b1"]).some((a: any) => a.id === "b1"));
  cek("Aset.json kosong tidak menghapus aset di HP", gabungAset(asetLokal, [], []).length === 1);
  cek("hapus aset terakhir tetap terhapus", gabungAset([], asetDrive, ["e1", "b1"]).length === 0);

  // 3. Stempel waktu: simpan ulang tanpa perubahan tidak membuat item tampak baru
  const lama = [{ id: "u1", nama: "Pinjam", diubah: "2026-12-01T00:00:00Z" }];
  const tetap = stempelPerubahan(lama, [{ id: "u1", nama: "Pinjam" }], "2026-12-24T00:00:00Z");
  cek("isi sama memakai waktu lama", tetap[0].diubah === "2026-12-01T00:00:00Z");
  const ubah = stempelPerubahan(lama, [{ id: "u1", nama: "Pinjam (lunas)" }], "2026-12-24T00:00:00Z");
  cek("isi berubah diberi waktu baru", ubah[0].diubah === "2026-12-24T00:00:00Z");
  const dariDrive = stempelPerubahan(lama, [{ id: "u1", nama: "Dari Drive", diubah: "2026-12-10T00:00:00Z" }], "2026-12-24T00:00:00Z");
  cek("waktu dari Drive tidak ditimpa", dariDrive[0].diubah === "2026-12-10T00:00:00Z");
  cek("id yang hilang terdeteksi", idYangHilang([{ id: "1" }, { id: "2" }], [{ id: "2" }]).join() === "1");

  // 4. Pengaturan: daftar disatukan per item, bukan ditimpa Drive
  const p = gabungPengaturan(
    { anggaranHarian: 50000, anggaranKategori: {} as any, diubah: "2026-12-24T03:00:00Z" },
    {
      anggaranHarian: 40000,
      anggaranKategori: {} as any,
      diubah: "2026-12-24T01:00:00Z",
      utangPiutang: [{ id: "u-drive" } as any, { id: "u-hapus" } as any],
      targetTabungan: [],
    },
    {
      utangPiutang: [{ id: "u-hp" } as any],
      targetTabungan: [{ id: "t-hp" } as any],
      penyusutan: [{ id: "p-hp" } as any],
      transaksiBerulang: [{ id: "r-hp" } as any],
    },
    { utang: ["u-hapus"] }
  );
  cek("utang baru di HP tidak hilang saat menarik", p.utangPiutang!.some((x) => x.id === "u-hp"));
  cek("utang dari Drive ikut masuk", p.utangPiutang!.some((x) => x.id === "u-drive"));
  cek("utang yang dihapus tidak kembali", !p.utangPiutang!.some((x) => x.id === "u-hapus"));
  cek("target di HP tidak tertimpa daftar kosong Drive", p.targetTabungan!.length === 1);
  cek("Pengaturan.json lama tanpa depresiasi dan Rutin: isi HP dipertahankan", p.penyusutan!.length === 1 && p.transaksiBerulang!.length === 1);
  cek("anggaran memakai sisi yang diubah paling akhir", p.anggaranHarian === 50000);

  // 5. Catatan hapus: hanya bertambah, ikut di Sinkron.json
  const m = gabungSinkronMeta([
    { terhapus: ["t1"], terhapusItem: { aset: ["a1"] } },
    { terhapus: [], terhapusItem: { aset: ["a2"], rutin: ["r1"] } },
  ]);
  cek("catatan hapus beberapa salinan Sinkron.json disatukan", m.terhapusItem?.aset?.length === 2 && m.terhapusItem?.rutin?.[0] === "r1");
  st.tambahItemTerhapus("aset", ["a9"]);
  const gab = st.satukanItemTerhapus({ aset: ["a8"], target: ["t8"] });
  cek("catatan hapus di HP digabung dengan Drive", gab.aset!.includes("a9") && gab.aset!.includes("a8") && gab.target![0] === "t8");
  cek("gabung catatan hapus tidak menghilangkan apa pun", (gabungRekamTerhapus({ aset: ["1"] }, {}).aset ?? []).length === 1);

  // 6. Penyimpanan memberi waktu ubah
  st.simpanUtangPiutang([{ id: "s1", nama: "Pinjam A" } as any]);
  const s1 = st.muatUtangPiutang()[0] as any;
  cek("simpan utang memberi waktu ubah", typeof s1.diubah === "string" && s1.diubah.length > 0);

  if (gagal) process.exit(1);
  console.log("\nSemua uji sinkron hapus, ubah, tambah lolos");
})();
