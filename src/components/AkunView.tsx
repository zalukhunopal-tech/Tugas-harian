import React, { useEffect, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  Eye,
  EyeOff,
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
import type { AppLockConfig } from "../types";
import type { AkunTitikTapak } from "../lib/akunTitikTapak";
import { caraVerifikasiReset, verifikasiReset } from "../lib/syaratReset";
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
  /** PIN Kunci Aplikasi; syarat reset bila tidak masuk dengan akun Titik Tapak. */
  appLockConfig: AppLockConfig;
  onBuatPin: () => void;
  /** Isian profil (nama, jabatan, lembaga, proyek, penyetuju). */
  children: React.ReactNode;
}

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
  appLockConfig,
  onBuatPin,
  children,
}) => {
  const [dialogReset, setDialogReset] = useState(false);
  // Tahap 11: APK atau PWA yang dibuka dari layar utama sudah terpasang, jadi menu Instal disembunyikan.
  const [sudahTerpasang] = useState(() => diAplikasiApk() || apakahPwaLayarPenuh());
  const caraReset = caraVerifikasiReset(akun, masukAktif, appLockConfig);
  const [isian, setIsian] = useState("");
  const [lihatIsian, setLihatIsian] = useState(false);
  const [kode, setKode] = useState("");
  const [perluKode, setPerluKode] = useState(false);
  // Password sudah cocok tetapi reset gagal (mis. Drive terputus): percobaan ulang tidak meminta kode yang sudah terpakai.
  const [terbukti, setTerbukti] = useState(false);
  const [tahapReset, setTahapReset] = useState<"memeriksa" | "menghapus">("memeriksa");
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
      ? "Belum masuk akun"
      : "Google Drive belum terhubung");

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
    setIsian("");
    setLihatIsian(false);
    setKode("");
    setPerluKode(false);
    setTerbukti(false);
    setGalat(null);
  };

  const jalankanReset = async () => {
    if (memproses) return;
    setMemproses(true);
    setGalat(null);
    if (!terbukti) {
      setTahapReset("memeriksa");
      const hasil = await verifikasiReset({ cara: caraReset, isian, kode: perluKode ? kode : "", akun, kunci: appLockConfig });
      if (hasil.status !== "cocok") {
        setMemproses(false);
        if (hasil.status === "perlu-kode") setPerluKode(true);
        else setGalat(hasil.pesan);
        return;
      }
      setTerbukti(true);
    }
    setTahapReset("menghapus");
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
        <button type="button" className="btn-danger akun-tombol tombol-penuh" onClick={() => setDialogReset(true)}>
          <RotateCcw size={18} aria-hidden="true" /> Reset ulang data
        </button>
      </div>
      </BagianLipat>

      {/* Tahap 11: keluar dari akun Titik Tapak paling bawah, kotak merah. */}
      {akun && (
        <button type="button" className="akun-tombol akun-tombol-keluar tombol-penuh" onClick={onKeluarAkun}>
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
            {caraReset === "belum" ? (
              <>
                <p className="akun-dialog__cadangan" data-testid="reset-perlu-pin">
                  Reset perlu password aplikasi, tetapi aplikasi ini belum punya. Buat PIN dulu, lalu ulangi reset.
                </p>
                <div className="akun-dialog__tombol">
                  <button type="button" className="btn-secondary" onClick={tutupDialog}>
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      tutupDialog();
                      onBuatPin();
                    }}
                  >
                    Buat PIN
                  </button>
                </div>
              </>
            ) : (
              <form
                className="akun-dialog__form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void jalankanReset();
                }}
              >
                <label className="akun-dialog__isian" htmlFor="reset-password">
                  <span>
                    {caraReset === "pin" ? "Masukkan PIN aplikasi" : "Masukkan password aplikasi"}
                  </span>
                </label>
                <div className="akun-dialog__sandi">
                  <input
                    id="reset-password"
                    type={lihatIsian ? "text" : "password"}
                    inputMode={caraReset === "pin" ? "numeric" : undefined}
                    maxLength={caraReset === "pin" ? 6 : undefined}
                    autoComplete={caraReset === "pin" ? "off" : "current-password"}
                    aria-describedby="reset-password-ket"
                    value={isian}
                    onChange={(e) => {
                      setIsian(caraReset === "pin" ? e.target.value.replace(/\D/g, "") : e.target.value);
                      setTerbukti(false);
                      setGalat(null);
                    }}
                    disabled={memproses || perluKode}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="akun-dialog__mata"
                    onClick={() => setLihatIsian((v) => !v)}
                    aria-label={lihatIsian ? "Sembunyikan password" : "Tampilkan password"}
                  >
                    {lihatIsian ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                <small id="reset-password-ket" className="akun-dialog__ket">
                  {caraReset === "pin" ? "PIN yang dipakai untuk membuka kunci aplikasi." : `Kata sandi akun Titik Tapak ${akun?.email ?? ""}`}
                </small>
                {perluKode && (
                  <label className="akun-dialog__isian">
                    <span>Kode Google Authenticator</span>
                    <input
                      id="reset-kode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={20}
                      value={kode}
                      onChange={(e) => {
                        setKode(e.target.value);
                        setTerbukti(false);
                        setGalat(null);
                      }}
                      disabled={memproses}
                      autoFocus
                    />
                  </label>
                )}
                <p className="akun-dialog__galat" aria-live="polite" aria-atomic="true">
                  {galat ?? ""}
                </p>
                <div className="akun-dialog__tombol">
                  <button type="button" className="btn-secondary" onClick={tutupDialog} disabled={memproses}>
                    Batal
                  </button>
                  <button type="submit" className="btn-danger" disabled={memproses || !isian || (perluKode && !kode.trim())}>
                    {memproses ? (tahapReset === "memeriksa" ? "Memeriksa…" : "Menghapus…") : "Hapus"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
