// Membuat ikon peluncur dan gambar layar pembuka Android dari public/icon.svg.
// Jalankan ulang bila logo berubah:  node scripts/buat_aset_android.mjs
// Hasil ditulis ke android/app/src/main/res (ikut di-commit).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const akar = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const res = path.join(akar, "android/app/src/main/res");
const logo = fs.readFileSync(path.join(akar, "public/icon.svg"), "utf8");

// Logo tanpa sudut membulat, isinya sedikit dikecilkan supaya aman dipotong bentuk ikon adaptif (lingkaran, squircle).
const logoPenuh = logo
  .replace('<rect width="512" height="512" rx="112"/>', '<rect width="512" height="512"/>')
  .replace(
    '<rect width="512" height="512" fill="url(#glow)"/><g>',
    '<rect width="512" height="512" fill="url(#glow)"/><g transform="translate(256 256) scale(0.84) translate(-256 -256)">',
  );
if (logoPenuh === logo) throw new Error("Struktur public/icon.svg berubah; perbarui penggantian di skrip ini.");

const kepadatan = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

async function png(svg, ukuran) {
  return sharp(Buffer.from(svg), { density: 384 }).resize(ukuran, ukuran).png().toBuffer();
}

async function tengahkan(svg, ukuranLogo, ukuranKanvas) {
  const isi = await png(svg, ukuranLogo);
  return sharp({
    create: { width: ukuranKanvas, height: ukuranKanvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: isi, gravity: "center" }])
    .png()
    .toBuffer();
}

function tulis(folder, nama, data) {
  const dir = path.join(res, folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, nama), data);
}

const lingkaran = (u) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${u}" height="${u}"><circle cx="${u / 2}" cy="${u / 2}" r="${u / 2}"/></svg>`);

for (const [nama, k] of Object.entries(kepadatan)) {
  const folderMipmap = `mipmap-${nama}`;
  const folderGambar = `drawable-${nama}`;
  // Ikon lama (Android 7 ke bawah tidak dipakai karena minSdk 26, tetapi peluncur tertentu masih membacanya).
  tulis(folderMipmap, "ic_launcher.png", await png(logo, Math.round(48 * k)));
  const bulat = await png(logoPenuh, Math.round(48 * k));
  tulis(
    folderMipmap,
    "ic_launcher_round.png",
    await sharp(bulat).composite([{ input: lingkaran(Math.round(48 * k)), blend: "dest-in" }]).png().toBuffer(),
  );
  // Ikon adaptif: lapisan depan 108 dp penuh.
  tulis(folderMipmap, "ic_launcher_foreground.png", await png(logoPenuh, Math.round(108 * k)));
  // Layar pembuka Android 12+: kanvas 288 dp, logo 144 dp (muat di lingkaran 192 dp yang ditampilkan sistem).
  tulis(folderGambar, "splash_logo.png", await tengahkan(logo, Math.round(144 * k), Math.round(288 * k)));
  // Layar pembuka Android 8-11: logo 112 dp di tengah latar putih.
  tulis(folderGambar, "splash_logo_kecil.png", await png(logo, Math.round(112 * k)));
}
console.log("Aset Android dibuat di", res);
