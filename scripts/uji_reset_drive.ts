/**
 * Uji tahap 26: reset data ikut mengosongkan folder Keuangan di Google Drive, dengan cadangan, dan perangkat lain tidak
 * mengirim balik data lama. Hanya data uji, dengan Drive dan Sheets palsu di memori; tidak menyentuh Google Drive.
 * Jalankan: npx tsx scripts/uji_reset_drive.ts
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

// ---- Drive dan Sheets palsu ----
const FOLDER = "application/vnd.google-apps.folder";
const SHEET = "application/vnd.google-apps.spreadsheet";
interface Berkas {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  isi?: string;
  modifiedTime: string;
}
const berkas = new Map<string, Berkas>();
/** Isi tab sheet mulai baris 6 (B6:L): baris 0 = judul kolom. Kunci: `${idSheet}|${tab}`. */
const tabSheet = new Map<string, unknown[][]>();
const judulTab = new Map<string, string>();
let urut = 1;
let galatUnggah = false;
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
const waktu = () => new Date(Date.UTC(2026, 11, 24, 0, 0, urut++)).toISOString();
function tambah(b: Omit<Berkas, "id" | "modifiedTime"> & { id?: string }): Berkas {
  const f: Berkas = { id: b.id ?? "b" + urut++, modifiedTime: waktu(), ...b } as Berkas;
  berkas.set(f.id, f);
  return f;
}
function cocok(f: Berkas, k: string): boolean {
  let m: RegExpExecArray | null;
  if ((m = /^name\s*=\s*'(.*)'$/.exec(k))) return f.name === m[1];
  if ((m = /^name contains '(.*)'$/.exec(k))) return f.name.toLowerCase().includes(m[1].toLowerCase());
  if ((m = /^'(.*)' in parents$/.exec(k))) return f.parents.includes(m[1]);
  if ((m = /^mimeType\s*=\s*'(.*)'$/.exec(k))) return f.mimeType === m[1];
  if (/^trashed\s*=\s*false$/.test(k)) return true;
  return true;
}
const info = (f: Berkas) => ({ id: f.id, name: f.name, mimeType: f.mimeType, webViewLink: "", modifiedTime: f.modifiedTime, ownedByMe: true });
async function teksBlob(v: unknown): Promise<string> {
  return v && typeof (v as Blob).text === "function" ? await (v as Blob).text() : String(v ?? "");
}
const tabDari = (range: string) => /^'(.*)'!/.exec(range)?.[1] ?? "";

(globalThis as any).fetch = async (input: any, init: any = {}): Promise<Response> => {
  const url = new URL(String(input));
  const metode = String(init.method || "GET").toUpperCase();
  const p = decodeURIComponent(url.pathname);
  if (url.hostname === "www.googleapis.com") {
    if (p === "/drive/v3/files" && metode === "GET") {
      const klausa = (url.searchParams.get("q") || "").split(/ and /);
      return json({ files: [...berkas.values()].filter((f) => klausa.every((k) => cocok(f, k.trim()))).map(info) });
    }
    if (p === "/upload/drive/v3/files" && metode === "POST") {
      if (galatUnggah) return json({ error: "sibuk" }, 503);
      const fd = init.body as FormData;
      const meta = JSON.parse(await teksBlob(fd.get("metadata")));
      return json(info(tambah({ name: meta.name, mimeType: meta.mimeType, parents: meta.parents, isi: await teksBlob(fd.get("file")) })));
    }
    let m = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(p);
    if (m && metode === "PATCH") {
      const f = berkas.get(m[1]);
      if (!f) return json({}, 404);
      f.isi = String(init.body);
      f.modifiedTime = waktu();
      return json(info(f));
    }
    m = /^\/drive\/v3\/files\/([^/]+)$/.exec(p);
    if (m && metode === "GET") {
      const f = berkas.get(m[1]);
      if (!f) return json({}, 404);
      return url.searchParams.get("alt") === "media" ? new Response(f.isi ?? "", { status: 200 }) : json(info(f));
    }
  }
  if (url.hostname === "sheets.googleapis.com") {
    let m = /^\/v4\/spreadsheets\/([^/]+)\/values\/(.+):clear$/.exec(p);
    if (m && metode === "POST") {
      const kunci = `${m[1]}|${tabDari(m[2])}`;
      const lama = tabSheet.get(kunci) ?? [];
      tabSheet.set(kunci, lama.slice(0, 1));
      return json({});
    }
    m = /^\/v4\/spreadsheets\/([^/]+)\/values\/(.+)$/.exec(p);
    if (m && metode === "GET") {
      const kunci = `${m[1]}|${tabDari(m[2])}`;
      if (/!K6:L6$/.test(m[2])) return json({ values: [["Metode Bayar", "Bukti"]] });
      return json({ values: tabSheet.get(kunci) ?? [] });
    }
    if (m && metode === "PUT") {
      if (/!K6:L6$/.test(m[2])) return json({});
      const kunci = `${m[1]}|${tabDari(m[2])}`;
      const lama = tabSheet.get(kunci) ?? [];
      tabSheet.set(kunci, [lama[0], ...JSON.parse(init.body).values]);
      return json({});
    }
    m = /^\/v4\/spreadsheets\/([^/:]+)$/.exec(p);
    if (m && metode === "GET") return json({ sheets: [{ properties: { title: judulTab.get(m[1]) ?? "Sheet1", sheetId: 1 } }] });
  }
  throw new Error(`Permintaan tidak dikenal: ${metode} ${url.href}`);
};

