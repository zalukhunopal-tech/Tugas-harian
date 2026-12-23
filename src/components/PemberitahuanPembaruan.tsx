import React from "react";
import { CircleCheck } from "lucide-react";
import {
  muatUlangKeVersiBaru,
  pasangApkTerunduh,
  tundaPemberitahuan,
  useStatusPembaruan,
} from "../lib/pembaruanAplikasi";

/**
 * Pemberitahuan pembaruan di atas menu bawah. Teks di baris atas, dua tombol sama lebar di baris bawah,
 * supaya tidak ada label yang tertutup di layar sempit. "Nanti" menutup pemberitahuan; versi baru dipakai saat
 * aplikasi dibuka berikutnya.
 * - "siap": paket web (atau versi PWA) sudah terpasang otomatis, cukup Muat ulang.
 * - "apk_siap" (Tahap 11): APK baru sudah terunduh otomatis; Pasang membuka pemasang Android.
 */
export const PemberitahuanPembaruan: React.FC = () => {
  const s = useStatusPembaruan();
  const [memuat, setMemuat] = React.useState(false);
  if ((s.tahap !== "siap" && s.tahap !== "apk_siap") || s.ditunda) return null;
  const apk = s.tahap === "apk_siap";

  return (
    <div className="pemberitahuan-pembaruan" role="status" aria-live="polite">
      <div className="pemberitahuan-pembaruan__atas">
        <CircleCheck size={22} aria-hidden="true" className="pemberitahuan-pembaruan__ikon" />
        <div className="pemberitahuan-pembaruan__teks">
          <strong>{apk ? "Pembaruan siap dipasang" : "Versi baru siap"}</strong>
          <span>{apk ? "Ketuk Pasang, lalu Perbarui di layar Android." : "Muat ulang untuk memakai versi terbaru."}</span>
        </div>
      </div>
      <div className="pemberitahuan-pembaruan__tombol">
        <button type="button" className="btn-secondary" onClick={tundaPemberitahuan} disabled={memuat}>
          Nanti
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={memuat}
          onClick={() => {
            setMemuat(true);
            void (apk ? pasangApkTerunduh() : muatUlangKeVersiBaru()).finally(() => setMemuat(false));
          }}
        >
          {memuat ? (apk ? "Membuka…" : "Memuat…") : apk ? "Pasang" : "Muat ulang"}
        </button>
      </div>
    </div>
  );
};
