import React, { useEffect, useState } from "react";
import { PERISTIWA_PERAYAAN, type JenisPerayaan } from "../lib/perayaan";
import { muatPreferensiAplikasi } from "../lib/preferensiAplikasi";
import { CuanBergerak, Koin, type PoseCuan } from "./Cuan";

const TEKS: Record<JenisPerayaan, { id: string; en: string }> = {
  masuk: { id: "Cuan masuk!", en: "Money in!" },
  keluar: { id: "Tercatat!", en: "Saved!" },
  aset: { id: "Aset bertambah!", en: "Asset added!" },
  target: { id: "Target dipasang!", en: "Goal set!" },
};

const POSE: Record<JenisPerayaan, PoseCuan> = { masuk: "tangkap", keluar: "jempol", aset: "nabung", target: "tepuk" };

const LAMA_MS = 1900;

/** Cuan muncul sebentar setelah data tersimpan. Tidak menghalangi sentuhan dan hilang sendiri. */
export const Perayaan: React.FC = () => {
  const [tampil, setTampil] = useState<{ jenis: JenisPerayaan; ke: number } | null>(null);

  useEffect(() => {
    let pewaktu: number | undefined;
    const mulai = (e: Event) => {
      window.clearTimeout(pewaktu);
      setTampil((lama) => ({ jenis: (e as CustomEvent<JenisPerayaan>).detail, ke: (lama?.ke ?? 0) + 1 }));
      pewaktu = window.setTimeout(() => setTampil(null), LAMA_MS);
    };
    window.addEventListener(PERISTIWA_PERAYAAN, mulai);
    return () => {
      window.removeEventListener(PERISTIWA_PERAYAAN, mulai);
      window.clearTimeout(pewaktu);
    };
  }, []);

  if (!tampil) return null;
  return (
    <div className={`perayaan perayaan--${tampil.jenis} no-print`} key={tampil.ke} data-testid="perayaan" aria-hidden="true">
      <div className="perayaan__isi">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`perayaan__koin perayaan__koin--${i}`}>
            <Koin ukuran={i % 2 ? 26 : 34} />
          </span>
        ))}
        <span className="perayaan__cuan">
          <CuanBergerak daftar={[POSE[tampil.jenis]]} />
        </span>
        <strong className="perayaan__teks">{TEKS[tampil.jenis][muatPreferensiAplikasi().bahasa]}</strong>
      </div>
    </div>
  );
};
