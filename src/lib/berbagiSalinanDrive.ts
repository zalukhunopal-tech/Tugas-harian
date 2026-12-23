/**
 * Pemanggilan Google Drive untuk salinan bersensor (logika isi ada di berbagiSalinan.ts).
 *
 * Setiap salinan diberi appProperties `ckhBerbagi=1`, `untuk=<email>`, dan izin dananya, supaya aplikasi pemilik bisa
 * menemukan dan memperbaruinya lagi tanpa daftar tersimpan di perangkat.
 */
import { Transaksi } from "../types";
import { DanaBerbagi } from "./berbagi";
import { PemilikSalinan, bacaSalinan, namaBerkasSalinan, susunSalinan } from "./berbagiSalinan";

const DRIVE = "https://www.googleapis.com/drive/v3/files";
const UNGGAH = "https://www.googleapis.com/upload/drive/v3/files";

async function pastikanOk(res: Response, aksi: string): Promise<void> {
  if (res.ok) return;
  let isi = "";
  try {
    isi = (await res.text()).slice(0, 300);
  } catch {
    // abaikan
  }
  throw new Error(`${aksi} gagal (${res.status}). ${isi}`.trim());
}

export interface SalinanSaya {
  id: string;
  untuk: string;
  izin: Record<DanaBerbagi, boolean>;
}

/** Salinan bersensor yang saya buat untuk orang lain. */
export async function daftarSalinanSaya(token: string): Promise<SalinanSaya[]> {
  const q = encodeURIComponent("appProperties has { key='ckhBerbagi' and value='1' } and 'me' in owners and trashed = false");
  const res = await fetch(`${DRIVE}?q=${q}&fields=files(id,appProperties)&pageSize=100`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  await pastikanOk(res, "Membaca daftar salinan berbagi");
  const data = await res.json();
  const files: Array<{ id: string; appProperties?: Record<string, string> }> = data.files || [];
  return files
    .filter((f) => f.appProperties?.untuk)
    .map((f) => ({
      id: f.id,
      untuk: String(f.appProperties!.untuk).toLowerCase(),
      izin: { pribadi: f.appProperties?.izinPribadi === "1", kegiatan: f.appProperties?.izinKegiatan === "1" },
    }));
}

async function beriIzinBaca(token: string, fileId: string, email: string): Promise<void> {
  const res = await fetch(`${DRIVE}/${fileId}/permissions?sendNotificationEmail=false`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "user", role: "reader", emailAddress: email }),
  });
  await pastikanOk(res, "Membagikan salinan");
}

/**
 * Tulis (buat atau perbarui) salinan untuk satu orang, lalu pastikan orang itu punya izin baca.
 * Mengembalikan ID berkasnya.
 */
export async function tulisSalinan(
  token: string,
  folderId: string,
  transaksi: Transaksi[],
  pemilik: PemilikSalinan,
  untuk: string,
  izin: Record<DanaBerbagi, boolean>,
  adaId?: string
): Promise<string> {
  const email = untuk.trim().toLowerCase();
  const konten = JSON.stringify(susunSalinan(transaksi, izin, pemilik, email));
  const appProperties = {
    ckhBerbagi: "1",
    untuk: email,
    izinPribadi: izin.pribadi ? "1" : "0",
    izinKegiatan: izin.kegiatan ? "1" : "0",
  };
  let id = adaId;
  if (!id) {
    const ada = (await daftarSalinanSaya(token)).find((s) => s.untuk === email);
    id = ada?.id;
  }
  if (id) {
    const meta = await fetch(`${DRIVE}/${id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ appProperties }),
    });
    await pastikanOk(meta, "Memperbarui keterangan salinan");
    const res = await fetch(`${UNGGAH}/${id}?uploadType=media`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: konten,
    });
    await pastikanOk(res, "Memperbarui salinan");
    return id;
  }
  const form = new FormData();
  form.append(
    "metadata",
    new Blob(
      [JSON.stringify({ name: namaBerkasSalinan(email), parents: [folderId], mimeType: "application/json", appProperties })],
      { type: "application/json" }
    )
  );
  form.append("file", new Blob([konten], { type: "application/json" }));
  const res = await fetch(`${UNGGAH}?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  await pastikanOk(res, "Membuat salinan");
  const baru = (await res.json()).id as string;
  await beriIzinBaca(token, baru, email);
  return baru;
}

/** Perbarui isi semua salinan yang ada (dipanggil sesudah data dikirim ke Drive). Galat satu salinan tidak menghentikan yang lain. */
export async function perbaruiSemuaSalinan(
  token: string,
  folderId: string,
  transaksi: Transaksi[],
  pemilik: PemilikSalinan
): Promise<number> {
  const daftar = await daftarSalinanSaya(token);
  let n = 0;
  for (const s of daftar) {
    try {
      await tulisSalinan(token, folderId, transaksi, pemilik, s.untuk, s.izin, s.id);
      n++;
    } catch (e) {
      console.warn("Gagal memperbarui salinan berbagi:", e);
    }
  }
  return n;
}

/** Putuskan: hapus salinan (berkas buatan aplikasi ini sendiri), sehingga orang itu tidak bisa melihat apa pun lagi. */
export async function hapusSalinan(token: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE}/${fileId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return;
  await pastikanOk(res, "Menghapus salinan");
}

export interface SalinanUntukSaya {
  id: string;
  pemilikNama: string;
  pemilikEmail: string;
  diubah?: string;
  /** Tahap 15: dana yang diizinkan pemilik (dari keterangan berkas). Kosong untuk salinan lama tanpa keterangan. */
  izin?: Record<DanaBerbagi, boolean>;
}

/** Salinan yang dibagikan orang lain kepada saya. */
export async function daftarSalinanUntukSaya(token: string): Promise<SalinanUntukSaya[]> {
  const q = encodeURIComponent("sharedWithMe = true and name contains 'Berbagi Keuangan' and mimeType = 'application/json' and trashed = false");
  const res = await fetch(`${DRIVE}?q=${q}&fields=files(id,name,modifiedTime,appProperties,owners(displayName,emailAddress))&pageSize=50`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  await pastikanOk(res, "Membaca salinan yang dibagikan kepada saya");
  const data = await res.json();
  const files: Array<{
    id: string;
    modifiedTime?: string;
    appProperties?: Record<string, string>;
    owners?: Array<{ displayName?: string; emailAddress?: string }>;
  }> = data.files || [];
  return files.map((f) => ({
    id: f.id,
    pemilikEmail: (f.owners?.[0]?.emailAddress || "").toLowerCase(),
    pemilikNama: f.owners?.[0]?.displayName || (f.owners?.[0]?.emailAddress || "").split("@")[0] || "Tidak dikenal",
    diubah: f.modifiedTime,
    ...(f.appProperties?.izinPribadi !== undefined || f.appProperties?.izinKegiatan !== undefined
      ? { izin: { pribadi: f.appProperties?.izinPribadi === "1", kegiatan: f.appProperties?.izinKegiatan === "1" } }
      : {}),
  }));
}

/** Unduh dan baca satu salinan. Null bila isinya bukan salinan yang sah. */
export async function bacaSalinanDibagikan(token: string, fileId: string) {
  const res = await fetch(`${DRIVE}/${fileId}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
  await pastikanOk(res, "Membuka salinan");
  return bacaSalinan(await res.json());
}
