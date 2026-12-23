import React, { useMemo, useState } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { Cloud, ExternalLink, ShieldCheck } from "lucide-react";
import firebaseConfig from "../../firebase-applet-config.json";
import { scopeUntukAkses } from "../lib/googleAuth";

export const PAKET_ANDROID_APK = "id.zalukhu.catatankeuangan";

export interface PayloadCallbackApk {
  state: string;
  token?: string;
  uid?: string;
  email?: string;
  name?: string;
  photo?: string;
  error?: string;
}

/** Validasi nonce state URL-safe (minimal 16 karakter) dari plugin native Android. */
export function validasiStateApk(state: string | null | undefined): boolean {
  if (!state) return false;
  return /^[A-Za-z0-9_-]{16,128}$/.test(state.trim());
}

/**
 * Membangun Intent URI khusus Chrome Android yang HANYA bisa diterima oleh paket
 * `id.zalukhu.catatankeuangan`, sehingga aplikasi lain di HP tidak dapat membajak token.
 */
export function bangunIntentCallbackApk(payload: PayloadCallbackApk): string {
  const bagian = [
    "scheme=catatankeuangan",
    `package=${PAKET_ANDROID_APK}`,
    `S.state=${encodeURIComponent(payload.state)}`,
  ];
  if (payload.token) bagian.push(`S.token=${encodeURIComponent(payload.token)}`);
  if (payload.uid) bagian.push(`S.uid=${encodeURIComponent(payload.uid)}`);
  if (payload.email) bagian.push(`S.email=${encodeURIComponent(payload.email)}`);
  if (payload.name) bagian.push(`S.name=${encodeURIComponent(payload.name)}`);
  if (payload.photo) bagian.push(`S.photo=${encodeURIComponent(payload.photo)}`);
  if (payload.error) bagian.push(`S.error=${encodeURIComponent(payload.error)}`);
  return `intent://auth-callback#Intent;${bagian.join(";")};end`;
}

/** Fallback deep-link berbasis fragment untuk browser non-Chrome (mis. Firefox Android). */
export function bangunSchemeCallbackApk(payload: PayloadCallbackApk): string {
  const params = new URLSearchParams();
  params.set("state", payload.state);
  if (payload.token) params.set("token", payload.token);
  if (payload.uid) params.set("uid", payload.uid);
  if (payload.email) params.set("email", payload.email);
  if (payload.name) params.set("name", payload.name);
  if (payload.photo) params.set("photo", payload.photo);
  if (payload.error) params.set("error", payload.error);
  return `catatankeuangan://auth-callback#${params.toString()}`;
}

export function apakahModeAuthApk(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get("apk_auth") === "1";
  } catch {
    return false;
  }
}

/**
 * Halaman jembatan login Google khusus untuk APK Android (dibuka oleh browser sistem Chrome HP).
 * Tidak menyentuh localStorage PWA dan langsung mengembalikan token Drive ke APK lewat deep-link eksklusif.
 */
export const LayarAuthApk: React.FC = () => {
  const { state, loginHint, promptMode, aksesPenuh } = useMemo(() => {
    const q = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    return {
      state: (q.get("state") || "").trim(),
      loginHint: (q.get("login_hint") || "").trim(),
      promptMode: (q.get("prompt") || "").trim(),
      // Tahap 7: akun baru memakai akses dasar (tanpa verifikasi Google); akses penuh hanya bila diminta APK.
      aksesPenuh: (q.get("akses") || "").trim() === "penuh",
    };
  }, []);

  const stateValid = validasiStateApk(state);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [linkIntent, setLinkIntent] = useState<string | null>(null);
  const [linkFallback, setLinkFallback] = useState<string | null>(null);
  const [emailBerhasil, setEmailBerhasil] = useState<string | null>(null);

  const mulaiMasuk = async () => {
    if (!stateValid || memuat) return;
    setMemuat(true);
    setGalat(null);
    try {
      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      for (const scope of scopeUntukAkses(aksesPenuh ? "penuh" : "dasar")) {
        provider.addScope(scope);
      }
      // Izin yang pernah diberikan ikut di token baru, jadi akun lama tetap membawa akses penuhnya.
      const customParams: Record<string, string> = { include_granted_scopes: "true" };
      if (loginHint) customParams.login_hint = loginHint;
      if (promptMode) customParams.prompt = promptMode;
      else if (!loginHint) customParams.prompt = "select_account";
      provider.setCustomParameters(customParams);

      const res = await signInWithPopup(auth, provider);
      const cred = GoogleAuthProvider.credentialFromResult(res);
      if (!cred?.accessToken) {
        throw new Error("Token akses Google Drive tidak diperoleh. Silakan coba lagi.");
      }

      const payload: PayloadCallbackApk = {
        state,
        token: cred.accessToken,
        uid: res.user.uid,
        email: res.user.email || loginHint || "",
        name: res.user.displayName || "",
        photo: res.user.photoURL || "",
      };

      const intentUrl = bangunIntentCallbackApk(payload);
      const schemeUrl = bangunSchemeCallbackApk(payload);
      setLinkIntent(intentUrl);
      setLinkFallback(schemeUrl);
      setEmailBerhasil(payload.email || payload.name || "Akun Google");

      // Alihkan otomatis kembali ke aplikasi APK Android
      const ua = navigator.userAgent || "";
      const pakaiIntent = /Android/i.test(ua) && /Chrome|CriOS|EdgA|SamsungBrowser/i.test(ua);
      window.location.href = pakaiIntent ? intentUrl : schemeUrl;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Login Google gagal.";
      setGalat(msg);
    } finally {
      setMemuat(false);
    }
  };

  return (
    <main className="apk-auth-page">
      <div className="apk-auth-card">
        <div className="apk-auth-badge">
          <Cloud size={18} strokeWidth={2.5} aria-hidden="true" />
          <span>Sinkronisasi APK Android</span>
        </div>
        <h1 className="apk-auth-title">Hubungkan Google Drive ke Aplikasi Android</h1>
        <p className="apk-auth-desc">
          Masuk lewat browser sistem agar izin Google Drive &amp; Spreadsheet aktif penuh di aplikasi Android Anda.
          {loginHint ? ` Akun tujuan: ${loginHint}` : ""}
        </p>

        {!stateValid ? (
          <div className="apk-auth-alert" role="alert">
            Tautan autentikasi tidak lengkap atau sudah kedaluwarsa. Silakan buka ulang dari tombol Masuk di aplikasi Android.
          </div>
        ) : linkIntent && linkFallback ? (
          <div className="apk-auth-sukses">
            <div className="apk-auth-sukses-head">
              <ShieldCheck size={20} strokeWidth={2.5} aria-hidden="true" />
              <strong>Berhasil masuk sebagai {emailBerhasil}</strong>
            </div>
            <p>
              Aplikasi Android akan terbuka otomatis. Jika belum berpindah, ketuk tombol di bawah ini:
            </p>
            <a className="btn-primary apk-auth-btn" href={linkIntent}>
              <ExternalLink size={16} strokeWidth={2.5} aria-hidden="true" />
              <span>Kembali ke Catatan Keuangan</span>
            </a>
            <a className="btn-secondary apk-auth-btn" href={linkFallback}>
              Buka via Tautan Alternatif
            </a>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="btn-primary apk-auth-btn"
              onClick={() => void mulaiMasuk()}
              disabled={memuat}
            >
              {memuat ? "Membuka pilihan akun Google…" : "Lanjutkan Masuk dengan Google"}
            </button>
            {galat && (
              <div className="apk-auth-alert" role="alert">
                {galat}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
};

export default LayarAuthApk;
