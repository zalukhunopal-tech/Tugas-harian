import React, { useEffect, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  IdCard,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { KartuPembaruanAplikasi } from "./KartuPembaruanAplikasi";
import { BagianLipat } from "./BagianLipat";
import { InstalAplikasiView } from "./InstalAplikasiView";
import { apakahPwaLayarPenuh, diAplikasiApk } from "../lib/tombolKembali";
import type { AkunTitikTapak } from "../lib/akunTitikTapak";
import { ambilInisialNama, kompresFotoProfil } from "../lib/fotoProfil";

interface Props {
  akun: AkunTitikTapak | null;
  /** True bila server Titik Tapak sudah diatur di build ini. */
  masukAktif: boolean;
  emailGoogle?: string | null;
  namaGoogle?: string | null;
  fotoGoogle?: string | null;
  fotoProfil?: string | null;
  namaPelapor?: string | null;
  onUbahFotoProfil?: (dataUrl: string | null) => void;
  jumlahTransaksi: number;
  jumlahAset: number;
  onKeluarAkun: () => void;
  /** Hapus semua data keuangan di perangkat ini lalu muat ulang aplikasi. */
  onResetData: () => Promise<void>;
  /** Isian profil (nama, jabatan, lembaga, proyek, penyetuju). */
  children: React.ReactNode;
}

const KATA_KONFIRMASI = "RESET";

/** Menu Akun: siapa yang masuk, ganti foto profil, pembaruan dan instal aplikasi, isi profil, keluar, dan reset ulang data di perangkat ini. */
export const AkunView: React.FC<Props> = ({
  akun,
  masukAktif,
  emailGoogle,
  namaGoogle,
  fotoGoogle,
  fotoProfil,
  namaPelapor,
  onUbahFotoProfil,
  jumlahTransaksi,
  jumlahAset,
  onKeluarAkun,
  onResetData,
  children,
}) => {
  const [dialogReset, setDialogReset] = useState(false);
  // Tahap 11: APK atau PWA yang dibuka dari layar utama sudah terpasang, jadi menu Instal disembunyikan.
  const [sudahTerpasang] = useState(() => diAplikasiApk() || apakahPwaLayarPenuh());
  const [ketikan, setKetikan] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [instalTerbuka, setInstalTerbuka] = useState(false);
  const [memprosesFoto, setMemprosesFoto] = useState(false);
  const [statusFoto, setStatusFoto] = useState<string | null>(null);
  const [galatFoto, setGalatFoto] = useState<string | null>(null);
  const [fotoGagal, setFotoGagal] = useState(false);

  const fotoAktif = fotoProfil || fotoGoogle || null;
  const namaTampil = akun?.nama || namaGoogle || namaPelapor?.trim() || "Pengguna Lokal";
  const emailTampil =
    akun?.email ||
    emailGoogle ||
    (masukAktif
      ? "Masuk lewat layar pembuka atau hubungkan Google Drive."
      : "Hubungkan Google Drive untuk sinkronisasi akun.");

  useEffect(() => {
    setFotoGagal(false);
  }, [fotoAktif]);

  const handlePilihFoto = async (file: File | undefined) => {
    if (!file || !onUbahFotoProfil) return;
    setMemprosesFoto(true);
    setGalatFoto(null);
    setStatusFoto(null);
    try {
      const dataUrl = await kompresFotoProfil(file, 256);
      onUbahFotoProfil(dataUrl);
      setStatusFoto("Foto profil diperbarui.");
    } catch (e) {
      setGalatFoto(e instanceof Error ? e.message : "Gagal memproses foto profil.");
    } finally {
      setMemprosesFoto(false);
    }
  };

  const handleHapusFoto = () => {
    if (!onUbahFotoProfil) return;
    setGalatFoto(null);
    onUbahFotoProfil(null);
    setStatusFoto(fotoGoogle ? "Kembali memakai foto akun Google." : "Foto profil kustom dihapus.");
  };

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
      <div className="akun-profil-kartu">
        <div className="akun-profil-kartu__atas">
          <div className="akun-avatar-wrap">
            <span className="akun-avatar akun-avatar--besar" aria-hidden="true">
              {fotoAktif && !fotoGagal ? (
                <img
                  src={fotoAktif}
                  alt=""
                  width={68}
                  height={68}
                  decoding="async"
                  onError={() => setFotoGagal(true)}
                />
              ) : namaTampil !== "Pengguna Lokal" ? (
                ambilInisialNama(namaTampil)
              ) : (
                <IdCard size={24} />
              )}
            </span>
            {onUbahFotoProfil && (
              <span className="akun-avatar-badge" aria-hidden="true">
                <Camera size={12} strokeWidth={2.4} />
              </span>
            )}
          </div>
          <div className="akun-identitas">
            <strong>{namaTampil}</strong>
            <span>{emailTampil}</span>
          </div>
        </div>

        {onUbahFotoProfil && (
          <BagianLipat className="akun-lipat" ikon={Camera} judul="Foto profil">
          <div className="akun-foto-blok">
            <div className="akun-foto-aksi">
              <label className="btn-secondary akun-foto-btn">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: "none" }}
                  disabled={memprosesFoto}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    void handlePilihFoto(file);
                  }}
                />
                <Camera size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{memprosesFoto ? "Memproses…" : "Kamera HP"}</span>
              </label>
              <label className="btn-secondary akun-foto-btn">
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  disabled={memprosesFoto}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    void handlePilihFoto(file);
                  }}
                />
                <ImageIcon size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>Pilih Galeri</span>
              </label>
              {fotoProfil && (
                <button
                  type="button"
                  className="btn-secondary akun-foto-btn akun-foto-btn--hapus"
                  onClick={handleHapusFoto}
                  disabled={memprosesFoto}
                >
                  <Trash2 size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Hapus Foto</span>
                </button>
              )}
            </div>
            {statusFoto && (
              <p className="akun-foto-status" role="status" aria-live="polite">
                {statusFoto}
              </p>
            )}
            {galatFoto && (
              <p className="akun-foto-galat" role="alert">
                {galatFoto}
              </p>
            )}
          </div>
          </BagianLipat>
        )}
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

      <BagianLipat className="akun-lipat" ikon={RefreshCw} judul="Pembaruan aplikasi">
        <KartuPembaruanAplikasi />
      </BagianLipat>

      {/* Tahap 11: menu Instal hanya tampil bila aplikasi belum terpasang (bukan APK, bukan PWA layar penuh). */}
      {!sudahTerpasang && (
        <BagianLipat className="akun-lipat" ikon={Download} judul="Instal aplikasi">
          <p className="akun-kartu__isi">Pasang di iPhone (PWA) atau unduh APK Android.</p>
          <div id="isi-instal" className="akun-kartu__instal">
            <InstalAplikasiView />
          </div>
        </BagianLipat>
      )}

      <BagianLipat className="akun-lipat" ikon={IdCard} judul="Profil Pelapor" ringkas={namaPelapor ? undefined : "belum diisi"}>
        <div className="akun-profil">{children}</div>
      </BagianLipat>

      <BagianLipat className="akun-lipat akun-lipat--bahaya" ikon={RotateCcw} judul="Reset ulang data">
      <div className="akun-bahaya">
        <p>
          Menghapus semua transaksi, aset, laporan, dan pengaturan, lalu aplikasi mulai dari awal. Bila Google Drive tersambung,
          data di folder Keuangan Drive ikut dikosongkan setelah dicadangkan.
        </p>
        <button type="button" className="btn-danger akun-tombol" onClick={() => setDialogReset(true)}>
          <RotateCcw size={18} aria-hidden="true" /> Reset ulang data
        </button>
      </div>
      </BagianLipat>

      {/* Tahap 11: keluar dari akun Titik Tapak paling bawah, kotak merah. */}
      {akun && (
        <button type="button" className="akun-tombol akun-tombol-keluar" onClick={onKeluarAkun}>
          <LogOut size={18} aria-hidden="true" /> Keluar dari akun Titik Tapak
        </button>
      )}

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
              <TriangleAlert size={20} aria-hidden="true" />{" "}
              {emailGoogle ? "Hapus semua data di HP ini dan di Google Drive?" : "Hapus semua data di perangkat ini?"}
            </h3>
            <div id="isi-reset">
              <p>
                {jumlahTransaksi} transaksi dan {jumlahAset} aset, beserta laporan, foto bukti yang belum terunggah, dan
                pengaturan, akan dihapus dari perangkat ini. Ini tidak bisa dibatalkan.
              </p>
              {emailGoogle ? (
                <>
                  <p className="akun-dialog__judul-kecil">Dikosongkan di folder Keuangan Drive ({emailGoogle}):</p>
                  <ul className="akun-dialog__daftar">
                    <li>Semua baris transaksi di spreadsheet Dana Pribadi dan Dana Kegiatan, semua tahun (judul kolom tetap)</li>
                    <li>Aset.json, Pengaturan.json (anggaran, utang piutang, target, depresiasi, Rutin), Laporan Kegiatan.json</li>
                  </ul>
                  <p className="akun-dialog__judul-kecil">Tidak dihapus:</p>
                  <ul className="akun-dialog__daftar">
                    <li>File timesheet, foto Bukti Transaksi, file laporan .docx</li>
                  </ul>
                  <p className="akun-dialog__cadangan">
                    Sebelum dikosongkan, aplikasi menyimpan file “Cadangan sebelum reset (tanggal).json” di folder Keuangan.
                    Setelah itu Google Drive diputus dari HP ini.
                  </p>
                </>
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
