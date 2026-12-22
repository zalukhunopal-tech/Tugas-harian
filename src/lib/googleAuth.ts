import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { Capacitor, registerPlugin } from "@capacitor/core";
import firebaseConfig from "../../firebase-applet-config.json";

/** URL jembatan halaman login PWA resmi yang dibuka Chrome sistem dari APK Android. */
export const URL_JEMBATAN_AUTH_APK = "https://zalukhunopal-tech.github.io/Tugas-harian/";

/** Dipertahankan untuk kompatibilitas ekspor lama; login APK kini aktif lewat GoogleAuthAndroidPlugin. */
export const PESAN_LOGIN_APK_BELUM_AKTIF =
  "Perbarui APK Android ke versi terbaru agar login Google Drive bawaan aktif.";

interface HasilPluginAuthAndroid {
  accessToken: string;
  uid?: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
}

interface GoogleAuthAndroidBridge {
  mulaiLogin(opsi: {
    baseUrl?: string;
    loginHint?: string;
    prompt?: string;
  }): Promise<HasilPluginAuthAndroid>;
  batalkanLogin(): Promise<void>;
}

const GoogleAuthAndroid = registerPlugin<GoogleAuthAndroidBridge>("GoogleAuthAndroid");

async function loginLewatPluginAndroid(opsi?: {
  loginHint?: string;
  prompt?: string;
}): Promise<{ user: User; accessToken: string }> {
  if (!Capacitor.isPluginAvailable("GoogleAuthAndroid")) {
    throw new Error(PESAN_LOGIN_APK_BELUM_AKTIF);
  }
  const res = await GoogleAuthAndroid.mulaiLogin({
    baseUrl: URL_JEMBATAN_AUTH_APK,
    loginHint: opsi?.loginHint,
    prompt: opsi?.prompt,
  });
  if (!res?.accessToken) {
    throw new Error("Token akses Google Drive tidak diterima dari browser.");
  }
  const email = (res.email || opsi?.loginHint || "").trim();
  const uid = (res.uid || email || `android-${Date.now()}`).trim();
  const userObj = {
    uid,
    email: email || null,
    displayName: res.displayName || email || "Pengguna Google",
    photoURL: res.photoURL || null,
  } as User;
  return { user: userObj, accessToken: res.accessToken };
}

export const SCOPES = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/spreadsheets",
];

// Sesi Akun Google di perangkat: 3 Bulan (90 Hari) dalam milidetik
export const DURASI_SESI_AKUN_MS = 90 * 24 * 60 * 60 * 1000;
export const DURASI_SESI_MS = DURASI_SESI_AKUN_MS;

// Google OAuth Access Token berlaku selama 3600 detik (1 jam).
// Berikan ambang batas aman 50 menit (3000 detik) untuk pembaruan sebelum kedaluwarsa.
export const DURASI_TOKEN_AKSES_MS = 50 * 60 * 1000;

export const KEY_TOKEN = "keuangan_gdrive_token";
export const KEY_TOKEN_TIME = "keuangan_gdrive_token_time";
export const KEY_USER_PROFILE = "keuangan_gdrive_user_profile";

