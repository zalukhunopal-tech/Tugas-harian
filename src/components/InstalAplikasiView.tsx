import React, { useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Apple, CheckCircle2, Download, Share, Smartphone, SquarePlus } from "lucide-react";
import { usePWAInstall } from "../lib/usePWAInstall";

/** APK selalu dari rilis "android-latest" yang dibangun ulang setiap ada perubahan di main. */
export const URL_APK_TERBARU =
  "https://github.com/zalukhunopal-tech/Tugas-harian/releases/download/android-latest/catatan-keuangan-android.apk";

type Perangkat = "ios" | "android" | "lain";

function kenaliPerangkat(): Perangkat {
  const ua = navigator.userAgent.toLowerCase();
  // iPadOS terbaru mengaku sebagai Mac; layar sentuh membedakannya.
  const ipadBaru = /macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  if (/iphone|ipad|ipod/.test(ua) || ipadBaru) return "ios";
  if (/android/.test(ua)) return "android";
  return "lain";
}

/** Menu "Instal aplikasi": PWA untuk iPhone/iPad, APK untuk Android. */
export const InstalAplikasiView: React.FC = () => {
  const perangkat = useMemo(kenaliPerangkat, []);
  const diApk = Capacitor.isNativePlatform();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [pesan, setPesan] = useState<string | null>(null);

  const kartuIos = (
    <div className={`instal-kartu ${perangkat === "ios" ? "disarankan" : ""}`}>
      <div className="instal-kartu__kepala">
        <span className="instal-kartu__ikon" aria-hidden="true">
          <Apple size={20} />
        </span>
        <div>
          <strong>iPhone dan iPad</strong>
          <span>Versi web (PWA), dipasang dari Safari</span>
        </div>
        {perangkat === "ios" && <span className="instal-lencana">Perangkat ini</span>}
      </div>
      <ol className="instal-langkah">
        <li>Buka aplikasi ini di <b>Safari</b> (bukan Chrome atau browser lain).</li>
        <li>
          Ketuk tombol <b>Bagikan</b> <Share size={14} aria-hidden="true" /> di bilah bawah.
        </li>
        <li>
          Pilih <b>Tambahkan ke Layar Utama</b> <SquarePlus size={14} aria-hidden="true" />, lalu ketuk <b>Tambah</b>.
        </li>
      </ol>
      {perangkat === "ios" && isInstalled && (
        <p className="instal-status">
          <CheckCircle2 size={16} aria-hidden="true" /> Sudah terpasang di layar utama.
        </p>
      )}
    </div>
  );

  const kartuAndroid = (
    <div className={`instal-kartu ${perangkat === "android" ? "disarankan" : ""}`}>
      <div className="instal-kartu__kepala">
        <span className="instal-kartu__ikon" aria-hidden="true">
          <Smartphone size={20} />
        </span>
        <div>
          <strong>Android</strong>
          <span>Berkas APK versi terbaru</span>
        </div>
        {perangkat === "android" && <span className="instal-lencana">Perangkat ini</span>}
      </div>
      {diApk ? (
        <p className="instal-status">
          <CheckCircle2 size={16} aria-hidden="true" /> Anda sedang memakai aplikasi APK. Unduh lagi di bawah untuk
          memperbarui.
        </p>
      ) : (
        <ol className="instal-langkah">
          <li>Unduh APK, lalu buka dari notifikasi atau folder Unduhan.</li>
          <li>Bila ponsel bertanya, izinkan pemasangan dari sumber ini.</li>
          <li>Ketuk <b>Instal</b>.</li>
        </ol>
      )}
      <a className="btn-primary instal-tombol tombol-penuh" href={URL_APK_TERBARU} target="_blank" rel="noopener noreferrer">
        <Download size={18} aria-hidden="true" /> Unduh APK
      </a>
      {!diApk && isInstallable && (
        <button
          type="button"
          className="btn-secondary instal-tombol tombol-penuh"
          onClick={async () => {
            const ok = await install();
            setPesan(ok ? "Versi web terpasang di layar utama." : null);
          }}
        >
          <SquarePlus size={18} aria-hidden="true" /> Atau pasang versi web
        </button>
      )}
      <p className="instal-catatan">
        Kalau APK lama tidak mau diperbarui, hapus dulu aplikasi lamanya lalu pasang lagi. Data tetap aman di Google Drive bila
        sudah disinkronkan.
      </p>
    </div>
  );

  return (
    <div className="instal-aplikasi">
      {perangkat === "android" ? (
        <>
          {kartuAndroid}
          {kartuIos}
        </>
      ) : (
        <>
          {kartuIos}
          {kartuAndroid}
        </>
      )}
      <p className="instal-status" aria-live="polite" aria-atomic="true">
        {pesan ?? ""}
      </p>
    </div>
  );
};
