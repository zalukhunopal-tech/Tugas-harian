import React, { useEffect } from "react";
import type { SaranKeuangan, TingkatSaran } from "../lib/saranKeuangan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

const LABEL_TINGKAT: Record<TingkatSaran, string> = {
  perhatian: "Perhatian",
  saran: "Saran",
  baik: "Baik",
};

interface Props {
  saran: SaranKeuangan[];
  /** Id saran yang belum pernah dilihat sebelum dialog dibuka (diberi tanda Baru). */
  baru: Set<string>;
  onTutup: () => void;
  onBukaAkun: () => void;
}

/** Dialog saran dan masukan atas kondisi keuangan (Tahap 10, Des 2026), dibuka dari ikon profil di atas. */
export function DialogSaranKeuangan({ saran, baru, onTutup, onBukaAkun }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onTutup]);

  return (
    <div
      className="modal-backdrop saran-latar"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-saran-keuangan"
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <div className="card saran-dialog" data-testid="dialog-saran">
        <h2 id="judul-saran-keuangan" className="saran-dialog__judul">
          Saran keuangan
        </h2>
        {saran.length === 0 ? (
          <p className="help saran-dialog__kosong">Belum ada saran. Keuanganmu bulan ini terlihat aman.</p>
        ) : (
          <ul className="saran-daftar">
            {saran.map((s) => (
              <li key={s.id} className="saran-item" data-tingkat={s.tingkat}>
                <div className="saran-item__kepala">
                  <span className={`saran-tingkat saran-tingkat--${s.tingkat}`}>{LABEL_TINGKAT[s.tingkat]}</span>
                  {baru.has(s.id) && <span className="saran-baru">Baru</span>}
                </div>
                <strong className="saran-item__judul">{s.judul}</strong>
                <p className="saran-item__isi">{s.isi}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="help saran-dialog__catatan">Dihitung di perangkat ini dari transaksi, anggaran, utang piutang, dan target tabungan.</p>
        <div className="saran-dialog__tombol">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              mainkanUmpanBalik("ketuk");
              onBukaAkun();
            }}
          >
            Buka Akun
          </button>
          <button
            type="button"
            className="btn-primary"
            autoFocus
            onClick={() => {
              mainkanUmpanBalik("ketuk");
              onTutup();
            }}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export default DialogSaranKeuangan;
