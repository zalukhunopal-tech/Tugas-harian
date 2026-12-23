/**
 * Uji salinan bersensor keluarga (src/lib/berbagiSalinan.ts) dan tafsir jawaban masuk Titik Tapak
 * (src/lib/akunTitikTapak.ts). Jalankan: npx tsx scripts/uji_berbagi_salinan.ts
 */
import { Transaksi } from "../src/types";
import { SENSOR, adaDanaTersensor, bacaSalinan, ringkasDanaDibagikan, susunSalinan } from "../src/lib/berbagiSalinan";
import { pesanGagalServer, tafsirkanJawaban } from "../src/lib/akunTitikTapak";

let gagal = 0;
function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) console.log(`  ok   ${nama}`);
  else {
    gagal++;
    console.log(`  GAGAL ${nama}`, rincian !== undefined ? JSON.stringify(rincian) : "");
  }
}

const dasar = { metode: "Tunai", kaitan: "", catatan: "" };
const data: Transaksi[] = [
  { id: "a", jenis: "pengeluaran", dana: "Dana Pribadi", tanggal: "2026-12-12", deskripsi: "Belanja dapur", kategori: "Makan", jumlah: 150000, ...dasar },
  {
    id: "b",
    jenis: "pengeluaran",
    dana: "Dana Kegiatan",
    tanggal: "2026-12-12",
    deskripsi: "Sewa perahu",
    kategori: "Transportasi",
    jumlah: 900000,
    ...dasar,
    catatan: "rahasia",
    bukti: [{ id: "x", nama: "foto.jpg" } as any],
  },
];

console.log("Salinan bersensor");
const pemilik = { nama: "Pemilik Uji", email: "Pemilik@Example.com" };
const s1 = susunSalinan(data, { pribadi: true, kegiatan: false }, pemilik, "tamu@example.com");
const teks = JSON.stringify(s1);
cek("dana tak diizinkan tidak membawa deskripsi", !teks.includes("Sewa perahu"));
cek("dana tak diizinkan tidak membawa nominal", !teks.includes("900000"));
cek("dana tak diizinkan tidak membawa catatan", !teks.includes("rahasia"));
cek("foto bukti tidak ikut sama sekali", !teks.includes("foto.jpg"));
cek("dana diizinkan tetap lengkap", teks.includes("Belanja dapur") && teks.includes("150000"));
cek("email pemilik huruf kecil", s1.pemilik.email === "pemilik@example.com");

const dibaca = bacaSalinan(JSON.parse(teks));
cek("salinan terbaca", Boolean(dibaca));
const b = dibaca!.transaksi.find((t) => t.id === "b")!;
cek("baris tersensor ditandai", b.tersensor === true);
cek("label tersensor *****", b.deskripsi === SENSOR && b.kategori === SENSOR);
cek("nominal tersensor 0 (tidak dihitung)", b.jumlah === 0);
cek("tanggal tetap tampil", b.tanggal === "2026-12-12");
const a = dibaca!.transaksi.find((t) => t.id === "a")!;
cek("baris diizinkan tidak tersensor", !a.tersensor && a.jumlah === 150000);
cek("berkas asing ditolak", bacaSalinan({ halo: 1 }) === null);

console.log("Ringkasan dana pada tampilan keluarga (tahap 15)");
const ringkas = ringkasDanaDibagikan(dibaca!.transaksi, dibaca!.salinan.izin, "2026-12");
const rp = ringkas.find((r) => r.dana === "pribadi")!;
const rk = ringkas.find((r) => r.dana === "kegiatan")!;
cek("saldo dana diizinkan dihitung", rp.saldo === -150000, rp);
cek("saldo dana tak diizinkan disensor (null, bukan 0)", rk.saldo === null, rk);
cek("bulan lain tidak dihitung", ringkasDanaDibagikan(dibaca!.transaksi, dibaca!.salinan.izin, "2026-11")[0].saldo === 0);
cek("ringkasan atas disensor bila ada dana tak diizinkan", adaDanaTersensor(dibaca!.salinan.izin) === true);
cek("ringkasan atas tampil bila semua dana diizinkan", adaDanaTersensor({ pribadi: true, kegiatan: true }) === false);

const semuaTutup = susunSalinan(data, { pribadi: false, kegiatan: false }, pemilik, "tamu@example.com");
cek("tanpa izin: semua tersensor", semuaTutup.transaksi.every((t) => t.tersensor));

console.log("Masuk Titik Tapak");
cek("server gagal", tafsirkanJawaban({ sukses: false }, "u@example.com", false).status === "gagal");
cek("akun tidak ada", tafsirkanJawaban({ sukses: true, ada: false }, "u@example.com", false).status === "gagal");
cek("sandi salah", tafsirkanJawaban({ sukses: true, ada: true, cocok: false }, "u@example.com", false).status === "gagal");
cek("terkunci", tafsirkanJawaban({ sukses: true, ada: true, terkunci: true }, "u@example.com", false).status === "gagal");
cek(
  "perlu kode Authenticator",
  tafsirkanJawaban({ sukses: true, ada: true, cocok: true, perluKodeTotp: true }, "u@example.com", false).status === "perlu-kode"
);
cek(
  "kode Authenticator salah",
  tafsirkanJawaban({ sukses: true, ada: true, cocok: true, perluKodeTotp: true }, "u@example.com", true).status === "gagal"
);
cek(
  "akun menunggu persetujuan ditolak",
  tafsirkanJawaban({ sukses: true, ada: true, cocok: true, akun: { statusPersetujuan: "menunggu" } }, "u@example.com", false).status ===
    "gagal"
);
const ok = tafsirkanJawaban(
  { sukses: true, ada: true, cocok: true, tokenAkun: "abc", akun: { nama: "Uji", email: "U@Example.com", statusPersetujuan: "disetujui" } },
  "u@example.com",
  false
);
cek("berhasil", ok.status === "berhasil" && ok.akun.nama === "Uji" && ok.akun.email === "u@example.com");
cek("token sesi Titik Tapak tidak disimpan", ok.status === "berhasil" && !JSON.stringify(ok.akun).includes("abc"));

cek("token tidak cocok disebut jelas", /tidak cocok/.test(pesanGagalServer("Token tidak cocok. Samakan VITE_GDRIVE_TOKEN")));
cek("server belum dipasang disebut jelas", /belum dipasang/.test(pesanGagalServer("TITIK_TAPAK_TOKEN belum diatur. Jalankan")));
cek("HTTP galat menyebut alamat", /VITE_TITIK_TAPAK_URL/.test(pesanGagalServer("HTTP 404")));
cek("pesan lain diteruskan", /menolak: Aneh/.test(pesanGagalServer("Aneh")));

if (gagal > 0) {
  console.log(`\n${gagal} uji gagal`);
  process.exit(1);
}
console.log("\nSemua uji lolos");
