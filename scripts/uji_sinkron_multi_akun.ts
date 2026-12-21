/**
 * Uji isolasi data multi-akun, foto profil per akun, isolasi token, auto-refresh 401, dan sinkronisasi Google Drive
 * per akun (src/lib/multiAkun.ts, storage.ts, googleAuth.ts, gdriveSync.ts, setupDrive.ts).
 * Semua email dan data di bawah adalah data contoh fiktif (@example.org).
 * Jalankan: npx tsx scripts/uji_sinkron_multi_akun.ts
 */

/* ---------- localStorage palsu di memori ---------- */
const petaStorage = new Map<string, string>();
const localStoragePalsu = {
  get length() {
    return petaStorage.size;
  },
  key: (i: number) => [...petaStorage.keys()][i] ?? null,
  getItem: (k: string) => (petaStorage.has(k) ? petaStorage.get(k)! : null),
  setItem: (k: string, v: string) => void petaStorage.set(k, String(v)),
  removeItem: (k: string) => void petaStorage.delete(k),
  clear: () => petaStorage.clear(),
};
(globalThis as any).localStorage = localStoragePalsu;

let gagal = 0;
function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) console.log(`  ok   ${nama}`);
  else {
    gagal++;
    console.log(`  GAGAL ${nama}`, rincian !== undefined ? JSON.stringify(rincian) : "");
  }
}

