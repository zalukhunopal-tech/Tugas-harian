/** Uji syarat reset (password/PIN), periode cepat, dan pemenggalan kata. npx tsx scripts/uji_syarat_reset.ts */
import { hashPin } from "../src/lib/appLock";
import type { AkunTitikTapak, HasilMasuk } from "../src/lib/akunTitikTapak";
import { berupaKalimat, buangHubungLunak, HUBUNG_LUNAK, penggalKata, sisipkanHubungLunak } from "../src/lib/pemenggalanKata";
import { rentangPeriode } from "../src/lib/periodeCepat";
import { caraVerifikasiReset, verifikasiReset } from "../src/lib/syaratReset";

let gagal = 0;
const cek = (n: string, k: boolean, info?: unknown) => {
  console.log(`  ${k ? "ok  " : "GAGAL"} ${n}${k ? "" : " " + JSON.stringify(info)}`);
  if (!k) gagal++;
};

async function utama() {
  const akun: AkunTitikTapak = { nama: "Budi", email: "budi@example.org", masukPada: "" };
  const kunci = { enabled: true, pinHash: await hashPin("123456", "ab"), salt: "ab", webAuthnEnabled: false };
  const mati = { ...kunci, enabled: false };
  cek("akun Titik Tapak -> kata sandi", caraVerifikasiReset(akun, true, kunci) === "sandi");
  cek("server tidak aktif -> PIN", caraVerifikasiReset(akun, false, kunci) === "pin");
  cek("tanpa akun dan PIN -> belum", caraVerifikasiReset(null, true, mati) === "belum");

  const pin = (isian: string) => verifikasiReset({ cara: "pin", isian, akun: null, kunci });
  cek("PIN benar cocok", (await pin("123456")).status === "cocok");
  cek("PIN salah ditolak", (await pin("654321")).status === "gagal");
  cek("PIN kosong ditolak", (await pin("")).status === "gagal");
  cek("cara 'belum' selalu ditolak", (await verifikasiReset({ cara: "belum", isian: "123456", akun: null, kunci })).status === "gagal");

  const sandi = (jawab: () => Promise<HasilMasuk>) => verifikasiReset({ cara: "sandi", isian: "x", akun, kunci }, jawab);
  cek("sandi benar cocok", (await sandi(async () => ({ status: "berhasil", akun }))).status === "cocok");
  cek("sandi salah ditolak", (await sandi(async () => ({ status: "gagal", pesan: "Email atau kata sandi salah." }))).status === "gagal");
  cek("kode Authenticator diminta", (await sandi(async () => ({ status: "perlu-kode" }))).status === "perlu-kode");
  cek("galat jaringan ditolak", (await sandi(async () => { throw new Error("putus"); })).status === "gagal");

  const lalu = rentangPeriode("bulan-lalu", new Date(2026, 0, 15, 1));
  cek("bulan lalu dari Januari", lalu.mulai === "2025-12-01" && lalu.selesai === "2025-12-31", lalu);
  const ini = rentangPeriode("bulan-ini", new Date(2026, 11, 24, 1));
  cek("bulan ini memakai tanggal setempat", ini.mulai === "2026-12-01" && ini.selesai === "2026-12-24", ini);

  cek("penggalan suku kata", penggalKata("dipertahankan").join("-") === "di-per-ta-han-kan", penggalKata("dipertahankan"));
  cek("kata asing utuh", penggalKata("spreadsheet").length === 1);
  const asli = "Kirim laporan ke budi.pratama@example.org atau simpan laporan-kegiatan.docx, lalu disinkronkan.";
  const sisip = sisipkanHubungLunak(asli);
  cek("isi teks tidak berubah", buangHubungLunak(sisip) === asli);
  cek("alamat email utuh", sisip.includes("budi.pratama@example.org") && sisip.includes(HUBUNG_LUNAK));
  cek("menyisipkan dua kali tidak menambah", sisipkanHubungLunak(sisip) === sisip);
  cek("label pendek bukan kalimat", !berupaKalimat("Dana Kegiatan terlihat") && berupaKalimat("Centang catatan yang mau dihapus dari daftar ini."));
  if (gagal) process.exit(1);
  console.log("\nSemua uji lolos");
}
void utama();
