/**
 * Utilitas pemrosesan foto profil pengguna.
 * Memotong foto menjadi persegi di tengah dan mengompresnya menjadi JPEG ringan (~256x256)
 * agar cepat disimpan di localStorage per akun dan ringan saat sinkronisasi Google Drive.
 */

const EKSTENSI_GAMBAR = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

/** Mengambil maksimal 2 huruf inisial dari nama pengguna untuk avatar cadangan. */
export function ambilInisialNama(nama: string): string {
  const bagian = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (bagian.length === 0) return "?";
  if (bagian.length === 1) return bagian[0].slice(0, 2).toUpperCase();
  return `${bagian[0][0] ?? ""}${bagian[1][0] ?? ""}`.toUpperCase() || "?";
}

function muatGambarDariUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak dapat dibaca. Pilih foto lain."));
    img.src = url;
  });
}

function bacaSebagaiDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Berkas foto gagal dibaca."));
      }
    };
    reader.onerror = () => reject(new Error("Berkas foto gagal dibaca."));
    reader.readAsDataURL(file);
  });
}

/**
 * Memotong foto profil menjadi persegi (center-crop) dan mengompresnya ke JPEG berukuran ringan.
 */
export async function kompresFotoProfil(file: File, ukuranMaks = 256): Promise<string> {
  if (!file) {
    throw new Error("Berkas foto tidak ditemukan.");
  }
  const adalahGambar = file.type.startsWith("image/") || EKSTENSI_GAMBAR.test(file.name);
  if (!adalahGambar) {
    throw new Error("Pilih berkas gambar (JPG, PNG, atau WebP) untuk foto profil.");
  }

  let objectUrl: string | null = null;
  let img: HTMLImageElement;
  try {
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      objectUrl = URL.createObjectURL(file);
      img = await muatGambarDariUrl(objectUrl);
    } else {
      const dataUrl = await bacaSebagaiDataUrl(file);
      img = await muatGambarDariUrl(dataUrl);
    }
  } catch {
    const dataUrl = await bacaSebagaiDataUrl(file);
    img = await muatGambarDariUrl(dataUrl);
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const lebarAsli = img.naturalWidth || img.width;
  const tinggiAsli = img.naturalHeight || img.height;
  if (!lebarAsli || !tinggiAsli) {
    throw new Error("Ukuran gambar tidak valid.");
  }

  const sisi = Math.min(lebarAsli, tinggiAsli);
  const offsetX = Math.floor((lebarAsli - sisi) / 2);
  const offsetY = Math.floor((tinggiAsli - sisi) / 2);
  const target = Math.max(64, Math.min(ukuranMaks, sisi));

  const canvas = document.createElement("canvas");
  canvas.width = target;
  canvas.height = target;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Perangkat tidak mendukung pemrosesan gambar.");
  }

  // Isi latar putih lembut jika foto PNG transparan.
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, target, target);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, offsetX, offsetY, sisi, sisi, 0, 0, target, target);

  return canvas.toDataURL("image/jpeg", 0.85);
}
