/**
 * Masuk ke aplikasi ini dengan akun Titik Tapak.
 *
 * Email dan kata sandi diperiksa oleh server Titik Tapak (Google Apps Script, aksi `masuk_akun`) yang sudah ada; aplikasi
 * ini tidak menyimpan kata sandi dan tidak menyimpan token sesi Titik Tapak. Yang disimpan hanya nama dan email akun
 * yang berhasil masuk, sebagai tanda "sudah masuk" di perangkat ini.
 *
 * Alamat server dan kunci aksesnya TIDAK ditulis di repositori (repo ini publik). Keduanya diisi saat build dari
 * GitHub Secrets `VITE_TITIK_TAPAK_URL` dan `VITE_TITIK_TAPAK_TOKEN`. Bila belum diisi, layar masuk tidak dipaksakan
 * dan aplikasi berjalan seperti sebelumnya.
 */

export interface AkunTitikTapak {
  nama: string;
  email: string;
  /** Waktu ISO saat berhasil masuk. */
  masukPada: string;
  noHp?: string;
  organisasi?: string;
}

/** Sengaja tanpa awalan "keuangan" supaya "Reset ulang data" tidak ikut mengeluarkan akun. */
export const KUNCI_AKUN_TITIK_TAPAK = "akun-titik-tapak";

const URL_SERVER = String(import.meta.env?.VITE_TITIK_TAPAK_URL ?? "").trim();
const TOKEN_SERVER = String(import.meta.env?.VITE_TITIK_TAPAK_TOKEN ?? "").trim();

/** Alamat pendaftaran akun baru (aplikasi Titik Tapak). Boleh kosong: tautan "Daftar" disembunyikan. */
export const URL_DAFTAR_TITIK_TAPAK = String(import.meta.env?.VITE_TITIK_TAPAK_DAFTAR_URL ?? "").trim();

export function masukTitikTapakAktif(): boolean {
  return /^https:\/\/script\.google(usercontent)?\.com\//.test(URL_SERVER) && TOKEN_SERVER.length > 0;
}

export function bacaAkunTitikTapak(): AkunTitikTapak | null {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_AKUN_TITIK_TAPAK) || "null");
    if (d && typeof d.email === "string" && d.email.includes("@")) {
      return {
        nama: typeof d.nama === "string" && d.nama.trim() ? d.nama.trim() : d.email.split("@")[0],
        email: d.email,
        masukPada: typeof d.masukPada === "string" ? d.masukPada : "",
        noHp: typeof d.noHp === "string" ? d.noHp : undefined,
        organisasi: typeof d.organisasi === "string" ? d.organisasi : undefined,
      };
    }
  } catch {
    // penyimpanan rusak atau tidak tersedia
  }
  return null;
}

export function simpanAkunTitikTapak(akun: AkunTitikTapak): void {
  try {
    localStorage.setItem(KUNCI_AKUN_TITIK_TAPAK, JSON.stringify(akun));
  } catch {
    // tidak tersedia: tanda masuk hanya berlaku selama halaman terbuka
  }
}

export function keluarAkunTitikTapak(): void {
  try {
    localStorage.removeItem(KUNCI_AKUN_TITIK_TAPAK);
  } catch {
    // abaikan
  }
}

export type HasilMasuk =
  | { status: "berhasil"; akun: AkunTitikTapak }
  | { status: "perlu-kode" }
  | { status: "gagal"; pesan: string };

/**
 * Jawaban `sukses: false` dari server Titik Tapak: sebutkan penyebabnya bila dikenali, supaya pemilik aplikasi tahu apa
 * yang harus dibetulkan (dulu semuanya tampil sebagai "server tidak bisa dihubungi").
 */
export function pesanGagalServer(pesanServer: unknown): string {
  const p = typeof pesanServer === "string" ? pesanServer.trim() : "";
  if (/token tidak cocok/i.test(p)) {
    return "Kunci server Titik Tapak di aplikasi ini tidak cocok (GitHub Secrets VITE_TITIK_TAPAK_TOKEN). Samakan dengan kunci TITIK_TAPAK_TOKEN di Apps Script Titik Tapak.";
  }
  if (/TITIK_TAPAK_TOKEN belum diatur/i.test(p)) {
    return "Server Titik Tapak di alamat ini belum dipasang (kuncinya belum diatur). Periksa GitHub Secrets VITE_TITIK_TAPAK_URL.";
  }
  if (/sibuk|penguncian|lock/i.test(p)) {
    return "Server Titik Tapak sedang sibuk. Coba lagi sebentar.";
  }
  if (/^HTTP \d+/.test(p)) {
    return `Server Titik Tapak menjawab ${p}. Periksa alamat di GitHub Secrets VITE_TITIK_TAPAK_URL (harus berakhiran /exec).`;
  }
  return p ? `Server Titik Tapak menolak: ${p.slice(0, 160)}` : "Server Titik Tapak sedang tidak bisa dihubungi. Coba lagi sebentar.";
}

