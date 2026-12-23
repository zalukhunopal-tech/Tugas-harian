/**
 * Uji tingkat akses Google Drive (Tahap 7, Des 2026): akun baru memakai akses dasar (drive.file, tanpa verifikasi
 * Google), akun yang sudah ada sebelum Tahap 7 tetap memakai akses penuh. Email di bawah fiktif (@example.org).
 * Jalankan: npx tsx scripts/uji_akses_drive.ts
 */
const peta = new Map<string, string>();
(globalThis as any).localStorage = {
  get length() {
    return peta.size;
  },
  key: (i: number) => [...peta.keys()][i] ?? null,
  getItem: (k: string) => (peta.has(k) ? peta.get(k)! : null),
  setItem: (k: string, v: string) => void peta.set(k, String(v)),
  removeItem: (k: string) => void peta.delete(k),
  clear: () => peta.clear(),
};

let gagal = 0;
function cek(nama: string, kondisi: boolean) {
  console.log(`  ${kondisi ? "ok  " : "GAGAL"} ${nama}`);
  if (!kondisi) gagal++;
}

async function main() {
  const multiAkun = await import("../src/lib/multiAkun");
  // Akun lama tersimpan sebelum Tahap 7
  multiAkun.simpanDaftarAkun([
    { uid: "uid-lama", email: "lama@example.org", displayName: "Lama", photoURL: null, terakhirAktif: 1 },
  ]);
  const g = await import("../src/lib/googleAuth");

  cek("akses dasar hanya drive.file", JSON.stringify(g.scopeUntukAkses("dasar")) === JSON.stringify(["https://www.googleapis.com/auth/drive.file"]));
  cek("akses penuh memuat drive dan spreadsheets", g.scopeUntukAkses("penuh").includes("https://www.googleapis.com/auth/drive") && g.scopeUntukAkses("penuh").includes("https://www.googleapis.com/auth/spreadsheets"));
  cek("akun lama otomatis tetap akses penuh", g.aksesDriveUntuk("lama@example.org") === "penuh");
  cek("akun baru bawaan akses dasar", g.aksesDriveUntuk("baru@example.org") === "dasar");
  g.setAksesDrive("baru@example.org", "penuh");
  cek("akun baru bisa dinaikkan ke penuh", g.aksesDriveUntuk("baru@example.org") === "penuh");
  g.setAksesDrive("baru@example.org", "dasar");
  cek("akses penuh bisa dimatikan", g.aksesDriveUntuk("baru@example.org") === "dasar");
  cek("tanpa akun: dasar", g.aksesDriveUntuk(null) === "dasar");
  cek("izin penuh terbaca dari daftar scope", g.adaIzinPenuh("openid https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets"));
  cek("drive.file bukan izin penuh", !g.adaIzinPenuh("openid https://www.googleapis.com/auth/drive.file"));
  cek("scope kosong bukan izin penuh", !g.adaIzinPenuh(undefined));

  if (gagal > 0) {
    console.error(`${gagal} UJI AKSES DRIVE GAGAL`);
    process.exit(1);
  }
  console.log("SEMUA UJI AKSES DRIVE LULUS");
}

void main();
