/**
 * Uji tahap 27: dua akun mengelola satu folder Keuangan. Setiap "HP" memakai salinan modul dan penyimpanan sendiri, dengan
 * Google Drive tiruan yang menegakkan izin per akun. Data rekaan. Jalankan: npx tsx scripts/uji_data_bersama.ts
 */
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { DrivePalsu, FOLDER, SHEET } from "./bantu/drive_palsu";

let gagal = 0;
const cek = (n: string, k: boolean, info?: unknown) => {
  console.log(`  ${k ? "ok  " : "GAGAL"} ${n}${k ? "" : " " + JSON.stringify(info)}`);
  if (!k) gagal++;
};
const jeda = () => new Promise((r) => setTimeout(r, 4));

const kode = buildSync({
  stdin: {
    contents: `export * as g from "./src/lib/gdriveSync"; export * as s from "./src/lib/storage"; export * as b from "./src/lib/dataBersama";
      export * as bd from "./src/lib/dataBersamaDrive"; export * as m from "./src/lib/multiAkun"; export * as setup from "./src/lib/setupDrive";`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "cjs",
  platform: "node",
  write: false,
  logLevel: "error",
}).outputFiles[0].text;

function penyimpanan() {
  const d = new Map<string, string>();
  return {
    getItem: (k: string) => d.get(k) ?? null,
    setItem: (k: string, v: string) => void d.set(k, String(v)),
    removeItem: (k: string) => void d.delete(k),
    clear: () => d.clear(),
    key: (i: number) => [...d.keys()][i] ?? null,
    get length() {
      return d.size;
    },
  };
}

function hp(drive: DrivePalsu, email: string) {
  const ls = penyimpanan();
  const modul = { exports: {} as any };
  new Function("localStorage", "fetch", "require", "module", "exports", kode)(ls, drive.fetch, createRequire(import.meta.url), modul, modul.exports);
  const { g, s, b, bd, m, setup } = modul.exports as {
    g: typeof import("../src/lib/gdriveSync");
    s: typeof import("../src/lib/storage");
    b: typeof import("../src/lib/dataBersama");
    bd: typeof import("../src/lib/dataBersamaDrive");
    m: typeof import("../src/lib/multiAkun");
    setup: typeof import("../src/lib/setupDrive");
  };
  m.tambahAtauPerbaruiAkun({ uid: email, email, displayName: email, photoURL: null, terakhirAktif: Date.now(), token: email, tokenTime: Date.now() });
  const tarik = async () => {
    const r = await g.tarikSemuaDariDrive(email, s.muatTransaksi(), s.muatAset(), {});
    s.simpanTransaksi(r.transaksi);
    s.simpanAset(r.aset);
    if (r.pengaturan) {
      s.simpanPengaturan(r.pengaturan);
      if (r.pengaturan.transaksiBerulang) s.simpanTransaksiBerulang(r.pengaturan.transaksiBerulang);
    }
    return r;
  };
  const kirimSaja = () => g.kirimSemuaKeDrive(email, s.muatTransaksi(), s.muatAset(), s.muatPengaturan(), s.muatLaporanKegiatanFile());
  return {
    email, g, s, b, bd, m, setup, ls, tarik, kirimSaja,
    /** Sama seperti aplikasi: tarik dulu, lalu kirim; diulang bila akun lain menyela. */
    kirim: async () => {
      for (let i = 0; i < 4; i++) {
        if (!g.sudahTarikLengkap()) await tarik();
        try {
          return await kirimSaja();
        } catch (e) {
          if (!(e instanceof g.GalatBelumTarik)) throw e;
        }
      }
      throw new Error("kirim tidak pernah selesai");
    },
    catat: (id: string, jumlah: number, lain: object = {}) =>
      s.simpanTransaksi([
        ...s.muatTransaksi().filter((t) => t.id !== id),
        s.normalisasiTransaksi({ id, jenis: "pengeluaran", dana: "Dana Pribadi", tanggal: "2026-12-20", deskripsi: id, jumlah, diubah: new Date().toISOString(), ...lain }),
      ]),
    hapus: (id: string) => {
      s.tambahIdTerhapus(id);
      s.simpanTransaksi(s.muatTransaksi().filter((t) => t.id !== id));
    },
    ids: () => s.muatTransaksi().map((t) => t.id).sort().join(),
    ambil: (id: string) => s.muatTransaksi().find((t) => t.id === id),
  };
}

(async () => {
  const drive = new DrivePalsu();
  const A = hp(drive, "ani@example.com");
  const B = hp(drive, "budi@example.com");
  await A.setup.siapkanFolderKeuangan(A.email, 2026);
  await B.setup.siapkanFolderKeuangan(B.email, 2026);
  const folderA = [...drive.berkas.values()].find((f) => f.mimeType === FOLDER && f.name === "Keuangan" && f.pemilik === A.email)!;
  const folderB = [...drive.berkas.values()].find((f) => f.mimeType === FOLDER && f.name === "Keuangan" && f.pemilik === B.email)!;

  A.s.simpanAppLock({ enabled: true, pinHash: "rahasia-ani", salt: "x", webAuthnEnabled: false });
  A.s.simpanPengaturan({ ...A.s.muatPengaturan(), appLock: A.s.muatAppLock() });
  A.catat("a1", 10000);
  A.catat("a2", 20000);
  await A.tarik();
  await A.kirim();
  B.s.simpanAppLock({ enabled: true, pinHash: "rahasia-budi", salt: "y", webAuthnEnabled: false });
  B.catat("b1", 5000);
  await B.tarik();
  await B.kirim();

  console.log("Izin");
  cek("sebelum diizinkan tidak ada undangan", (await B.bd.daftarUndanganBersama(B.email)).length === 0);
  await A.bd.izinkanKelolaBersama(A.email, folderA.id, B.email);
  const undangan = await B.bd.daftarUndanganBersama(B.email);
  cek("undangan pemilik terlihat", undangan.length === 1 && undangan[0].folderId === folderA.id, undangan);
  cek("PIN pemilik tidak ada di folder bersama", ![...drive.berkas.values()].some((f) => f.parents.includes(folderA.id) && f.isi.includes("rahasia-ani")));
  cek("tanpa menyambung, akun lain tetap memakai datanya sendiri", (await B.g.cariFolderKeuangan(B.email))?.id === folderB.id);

  console.log("Menyambung");
  B.g.resetStatusTarik();
  B.b.simpanTautanBersama({ ...undangan[0], sejak: "2026-12-25T00:00:00Z" });
  await B.tarik();
  cek("yang tampil data pemilik saja", B.ids() === "a1,a2", B.ids());
  cek("PIN tetap milik sendiri", B.s.muatAppLock().pinHash === "rahasia-budi");
  cek("data sendiri tidak tersentuh", B.b.denganDataSendiri(() => B.ids()) === "b1");

  console.log("Tambah, ubah, hapus dua arah");
  B.catat("b2", 7000, { isTalangan: true, statusTalangan: "belum_diganti", talanganUntuk: "Kantor" });
  await B.kirim();
  await A.tarik();
  cek("tambahan akun kedua sampai ke pemilik", A.ids() === "a1,a2,b2", A.ids());
  cek("keterangan talangan ikut", A.ambil("b2")?.isTalangan === true && A.ambil("b2")?.talanganUntuk === "Kantor", A.ambil("b2"));
  await jeda();
  A.hapus("b2");
  A.catat("a1", 11000);
  await A.kirim();
  await B.tarik();
  cek("yang dihapus pemilik hilang di akun kedua", B.ids() === "a1,a2", B.ids());
  cek("yang diubah pemilik ikut berubah", B.ambil("a1")?.jumlah === 11000);
  B.hapus("a2");
  await B.kirim();
  await A.tarik();
  await A.kirim();
  await B.tarik();
  cek("yang dihapus akun kedua tidak muncul lagi", A.ids() === "a1" && B.ids() === "a1", [A.ids(), B.ids()]);

  console.log("Aset, utang");
  B.s.simpanAset([...B.s.muatAset(), { id: "as1", jenis: "emas", nama: "Emas", gram: 1 } as any]);
  B.s.simpanUtangPiutang([{ id: "u1", jenis: "utang", namaOrang: "Citra", jumlah: 1 } as any]);
  await B.kirim();
  await A.tarik();
  cek("aset dan utang sampai", A.s.muatAset().length === 1 && A.s.muatUtangPiutang().length === 1);
  A.s.tambahItemTerhapus("aset", ["as1"]);
  A.s.simpanAset([]);
  await A.kirim();
  await B.tarik();
  cek("aset yang dihapus hilang di akun kedua", B.s.muatAset().length === 0, B.s.muatAset());

  console.log("Bersamaan");
  await A.tarik();
  await B.tarik();
  A.catat("x1", 1000);
  B.catat("x2", 2000);
  await A.kirim();
  let ditahan = false;
  await B.kirimSaja().catch((e) => (ditahan = e instanceof B.g.GalatBelumTarik));
  cek("kirim ditahan bila akun lain baru mengirim", ditahan);
  await B.kirim();
  await A.tarik();
  cek("dua catatan bersamaan sama-sama ada", A.ids() === "a1,x1,x2" && B.ids() === "a1,x1,x2", [A.ids(), B.ids()]);

  // Terburuk: B mengirim utuh tepat di tengah pengiriman A (sesudah A memeriksa, sebelum A menulis sheet).
  await A.tarik();
  await B.tarik();
  A.catat("y1", 1000);
  B.catat("y2", 2000);
  B.hapus("x1");
  let sudah = false;
  drive.sebelum = async (metode, url, email) => {
    if (!sudah && email === A.email && metode === "POST" && url.pathname.endsWith(":clear")) {
      sudah = true;
      await B.kirimSaja();
    }
  };
  await A.kirimSaja();
  drive.sebelum = null;
  cek("penyelaan terjadi", sudah);
  let susulan = 0;
  for (let i = 0; i < 4; i++) {
    for (const h of [A, B]) {
      if ((await h.tarik()).perluKirim) {
        susulan++;
        await h.kirim();
      }
    }
  }
  cek("tabrakan pulih: tidak ada yang hilang, yang dihapus tetap terhapus", A.ids() === "a1,x2,y1,y2" && B.ids() === "a1,x2,y1,y2", [A.ids(), B.ids()]);
  cek("kiriman susulan berhenti sendiri", susulan > 0 && susulan <= 2 && !(await A.tarik()).perluKirim && !(await B.tarik()).perluKirim, susulan);

  console.log("Reset dan pembuatan berkas");
  let pesanReset = "";
  await B.g.resetIsiDrive(B.email).catch((e) => (pesanReset = e.message));
  cek("akun kedua tidak bisa mereset data pemilik", /tidak bisa direset/.test(pesanReset), pesanReset);
  B.catat("t27", 2700, { tanggal: "2027-01-02" });
  await B.kirim();
  await A.tarik();
  const sheet27 = () => [...drive.berkas.values()].filter((f) => f.mimeType === SHEET && f.name.includes("2027") && f.parents.includes(folderA.id));
  cek("spreadsheet tahun baru dari akun kedua terbaca pemilik", A.ids().includes("t27") && sheet27()[0]?.pemilik === B.email);

  console.log("Menggabungkan data sendiri");
  const milik = B.b.denganDataSendiri(() => B.s.muatTransaksi());
  const pilih = B.b.pilihUntukDigabung([...milik, { ...milik[0], id: "a1" }, { ...milik[0], id: "a2" }], B.s.muatTransaksi(), B.s.muatIdTerhapus());
  cek("hanya yang belum ada dan belum pernah dihapus yang disalin", pilih.map((x) => x.id).join() === "b1", pilih);

  console.log("Memutus");
  const [anggota] = await A.bd.daftarAnggotaBersama(A.email, folderA.id);
  const jumlahBerkas = drive.berkas.size;
  await A.bd.cabutKelolaBersama(A.email, folderA.id, anggota);
  cek("berkas buatan akun kedua disalin jadi milik pemilik", sheet27().length === 1 && sheet27()[0].pemilik === A.email && drive.berkas.size > jumlahBerkas);
  await A.tarik();
  cek("data pemilik utuh", A.ids() === "a1,t27,x2,y1,y2", A.ids());
  let pesanPutus = "";
  B.g.resetStatusTarik();
  await B.tarik().catch((e) => (pesanPutus = e.message));
  cek("akun kedua tidak bisa membuka lagi", /tidak bisa dibuka/.test(pesanPutus), pesanPutus);
  const jumlahFolder = [...drive.berkas.values()].filter((f) => f.mimeType === FOLDER && f.name === "Keuangan").length;
  cek("tidak membuat folder Keuangan pengganti", jumlahFolder === 2);
  B.b.hapusTautanBersama();
  cek("salinan lokal data bersama dibuang", ![...Array(B.ls.length).keys()].some((i) => B.ls.key(i)!.includes("_bersama_")));
  await B.tarik();
  cek("akun kedua kembali ke datanya sendiri", B.ids() === "b1", B.ids());
  await A.kirim();
  cek("PIN pemilik kembali tersimpan di Drive sesudah tidak dibagikan", [...drive.berkas.values()].some((f) => f.parents.includes(folderA.id) && f.isi.includes("rahasia-ani")));

  if (gagal) {
    console.log(`\n${gagal} uji GAGAL`);
    process.exit(1);
  }
  console.log("\nSemua uji data bersama lolos");
})();
