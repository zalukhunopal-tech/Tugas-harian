import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BarChart3, CalendarClock, Cloud, FileText, Fingerprint, IdCard, UserRound, LockOpen, Minus, Plus, Repeat, Settings, TrendingDown, Users, type LucideIcon } from "lucide-react";
import { Simbol } from "./Simbol";
import { KarakterId, TemaId, Transaksi, AsetItem, AppLockConfig, ProfilPelapor, DataKegiatan, ItemPenyusutan } from "../types";
import { PROFIL_PELAPOR_DEFAULT, formatRupiahIdr, hariIni } from "../lib/constants";
import { ringkasStatusKlaimKegiatan } from "../lib/ketentuanKegiatan";
import { User } from "firebase/auth";
import { KeuanganDriveContents } from "../lib/gdriveSync";
import { AppLockKelolaModal } from "./AppLockKelolaModal";
import { TotpKelolaModal } from "./TotpKelolaModal";
import { LABEL_INTERVAL, muatTotp } from "../lib/totp";
import { LaporanView } from "./LaporanView";
import { PanelDrive } from "./PanelDrive";
import { DepresiasiAsetView } from "./DepresiasiAsetView";
import { itemPerluPeringatan } from "../lib/penyusutan";
import { KeluargaView } from "./KeluargaView";
import { HasilKirim, KeluarDriveModal } from "./KeluarDriveModal";
import { adaDataDiPerangkat } from "../lib/bersihkanPerangkat";
import { AkunView } from "./AkunView";
import { PengaturanView } from "./PengaturanView";
import { muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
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
  jumlahTransaksiBerulang?: number;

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
  jumlahTransaksiBerulang = 0,
  appLockConfig = { enabled: false, pinHash: "", salt: "", webAuthnEnabled: false },
  onSimpanAppLockConfig,
  profilPelapor,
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
  const [subTabAkun, setSubTabAkun] = useState<"akun" | "laporan">("akun");
  useEffect(() => {
    if (!bukaDepresiasi) return;
    setAppAktif("depresiasi");
    window.scrollTo({ top: 0 });
    onDepresiasiDibuka?.();
  }, [bukaDepresiasi, onDepresiasiDibuka]);
  useEffect(() => {
    if (!bukaAkun) return;
    setSubTabAkun("akun");
    setAppAktif("akun");
    window.scrollTo({ top: 0 });
    onAkunDibuka?.();
  }, [bukaAkun, onAkunDibuka]);
  const [modalAppLockBuka, setModalAppLockBuka] = useState(false);
  const [modalTotpBuka, setModalTotpBuka] = useState(false);
  const [modalKeluarBuka, setModalKeluarBuka] = useState(false);
  const [totp, setTotp] = useState(() => muatTotp());
  const [ukuranIkonPx, setUkuranIkonPx] = useState<number>(() => {
    try {
      const u = localStorage.getItem("keuangan-ukuran-ikon-px");
      if (u) {
        const val = Number(u);
        if (!isNaN(val) && val >= 52 && val <= 92) return val;
      }
    } catch (_) {}
    return 70; // Standar default: 4 kolom
  });

  const handleGantiUkuran = (val: number) => {
    const clamped = Math.max(52, Math.min(92, val));
    setUkuranIkonPx(clamped);
    try {
      localStorage.setItem("keuangan-ukuran-ikon-px", String(clamped));
    } catch (_) {}
  };

  // Menentukan jumlah kolom dan label berdasarkan ukuran ikon sehingga pilihan berpindah posisi saat ukuran dinaik-turunkan
  const infoUkuran = React.useMemo(() => {
    if (ukuranIkonPx < 58) {
      return { kolom: 6, label: "Sangat Kecil", gapX: 4, gapY: 14 };
    }
    if (ukuranIkonPx < 66) {
      return { kolom: 5, label: "Kecil", gapX: 6, gapY: 18 };
    }
    if (ukuranIkonPx <= 76) {
      return { kolom: 4, label: "Standar", gapX: 8, gapY: 24 };
    }
    if (ukuranIkonPx <= 84) {
      return { kolom: 3, label: "Besar", gapX: 14, gapY: 28 };
    }
    return { kolom: 2, label: "Sangat Besar", gapX: 20, gapY: 32 };
  }, [ukuranIkonPx]);

  const [profilForm, setProfilForm] = useState<ProfilPelapor>(() => {
    return profilPelapor || PROFIL_PELAPOR_DEFAULT;
  });
  const [statusSimpanProfil, setStatusSimpanProfil] = useState<string>("");
  // Profil Pelapor kini bagian dari Dokumen SPJ: terbuka sendiri selama belum diisi, terlipat bila sudah.
  const [profilTerbuka, setProfilTerbuka] = useState<boolean>(() => !profilPelapor?.nama);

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
            Profil pelapor digunakan sebagai identitas resmi penyusun Laporan Pertanggungjawaban (SPJ) Dana Kegiatan.
            Data ini tersimpan aman di berkas <code>Laporan Kegiatan.json</code> di folder Keuangan dan tersinkronisasi otomatis.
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
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {statusSimpanProfil && (
                  <span style={{ fontSize: "0.82rem", color: "var(--masuk)", fontWeight: 700 }}>
                    <Simbol e="✓" /> {statusSimpanProfil}
                  </span>
                )}
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ padding: "8px 20px", fontSize: "0.88rem", whiteSpace: "nowrap" }}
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
          <p className="help">
            Otomatisasi pencatatan keuangan rutin seperti gaji bulanan, uang sewa kos, tagihan listrik &amp; internet, cicilan, maupun langganan streaming bulanan.
          </p>
          {onBukaTransaksiBerulang && (
            <div className="sync-buttons">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onBukaTransaksiBerulang();
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                <Simbol ikon={Repeat} /> Buka &amp; Kelola Transaksi Berulang
              </button>
            </div>
          )}
    </>
  );

  const isiKunci = (
    <>
          <p className="help">
            Amankan privasi data keuangan Anda dengan PIN 4–6 digit angka dan autentikasi biometrik
            (Sidik Jari / Face ID melalui WebAuthn). Aplikasi otomatis terkunci setelah ditinggal di latar belakang selama 1 menit.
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
              className={appLockConfig.enabled ? "btn-secondary" : "btn-primary"}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setModalAppLockBuka(true);
              }}
              style={{ fontSize: "0.85rem", padding: "8px 16px", fontWeight: 700 }}
            >
              {appLockConfig.enabled ? "Kelola Kunci / PIN" : "Aktifkan Kunci Aplikasi"}
            </button>
          </div>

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
              className={totp ? "btn-secondary" : "btn-primary"}
              disabled={!appLockConfig.enabled && !totp}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setModalTotpBuka(true);
              }}
              style={{ fontSize: "0.85rem", padding: "8px 16px", fontWeight: 700 }}
            >
              {totp ? "Kelola" : "Aktifkan"}
            </button>
          </div>
    </>
  );

  const jumlahPerhatian = itemPerluPeringatan(daftarPenyusutan, hariIni()).length;
  const labelModeSingkat =
    pref.modeTampilan === "siang"
      ? teks("mode_siang", pref.bahasa)
      : pref.modeTampilan === "malam"
        ? teks("mode_malam", pref.bahasa)
        : teks("mode_sistem", pref.bahasa);

  const ringkasSpjSaya = useMemo(() => {
    const trxKeg = transaksi.filter((t) => t.dana === "Dana Kegiatan" && t.kategori !== "Pindah Dana");
    const masuk = trxKeg.filter((t) => t.jenis === "pemasukan").reduce((s, t) => s + t.jumlah, 0);
    const keluar = trxKeg.filter((t) => t.jenis === "pengeluaran").reduce((s, t) => s + t.jumlah, 0);
    let siap = 0;
    for (const t of trxKeg) {
      if (ringkasStatusKlaimKegiatan(t).siapKlaim) siap++;
    }
    const kegiatanTerbaru = daftarKegiatan[0]?.nama || (trxKeg.length > 0 ? "Ringkasan Dana Kegiatan" : "Belum ada kegiatan");
    return { masuk, keluar, sisa: masuk - keluar, totalItem: trxKeg.length, siap, kegiatanTerbaru };
  }, [transaksi, daftarKegiatan]);

  const aplikasi: AplikasiSaya[] = [
    {
      id: "akun",
      nama: "Akun",
      status: !profilForm.nama
        ? "profil & laporan"
        : daftarKegiatan.length > 0
          ? `profil · ${daftarKegiatan.length} laporan`
          : "profil, update & laporan",
      ikon: UserRound,
      warna: ["#59C3FF", "#59C3FF"],
      titik: !profilForm.nama ? "perhatian" : akunTitikTapak || googleUser ? "ok" : masukTitikTapakAktif ? "perhatian" : undefined,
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
      id: "pengaturan",
      nama: teks("menu_pengaturan", pref.bahasa),
      status: `${labelModeSingkat} · ${pref.mataUang}`,
      ikon: Settings,
      warna: ["#FF85B3", "#FF85B3"],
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
      titik: jumlahPerhatian > 0 ? "perhatian" : undefined,
      angka: jumlahPerhatian > 0 ? jumlahPerhatian : undefined,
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
      status: jumlahTransaksiBerulang > 0 ? `${jumlahTransaksiBerulang} jadwal` : "berulang",
      ikon: CalendarClock,
      warna: ["#2CC990", "#2CC990"],
      angka: jumlahTransaksiBerulang > 0 ? jumlahTransaksiBerulang : undefined,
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

  const bukaAplikasi = (id: IdAplikasi | null, tabAkun: "akun" | "laporan" = "akun") => {
    mainkanUmpanBalik("ketuk");
    if (id === "grafik" && onBukaGrafik) {
      onBukaGrafik();
      return;
    }
    if (id === "pengaturan" && onBukaPengaturan) {
      onBukaPengaturan();
      return;
    }
    if (id === "laporan") {
      setSubTabAkun("laporan");
      setAppAktif("akun");
      window.scrollTo({ top: 0 });
      return;
    }
    if (id === "akun") {
      setSubTabAkun(tabAkun);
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
          {/* Kartu Peluncur Menu Saya (8 ubin simetris 2x4; Laporan Kegiatan tergabung di Akun) */}
          <div className="saya-launcher-card">
            <div className="saya-peluncur-topbar no-print">
              <div className="saya-peluncur-judul">
                Menu Saya
                <span className="saya-peluncur-kolom" title={infoUkuran.label}>
                  {infoUkuran.kolom} kol
                </span>
              </div>
              <div className="saya-ukuran" role="group" aria-label="Ukuran ikon">
                <button
                  type="button"
                  className="saya-ukuran-btn"
                  onClick={() => handleGantiUkuran(ukuranIkonPx - 6)}
                  disabled={ukuranIkonPx <= 52}
                  aria-label="Perkecil ikon"
                  title="Perkecil ikon"
                >
                  <Minus size={14} strokeWidth={2.6} />
                </button>
                <input
                  type="range"
                  className="saya-ukuran-geser"
                  min="52"
                  max="92"
                  step="2"
                  value={ukuranIkonPx}
                  onChange={(e) => handleGantiUkuran(Number(e.target.value))}
                  aria-label="Ukuran ikon"
                  aria-valuetext={`${infoUkuran.kolom} kolom, ${infoUkuran.label}`}
                  style={{ "--isi": `${((ukuranIkonPx - 52) / 40) * 100}%` } as React.CSSProperties}
                />
                <button
                  type="button"
                  className="saya-ukuran-btn"
                  onClick={() => handleGantiUkuran(ukuranIkonPx + 6)}
                  disabled={ukuranIkonPx >= 92}
                  aria-label="Perbesar ikon"
                  title="Perbesar ikon"
                >
                  <Plus size={14} strokeWidth={2.6} />
                </button>
              </div>
            </div>

            <nav
              className="saya-peluncur"
              style={{
                "--saya-kolom": infoUkuran.kolom,
                "--saya-ukuran": `${ukuranIkonPx}px`,
                "--saya-skala": Number((ukuranIkonPx / 72).toFixed(3)),
                "--saya-gap-y": `${infoUkuran.gapY}px`,
                "--saya-gap-x": `${infoUkuran.gapX}px`,
              } as React.CSSProperties}
              aria-label="Aplikasi"
            >
              {aplikasi.map((a) => {
                const Ikon = a.ikon;
                const svgUkuran = Math.round(ukuranIkonPx * 0.44);
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="saya-app"
                    data-app={a.id}
                    onClick={() => bukaAplikasi(a.id)}
                  >
                    <span className="saya-app-ikon" style={gayaIkon(a)} aria-hidden="true">
                      <Ikon size={svgUkuran} strokeWidth={2.4} />
                      {a.titik && <span className={`saya-app-titik ${a.titik}`} />}
                      {a.angka !== undefined && <span className="saya-app-angka">{a.angka}</span>}
                    </span>
                    <span className="saya-app-nama">{a.nama}</span>
                    <span className="saya-app-status">{a.status}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Kartu Ringkas Laporan Kegiatan · Dana Kegiatan (terhubung langsung ke Menu Akun → Laporan Kegiatan) */}
          <section className="saya-spj-card" aria-label="Ringkasan Laporan Kegiatan Dana Kegiatan">
            <div className="saya-spj-head">
              <div className="saya-spj-title-wrap">
                <h3 className="saya-spj-title">{teks("menu_dokumen_spj", pref.bahasa)} · Dana Kegiatan</h3>
                <p className="saya-spj-sub">{ringkasSpjSaya.kegiatanTerbaru}</p>
              </div>
              <span
                className={`stempel-pop ${
                  ringkasSpjSaya.totalItem > 0 && ringkasSpjSaya.siap === ringkasSpjSaya.totalItem
                    ? "stempel-pop--hijau"
                    : "stempel-pop--kuning"
                }`}
              >
                {ringkasSpjSaya.totalItem > 0 && ringkasSpjSaya.siap === ringkasSpjSaya.totalItem
                  ? "SIAP UNDUH"
                  : `${ringkasSpjSaya.siap}/${ringkasSpjSaya.totalItem} SIAP`}
              </span>
            </div>

            <div className="saya-spj-metrics">
              <div className="saya-spj-metric">
                <span className="saya-spj-metric-label">Pemasukan</span>
                <strong className="saya-spj-metric-val is-masuk">{formatRupiahIdr(ringkasSpjSaya.masuk)}</strong>
              </div>
              <div className="saya-spj-metric">
                <span className="saya-spj-metric-label">Pengeluaran</span>
                <strong className="saya-spj-metric-val is-keluar">{formatRupiahIdr(ringkasSpjSaya.keluar)}</strong>
              </div>
              <div className="saya-spj-metric">
                <span className="saya-spj-metric-label">Sisa Dana</span>
                <strong className="saya-spj-metric-val">{formatRupiahIdr(ringkasSpjSaya.sisa)}</strong>
              </div>
            </div>

            <div className="saya-spj-note">
              Kelengkapan Prasyarat Klaim:{" "}
              <strong>
                {ringkasSpjSaya.siap}/{ringkasSpjSaya.totalItem} item lengkap
              </strong>{" "}
              {ringkasSpjSaya.totalItem === 0
                ? "(catat transaksi Dana Kegiatan untuk menyusun Laporan Kegiatan)."
                : ringkasSpjSaya.siap === ringkasSpjSaya.totalItem
                  ? "— siap diunduh sebagai Word (.docx) atau PDF."
                  : `(${ringkasSpjSaya.totalItem - ringkasSpjSaya.siap} item menunggu bukti/prasyarat).`}
            </div>

            <div className="saya-spj-actions">
              <button
                type="button"
                className="saya-spj-btn saya-spj-btn--word"
                onClick={() => bukaAplikasi("akun", "laporan")}
              >
                Unduh Word (.docx)
              </button>
              <button
                type="button"
                className="saya-spj-btn saya-spj-btn--pdf"
                onClick={() => bukaAplikasi("akun", "laporan")}
              >
                Unduh / Cetak PDF
              </button>
            </div>
          </section>

          {/* Kartu Status Sinkron Google Drive APK + PWA */}
          <button
            type="button"
            className="saya-sync-card"
            onClick={() => bukaAplikasi("drive")}
          >
            <div className="saya-sync-head">
              <strong className="saya-sync-title">SINKRON GOOGLE DRIVE</strong>
              <span className={`saya-sync-pill${googleUser ? " is-aktif" : ""}`}>
                {googleUser ? "APK + PWA AKTIF" : "SIAP APK + PWA"}
              </span>
            </div>
            <p className="saya-sync-desc">
              {googleUser
                ? `Terhubung sebagai ${googleUser.email || googleUser.displayName}. Login & sinkronisasi berjalan di APK Android (deep-link) maupun PWA.`
                : "Login Google berjalan di APK Android lewat Chrome sistem + deep-link eksklusif maupun PWA. Ketuk untuk menghubungkan."}
            </p>
          </button>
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
              {aplikasiAktif.id === "akun" && subTabAkun === "laporan"
                ? teks("menu_dokumen_spj", pref.bahasa)
                : aplikasiAktif.nama}
            </h2>
          </div>

          {aplikasiAktif.id === "akun" ? (
            <>
              {/* Sub-tab gabungan Menu Akun: Akun & Profil | Laporan Kegiatan */}
              <div className="akun-subtabs no-print" role="tablist" aria-label="Menu Akun dan Laporan Kegiatan">
                <button
                  type="button"
                  role="tab"
                  className={`akun-subtab${subTabAkun === "akun" ? " is-active" : ""}`}
                  aria-selected={subTabAkun === "akun"}
                  data-subtab="akun"
                  onClick={() => {
                    mainkanUmpanBalik("ketuk");
                    setSubTabAkun("akun");
                  }}
                >
                  <UserRound size={15} strokeWidth={2.5} aria-hidden="true" />
                  <span>Akun &amp; Profil</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`akun-subtab${subTabAkun === "laporan" ? " is-active" : ""}`}
                  aria-selected={subTabAkun === "laporan"}
                  data-subtab="laporan"
                  onClick={() => {
                    mainkanUmpanBalik("ketuk");
                    setSubTabAkun("laporan");
                  }}
                >
                  <FileText size={15} strokeWidth={2.5} aria-hidden="true" />
                  <span>{teks("menu_dokumen_spj", pref.bahasa)}</span>
                </button>
              </div>

              {subTabAkun === "laporan" ? (
                <>
                  {/* Profil Pelapor (identitas penyusun laporan); tidak ikut dicetak. */}
                  <details
                    className="folder saya-panel profil-lipat no-print"
                    id="panel-profil"
                    open={profilTerbuka}
                    onToggle={(e) => setProfilTerbuka((e.currentTarget as HTMLDetailsElement).open)}
                  >
                    <summary className="profil-lipat__ringkas">
                      <span className="profil-lipat__ikon" aria-hidden="true">
                        <IdCard size={18} strokeWidth={2.4} />
                      </span>
                      <span className="profil-lipat__teks">
                        <strong>Profil Pelapor</strong>
                        <span>
                          {profilPelapor?.nama
                            ? [profilPelapor.nama, profilPelapor.jabatan, profilPelapor.lembaga].filter(Boolean).join(" · ")
                            : "Belum diisi. Isi supaya nama Anda tercantum di Laporan Kegiatan."}
                        </span>
                      </span>
                    </summary>
                    <div className="folder-body">{isiProfil}</div>
                  </details>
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
                </>
              ) : (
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
                    >
                      {isiProfil}
                    </AkunView>
                  </div>
                </div>
              )}
            </>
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
