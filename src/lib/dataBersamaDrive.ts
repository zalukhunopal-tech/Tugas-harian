/** Pemanggilan Google Drive untuk kelola data bersama (logika lokal ada di dataBersama.ts). */
import { ambilIzinBerkas, cabutIzin } from "./berbagiDrive";
import { ambilIsiFolderKeuangan, bacaPengaturanDariDrive, panggilApiGoogle, simpanPengaturanKeDrive } from "./gdriveSync";

const DRIVE = "https://www.googleapis.com/drive/v3/files";
const FOLDER = "application/vnd.google-apps.folder";

async function panggil(token: string, url: string, aksi: string, init: RequestInit = {}): Promise<any> {
  const { res } = await panggilApiGoogle(url, init, token);
  if (!res.ok) throw new Error(`${aksi} gagal (${res.status}). ${(await res.text().catch(() => "")).slice(0, 200)}`.trim());
  return res.status === 204 ? null : res.json();
}

const kirimJson = (method: string, isi: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(isi),
});

export interface AnggotaBersama {
  idIzin: string;
  email: string;
  nama: string;
}

/** Akun lain yang boleh mengubah folder Keuangan saya. */
export async function daftarAnggotaBersama(token: string, folderId: string): Promise<AnggotaBersama[]> {
  return (await ambilIzinBerkas(token, folderId))
    .filter((i) => i.type === "user" && i.role === "writer" && i.emailAddress && i.id)
    .map((i) => ({ idIzin: i.id!, email: i.emailAddress!.toLowerCase(), nama: i.displayName?.trim() || i.emailAddress!.split("@")[0] }));
}

/** Beri satu akun izin ubah atas folder Keuangan saya. Akun itu tidak bisa membagikannya lagi ke orang lain. */
export async function izinkanKelolaBersama(token: string, folderId: string, email: string): Promise<void> {
  // PIN aplikasi tersimpan (teracak) di Pengaturan.json. Berkasnya dibuat ulang tanpa PIN sebelum folder dibuka, karena
  // riwayat versi berkas lama juga bisa dibaca akun lain.
  const { filePengaturan } = await ambilIsiFolderKeuangan(token, folderId);
  if (filePengaturan) {
    const p = await bacaPengaturanDariDrive(token, filePengaturan.id);
    if (!p) throw new Error("Pengaturan di Drive belum bisa dibaca, jadi folder belum dibagikan. Coba lagi.");
    if (p.appLock) {
      const { appLock: _pin, ...tanpaPin } = p;
      await simpanPengaturanKeDrive(token, folderId, null, tanpaPin as typeof p);
      await panggil(token, `${DRIVE}/${filePengaturan.id}`, "Membuang pengaturan lama", { method: "DELETE" });
    }
  }
  await panggil(token, `${DRIVE}/${folderId}?fields=id`, "Mengunci pembagian folder", kirimJson("PATCH", { writersCanShare: false }));
  await panggil(
    token,
    `${DRIVE}/${folderId}/permissions?sendNotificationEmail=false`,
    "Memberi izin kelola bersama",
    kirimJson("POST", { type: "user", role: "writer", emailAddress: email })
  );
}

/**
 * Cabut izin seorang anggota. Berkas data (spreadsheet dan JSON) yang sempat dibuat anggota itu di folder saya masih
 * miliknya, jadi disalin dulu menjadi milik saya lalu aslinya dikeluarkan dari folder. Bila penyalinan gagal, izin tidak
 * dicabut supaya tidak ada data yang hilang.
 */
export async function cabutKelolaBersama(token: string, folderId: string, anggota: AnggotaBersama): Promise<void> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  let halaman = "";
  do {
    const d = await panggil(
      token,
      `${DRIVE}?q=${q}&fields=nextPageToken,files(id,name,mimeType,ownedByMe,owners(emailAddress))&pageSize=200${halaman ? `&pageToken=${encodeURIComponent(halaman)}` : ""}`,
      "Memeriksa berkas bersama"
    );
    for (const f of d.files ?? []) {
      const punyaDia = f.ownedByMe === false && (f.owners?.[0]?.emailAddress ?? "").toLowerCase() === anggota.email;
      if (!punyaDia || f.mimeType === FOLDER) continue;
      await panggil(token, `${DRIVE}/${f.id}/copy?fields=id`, `Menyalin ${f.name}`, kirimJson("POST", { name: f.name, parents: [folderId] }));
      await panggil(token, `${DRIVE}/${f.id}?removeParents=${folderId}&fields=id`, `Mengeluarkan ${f.name}`, kirimJson("PATCH", {}));
    }
    halaman = d.nextPageToken || "";
  } while (halaman);
  await cabutIzin(token, folderId, anggota.idIzin);
}

export interface UndanganBersama {
  folderId: string;
  pemilikEmail: string;
  pemilikNama: string;
}

/** Folder Keuangan milik orang lain yang boleh saya ubah (perlu akses Drive penuh). */
export async function daftarUndanganBersama(token: string): Promise<UndanganBersama[]> {
  const q = encodeURIComponent(`sharedWithMe = true and name = 'Keuangan' and mimeType = '${FOLDER}' and trashed = false`);
  const d = await panggil(
    token,
    `${DRIVE}?q=${q}&fields=files(id,capabilities(canAddChildren),owners(displayName,emailAddress))&pageSize=50`,
    "Membaca undangan kelola bersama"
  );
  return (d.files ?? [])
    .filter((f: any) => f.capabilities?.canAddChildren && f.owners?.[0]?.emailAddress)
    .map((f: any) => ({
      folderId: f.id,
      pemilikEmail: f.owners[0].emailAddress.toLowerCase(),
      pemilikNama: f.owners[0].displayName || f.owners[0].emailAddress.split("@")[0],
    }));
}

/** Sidik berkas data di folder. Berbeda dari sidik tarik terakhir berarti ada perangkat atau akun lain yang mengirim. */
export async function sidikFolder(token: string, folderId: string): Promise<string> {
  return (await ambilIsiFolderKeuangan(token, folderId)).sidik ?? "";
}