const JUDUL = ["Tanggal", "Uraian", "Kategori", "Pemasukan", "Pengeluaran", "Saldo", "Kaitan", "Catatan", "ID", "Metode Bayar", "Bukti"];
const SEBELUM = "2026-12-20T00:00:00.000Z";
const SESUDAH = "2026-12-24T09:00:00.000Z";
const TOKEN = "token-uji";

function siapkanDrive() {
  berkas.clear();
  tabSheet.clear();
  judulTab.clear();
  const folder = tambah({ id: "folderUji", name: "Keuangan", mimeType: FOLDER, parents: ["root"] });
  const buatSheet = (nama: string, tab: string, baris: unknown[][]) => {
    const f = tambah({ name: nama, mimeType: SHEET, parents: [folder.id] });
    judulTab.set(f.id, tab);
    tabSheet.set(`${f.id}|${tab}`, baris);
    return f;
  };
  const pribadi = buatSheet("Keuangan Pribadi 2026", "Keuangan Pribadi", [
    JUDUL,
    ["2026-12-01", "Makan uji", "Makan", "", 25000, -25000, "", "", "t-lama-1", "Tunai", ""],
    ["2026-12-02", "Dicatat lewat chat", "Belanja", "", 10000, -35000, "", "", "", "Tunai", ""],
  ]);
  const kegiatan = buatSheet("Keuangan Kegiatan 2026", "Keuangan Kegiatan", [
    JUDUL,
    ["2026-12-03", "Dana turun uji", "Dana", 1000000, "", 1000000, "", "", "t-lama-2", "Transfer", ""],
  ]);
  const timesheet = buatSheet("Timesheet Perdiem Kegiatan Batch 4 2026", "Timesheet", [["Hari", "Lokasi"], ["1", "Uji"]]);
  const lain = buatSheet("Catatan lain", "Sheet1", [["Nama", "Alamat"], ["Uji", "Uji"]]);
  const pengaturanLama = {
    anggaranHarian: 50000,
    anggaranKategori: { "Dana Pribadi": { Makan: 1 }, "Dana Kegiatan": {} },
    utangPiutang: [{ id: "u1", nama: "Utang uji", diubah: SEBELUM }],
    targetTabungan: [{ id: "g1", nama: "Target uji", diubah: SEBELUM }],
    penyusutan: [{ id: "p1", nama: "Laptop uji", diubah: SEBELUM }],
    transaksiBerulang: [{ id: "r1", nama: "Rutin uji", diubah: SEBELUM }],
    appLock: { aktif: true, pinHash: "hash-uji" },
    diubah: SEBELUM,
  };
  tambah({ name: "Aset.json", mimeType: "application/json", parents: [folder.id], isi: JSON.stringify([{ id: "a1", jenis: "emas", nama: "Emas uji", diubah: SEBELUM }]) });
  tambah({ name: "Pengaturan.json", mimeType: "application/json", parents: [folder.id], isi: JSON.stringify(pengaturanLama) });
  tambah({
    name: "Laporan Kegiatan.json",
    mimeType: "application/json",
    parents: [folder.id],
    isi: JSON.stringify({ versi: 2, terakhirDiubah: SEBELUM, profilPelapor: { nama: "Pelapor uji", jabatan: "J", lembaga: "L", proyek: "P" }, daftarKegiatan: [{ id: "k1", nama: "Kegiatan uji" }] }),
  });
  tambah({ name: "Sinkron.json", mimeType: "application/json", parents: [folder.id], isi: JSON.stringify({ terhapus: ["t-hapus"], diubah: { "t-lama-1": SEBELUM } }) });
  tambah({ name: "Harga Pasar.json", mimeType: "application/json", parents: [folder.id], isi: JSON.stringify({ emas: 1 }) });
  return { folder, pribadi, kegiatan, timesheet, lain };
}
const cari = (nama: string) => [...berkas.values()].find((f) => f.name === nama);
const isiJson = (nama: string) => JSON.parse(cari(nama)?.isi ?? "null");