async function main() {
  const multiAkun = await import("../src/lib/multiAkun");
  const storage = await import("../src/lib/storage");
  const gdrive = await import("../src/lib/gdriveSync");
  const setupDrive = await import("../src/lib/setupDrive");
  const googleAuth = await import("../src/lib/googleAuth");

  const AKUN_A = {
    uid: "uid-a",
    email: "akun-a@example.org",
    displayName: "Pengguna Satu",
    photoURL: null,
    terakhirAktif: Date.now(),
    token: "token-a",
    tokenTime: Date.now(),
  };

  const AKUN_B = {
    uid: "uid-b",
    email: "akun-b@example.org",
    displayName: "Pengguna Dua",
    photoURL: null,
    terakhirAktif: Date.now(),
    token: "token-b-lama",
    // Sudah kedaluwarsa (> 50 menit)
    tokenTime: Date.now() - 2 * 60 * 60 * 1000,
  };

  console.log("1. Migrasi sekali jalan membersihkan kunci lama & mengisolasi akun kedua");
  localStoragePalsu.clear();
  localStoragePalsu.setItem(
    "pengeluaran-harian",
    JSON.stringify([{ id: "legacy-1", jenis: "pengeluaran", dana: "Dana Pribadi", tanggal: "2026-10-01", deskripsi: "Data lama", kategori: "Makan & Minum", jumlah: 15000, metode: "Tunai", kaitan: "", catatan: "" }])
  );
  localStoragePalsu.setItem(
    "keuangan-aset",
    JSON.stringify([{ id: "aset-legacy", jenis: "emas", nama: "Emas Lama", gram: 1 }])
  );
  localStoragePalsu.setItem(
    storage.ASET_BACKUP_KEY,
    JSON.stringify([{ id: "aset-legacy", jenis: "emas", nama: "Emas Lama", gram: 1 }])
  );

  const idA = multiAkun.buatIdAkun(AKUN_A.email);
  multiAkun.migrasiDataLokalKeAkun(idA);
  multiAkun.tambahAtauPerbaruiAkun(AKUN_A);

  cek("akun A mewarisi transaksi & aset lama", storage.muatTransaksi().length === 1 && storage.muatAset().length === 1);
  cek(
    "kunci tanpa partisi & cadangan aset global dibersihkan setelah migrasi",
    localStoragePalsu.getItem("pengeluaran-harian") === null &&
      localStoragePalsu.getItem("keuangan-aset") === null &&
      localStoragePalsu.getItem(storage.ASET_BACKUP_KEY) === null
  );

  multiAkun.tambahAtauPerbaruiAkun(AKUN_B);
  cek("akun B tidak mewarisi transaksi akun A", storage.muatTransaksi().length === 0);
  cek("akun B tidak mencuri aset akun A", storage.muatAset().length === 0);

  console.log("2. Isolasi penuh transaksi, aset, pengaturan, dan foto profil antar akun");
  multiAkun.setAkunAktif(AKUN_A);
  storage.simpanTransaksi([
    {
      id: "trx-a1",
      jenis: "pengeluaran",
      dana: "Dana Pribadi",
      tanggal: "2026-11-01",
      deskripsi: "Belanja Akun A",
      kategori: "Makan & Minum",
      jumlah: 50000,
      metode: "Tunai",
      kaitan: "",
      catatan: "",
    },
  ]);
  storage.simpanAset([{ id: "aset-a1", jenis: "emas", nama: "Emas Akun A", gram: 2 }]);
  storage.simpanFotoProfil("data:image/jpeg;base64,FOTO_A");
  storage.simpanPengaturan({
    anggaranHarian: 120000,
    anggaranKategori: { "Dana Pribadi": {}, "Dana Kegiatan": {} },
    fotoProfil: "data:image/jpeg;base64,FOTO_A",
  });

  multiAkun.setAkunAktif(AKUN_B);
  cek("akun B tetap 0 transaksi, 0 aset, foto profil kosong", storage.muatTransaksi().length === 0 && storage.muatAset().length === 0 && storage.muatFotoProfil() === null);

  storage.simpanAset([{ id: "aset-b1", jenis: "investasi", nama: "Reksa Dana Akun B", modal: 1000000 }]);
  storage.simpanFotoProfil("data:image/jpeg;base64,FOTO_B");

  multiAkun.setAkunAktif(AKUN_A);
  cek("kembali ke akun A: aset & foto profil akun A utuh", storage.muatAset()[0]?.id === "aset-a1" && storage.muatFotoProfil() === "data:image/jpeg;base64,FOTO_A");

  multiAkun.setAkunAktif(AKUN_B);
  cek("kembali ke akun B: aset & foto profil akun B utuh", storage.muatAset()[0]?.id === "aset-b1" && storage.muatFotoProfil() === "data:image/jpeg;base64,FOTO_B");

  console.log("3. Isolasi token & status sesi antar akun di googleAuth");
  googleAuth.beralihAkunGoogle(AKUN_A.email);
  const tokA = await googleAuth.getAccessToken({ interactive: false });
  const statusA = googleAuth.cekStatusSesiGoogle();
  cek("akun A memakai token A yang masih aktif", tokA === "token-a" && statusA.aktif && statusA.tokenAktif);

  googleAuth.beralihAkunGoogle(AKUN_B.email);
  const tokB = await googleAuth.getAccessToken({ interactive: false });
  const statusB = googleAuth.cekStatusSesiGoogle();
  cek(
    "akun B dengan token kedaluwarsa tidak mewarisi token A dan tidak mengembalikan token mati",
    tokB === null && statusB.aktif && !statusB.tokenAktif && statusB.perluPembaruanToken,
    { tokB, statusB }
  );

  googleAuth.beralihAkunGoogle(AKUN_A.email);
  cek("kembali ke akun A: token A aktif kembali", (await googleAuth.getAccessToken({ interactive: false })) === "token-a");

  console.log("4. Isolasi Drive per akun, penjaga tarik-dulu, auto-refresh 401, & galat tulis Sheets");
  const FOLDER = "application/vnd.google-apps.folder";
  const SHEET = "application/vnd.google-apps.spreadsheet";
  const HEADER = ["No", "Tanggal", "Uraian", "Kategori", "Pemasukan", "Pengeluaran", "Saldo", "Sumber / Tujuan", "Catatan", "ID Aplikasi", "Metode Bayar", "Bukti"];

  interface BerkasDrive {
    id: string;
    name: string;
    mimeType: string;
    parents: string[];
    isi?: string;
    tab?: string;
    baris?: Array<Array<string | number>>;
  }

  const drivePerToken: Record<string, Map<string, BerkasDrive>> = {
    "token-a": new Map<string, BerkasDrive>([
      ["FA", { id: "FA", name: "Keuangan", mimeType: FOLDER, parents: ["root"] }],
      [
        "SPA",
        {
          id: "SPA",
          name: "Keuangan Pribadi 2026",
          mimeType: SHEET,
          parents: ["FA"],
          tab: "Keuangan Pribadi",
          baris: [[], [], [], [], [], HEADER, ["", "2026-11-02", "Kopi Akun A", "Makan & Minum", "", 25000, "", "", "", "da1", "Tunai", ""]],
        },
      ],
      ["PA", { id: "PA", name: "Pengaturan.json", mimeType: "application/json", parents: ["FA"], isi: JSON.stringify({ anggaranHarian: 90000, anggaranKategori: { "Dana Pribadi": {}, "Dana Kegiatan": {} }, fotoProfil: "data:image/jpeg;base64,DRIVE_A" }) }],
    ]),
    "token-b-segar": new Map<string, BerkasDrive>([
      ["FB", { id: "FB", name: "Keuangan", mimeType: FOLDER, parents: ["root"] }],
      [
        "SPB",
        {
          id: "SPB",
          name: "Keuangan Pribadi 2026",
          mimeType: SHEET,
          parents: ["FB"],
          tab: "Keuangan Pribadi",
          baris: [[], [], [], [], [], HEADER, ["", "2026-11-03", "Buku Akun B", "Pendidikan", "", 80000, "", "", "", "db1", "Transfer", ""]],
        },
      ],
      ["PB", { id: "PB", name: "Pengaturan.json", mimeType: "application/json", parents: ["FB"], isi: JSON.stringify({ anggaranHarian: 200000, anggaranKategori: { "Dana Pribadi": {}, "Dana Kegiatan": {} }, fotoProfil: "data:image/jpeg;base64,DRIVE_B" }) }],
    ]),
  };

  let paksa401Sekali = false;
  let gagalkanPutSheet = false;
  let refresherDipanggil = 0;

  const jsonResp = (d: unknown, status = 200) =>
    new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });

  (globalThis as any).fetch = async (input: any, init: any = {}): Promise<Response> => {
    const url = new URL(String(input));
    const metode = String(init.method || "GET").toUpperCase();
    const authHeader = init.headers instanceof Headers ? init.headers.get("Authorization") : init.headers?.Authorization;
    const token = String(authHeader || "").replace(/^Bearer\s+/i, "");

    if (paksa401Sekali && token === "token-b-lama") {
      paksa401Sekali = false;
      return jsonResp({ error: { message: "Token expired" } }, 401);
    }

    const store = drivePerToken[token];
    if (!store) return jsonResp({ error: { message: "Unauthorized" } }, 401);

    const p = decodeURIComponent(url.pathname);
    if (url.hostname === "www.googleapis.com") {
      if (p === "/drive/v3/files" && metode === "GET") {
        const q = url.searchParams.get("q") || "";
        const list = [...store.values()].filter((f) => {
          if (q.includes("name = 'Keuangan'") || q.includes("name='Keuangan'")) return f.name === "Keuangan" && f.mimeType === FOLDER;
          if (q.includes("in parents")) {
            const m = /'([^']+)' in parents/.exec(q);
            return m ? f.parents.includes(m[1]) : false;
          }
          return true;
        });
        return jsonResp({ files: list.map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, ownedByMe: true })) });
      }
      const m = /^\/drive\/v3\/files\/([^/]+)$/.exec(p);
      if (m && metode === "GET") {
        const f = store.get(m[1]);
        if (!f) return jsonResp({}, 404);
        if (url.searchParams.get("alt") === "media") return new Response(f.isi ?? "{}", { status: 200 });
        return jsonResp({ id: f.id, name: f.name, mimeType: f.mimeType, ownedByMe: true });
      }
      const u = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(p);
      if (u && metode === "PATCH") {
        const f = store.get(u[1]);
        if (!f) return jsonResp({}, 404);
        f.isi = typeof init.body === "string" ? init.body : "";
        return jsonResp({ id: f.id });
      }
      if (p === "/upload/drive/v3/files" && metode === "POST") {
        const id = "new-" + (store.size + 1);
        store.set(id, { id, name: "Baru.json", mimeType: "application/json", parents: [] });
        return jsonResp({ id });
      }
    }

    if (url.hostname === "sheets.googleapis.com") {
      const ms = /^\/v4\/spreadsheets\/([^/]+)$/.exec(p);
      if (ms && metode === "GET") {
        const f = store.get(ms[1]);
        return f ? jsonResp({ sheets: [{ properties: { title: f.tab || "Sheet1", sheetId: 1 } }] }) : jsonResp({}, 404);
      }
      const mv = /^\/v4\/spreadsheets\/([^/]+)\/values\/(.+?)(:clear)?$/.exec(p);
      if (mv) {
        const f = store.get(mv[1]);
        if (!f) return jsonResp({}, 404);
        if (metode === "GET") {
          const rows = (f.baris || []).slice(5).map((r) => r.slice(1, 12));
          return jsonResp({ values: rows });
        }
        if (metode === "PUT") {
          if (gagalkanPutSheet && !mv[2].includes("K6:L6")) {
            return jsonResp({ error: { message: "Write quota exceeded" } }, 500);
          }
          return jsonResp({ updatedRows: 1 });
        }
        if (metode === "POST" && mv[3]) return jsonResp({});
      }
    }
    return jsonResp({ error: { message: `Unknown ${metode} ${url.href}` } }, 404);
  };

  // Akun A tarik dari Drive A
  googleAuth.beralihAkunGoogle(AKUN_A.email);
  gdrive.resetStatusTarik();
  setupDrive.resetSetupDrive();
  const tarikA = await gdrive.tarikSemuaDariDrive("token-a", [], [], {});
  cek(
    "tarik akun A hanya memuat data Drive A beserta fotoProfil Drive A",
    tarikA.contents.folder.id === "FA" &&
      tarikA.transaksi.length === 1 &&
      tarikA.transaksi[0].id === "da1" &&
      tarikA.pengaturan?.fotoProfil === "data:image/jpeg;base64,DRIVE_A"
  );
  cek("setelah akun A tarik lengkap, sudahTarikLengkap() bernilai true", gdrive.sudahTarikLengkap());

  // Beralih ke akun B & reset penjaga tarik
  googleAuth.beralihAkunGoogle(AKUN_B.email);
  gdrive.resetStatusTarik();
  setupDrive.resetSetupDrive();
  cek("setelah ganti ke akun B, sudahTarikLengkap() kembali false", !gdrive.sudahTarikLengkap());

  let ditolakBelumTarik = false;
  try {
    await gdrive.kirimSemuaKeDrive("token-b-segar", [], []);
  } catch (err) {
    ditolakBelumTarik = err instanceof gdrive.GalatBelumTarik;
  }
  cek("kirim akun B ditolak sebelum tarik Drive akun B (GalatBelumTarik)", ditolakBelumTarik);

  // Uji auto-refresh 401 lewat panggilApiGoogle saat akun B menarik dengan token lama
  gdrive.daftarkanTokenRefresher(async () => {
    refresherDipanggil++;
    return "token-b-segar";
  });
  paksa401Sekali = true;
  const folderB = await gdrive.pastikanFolderKeuangan("token-b-lama");
  cek(
    "401 otomatis memperbarui token lewat panggilApiGoogle dan memakai folder FB milik akun B",
    refresherDipanggil >= 1 && folderB.folder.id === "FB",
    { refresherDipanggil, folderId: folderB.folder.id }
  );

  const tarikB = await gdrive.tarikSemuaDariDrive("token-b-segar", [], [], {});
  cek(
    "tarik akun B hanya memuat data Drive B beserta fotoProfil Drive B (tidak tercampur akun A)",
    tarikB.contents.folder.id === "FB" &&
      tarikB.transaksi.length === 1 &&
      tarikB.transaksi[0].id === "db1" &&
      tarikB.pengaturan?.fotoProfil === "data:image/jpeg;base64,DRIVE_B"
  );

  // Uji kegagalan menulis baris ke Sheets melempar galat (tidak diam-diam sukses)
  gagalkanPutSheet = true;
  let lemparSaatWriteGagal = false;
  try {
    await gdrive.kirimSemuaKeDrive("token-b-segar", tarikB.transaksi, [], tarikB.pengaturan, {
      versi: 1,
      terakhirDiubah: new Date().toISOString(),
      daftarKegiatan: [],
      rincianTransaksi: {},
    });
  } catch (err: any) {
    lemparSaatWriteGagal = /500/.test(String(err?.message || ""));
  }
  gagalkanPutSheet = false;
  cek("gagal menulis baris ke Sheets (HTTP 500) melempar galat jelas", lemparSaatWriteGagal);

  if (gagal) {
    console.log(`\n${gagal} uji gagal`);
    process.exit(1);
  }
  console.log("\nSemua uji sinkronisasi multi-akun lolos");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