/** Ubah jawaban server Titik Tapak menjadi hasil yang dipahami layar masuk (logika murni, mudah diuji). */
export function tafsirkanJawaban(res: Record<string, unknown> | null | undefined, email: string, adaKode: boolean): HasilMasuk {
  if (!res || typeof res !== "object") return { status: "gagal", pesan: "Server Titik Tapak tidak menjawab. Coba lagi." };
  if (res.sukses !== true) {
    return { status: "gagal", pesan: pesanGagalServer(res.pesan) };
  }
  if (res.terkunci === true) {
    return { status: "gagal", pesan: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." };
  }
  if (res.ada !== true) {
    return { status: "gagal", pesan: "Email atau kata sandi salah." };
  }
  if (res.tanpaHash === true) {
    return {
      status: "gagal",
      pesan: "Akun ini perlu masuk sekali di aplikasi Titik Tapak dulu sebelum bisa dipakai di sini.",
    };
  }
  if (res.cocok !== true) {
    return { status: "gagal", pesan: "Email atau kata sandi salah." };
  }
  if (res.perluKodeTotp === true) {
    return adaKode
      ? { status: "gagal", pesan: "Kode Authenticator salah atau sudah kedaluwarsa. Coba kode yang baru." }
      : { status: "perlu-kode" };
  }
  const akun = (res.akun && typeof res.akun === "object" ? res.akun : {}) as Record<string, unknown>;
  const status = typeof akun.statusPersetujuan === "string" ? akun.statusPersetujuan : "";
  if (status === "menunggu") {
    return { status: "gagal", pesan: "Akun Titik Tapak ini masih menunggu persetujuan admin." };
  }
  if (status === "ditolak") {
    return { status: "gagal", pesan: "Pendaftaran akun Titik Tapak ini ditolak admin." };
  }
  if (akun.wajibGantiSandi === true) {
    return { status: "gagal", pesan: "Ganti dulu kata sandi sementara akun ini di aplikasi Titik Tapak, lalu masuk lagi." };
  }
  const emailAkun = typeof akun.email === "string" && akun.email.includes("@") ? akun.email.trim().toLowerCase() : email;
  const teks = (k: string) => (typeof akun[k] === "string" && (akun[k] as string).trim() ? (akun[k] as string).trim() : undefined);
  return {
    status: "berhasil",
    akun: {
      nama: teks("nama") ?? emailAkun.split("@")[0],
      email: emailAkun,
      masukPada: new Date().toISOString(),
      noHp: teks("noHp"),
      organisasi: teks("namaOrganisasi") ?? teks("kelompokMasyarakat"),
    },
  };
}

/**
 * Periksa email dan kata sandi ke server Titik Tapak. Kata sandi hanya dikirim sekali ke server itu (HTTPS) dan tidak
 * disimpan. Token sesi Titik Tapak yang ikut dikirim balik sengaja dibuang.
 */
export async function masukDenganTitikTapak(email: string, kataSandi: string, kodeTotp = ""): Promise<HasilMasuk> {
  const e = email.trim().toLowerCase();
  if (!e || !kataSandi) return { status: "gagal", pesan: "Isi email dan kata sandi." };
  if (!masukTitikTapakAktif()) {
    return { status: "gagal", pesan: "Masuk dengan Titik Tapak belum diaktifkan di versi aplikasi ini." };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { status: "gagal", pesan: "Perangkat sedang offline. Sambungkan internet untuk masuk pertama kali." };
  }
  const kode = kodeTotp.replace(/\s+/g, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25_000);
  try {
    // text/plain supaya browser tidak mengirim preflight CORS yang tidak dilayani Apps Script.
    const resp = await fetch(URL_SERVER, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "masuk_akun", token: TOKEN_SERVER, email: e, kataSandi, ...(kode ? { kodeTotp: kode } : {}) }),
      signal: ctrl.signal,
    });
    if (!resp.ok) return tafsirkanJawaban({ sukses: false, pesan: `HTTP ${resp.status}` }, e, Boolean(kode));
    const teks = await resp.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = JSON.parse(teks);
    } catch {
      // Halaman HTML (bukan JSON) biasanya berarti alamat Web App salah atau aksesnya bukan "Siapa saja".
      return {
        status: "gagal",
        pesan: "Alamat server Titik Tapak tidak menjawab dengan benar. Periksa GitHub Secrets VITE_TITIK_TAPAK_URL (alamat Web App berakhiran /exec).",
      };
    }
    return tafsirkanJawaban(data, e, Boolean(kode));
  } catch {
    return { status: "gagal", pesan: "Gagal menghubungi server Titik Tapak. Periksa koneksi internet lalu coba lagi." };
  } finally {
    clearTimeout(timer);
  }
}
