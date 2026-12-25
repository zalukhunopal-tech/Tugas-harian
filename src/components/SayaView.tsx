import React, { useEffect, useMemo, useState } from "react";
import { usePenutupKembali } from "../lib/tombolKembali";
import { useLencanaBaru } from "../lib/lencanaDilihat";
import { DaftarTransaksiBerulang } from "./DaftarTransaksiBerulang";
import { ArrowLeft, BarChart3, CalendarClock, Cloud, FileText, Fingerprint, IdCard, UserRound, LockOpen, Lock, KeyRound, Repeat, Settings, TrendingDown, Users, type LucideIcon } from "lucide-react";
import { Simbol } from "./Simbol";
import { KarakterId, TemaId, Transaksi, AsetItem, AppLockConfig, ProfilPelapor, DataKegiatan, ItemPenyusutan, TransaksiBerulang } from "../types";
import { PROFIL_PELAPOR_DEFAULT, formatRupiahIdr, hariIni } from "../lib/constants";
import { ringkasStatusKlaimKegiatan } from "../lib/ketentuanKegiatan";
import { User } from "firebase/auth";
import { KeuanganDriveContents } from "../lib/gdriveSync";
import { AppLockKelolaModal } from "./AppLockKelolaModal";
import { TotpKelolaModal } from "./TotpKelolaModal";
import { LABEL_INTERVAL, muatTotp } from "../lib/totp";
import { BagianLipat } from "./BagianLipat";
import { LaporanView } from "./LaporanView";
import { PanelDrive } from "./PanelDrive";
import { DepresiasiAsetView } from "./DepresiasiAsetView";
import { itemPerluPeringatan } from "../lib/penyusutan";
import { KeluargaView } from "./KeluargaView";
import type { UndanganBersama } from "../lib/dataBersamaDrive";
import { HasilKirim, KeluarDriveModal } from "./KeluarDriveModal";
import { adaDataDiPerangkat } from "../lib/bersihkanPerangkat";
import { AkunView } from "./AkunView";
import { PengaturanView } from "./PengaturanView";
import { muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { HalamanCuan } from "./Cuan";
import type { AkunTitikTapak } from "../lib/akunTitikTapak";
import type { SalinanBerbagi } from "../lib/berbagiSalinan";

interface SayaViewProps {
  tema: TemaId;
  karakter: KarakterId;
  onGantiTema: (tema: TemaId) => void;
  onGantiKarakter: (karakter: KarakterId) => void;
  preferensi?: PreferensiAplikasi;
  onUbahPreferensi?: (sebagian: Partial<PreferensiAplikasi>) => void;
  anggaranHarian?: number;
  onSimpanAnggaranHarian?: (nilai: number) => void;
  onBukaGrafik?: () => void;
  onBukaPengaturan?: () => void;

  // Google Drive Direct Sync
  googleUser: User | null;
  googleLoading: boolean;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  /** Kirim data ke Drive sebelum dihapus dari perangkat saat keluar. */
  onKirimSebelumKeluar?: () => Promise<HasilKirim>;
  /** Putus akun, hapus data keuangan dari perangkat ini, lalu muat ulang aplikasi. */
  onKeluarDanHapus?: () => Promise<void>;
  driveContents: KeuanganDriveContents | null;
  memuatDrive: boolean;
  onPeriksaDrive: () => Promise<void>;
  onTarikDariDrive: () => Promise<void>;
  onKirimKeDrive: () => Promise<void>;
  onPerbaruiAksesDrive?: () => Promise<any>;
  /** Sinkronisasi satu langkah untuk lingkaran "tahan 3 detik": tarik, gabung, lalu kirim; true bila berhasil. */
  onSinkronkan?: () => Promise<boolean>;

  // Multi-Akun Google
  daftarAkunGoogle?: import("../lib/googleAuth").AkunGoogleTersimpan[];
  onBeralihAkun?: (emailOrUid: string) => Promise<void>;
  onTambahAkun?: () => Promise<string | null>;
  onHapusAkun?: (emailOrUid: string) => Promise<void>;

  transaksi: Transaksi[];
  aset: AsetItem[];
  syncStatusPesan: string;
  onBukaTransaksiBerulang?: () => void;
  /** Tahap 20: daftar jadwal berulang tampil langsung di menu Rutin. */
  onUbahTransaksiBerulang?: (item: TransaksiBerulang) => void;
  daftarBerulang?: TransaksiBerulang[];
  onSimpanDaftarBerulang?: (daftar: TransaksiBerulang[]) => void;
  onCatatTransaksiRutin?: (t: Transaksi | Transaksi[]) => void;
  jumlahTransaksiBerulang?: number;
  /** Tahap 17: pengeluaran rutin yang jatuh tempo tapi belum dicatat (angka merah di ubin Rutin). */
  jumlahRutinBelumDicatat?: number;

  appLockConfig?: AppLockConfig;
  onSimpanAppLockConfig?: (config: AppLockConfig) => void;

  profilPelapor?: ProfilPelapor;
  onSimpanProfilPelapor?: (profil: ProfilPelapor) => void;

  // Laporan Dana Kegiatan
  daftarKegiatan?: DataKegiatan[];
  onUpdateKegiatan?: (kegiatan: DataKegiatan) => void;
  onTambahKegiatan?: (kegiatan: DataKegiatan) => void;
  googleToken?: string;
  /** Token Google saat ini; dipakai Keluarga & Komunitas untuk membagikan dan membaca berkas di Drive. */
  ambilToken?: () => Promise<string | null>;

  // Depresiasi Aset
  daftarPenyusutan?: ItemPenyusutan[];
  onSimpanPenyusutan?: (item: ItemPenyusutan) => void;
  onHapusPenyusutan?: (id: string) => void;
  /** True bila layar Depresiasi Aset diminta terbuka dari luar (mis. banner di Riwayat); dibalas lewat onDepresiasiDibuka. */
  bukaDepresiasi?: boolean;
  onDepresiasiDibuka?: () => void;

  // Akun Titik Tapak, foto profil, dan reset data
  akunTitikTapak?: AkunTitikTapak | null;
  masukTitikTapakAktif?: boolean;
  onKeluarTitikTapak?: () => void;
  onResetData?: () => Promise<void>;
  fotoProfil?: string | null;
  onUbahFotoProfil?: (dataUrl: string | null) => void;
  /** True bila layar Akun diminta terbuka dari luar (mis. ketuk profil di Topbar); dibalas lewat onAkunDibuka. */
  bukaAkun?: boolean;
  onAkunDibuka?: () => void;
  /** Tahap 27: kelola data bersama dengan akun lain (menu Keluarga). */
  onSambungkanBersama?: (undangan: UndanganBersama, gabungkan: boolean) => Promise<void>;
  onPutuskanBersama?: () => Promise<boolean>;
  onTarikBersama?: () => Promise<void>;
  /** Buka tampilan aplikasi milik anggota keluarga yang terhubung (baca saja). */
  onLihatAplikasiKeluarga?: (data: { salinan: SalinanBerbagi; transaksi: Transaksi[] }) => void;
}

/** Aplikasi-aplikasi di tab Saya: tiap pilihan tampil sebagai ikon di layar utama, lalu membuka isinya satu per satu. */
type IdAplikasi = "akun" | "drive" | "laporan" | "depresiasi" | "keluarga" | "pengaturan" | "grafik" | "rutin" | "kunci";

interface AplikasiSaya {
  id: IdAplikasi;
  nama: string;
  /** Teks status kecil di bawah nama (bekas "petunjuk" di baris folder). */
  status: string;
  ikon: LucideIcon;
  /** Dua warna gradasi ikon. */
  warna: [string, string];
  /** Bulatan kecil di sudut ikon: hijau = aktif/terhubung, kuning = perlu perhatian. */
  titik?: "ok" | "perhatian";
  /** Angka di sudut ikon (mis. jumlah jadwal aktif). */
  angka?: number;
}

/** Ukuran ikon Menu tetap (standar 4 kolom). */
const UKURAN_IKON_MENU = 70;

export const SayaView: React.FC<SayaViewProps> = ({
  tema: _tema,
  karakter: _karakter,
  onGantiTema: _onGantiTema,
  onGantiKarakter: _onGantiKarakter,
  preferensi,
  onUbahPreferensi,
  anggaranHarian = 0,
  onSimpanAnggaranHarian,
  onBukaGrafik,
  onBukaPengaturan,
  googleUser,
  googleLoading,
  onGoogleLogin,
  onGoogleLogout,
  onKirimSebelumKeluar,
  onKeluarDanHapus,
  driveContents,
  memuatDrive,
  onPeriksaDrive,
  onTarikDariDrive,
  onKirimKeDrive,
  onPerbaruiAksesDrive,
  onSinkronkan,
  transaksi,
  aset,
  syncStatusPesan,
  onBukaTransaksiBerulang,
  onUbahTransaksiBerulang,
  daftarBerulang = [],
  onSimpanDaftarBerulang,
  onCatatTransaksiRutin,
  jumlahTransaksiBerulang = 0,
  jumlahRutinBelumDicatat = 0,
  appLockConfig = { enabled: false, pinHash: "", salt: "", webAuthnEnabled: false },
  onSimpanAppLockConfig,
  profilPelapor,
  onSambungkanBersama,
  onPutuskanBersama,
  onTarikBersama,
  onSimpanProfilPelapor,
  daftarKegiatan = [],
  onUpdateKegiatan,
  onTambahKegiatan,
  googleToken,
  ambilToken,
  daftarAkunGoogle = [],
  onBeralihAkun,
  onTambahAkun,
  onHapusAkun,
  daftarPenyusutan = [],
  onSimpanPenyusutan,
  onHapusPenyusutan,
  bukaDepresiasi = false,
  onDepresiasiDibuka,
  akunTitikTapak = null,
  masukTitikTapakAktif = false,
  onKeluarTitikTapak,
  onResetData,
  fotoProfil = null,
  onUbahFotoProfil,
  bukaAkun = false,
  onAkunDibuka,
  onLihatAplikasiKeluarga,
}) => {
  const pref = preferensi ?? muatPreferensiAplikasi();
  const [appAktif, setAppAktif] = useState<IdAplikasi | null>(null);
  useEffect(() => {
    if (!bukaDepresiasi) return;
    setAppAktif("depresiasi");
    window.scrollTo({ top: 0 });
    onDepresiasiDibuka?.();
  }, [bukaDepresiasi, onDepresiasiDibuka]);
  useEffect(() => {
    if (!bukaAkun) return;
    setAppAktif("akun");
    window.scrollTo({ top: 0 });
    onAkunDibuka?.();
  }, [bukaAkun, onAkunDibuka]);
  const [modalAppLockBuka, setModalAppLockBuka] = useState(false);
  const [modalTotpBuka, setModalTotpBuka] = useState(false);
  const [modalKeluarBuka, setModalKeluarBuka] = useState(false);
  const [totp, setTotp] = useState(() => muatTotp());
  // Tombol kembali HP: tutup panel menu yang terbuka, lalu dialog di atasnya (yang terakhir dibuka ditutup dulu).
  usePenutupKembali(appAktif !== null, () => setAppAktif(null));
  usePenutupKembali(modalAppLockBuka, () => setModalAppLockBuka(false));
  usePenutupKembali(modalTotpBuka, () => setModalTotpBuka(false));
  usePenutupKembali(modalKeluarBuka, () => setModalKeluarBuka(false));
  // Menu Saya tetap 2 baris x 4 kolom dengan ukuran ikon standar (pengatur ukuran dihapus atas permintaan pemilik)
  useEffect(() => {
    try {
      localStorage.removeItem("keuangan-ukuran-ikon-px");
    } catch (_) {}
  }, []);

  const [profilForm, setProfilForm] = useState<ProfilPelapor>(() => {
    return profilPelapor || PROFIL_PELAPOR_DEFAULT;
  });
  const [statusSimpanProfil, setStatusSimpanProfil] = useState<string>("");

  React.useEffect(() => {
    if (profilPelapor) {
      setProfilForm(profilPelapor);
    }
  }, [profilPelapor]);

  const handleSimpanProfil = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSimpanProfilPelapor) {
      onSimpanProfilPelapor({
        ...profilForm,
        diubah: new Date().toISOString(),
      });
      mainkanUmpanBalik("simpan");
      setStatusSimpanProfil("Profil pelapor tersimpan");
      setTimeout(() => setStatusSimpanProfil(""), 3000);
    }
  };

  const isiProfil = (
    <>
          <p className="help">
            Profil ini menjadi identitas resmi penyusun laporan SPJ Dana Kegiatan. Datanya tersimpan di folder Keuangan dan
            ikut tersinkron otomatis.
          </p>

          <form
            onSubmit={handleSimpanProfil}
            className="profil-pelapor-form md:grid-cols-2"
          >
            {/* Baris 1 kiri di PC: Nama Lengkap Pelapor */}
            <div className="input-field profil-field-nama">
              <label htmlFor="profil-nama" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                Nama Lengkap Pelapor
              </label>
              <input
                id="profil-nama"
                type="text"
                value={profilForm.nama}
                onChange={(e) => setProfilForm({ ...profilForm, nama: e.target.value })}
                placeholder="Nama pelapor"
                required
              />
            </div>

            {/* Baris 1 kanan di PC: Jabatan */}
            <div className="input-field profil-field-jabatan">
              <label htmlFor="profil-jabatan" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                Jabatan
              </label>
              <input
                id="profil-jabatan"
                type="text"
                value={profilForm.jabatan}
                onChange={(e) => setProfilForm({ ...profilForm, jabatan: e.target.value })}
                placeholder="Contoh: Surveyor"
                required
              />
            </div>

            {/* Baris 2 kiri di PC: Lembaga / Organisasi */}
            <div className="input-field profil-field-lembaga">
              <label htmlFor="profil-lembaga" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                Lembaga / Organisasi
              </label>
              <input
                id="profil-lembaga"
                type="text"
                value={profilForm.lembaga}
                onChange={(e) => setProfilForm({ ...profilForm, lembaga: e.target.value })}
                placeholder="Contoh: Nama lembaga atau organisasi"
                required
              />
            </div>

            {/* Baris 2 kanan di PC: Nama Proyek / Lanskap */}
            <div className="input-field profil-field-proyek">
              <label htmlFor="profil-proyek" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                Nama Proyek / Lanskap
              </label>
              <input
                id="profil-proyek"
                type="text"
                value={profilForm.proyek}
                onChange={(e) => setProfilForm({ ...profilForm, proyek: e.target.value })}
                placeholder="Contoh: Nama proyek atau lanskap"
                required
              />
            </div>

            {/* Baris terpisah di bawah: Keterangan Awal & Tombol Simpan (md:col-span-2) */}
            <div className="profil-pelapor-footer md:col-span-2">
              <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                Isi sekali; tersimpan di perangkat ini dan di Drive Anda.
              </span>
              <div className="profil-pelapor-simpan">
                {statusSimpanProfil && (
                  <span style={{ fontSize: "0.82rem", color: "var(--masuk)", fontWeight: 700 }}>
                    <Simbol e="✓" /> {statusSimpanProfil}
                  </span>
                )}
                <button
                  type="submit"
                  className="btn-primary tombol-penuh"
                >
                  Simpan Profil Pelapor
                </button>
              </div>
            </div>
          </form>
    </>
  );

  const isiRutin = (
    <>
      {onBukaTransaksiBerulang && onUbahTransaksiBerulang && onSimpanDaftarBerulang && onCatatTransaksiRutin ? (
        <DaftarTransaksiBerulang
          daftarBerulang={daftarBerulang}
          daftarTransaksi={transaksi}
          onSimpanDaftar={onSimpanDaftarBerulang}
          onTambahTransaksi={onCatatTransaksiRutin}
          onTambah={() => {
            mainkanUmpanBalik("ketuk");
            onBukaTransaksiBerulang();
          }}
          onUbah={(item) => {
            mainkanUmpanBalik("ketuk");
            onUbahTransaksiBerulang(item);
          }}
        />
      ) : (
        <p className="help">Transaksi berulang belum tersedia di tampilan ini.</p>
      )}
    </>
  );

  const isiKunci = (
    <>
      <BagianLipat ikon={Lock} judul="Kunci aplikasi (PIN dan sidik jari)" ringkas={appLockConfig.enabled ? "aktif" : "nonaktif"}>
          <p className="help">
            Lindungi data keuangan Anda dengan PIN 4–6 angka dan sidik jari atau wajah. PIN cukup dimasukkan sekali di tiap
            perangkat, sampai Anda keluar dari akun.
          </p>

          <div className={`saya-status-box${appLockConfig.enabled ? " is-aktif" : ""}`}>
            <div>
              <div style={{ fontWeight: 800, fontSize: "0.95rem", color: appLockConfig.enabled ? "var(--masuk)" : "var(--text)" }}>
                {appLockConfig.enabled ? <><Simbol e="🔒" /> Kunci Aplikasi Aktif</> : <><Simbol ikon={LockOpen} /> Kunci Aplikasi Nonaktif</>}
              </div>
              <span className="help" style={{ fontSize: "0.78rem" }}>
                {appLockConfig.enabled
                  ? `PIN tersimpan aman (SHA-256)${appLockConfig.webAuthnEnabled ? " • Biometrik aktif" : ""}`
                  : "Aplikasi dapat dibuka langsung tanpa verifikasi"}
              </span>
            </div>

            <button
              type="button"
              className={`${appLockConfig.enabled ? "btn-secondary" : "btn-primary"} tombol-penuh`}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setModalAppLockBuka(true);
              }}
            >
              {appLockConfig.enabled ? "Kelola Kunci / PIN" : "Aktifkan Kunci Aplikasi"}
            </button>
          </div>
      </BagianLipat>

      <BagianLipat ikon={KeyRound} judul="Google Authenticator" ringkas={totp ? "aktif" : "nonaktif"}>
          <div id="kartu-totp" className={`saya-status-box${totp ? " is-aktif" : ""}`}>
            <div style={{ minWidth: 0, flex: "1 1 200px" }}>
              <div style={{ fontWeight: 800, fontSize: "0.95rem", color: totp ? "var(--masuk)" : "var(--text)" }}>
                {totp ? <><Simbol e="🔐" /> Google Authenticator Aktif</> : <><Simbol e="🔐" /> Google Authenticator</>}
              </div>
              <span className="help" style={{ fontSize: "0.78rem", overflowWrap: "anywhere" }}>
                {totp
                  ? `Akun tertaut: ${totp.email || "—"} • ${LABEL_INTERVAL[totp.interval]}`
                  : appLockConfig.enabled
                    ? "Langkah kedua setelah PIN: kode 6 angka dari ponsel, terikat ke akun email Google Drive Anda."
                    : "Aktifkan Kunci Aplikasi (PIN) lebih dulu untuk memakai langkah kedua ini."}
              </span>
            </div>
            <button
              type="button"
              id="btn-totp"
              className={`${totp ? "btn-secondary" : "btn-primary"} tombol-penuh`}
              disabled={!appLockConfig.enabled && !totp}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setModalTotpBuka(true);
              }}
            >
              {totp ? "Kelola" : "Aktifkan"}
            </button>
          </div>
      </BagianLipat>
    </>
  );

  const kunciPerhatian = itemPerluPeringatan(daftarPenyusutan, hariIni()).map(({ item }) => item.id);
  const jumlahPerhatian = kunciPerhatian.length;
  // Angka di ubin Depresiasi (dan kartu peringatan di Riwayat) hilang setelah Depresiasi dibuka; muncul lagi untuk barang baru.
  const perhatianBaru = useLencanaBaru("depresiasi", kunciPerhatian, appAktif === "depresiasi");
  const labelModeSingkat =
    pref.modeTampilan === "siang"
      ? teks("mode_siang", pref.bahasa)
      : pref.modeTampilan === "malam"
        ? teks("mode_malam", pref.bahasa)
        : teks("mode_sistem", pref.bahasa);


  const aplikasi: AplikasiSaya[] = [
    {
      id: "akun",
      nama: "Akun",
      status: profilForm.nama ? "profil" : "profil belum diisi",
      ikon: UserRound,
      warna: ["#59C3FF", "#59C3FF"],
      titik: !profilForm.nama ? "perhatian" : akunTitikTapak || googleUser ? "ok" : masukTitikTapakAktif ? "perhatian" : undefined,
    },
    {
      id: "laporan",
      nama: "Laporan",
      status: daftarKegiatan.length > 0 ? `${daftarKegiatan.length} laporan` : "laporan kegiatan",
      ikon: FileText,
      warna: ["#FFD43B", "#FFD43B"],
    },
    {
      id: "drive",
      nama: "Sinkron",
      status: googleUser ? "APK + PWA aktif" : "belum masuk",
      ikon: Cloud,
      warna: ["#2CC990", "#2CC990"],
      titik: googleUser ? "ok" : "perhatian",
    },
    {
      id: "grafik",
      nama: teks("nav_grafik", pref.bahasa),
      status: "grafik & anggaran",
      ikon: BarChart3,
      warna: ["#226CE0", "#226CE0"],
    },
    {
      id: "depresiasi",
      nama: "Depresiasi",
      status:
        jumlahPerhatian > 0
          ? `${jumlahPerhatian} perhatian`
          : daftarPenyusutan.length > 0
            ? `${daftarPenyusutan.length} barang`
            : "umur barang",
      ikon: TrendingDown,
      warna: ["#FFD43B", "#FFD43B"],
      titik: perhatianBaru > 0 ? "perhatian" : undefined,
      angka: perhatianBaru > 0 ? perhatianBaru : undefined,
    },
    {
      id: "keluarga",
      nama: "Keluarga",
      status: googleUser ? "berbagi" : "masuk dulu",
      ikon: Users,
      warna: ["#FF5449", "#FF5449"],
    },
    {
      id: "rutin",
      nama: "Rutin",
      status:
        jumlahRutinBelumDicatat > 0
          ? `${jumlahRutinBelumDicatat} belum dicatat`
          : jumlahTransaksiBerulang > 0
            ? `${jumlahTransaksiBerulang} jadwal`
            : "berulang",
      ikon: CalendarClock,
      warna: ["#2CC990", "#2CC990"],
      titik: jumlahRutinBelumDicatat > 0 ? "perhatian" : undefined,
      angka: jumlahRutinBelumDicatat > 0 ? jumlahRutinBelumDicatat : undefined,
    },
    {
      id: "kunci",
      nama: "Keamanan",
      status: appLockConfig.enabled ? "aktif" : "nonaktif",
      ikon: Fingerprint,
      warna: ["#A78BFA", "#A78BFA"],
      titik: appLockConfig.enabled ? "ok" : "perhatian",
    },
  ];

  const aplikasiAktif = aplikasi.find((a) => a.id === appAktif) ?? null;

  const bukaAplikasi = (id: IdAplikasi | null) => {
    mainkanUmpanBalik("ketuk");
    if (id === "grafik" && onBukaGrafik) {
      onBukaGrafik();
      return;
    }
    if (id === "pengaturan" && onBukaPengaturan) {
      onBukaPengaturan();
      return;
    }
    setAppAktif(id);
    window.scrollTo({ top: 0 });
  };

  const gayaIkon = (a: AplikasiSaya) =>
    ({ "--ikon-1": a.warna[0], "--ikon-2": a.warna[1] }) as React.CSSProperties;

  return (
    <section className="view" id="view-saya" data-view="saya">
      {!aplikasiAktif ? (
        <div className="saya-home-stack">
          {/* Kartu Menu (8 ubin tetap 2 baris x 4 kolom; hanya nama menu; Laporan Kegiatan tergabung di Akun) */}
          <div className="saya-launcher-card">
            <h2 className="saya-peluncur-judul saya-peluncur-judul--tengah no-print">Menu</h2>

            <nav
              className="saya-peluncur"
              style={{
                "--saya-kolom": 4,
                "--saya-ukuran": `${UKURAN_IKON_MENU}px`,
                "--saya-skala": Number((UKURAN_IKON_MENU / 72).toFixed(3)),
                "--saya-gap-y": "22px",
                "--saya-gap-x": "8px",
              } as React.CSSProperties}
              aria-label="Aplikasi"
            >
              {aplikasi.map((a) => {
                const Ikon = a.ikon;
                const svgUkuran = Math.round(UKURAN_IKON_MENU * 0.44);
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="saya-app"
                    data-app={a.id}
                    onClick={() => bukaAplikasi(a.id)}
                    aria-label={`${a.nama}: ${a.status}`}
                  >
                    <span className="saya-app-ikon" style={gayaIkon(a)} aria-hidden="true">
                      <Ikon size={svgUkuran} strokeWidth={2.4} />
                      {a.titik && <span className={`saya-app-titik ${a.titik}`} />}
                      {a.angka !== undefined && <span className="saya-app-angka">{a.angka}</span>}
                    </span>
                    <span className="saya-app-nama">{a.nama}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <HalamanCuan />

        </div>
      ) : (
        <>
          <div className="saya-appbar no-print">
            <button type="button" className="saya-kembali" onClick={() => bukaAplikasi(null)} aria-label="Kembali ke daftar aplikasi">
              <ArrowLeft size={22} strokeWidth={2.6} />
            </button>
            <span className="saya-appbar-ikon" style={gayaIkon(aplikasiAktif)} aria-hidden="true">
              <aplikasiAktif.ikon size={18} strokeWidth={2.4} />
            </span>
            <h2 className="saya-appbar-judul">
              {aplikasiAktif.id === "laporan" ? teks("menu_dokumen_spj", pref.bahasa) : aplikasiAktif.nama}
            </h2>
          </div>

          {aplikasiAktif.id === "akun" ? (
            <div className="folder saya-panel" id="panel-akun">
              <div className="folder-body">
                <AkunView
                  akun={akunTitikTapak}
                  masukAktif={masukTitikTapakAktif}
                  emailGoogle={googleUser?.email ?? null}
                  namaGoogle={googleUser?.displayName ?? null}
                  fotoGoogle={googleUser?.photoURL ?? null}
                  fotoProfil={fotoProfil}
                  namaPelapor={profilPelapor?.nama ?? null}
                  onUbahFotoProfil={onUbahFotoProfil}
                  jumlahTransaksi={transaksi.length}
                  jumlahAset={aset.length}
                  onKeluarAkun={() => onKeluarTitikTapak?.()}
                  onResetData={onResetData ?? (async () => {})}
                  appLockConfig={appLockConfig}
                  onBuatPin={() => setModalAppLockBuka(true)}
                >
                  {isiProfil}
                </AkunView>
              </div>
            </div>
          ) : aplikasiAktif.id === "laporan" ? (
            <div className="folder saya-panel" id="panel-laporan">
              <div className="folder-body">
                <LaporanView
                  transaksi={transaksi}
                  profilPelapor={profilPelapor}
                  daftarKegiatan={daftarKegiatan}
                  onUpdateKegiatan={onUpdateKegiatan}
                  onSimpanProfilPelapor={onSimpanProfilPelapor}
                  onTambahKegiatan={onTambahKegiatan}
                  googleToken={googleToken}
                  isLoggedInGoogle={Boolean(googleUser)}
                />
              </div>
            </div>
          ) : aplikasiAktif.id === "pengaturan" ? (
            <PengaturanView
              preferensi={pref}
              onUbahPreferensi={(sebagian) => onUbahPreferensi?.(sebagian)}
              anggaranHarian={anggaranHarian}
              onSimpanAnggaranHarian={onSimpanAnggaranHarian}
            />
          ) : aplikasiAktif.id === "depresiasi" ? (
            <DepresiasiAsetView
              daftar={daftarPenyusutan}
              transaksi={transaksi}
              onSimpan={onSimpanPenyusutan ?? (() => {})}
              onHapus={onHapusPenyusutan ?? (() => {})}
            />
          ) : (
            <div className="folder saya-panel" id={`panel-${aplikasiAktif.id}`}>
              <div className="folder-body">
                {aplikasiAktif.id === "drive" && (
                  <PanelDrive
                    googleUser={googleUser}
                    googleLoading={googleLoading}
                    onGoogleLogin={onGoogleLogin}
                    onBukaKeluar={() => setModalKeluarBuka(true)}
                    tampilHapusDariPerangkat={Boolean(onKeluarDanHapus) && (transaksi.length > 0 || aset.length > 0 || adaDataDiPerangkat())}
                    driveContents={driveContents}
                    memuatDrive={memuatDrive}
                    onPeriksaDrive={onPeriksaDrive}
                    onTarikDariDrive={onTarikDariDrive}
                    onKirimKeDrive={onKirimKeDrive}
                    onPerbaruiAksesDrive={onPerbaruiAksesDrive}
                    onSinkronkan={onSinkronkan}
                    daftarAkunGoogle={daftarAkunGoogle}
                    onBeralihAkun={onBeralihAkun}
                    onTambahAkun={onTambahAkun}
                    onHapusAkun={onHapusAkun}
                    syncStatusPesan={syncStatusPesan}
                    transaksi={transaksi}
                    fotoProfil={fotoProfil}
                  />
                )}
                {aplikasiAktif.id === "keluarga" && (
                  <KeluargaView
                    googleUser={googleUser}
                    ambilToken={ambilToken ?? (async () => googleToken ?? null)}
                    driveContents={driveContents}
                    namaPelapor={profilPelapor?.nama}
                    onPeriksaDrive={onPeriksaDrive}
                    transaksi={transaksi}
                    onLihatAplikasi={onLihatAplikasiKeluarga}
                    onSambungkanBersama={onSambungkanBersama}
                    onPutuskanBersama={onPutuskanBersama}
                    onTarikBersama={onTarikBersama}
                    onPerbaruiAksesDrive={onPerbaruiAksesDrive}
                  />
                )}
                {aplikasiAktif.id === "rutin" && isiRutin}
                {aplikasiAktif.id === "kunci" && isiKunci}
              </div>
            </div>
          )}
        </>
      )}

      {onSimpanAppLockConfig && (
        <AppLockKelolaModal
          isOpen={modalAppLockBuka}
          onClose={() => setModalAppLockBuka(false)}
          config={appLockConfig}
          onSimpanConfig={onSimpanAppLockConfig}
          totpAktif={Boolean(totp)}
        />
      )}
      <TotpKelolaModal
        isOpen={modalTotpBuka}
        onClose={() => setModalTotpBuka(false)}
        kunciAktif={appLockConfig.enabled}
        googleUser={googleUser}
        ambilToken={ambilToken}
        driveContents={driveContents}
        onBerubah={() => setTotp(muatTotp())}
      />
      {modalKeluarBuka && (
        <KeluarDriveModal
          akun={googleUser ? googleUser.email || googleUser.displayName || "Google" : null}
          jumlahTransaksi={transaksi.length}
          jumlahAset={aset.length}
          onKirimDulu={onKirimSebelumKeluar ?? (async () => ({ ok: true }))}
          onKeluarDanHapus={async () => {
            if (onKeluarDanHapus) await onKeluarDanHapus();
            else await onGoogleLogout();
          }}
          onKeluarSaja={onGoogleLogout}
          onTutup={() => setModalKeluarBuka(false)}
        />
      )}
    </section>
  );
};