export interface ProfilPenggunaGoogle {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;

import {
  ambilAkunAktif,
  setAkunAktif,
  tambahAtauPerbaruiAkun,
  ambilDaftarAkun,
  buatIdAkun,
  migrasiDataLokalKeAkun,
  hapusAkunDariDaftar,
  AkunGoogleTersimpan,
} from "./multiAkun";

export { ambilDaftarAkun, ambilAkunAktif, hapusAkunDariDaftar, type AkunGoogleTersimpan };

/**
 * Memeriksa apakah token akses Google Drive telah kedaluwarsa (> 50 menit)
 */
export function apakahTokenKedaluwarsa(waktu?: number | null): boolean {
  if (!waktu || isNaN(waktu)) return true;
  return Date.now() - waktu >= DURASI_TOKEN_AKSES_MS;
}

/**
 * Periksa status ringkas token dan sesi 3 bulan milik satu akun tersimpan tertentu.
 */
export function cekStatusTokenAkun(akun: AkunGoogleTersimpan): {
  sesiAktif: boolean;
  tokenAktif: boolean;
} {
  const sekarang = Date.now();
  const waktuAkun = Number(akun.terakhirAktif || akun.tokenTime || 0);
  const sesiAktif = Boolean(waktuAkun) && sekarang - waktuAkun < DURASI_SESI_AKUN_MS;
  const tokenAktif = Boolean(akun.token) && !apakahTokenKedaluwarsa(akun.tokenTime);
  return { sesiAktif, tokenAktif };
}

let cachedAccessTokenAkunId: string | null = null;

// Pulihkan token tersimpan saat inisialisasi hanya untuk akun aktif yang benar dan masih berlaku
function pulihkanTokenAwal(): string | null {
  try {
    const aktif = ambilAkunAktif();
    if (aktif) {
      const idAktif = buatIdAkun(aktif.email || aktif.uid);
      const waktuAkun = Number(aktif.terakhirAktif || aktif.tokenTime || 0);
      if (!waktuAkun || Date.now() - waktuAkun >= DURASI_SESI_AKUN_MS) {
        cachedAccessTokenAkunId = null;
        return null;
      }
      if (!aktif.token || apakahTokenKedaluwarsa(aktif.tokenTime)) {
        cachedAccessTokenAkunId = idAktif;
        return null;
      }
      cachedAccessTokenAkunId = idAktif;
      return aktif.token;
    }

    // Mode warisan sebelum multi-akun aktif
    const token = localStorage.getItem(KEY_TOKEN);
    const waktuStr = localStorage.getItem(KEY_TOKEN_TIME);
    if (!token || !waktuStr) {
      cachedAccessTokenAkunId = null;
      return null;
    }

    const waktu = Number(waktuStr);
    const sekarang = Date.now();
    if (isNaN(waktu) || sekarang - waktu >= DURASI_SESI_AKUN_MS) {
      localStorage.removeItem(KEY_TOKEN);
      localStorage.removeItem(KEY_TOKEN_TIME);
      localStorage.removeItem(KEY_USER_PROFILE);
      cachedAccessTokenAkunId = null;
      return null;
    }
    if (apakahTokenKedaluwarsa(waktu)) {
      cachedAccessTokenAkunId = null;
      return null;
    }

    cachedAccessTokenAkunId = null;
    return token;
  } catch {
    cachedAccessTokenAkunId = null;
    return null;
  }
}

let cachedAccessToken: string | null = pulihkanTokenAwal();

/**
 * Cek status sesi akun (3 bulan) dan masa berlaku token akses Google Drive (1 jam)
 * secara terisolasi untuk akun yang sedang aktif.
 */
export function cekStatusSesiGoogle(waktuSpesifik?: number | null): {
  aktif: boolean;
  tokenAktif: boolean;
  sisaHari: number;
  tanggalKedaluwarsa: string;
  kedaluwarsa: boolean;
  perluPembaruanToken: boolean;
  pesan: string;
} {
  try {
    const aktif = ambilAkunAktif();
    let token: string | null = null;
    let waktuAkun = 0;
    let waktuToken = 0;

    if (aktif) {
      const idAktif = buatIdAkun(aktif.email || aktif.uid);
      token =
        aktif.token ||
        (cachedAccessToken && cachedAccessTokenAkunId === idAktif ? cachedAccessToken : null);
      waktuAkun = waktuSpesifik || Number(aktif.terakhirAktif || aktif.tokenTime || 0);
      waktuToken = Number(aktif.tokenTime || 0);
    } else {
      token = cachedAccessToken || localStorage.getItem(KEY_TOKEN);
      const waktuGlobal = Number(localStorage.getItem(KEY_TOKEN_TIME) || 0);
      waktuAkun = waktuSpesifik || waktuGlobal;
      waktuToken = waktuGlobal;
    }

    if (!aktif && !token) {
      return {
        aktif: false,
        tokenAktif: false,
        sisaHari: 0,
        tanggalKedaluwarsa: "-",
        kedaluwarsa: false,
        perluPembaruanToken: false,
        pesan: "Belum terhubung ke Google Drive",
      };
    }

    const sekarang = Date.now();
    const waktuMulai = waktuAkun || waktuToken || sekarang;
    const selisihAkun = sekarang - waktuMulai;
    const batasAkhir = waktuMulai + DURASI_SESI_AKUN_MS;
    const dAkhir = new Date(batasAkhir);
    const tglAkhirStr = `${dAkhir.getDate()}/${dAkhir.getMonth() + 1}/${dAkhir.getFullYear()}`;

    if (selisihAkun >= DURASI_SESI_AKUN_MS) {
      return {
        aktif: false,
        tokenAktif: false,
        sisaHari: 0,
        tanggalKedaluwarsa: tglAkhirStr,
        kedaluwarsa: true,
        perluPembaruanToken: true,
        pesan: "Sesi 3 bulan telah kedaluwarsa. Silakan masuk ulang dengan Google.",
      };
    }

    const sisaMs = batasAkhir - sekarang;
    const sisaHari = Math.max(1, Math.ceil(sisaMs / (1000 * 60 * 60 * 24)));
    const tokenKedaluwarsa = !token || apakahTokenKedaluwarsa(waktuToken);

    if (tokenKedaluwarsa) {
      return {
        aktif: true,
        tokenAktif: false,
        sisaHari,
        tanggalKedaluwarsa: tglAkhirStr,
        kedaluwarsa: false,
        perluPembaruanToken: true,
        pesan: "Akses Google Drive perlu diperbarui (1 ketukan tanpa keluar)",
      };
    }

    return {
      aktif: true,
      tokenAktif: true,
      sisaHari,
      tanggalKedaluwarsa: tglAkhirStr,
      kedaluwarsa: false,
      perluPembaruanToken: false,
      pesan: `Sesi aktif: ${sisaHari} hari tersisa (${tglAkhirStr})`,
    };
  } catch {
    return {
      aktif: false,
      tokenAktif: false,
      sisaHari: 0,
      tanggalKedaluwarsa: "-",
      kedaluwarsa: false,
      perluPembaruanToken: false,
      pesan: "Status sesi tidak diketahui",
    };
  }
}

/**
 * Muat profil Google yang disimpan secara lokal
 */
export function muatProfilPenggunaTersimpan(): ProfilPenggunaGoogle | null {
  try {
    const aktif = ambilAkunAktif();
    if (aktif) {
      return {
        uid: aktif.uid,
        displayName: aktif.displayName,
        email: aktif.email,
        photoURL: aktif.photoURL,
      };
    }
    const raw = localStorage.getItem(KEY_USER_PROFILE);
    if (!raw) return null;
    return JSON.parse(raw) as ProfilPenggunaGoogle;
  } catch {
    return null;
  }
}

/**
 * Di peramban modern (Chrome, Safari, Samsung Internet), Google Identity Services (GIS)
 * tokenClient.requestAccessToken() selalu menggunakan popup window.
 * Jika dipanggil di latar belakang tanpa event klik langsung dari pengguna, peramban akan
 * langsung memblokir popup tersebut ([GSI_LOGGER]: Failed to open popup window).
 * Oleh karena itu, pembaharuan token hanya dilakukan secara interaktif saat ada gestur klik pengguna.
 */
export function cobaRefreshSilentGIS(_emailHint?: string): Promise<string | null> {
  return Promise.resolve(null);
}

/**
 * Memperbarui token akses Google Drive.
 * Mendukung pembaharuan instan 1-ketukan tanpa harus logout atau menghapus data.
 */
export const perbaruiTokenDrive = async (options?: {
  interactive?: boolean;
}): Promise<string | null> => {
  const aktif = ambilAkunAktif() || muatProfilPenggunaTersimpan();
  const emailHint = aktif?.email || auth.currentUser?.email || undefined;

  // Hanya jalankan pembaharuan jika interaktif (dipicu gestur klik pengguna langsung)
  if (options?.interactive) {
    isSigningIn = true;
    try {
      let userHasil: User;
      let tokenBaru: string;

      if (Capacitor.isNativePlatform()) {
        const resApk = await loginLewatPluginAndroid({
          loginHint: emailHint,
          prompt: emailHint ? undefined : "select_account",
        });
        userHasil = resApk.user;
        tokenBaru = resApk.accessToken;
      } else {
        const dynamicProvider = new GoogleAuthProvider();
        for (const scope of SCOPES) {
          dynamicProvider.addScope(scope);
        }
        if (emailHint) {
          dynamicProvider.setCustomParameters({ login_hint: emailHint });
        } else {
          dynamicProvider.setCustomParameters({ prompt: "select_account" });
        }

        const result = await signInWithPopup(auth, dynamicProvider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (!credential?.accessToken) {
          throw new Error("Gagal memperoleh token akses baru dari Google");
        }
        userHasil = result.user;
        tokenBaru = credential.accessToken;
      }

      const sekarang = Date.now();
      const emailHasil = userHasil.email || emailHint || "";
      const idHasil = buatIdAkun(emailHasil || userHasil.uid);
      migrasiDataLokalKeAkun(idHasil);

      const akunUpdate: AkunGoogleTersimpan = {
        uid: userHasil.uid,
        email: emailHasil,
        displayName: userHasil.displayName || aktif?.displayName || null,
        photoURL: userHasil.photoURL || aktif?.photoURL || null,
        terakhirAktif: sekarang,
        token: tokenBaru,
        tokenTime: sekarang,
      };
      tambahAtauPerbaruiAkun(akunUpdate);
      cachedAccessToken = tokenBaru;
      cachedAccessTokenAkunId = idHasil;

      try {
        localStorage.setItem(KEY_TOKEN, tokenBaru);
        localStorage.setItem(KEY_TOKEN_TIME, String(sekarang));
        localStorage.setItem(KEY_USER_PROFILE, JSON.stringify(akunUpdate));
      } catch {}

      return tokenBaru;
    } finally {
      isSigningIn = false;
    }
  }

  // Jika bukan interaktif (background auto-sync), jangan picu popup dan jangan kembalikan token kedaluwarsa.
  return pulihkanTokenAwal();
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (pesanAlasan?: string) => void
) => {
  // Cek apakah token masih tersimpan dan masih berlaku untuk akun aktif
  cachedAccessToken = pulihkanTokenAwal();

  return onAuthStateChanged(auth, async (user: User | null) => {
    // Prioritaskan akun aktif yang dipilih di perangkat agar user Firebase dari akun A
    // tidak pernah bercampur dengan partisi lokal atau token milik akun B.
    const akunAktif = ambilAkunAktif();
    if (akunAktif) {
      const idAktif = buatIdAkun(akunAktif.email || akunAktif.uid);
      migrasiDataLokalKeAkun(idAktif);
      const status = cekStatusSesiGoogle();

      if (status.aktif) {
        const tokenValid = pulihkanTokenAwal() || "";
        cachedAccessToken = tokenValid || null;
        const userCocok =
          user && buatIdAkun(user.email || user.uid) === idAktif;
        const userAktif: User = userCocok
          ? user
          : ({
              uid: akunAktif.uid,
              email: akunAktif.email,
              displayName: akunAktif.displayName,
              photoURL: akunAktif.photoURL,
            } as User);
        if (onAuthSuccess) onAuthSuccess(userAktif, tokenValid);
      } else if (status.kedaluwarsa) {
        cachedAccessToken = null;
        cachedAccessTokenAkunId = null;
        if (onAuthFailure) onAuthFailure(status.pesan);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedAccessTokenAkunId = null;
        if (onAuthFailure) onAuthFailure("Silakan hubungkan akun Google untuk akses Drive.");
      }
      return;
    }

    // Tidak ada akun multi-akun yang sedang aktif; periksa user Firebase warisan jika ada
    if (user) {
      const idAkun = buatIdAkun(user.email || user.uid);
      migrasiDataLokalKeAkun(idAkun);

      const status = cekStatusSesiGoogle();
      if (status.aktif) {
        const tokenValid = pulihkanTokenAwal() || "";
        cachedAccessToken = tokenValid || null;
        if (onAuthSuccess) onAuthSuccess(user, tokenValid);
      } else if (status.kedaluwarsa) {
        await logoutGoogle();
        if (onAuthFailure) onAuthFailure(status.pesan);
      } else if (!isSigningIn) {
        if (onAuthFailure) onAuthFailure("Silakan hubungkan akun Google untuk akses Drive.");
      }
      return;
    }

    // Tidak ada akun aktif maupun user Firebase
    const profilTersimpan = muatProfilPenggunaTersimpan();
    const status = cekStatusSesiGoogle();
    if (profilTersimpan && status.aktif) {
      const tokenValid = pulihkanTokenAwal() || "";
      cachedAccessToken = tokenValid || null;
      const fakeUser = {
        uid: profilTersimpan.uid,
        email: profilTersimpan.email,
        displayName: profilTersimpan.displayName,
        photoURL: profilTersimpan.photoURL,
      } as User;
      if (onAuthSuccess) onAuthSuccess(fakeUser, tokenValid);
    } else if (!status.aktif && !isSigningIn) {
      cachedAccessToken = null;
      cachedAccessTokenAkunId = null;
      if (onAuthFailure) onAuthFailure(status.kedaluwarsa ? status.pesan : undefined);
    }
  });
};

export const googleSignIn = async (options?: {
  forceSelectAccount?: boolean;
}): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    let userHasil: User;
    let tokenHasil: string;

    if (Capacitor.isNativePlatform()) {
      const resApk = await loginLewatPluginAndroid({
        prompt: options?.forceSelectAccount ? "select_account" : undefined,
      });
      userHasil = resApk.user;
      tokenHasil = resApk.accessToken;
    } else {
      const dynamicProvider = new GoogleAuthProvider();
      for (const scope of SCOPES) {
        dynamicProvider.addScope(scope);
      }
      // Jika ganti akun / tambah akun, minta Google menampilkan pemilih akun
      if (options?.forceSelectAccount) {
        dynamicProvider.setCustomParameters({ prompt: "select_account" });
      }

      const result = await signInWithPopup(auth, dynamicProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error("Gagal memperoleh access token dari Google Auth");
      }
      userHasil = result.user;
      tokenHasil = credential.accessToken;
    }

    cachedAccessToken = tokenHasil;
    const sekarang = Date.now();
    const idAkun = buatIdAkun(userHasil.email || userHasil.uid);
    cachedAccessTokenAkunId = idAkun;

    // Migrasi data lama ke partisi akun ini jika belum pernah
    migrasiDataLokalKeAkun(idAkun);

    // Daftarkan ke multi-akun
    const akunBaru: AkunGoogleTersimpan = {
      uid: userHasil.uid,
      email: userHasil.email || "",
      displayName: userHasil.displayName,
      photoURL: userHasil.photoURL,
      terakhirAktif: sekarang,
      token: cachedAccessToken,
      tokenTime: sekarang,
    };
    tambahAtauPerbaruiAkun(akunBaru);

    // Simpan ke localStorage untuk persistensi 3 bulan
    try {
      localStorage.setItem(KEY_TOKEN, cachedAccessToken);
      localStorage.setItem(KEY_TOKEN_TIME, String(sekarang));
      localStorage.setItem(KEY_USER_PROFILE, JSON.stringify(akunBaru));
    } catch (e) {
      console.warn("Gagal menyimpan sesi Google ke storage:", e);
    }

    return { user: userHasil, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error("Sign in error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const beralihAkunGoogle = (emailOrUid: string): AkunGoogleTersimpan | null => {
  const daftar = ambilDaftarAkun();
  const idTarget = buatIdAkun(emailOrUid);
  const target = daftar.find((a) => buatIdAkun(a.email || a.uid) === idTarget);
  if (!target) return null;

  setAkunAktif(target);

  const tokenMasihBerlaku = Boolean(target.token) && !apakahTokenKedaluwarsa(target.tokenTime);
  if (tokenMasihBerlaku && target.token) {
    cachedAccessToken = target.token;
    cachedAccessTokenAkunId = idTarget;
    try {
      localStorage.setItem(KEY_TOKEN, target.token);
      localStorage.setItem(KEY_TOKEN_TIME, String(target.tokenTime || Date.now()));
      localStorage.setItem(KEY_USER_PROFILE, JSON.stringify(target));
    } catch {}
  } else {
    cachedAccessToken = null;
    cachedAccessTokenAkunId = idTarget;
    try {
      localStorage.removeItem(KEY_TOKEN);
      localStorage.removeItem(KEY_TOKEN_TIME);
      localStorage.setItem(KEY_USER_PROFILE, JSON.stringify(target));
    } catch {}
  }
  return target;
};

export const getAccessToken = async (options?: {
  forceRefresh?: boolean;
  interactive?: boolean;
}): Promise<string | null> => {
  const aktif = ambilAkunAktif();
  const idAktif = aktif ? buatIdAkun(aktif.email || aktif.uid) : null;

  // Pastikan token di memori benar-benar milik akun aktif saat ini
  if (cachedAccessTokenAkunId !== idAktif) {
    cachedAccessToken = pulihkanTokenAwal();
  }
  if (!cachedAccessToken) {
    cachedAccessToken = pulihkanTokenAwal();
  }

  const waktuToken = aktif
    ? Number(aktif.tokenTime || 0)
    : Number(localStorage.getItem(KEY_TOKEN_TIME) || 0);
  const expired = !cachedAccessToken || options?.forceRefresh || apakahTokenKedaluwarsa(waktuToken);

  // Hanya picu pembaruan popup jika diminta secara interaktif lewat klik pengguna langsung
  if (expired && options?.interactive) {
    try {
      const refreshed = await perbaruiTokenDrive({ interactive: true });
      if (refreshed) {
        cachedAccessToken = refreshed;
        return refreshed;
      }
    } catch {
      return null;
    }
  }

  // Jangan kembalikan token yang sudah kedaluwarsa pada mode non-interaktif
  if (expired) {
    return null;
  }

  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  const aktif = ambilAkunAktif();
  const idAktif = aktif ? buatIdAkun(aktif.email || aktif.uid) : null;
  cachedAccessTokenAkunId = token ? idAktif : null;
  const sekarang = Date.now();
  if (token) {
    try {
      localStorage.setItem(KEY_TOKEN, token);
      localStorage.setItem(KEY_TOKEN_TIME, String(sekarang));
    } catch {}
    if (aktif) {
      tambahAtauPerbaruiAkun({
        ...aktif,
        token,
        tokenTime: sekarang,
      });
    }
  } else {
    try {
      localStorage.removeItem(KEY_TOKEN);
      localStorage.removeItem(KEY_TOKEN_TIME);
      localStorage.removeItem(KEY_USER_PROFILE);
    } catch {}
    if (aktif) {
      tambahAtauPerbaruiAkun({
        ...aktif,
        token: null,
        tokenTime: null,
      });
    }
  }
};

export const logoutGoogle = async (hapusDariPerangkat: boolean = false) => {
  const aktif = ambilAkunAktif();
  try {
    await auth.signOut();
  } catch (e) {
    console.warn("Sign out auth warning:", e);
  }
  cachedAccessToken = null;
  cachedAccessTokenAkunId = null;
  try {
    localStorage.removeItem(KEY_TOKEN);
    localStorage.removeItem(KEY_TOKEN_TIME);
    localStorage.removeItem(KEY_USER_PROFILE);
  } catch {}

  if (aktif && hapusDariPerangkat) {
    hapusAkunDariDaftar(aktif.email || aktif.uid);
  } else {
    setAkunAktif(null);
  }
};
