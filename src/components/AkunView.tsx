import React, { useState } from "react";
import { ChevronDown, ChevronUp, Cloud, Download, IdCard, LogOut, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { KartuPembaruanAplikasi } from "./KartuPembaruanAplikasi";
import { InstalAplikasiView } from "./InstalAplikasiView";
import type { AkunTitikTapak } from "../lib/akunTitikTapak";

interface Props {
  akun: AkunTitikTapak | null;
  /** True bila server Titik Tapak sudah diatur di build ini. */
  masukAktif: boolean;
  emailGoogle?: string | null;
  jumlahTransaksi: number;
  jumlahAset: number;
  onKeluarAkun: () => void;
  /** Hapus semua data keuangan di perangkat ini lalu muat ulang aplikasi. */
  onResetData: () => Promise<void>;
  /** Isian profil (nama, jabatan, lembaga, proyek, penyetuju). */
  children: React.ReactNode;
}

const KATA_KONFIRMASI = "RESET";

function inisial(nama: string): string {
  const bagian = nama.trim().split(/\s+/).filter(Boolean);
  return ((bagian[0]?.[0] ?? "") + (bagian[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Menu Akun: siapa yang masuk, pembaruan dan instal aplikasi, isi profil, keluar, dan reset ulang data di perangkat ini. */
export const AkunView: React.FC<Props> = ({
  akun,
  masukAktif,
  emailGoogle,
  jumlahTransaksi,
  jumlahAset,
  onKeluarAkun,
  onResetData,
  children,
}) => {
  const [dialogReset, setDialogReset] = useState(false);
  const [ketikan, setKetikan] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [instalTerbuka, setInstalTerbuka] = useState(false);

  const tutupDialog = () => {
    if (memproses) return;
    setDialogReset(false);
    setKetikan("");
    setGalat(null);
  };

  const jalankanReset = async () => {
    if (ketikan.trim().toUpperCase() !== KATA_KONFIRMASI) {
      setGalat(`Ketik ${KATA_KONFIRMASI} untuk melanjutkan.`);
      return;
    }
    setMemproses(true);
    try {
      await onResetData();
    } catch (e) {
      setMemproses(false);
      setGalat(e instanceof Error ? e.message : "Reset gagal. Coba lagi.");
    }
  };

  return (
    <div className="akun-view">
      <div className="akun-kepala">
        <span className="akun-avatar" aria-hidden="true">
          {akun ? inisial(akun.nama) : <IdCard size={20} />}
        </span>
        <div className="akun-identitas">
          <strong>{akun ? akun.nama : "Belum masuk akun Titik Tapak"}</strong>
          <span>
            {akun
              ? akun.email
              : masukAktif
                ? "Masuk lewat layar pembuka."
                : "Masuk dengan Titik Tapak belum diaktifkan di versi ini."}
          </span>
          {akun?.organisasi && <span>{akun.organisasi}</span>}
        </div>
      </div>

      <ul className="akun-info">
        <li>
          <ShieldCheck size={16} aria-hidden="true" /> Akun Titik Tapak{" "}
          <b>{akun ? "terhubung" : "belum terhubung"}</b>
        </li>
        <li>
          <Cloud size={16} aria-hidden="true" /> Google Drive <b>{emailGoogle ? emailGoogle : "belum masuk"}</b>
        </li>
      </ul>

      <KartuPembaruanAplikasi />

      <section className="akun-kartu" aria-labelledby="judul-instal">
        <h3 className="akun-kartu__judul" id="judul-instal">
          <Download size={18} aria-hidden="true" /> Instal aplikasi
        </h3>
        <p className="akun-kartu__isi">Pasang di iPhone (PWA) atau unduh APK Android.</p>
        <div className="akun-kartu__tombol">
          <button
            type="button"
            className="btn-secondary akun-tombol"
            aria-expanded={instalTerbuka}
            aria-controls="isi-instal"
            onClick={() => setInstalTerbuka((v) => !v)}
          >
            {instalTerbuka ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
            {instalTerbuka ? "Tutup panduan instal" : "Buka panduan instal"}
          </button>
        </div>
        {instalTerbuka && (
          <div id="isi-instal" className="akun-kartu__instal">
            <InstalAplikasiView />
          </div>
        )}
      </section>

      <h3 className="akun-subjudul">Profil</h3>
      <div className="akun-profil">{children}</div>

      {akun && (
        <button type="button" className="btn-secondary akun-tombol" onClick={onKeluarAkun}>
          <LogOut size={18} aria-hidden="true" /> Keluar dari akun Titik Tapak
        </button>
      )}

      <div className="akun-bahaya">
        <h3 className="akun-subjudul">Reset ulang data</h3>
        <p>
          Menghapus semua transaksi, aset, laporan, dan pengaturan di perangkat ini, lalu aplikasi mulai dari awal. Berkas di
          Google Drive tidak dihapus.
        </p>
        <button type="button" className="btn-danger akun-tombol" onClick={() => setDialogReset(true)}>
          <RotateCcw size={18} aria-hidden="true" /> Reset ulang data
        </button>
      </div>

      {dialogReset && (
        <div className="modal-backdrop akun-dialog-latar" role="presentation" onClick={tutupDialog}>
          <div
            className="akun-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="judul-reset"
            aria-describedby="isi-reset"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="judul-reset">
              <TriangleAlert size={20} aria-hidden="true" /> Hapus semua data di perangkat ini?
            </h3>
            <div id="isi-reset">
              <p>
                {jumlahTransaksi} transaksi dan {jumlahAset} aset, beserta laporan, foto bukti yang belum terunggah, dan
                pengaturan, akan dihapus dari perangkat ini. Ini tidak bisa dibatalkan.
              </p>
              {emailGoogle ? (
                <p>
                  Google Drive ({emailGoogle}) juga diputus supaya data lama tidak langsung ditarik kembali. Berkas di Drive
                  tetap ada; sambungkan lagi kapan saja untuk memulihkannya.
                </p>
              ) : (
                <p>Data yang belum pernah disinkronkan ke Google Drive akan hilang.</p>
              )}
            </div>
            <label className="akun-dialog__isian">
              <span>
                Ketik <b>{KATA_KONFIRMASI}</b> untuk melanjutkan
              </span>
              <input
                type="text"
                autoCapitalize="characters"
                autoComplete="off"
                value={ketikan}
                onChange={(e) => {
                  setKetikan(e.target.value);
                  setGalat(null);
                }}
                disabled={memproses}
                autoFocus
              />
            </label>
            <p className="akun-dialog__galat" aria-live="polite" aria-atomic="true">
              {galat ?? ""}
            </p>
            <div className="akun-dialog__tombol">
              <button type="button" className="btn-secondary" onClick={tutupDialog} disabled={memproses}>
                Batal
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => void jalankanReset()}
                disabled={memproses || ketikan.trim().toUpperCase() !== KATA_KONFIRMASI}
              >
                {memproses ? "Menghapus…" : "Hapus semua data"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
