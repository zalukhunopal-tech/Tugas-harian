import React from "react";
import { CircleCheck } from "lucide-react";
import { muatUlangKeVersiBaru, tundaPemberitahuan, useStatusPembaruan } from "../lib/pembaruanAplikasi";

/**
 * Pemberitahuan "Versi baru siap" di atas menu bawah. Teks di baris atas, dua tombol sama lebar di baris bawah,
 * supaya tidak ada label yang tertutup di layar sempit. "Nanti" menutup pemberitahuan; versi baru dipakai saat
 * aplikasi dibuka berikutnya.
 */
export const PemberitahuanPembaruan: React.FC = () => {
  const s = useStatusPembaruan();
  const [memuat, setMemuat] = React.useState(false);
  if (s.tahap !== "siap" || s.ditunda) return null;

  return (
    <div className="pemberitahuan-pembaruan" role="status" aria-live="polite">
      <div className="pemberitahuan-pembaruan__atas">
        <CircleCheck size={22} aria-hidden="true" className="pemberitahuan-pembaruan__ikon" />
        <div className="pemberitahuan-pembaruan__teks">
          <strong>Versi baru siap</strong>
          <span>Muat ulang untuk memakai versi terbaru.</span>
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
            void muatUlangKeVersiBaru().finally(() => setMemuat(false));
          }}
        >
          {memuat ? "Memuat…" : "Muat ulang"}
        </button>
      </div>
    </div>
  );
};
