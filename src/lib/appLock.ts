import { Capacitor, registerPlugin } from "@capacitor/core";
import { AppLockConfig } from "../types";

/**
 * Biometrik (sidik jari / buka wajah):
 * - APK Android: BiometricPrompt bawaan HP lewat plugin sendiri BiometrikKeuangan (android/.../BiometrikKeuanganPlugin.java,
 *   Tahap 9). WebView Android tidak mendukung WebAuthn; plugin pihak ketiga Tahap 6 membuat aplikasi tampak macet.
 * - Browser/PWA: WebAuthn (kunci platform) seperti sebelumnya.
 */
export const ID_BIOMETRIK_NATIVE = "native-biometric";

export function diAplikasiNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

interface PluginBiometrikKeuangan {
  tersedia(): Promise<{ tersedia: boolean; kode?: number }>;
  verifikasi(o: { judul?: string; subjudul?: string; tombolBatal?: string }): Promise<{
    berhasil: boolean;
    kode?: number;
    pesan?: string;
  }>;
}

const BiometrikKeuangan = registerPlugin<PluginBiometrikKeuangan>("BiometrikKeuangan");

function pluginNativeAda(): boolean {
  try {
    return Capacitor.isPluginAvailable("BiometrikKeuangan");
  } catch {
    return false;
  }
}

/** Batas tunggu dialog biometrik; lewat dari ini dianggap gagal supaya layar kunci tidak tertahan. */
export const BATAS_TUNGGU_BIOMETRIK_MS = 45_000;

export function denganBatasWaktu<T>(janji: Promise<T>, ms: number, nilaiGagal: T): Promise<T> {
  return new Promise<T>((selesai) => {
    const t = setTimeout(() => selesai(nilaiGagal), ms);
    janji.then(
      (v) => {
        clearTimeout(t);
        selesai(v);
      },
      () => {
        clearTimeout(t);
        selesai(nilaiGagal);
      }
    );
  });
}

async function verifikasiNative(judul: string): Promise<boolean> {
  return denganBatasWaktu(verifikasiNativeTanpaBatas(judul), BATAS_TUNGGU_BIOMETRIK_MS, false);
}

async function verifikasiNativeTanpaBatas(judul: string): Promise<boolean> {
  if (!pluginNativeAda()) return false;
  try {
    const ada = await BiometrikKeuangan.tersedia();
    if (!ada?.tersedia) return false;
    const hasil = await BiometrikKeuangan.verifikasi({
      judul,
      subjudul: "Gunakan sidik jari atau wajah",
      tombolBatal: "Pakai PIN",
    });
    return Boolean(hasil?.berhasil);
  } catch (err) {
    console.warn("Verifikasi biometrik bawaan HP gagal atau dibatalkan:", err);
    return false;
  }
}

export function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 16; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `${pin}:${salt}`;
  if (typeof crypto !== "undefined" && crypto.subtle && crypto.subtle.digest) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuf = await crypto.subtle.digest("SHA-256", data);
    const hashArr = Array.from(new Uint8Array(hashBuf));
    return hashArr.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Fallback hashing jika crypto.subtle tidak tersedia
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return "fb_" + Math.abs(hash).toString(16);
}

export async function verifyPin(pin: string, config: AppLockConfig): Promise<boolean> {
  if (!config.enabled || !config.pinHash) return false;
  const computed = await hashPin(pin, config.salt);
  return computed === config.pinHash;
}

export async function isWebAuthnSupported(): Promise<boolean> {
  if (diAplikasiNative()) {
    try {
      if (!pluginNativeAda()) return false;
      const hasil = await BiometrikKeuangan.tersedia();
      return Boolean(hasil?.tersedia);
    } catch {
      return false;
    }
  }
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    return false;
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === "function") {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export async function registerBiometric(username: string = "Pengguna"): Promise<string | null> {
  if (diAplikasiNative()) {
    // Biometrik bawaan HP tidak perlu didaftarkan; cukup pastikan sekali bahwa pemilik HP bisa memverifikasi.
    return (await verifikasiNative("Aktifkan sidik jari / wajah")) ? ID_BIOMETRIK_NATIVE : null;
  }
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    return null;
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const credential = (await denganBatasWaktu(navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: "Catatan Keuangan",
          id: window.location.hostname || undefined,
        },
        user: {
          id: userId,
          name: username,
          displayName: username,
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },   // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
        },
        timeout: 60000,
        attestation: "none",
      },
    }), BATAS_TUNGGU_BIOMETRIK_MS, null)) as PublicKeyCredential | null;

    if (credential && credential.id) {
      return credential.id;
    }
    return null;
  } catch (err: any) {
    console.warn("Registrasi Biometrik WebAuthn gagal atau dibatalkan:", err);
    return null;
  }
}

export async function authenticateBiometric(credentialId?: string): Promise<boolean> {
  if (diAplikasiNative()) {
    return verifikasiNative("Buka kunci aplikasi");
  }
  if (credentialId === ID_BIOMETRIK_NATIVE) {
    // Diaktifkan di APK; browser ini tidak punya kunci WebAuthn-nya, jadi pakai PIN.
    return false;
  }
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    return false;
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const options: CredentialRequestOptions = {
      publicKey: {
        challenge,
        userVerification: "required",
        timeout: 60000,
      },
    };

    if (credentialId) {
      try {
        const rawId = Uint8Array.from(
          atob(credentialId.replace(/-/g, "+").replace(/_/g, "/")),
          (c) => c.charCodeAt(0)
        );
        options.publicKey!.allowCredentials = [
          {
            type: "public-key",
            id: rawId,
          },
        ];
      } catch {
        // Abaikan formatting credential ID jika parse gagal, biarkan platform authenticator mencari credential
      }
    }

    // WebView tertentu menyediakan API ini tetapi tidak pernah menjawab; batasi waktunya.
    const assertion = await denganBatasWaktu(navigator.credentials.get(options), BATAS_TUNGGU_BIOMETRIK_MS, null);
    return Boolean(assertion);
  } catch (err: any) {
    console.warn("Verifikasi Biometrik WebAuthn gagal atau dibatalkan:", err);
    return false;
  }
}

/**
 * PIN sekali per perangkat (permintaan pemilik, Des 2026): setelah layar kunci dibuka sekali di perangkat ini,
 * aplikasi tidak meminta PIN lagi sampai pengguna keluar dari akun atau aplikasi dipasang ulang (penyimpanan terhapus).
 */
export const KEY_KUNCI_TERBUKA_PERANGKAT = "keuangan-kunci-terbuka-perangkat";

export function sudahTerbukaDiPerangkat(): boolean {
  try {
    return localStorage.getItem(KEY_KUNCI_TERBUKA_PERANGKAT) === "1";
  } catch {
    return false;
  }
}

export function tandaiTerbukaDiPerangkat(): void {
  try {
    localStorage.setItem(KEY_KUNCI_TERBUKA_PERANGKAT, "1");
  } catch {
    // penyimpanan tidak tersedia: PIN diminta lagi saat aplikasi dibuka berikutnya
  }
}

export function lupakanTerbukaDiPerangkat(): void {
  try {
    localStorage.removeItem(KEY_KUNCI_TERBUKA_PERANGKAT);
  } catch {
    // abaikan
  }
}