(async () => {
  const rd = await import("../src/lib/resetDrive");
  const gs = await import("../src/lib/gdriveSync");
  const st = await import("../src/lib/storage");
  const bp = await import("../src/lib/bersihkanPerangkat");

  console.log("1. Fungsi bantu");
  cek("reset baru diterapkan bila belum pernah terlihat", rd.perluTerapkanReset(SESUDAH, undefined));
  cek("reset yang sama tidak diterapkan dua kali", !rd.perluTerapkanReset(SESUDAH, SESUDAH));
  cek("tanpa reset di Drive tidak ada yang dibuang", !rd.perluTerapkanReset(undefined, undefined));
  const saring = rd.saringSetelahReset([{ id: "1", diubah: SEBELUM }, { id: "2", diubah: "2026-12-25T00:00:00Z" }, { id: "3" }], SESUDAH);
  cek("hanya yang diubah sesudah reset yang tersisa", saring.map((x) => x.id).join() === "2", saring);
  const nama = rd.namaFileCadanganReset(new Date(2026, 11, 24, 11, 5));
  cek("nama cadangan memuat tanggal dan jam", nama === "Cadangan sebelum reset 2026-12-24 11.05.json", nama);
  cek("nama cadangan tidak dikira berkas data", !/aset\.json|sinkron\.json|pengaturan\.json|laporan kegiatan\.json|timesheet/i.test(nama));
  const meta = gs.gabungSinkronMeta([{ terhapus: [], resetPada: SEBELUM }, { terhapus: ["x"], resetPada: SESUDAH }, { terhapus: [] }]);
  cek("waktu reset terbaru dibawa saat Sinkron.json disatukan", meta.resetPada === SESUDAH, meta);
  cek("Sinkron.json tanpa reset tidak diberi waktu reset", gs.gabungSinkronMeta([{ terhapus: [] }]).resetPada === undefined);
  localStorage.setItem(rd.KUNCI_RESET_DRIVE, JSON.stringify({ f: SESUDAH }));
  localStorage.setItem("keuangan_transaksi", "[]");
  cek("catatan reset tidak ikut terhapus saat data HP dibersihkan", !bp.daftarKunciData(localStorage as any).includes(rd.KUNCI_RESET_DRIVE));
  localStorage.clear();

  console.log("2. Cadangan gagal: tidak ada yang dihapus");
  let d = siapkanDrive();
  galatUnggah = true;
  let galat = "";
  try {
    await gs.resetIsiDrive(TOKEN, new Date(SESUDAH));
  } catch (e: any) {
    galat = e.message;
  }
  galatUnggah = false;
  cek("reset berhenti dengan pesan", /Cadangan/.test(galat), galat);
  cek("baris sheet tetap ada", (tabSheet.get(`${d.pribadi.id}|Keuangan Pribadi`) ?? []).length === 3);
  cek("Aset.json tetap", isiJson("Aset.json").length === 1);
  cek("Sinkron.json belum diberi waktu reset", !isiJson("Sinkron.json").resetPada);

  console.log("3. Reset berhasil");
  d = siapkanDrive();
  const hasil = await gs.resetIsiDrive(TOKEN, new Date(SESUDAH));
  cek("folder dan waktu reset dikembalikan", hasil.folderId === d.folder.id && hasil.resetPada === SESUDAH, hasil);
  cek("dua sheet keuangan dikosongkan", hasil.jumlahSheet === 2, hasil);
  cek("sheet Pribadi hanya tinggal judul kolom", (tabSheet.get(`${d.pribadi.id}|Keuangan Pribadi`) ?? []).length === 1);
  cek("baris yang dicatat lewat chat ikut kosong", !JSON.stringify(tabSheet.get(`${d.pribadi.id}|Keuangan Pribadi`)).includes("chat"));
  cek("sheet Kegiatan hanya tinggal judul kolom", (tabSheet.get(`${d.kegiatan.id}|Keuangan Kegiatan`) ?? []).length === 1);
  cek("timesheet tidak disentuh", (tabSheet.get(`${d.timesheet.id}|Timesheet`) ?? []).length === 2);
  cek("spreadsheet lain di folder tidak disentuh", (tabSheet.get(`${d.lain.id}|Sheet1`) ?? []).length === 2);
  cek("Aset.json kosong", Array.isArray(isiJson("Aset.json")) && isiJson("Aset.json").length === 0);
  const peng = isiJson("Pengaturan.json");
  cek(
    "daftar di Pengaturan.json kosong",
    [peng.utangPiutang, peng.targetTabungan, peng.penyusutan, peng.transaksiBerulang].every((x: unknown[]) => x.length === 0) && peng.anggaranHarian === 0,
    peng
  );
  cek("kunci aplikasi di Pengaturan.json tetap", peng.appLock?.pinHash === "hash-uji");
  const lap = isiJson("Laporan Kegiatan.json");
  cek("Laporan Kegiatan.json kosong", lap.daftarKegiatan.length === 0 && lap.profilPelapor.nama === "", lap);
  cek("Harga Pasar.json tidak disentuh", isiJson("Harga Pasar.json").emas === 1);
  const sin = isiJson("Sinkron.json");
  cek("Sinkron.json memuat waktu reset", sin.resetPada === SESUDAH, sin);
  cek("catatan hapus lama dipertahankan", sin.terhapus.includes("t-hapus"));
  const cad = cari(hasil.namaCadangan ?? "");
  cek("file cadangan dibuat di folder Keuangan", Boolean(cad) && cad!.parents.includes(d.folder.id), hasil.namaCadangan);
  const isiCad = JSON.parse(cad?.isi ?? "{}");
  cek("cadangan memuat baris kedua sheet", isiCad.sheet?.length === 2 && JSON.stringify(isiCad.sheet).includes("Dicatat lewat chat"));
  cek("cadangan memuat isi Aset, Pengaturan, Laporan dan Sinkron", ["Aset.json", "Pengaturan.json", "Laporan Kegiatan.json", "Sinkron.json"].every((k) => isiCad.berkas?.[k] !== undefined));
  cek("cadangan tidak memuat timesheet", !JSON.stringify(isiCad).includes("Timesheet"));

  console.log("4. HP lain dengan data lama: tarik membuang data lama, menyimpan yang baru");
  st.simpanUtangPiutang([{ id: "u1", nama: "Utang lama", diubah: SEBELUM } as any, { id: "u9", nama: "Utang baru", diubah: "2026-12-25T00:00:00.000Z" } as any]);
  const trxLokal = [
    { id: "t-lama-1", tanggal: "2026-12-01", deskripsi: "Makan uji", kategori: "Makan", jumlah: 25000, jenis: "pengeluaran", dana: "Dana Pribadi", diubah: SEBELUM },
    { id: "t-baru", tanggal: "2026-12-25", deskripsi: "Baru sesudah reset", kategori: "Makan", jumlah: 5000, jenis: "pengeluaran", dana: "Dana Pribadi", diubah: "2026-12-25T00:00:00.000Z" },
  ] as any;
  const asetLokal = [{ id: "a1", jenis: "emas", nama: "Emas uji", diubah: SEBELUM }] as any;
  const t1 = await gs.tarikSemuaDariDrive(TOKEN, trxLokal, asetLokal, {} as any);
  cek("tarik melaporkan reset dari perangkat lain", t1.resetDariDrive === SESUDAH, t1.resetDariDrive);
  cek("transaksi lama dibuang, yang baru tetap", t1.transaksi.map((t) => t.id).join() === "t-baru", t1.transaksi.map((t) => t.id));
  cek("aset lama dibuang", t1.aset.length === 0, t1.aset);
  cek("utang lama dibuang, yang baru tetap", (t1.pengaturan?.utangPiutang ?? []).map((u) => u.id).join() === "u9", t1.pengaturan?.utangPiutang);
  cek("anggaran ikut Drive (0)", t1.pengaturan?.anggaranHarian === 0);
  cek("waktu reset dicatat di HP ini", rd.muatResetTerlihat(d.folder.id) === SESUDAH);
  const t2 = await gs.tarikSemuaDariDrive(TOKEN, t1.transaksi, t1.aset, {} as any);
  cek("tarik berikutnya tidak membuang lagi", t2.resetDariDrive === undefined && t2.transaksi.some((t) => t.id === "t-baru"));

  console.log("5. Kirim dari HP yang belum melihat reset ditahan");
  d = siapkanDrive();
  localStorage.clear();
  await gs.tarikSemuaDariDrive(TOKEN, [], [], {} as any); // tarik lengkap sebelum reset
  cek("sebelum reset kirim terbuka", gs.sudahTarikLengkap());
  await gs.resetIsiDrive(TOKEN, new Date(SESUDAH)); // reset dari perangkat lain
  let galatKirim: unknown = null;
  try {
    await gs.kirimSemuaKeDrive(TOKEN, trxLokal, asetLokal);
  } catch (e) {
    galatKirim = e;
  }
  cek("kirim ditolak sampai tarik", galatKirim instanceof gs.GalatBelumTarik, String(galatKirim));
  cek("sheet tetap kosong", (tabSheet.get(`${d.pribadi.id}|Keuangan Pribadi`) ?? []).length === 1);
  cek("Aset.json tetap kosong", isiJson("Aset.json").length === 0);
  cek("kirim ditutup sampai tarik berikutnya", !gs.sudahTarikLengkap());

  console.log("6. Sesudah tarik, kirim menulis data baru dan mempertahankan waktu reset");
  const t3 = await gs.tarikSemuaDariDrive(TOKEN, trxLokal, asetLokal, {} as any);
  await gs.kirimSemuaKeDrive(TOKEN, t3.transaksi, t3.aset);
  const baris = tabSheet.get(`${d.pribadi.id}|Keuangan Pribadi`) ?? [];
  cek("hanya transaksi baru yang terkirim", baris.length === 2 && JSON.stringify(baris).includes("t-baru") && !JSON.stringify(baris).includes("t-lama-1"), baris);
  cek("Sinkron.json tetap memuat waktu reset", isiJson("Sinkron.json").resetPada === SESUDAH);

  console.log("7. Akun tanpa folder Keuangan");
  berkas.clear();
  const tanpa = await gs.resetIsiDrive(TOKEN, new Date(SESUDAH));
  cek("tidak ada yang dihapus dan tidak galat", tanpa.folderId === null && tanpa.jumlahSheet === 0);

  console.log(gagal === 0 ? "\nSemua uji tahap 26 lolos." : `\n${gagal} uji gagal.`);
  process.exit(gagal === 0 ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
