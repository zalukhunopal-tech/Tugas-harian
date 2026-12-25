import { ArrowLeft, BarChart3 } from "lucide-react";
import React, { useState, useEffect, useCallback } from "react";
import { User } from "firebase/auth";
import {
  Transaksi,
  AsetItem,
  DataHarga,
  KarakterId,
  TemaId,
  ViewTab,
  TransaksiBerulang,
  NamaDana,
  PengaturanKeuangan,
  ItemHutangPiutang,
  ItemPenyusutan,
  TargetTabunganItem,
  AppLockConfig,
  ProfilPelapor,
  DataKegiatan,
} from "./types";
import {
  BUDGET_KEY,
  TEMA_KEY,
  KARAKTER_KEY,
  hariIni,
  formatRupiah,
} from "./lib/constants";
import {
  muatTransaksi,
  simpanTransaksi,
  muatAset,
  simpanAset,
  muatHarga,
  simpanHarga,
  muatTransaksiBerulang,
  simpanTransaksiBerulang,
  tambahItemTerhapus,
  bacaStorage,
  tulisStorage,
  bacaJsonStorage,
  simpanIndeksTimesheet,
  tambahIdTerhapus,
  muatPengaturan,
  simpanPengaturan,
  muatUtangPiutang,
  simpanUtangPiutang,
  muatTargetTabungan,
  simpanTargetTabungan,
  muatAppLock,
  simpanAppLock,
  muatProfilPelapor,
  simpanProfilPelapor,
  muatDaftarKegiatan,
  simpanDaftarKegiatan,
  muatLaporanKegiatanFile,
  muatFotoProfil,
  simpanFotoProfil,
  muatIdTerhapus,
  muatItemTerhapus,
} from "./lib/storage";
import { adalahPemasukanPerdiemOtomatis, cariPasanganPerdiem } from "./lib/perdiemOtomatis";
import { apakahJatuhTempo, buatTransaksiDariBerulang, formatTanggalIso, tanggalJadwalSaatIni } from "./lib/transaksiBerulang";
import { useGesekMenu } from "./lib/useGesekMenu";
import {
  koinDipakai,
  ambilHargaPasarLengkap,
  hargaBasi,
} from "./lib/aset";
import {
  muatPreferensiAplikasi,
  perbaruiPreferensiAplikasi,
  terapkanPreferensiKeDokumen,
  type PreferensiAplikasi,
} from "./lib/preferensiAplikasi";
import { rayakan } from "./lib/perayaan";
import { Perayaan } from "./components/Perayaan";
import { PengintipCuan } from "./components/PengintipCuan";
import { mainkanUmpanBalik } from "./lib/umpanBalik";
import {
  initAuth,
  googleSignIn,
  logoutGoogle,
  getAccessToken,
  perbaruiTokenDrive,
  cekStatusSesiGoogle,
  ambilDaftarAkun,
  ambilAkunAktif,
  beralihAkunGoogle,
  hapusAkunDariDaftar,
  AkunGoogleTersimpan,
} from "./lib/googleAuth";
import { Simbol } from "./components/Simbol";
import {
  cariFolderKeuangan,
  ambilIsiFolderKeuangan,
  pastikanFolderKeuangan,
  kirimSemuaKeDrive,
  tarikSemuaDariDrive,
  gabungPengaturan,
  gabungTransaksi,
  sedangBersama,
  sidikTarikTerakhir,
  simpanAsetKeDrive,
  dapatkanFolderBuktiTarget,
  unggahBuktiKeDrive,
  KeuanganDriveContents,
  dapatkanFolderLaporanKegiatan,
  simpanDocxLaporanKeDrive,
  sudahTarikLengkap,
  resetStatusTarik,
  daftarkanTokenRefresher,
  resetIsiDrive,
  GalatBelumTarik,
} from "./lib/gdriveSync";
import { simpanResetTerlihat } from "./lib/resetDrive";
import { buatDokumenLaporanKegiatanDocx } from "./lib/docxGenerator";
import { batchKegiatan, cariCatatanMencurigakan, cariTransaksiNyasarTimesheet } from "./lib/timesheet";
import { KartuCatatanMencurigakan } from "./components/KartuCatatanMencurigakan";
import { DataGandaModal, KartuDataGanda } from "./components/DataGandaModal";
import { cariDataGanda } from "./lib/dataGanda";
import { bersihkanDataPerangkat } from "./lib/bersihkanPerangkat";
import { periksaKeberadaanFolder, resetSetupDrive, ringkasSetup, siapkanFolderKeuangan } from "./lib/setupDrive";
import { PemberitahuanPembaruan } from "./components/PemberitahuanPembaruan";
import { kumpulkanKeteranganTimesheet, siapkanTimesheetKegiatan, tarikTimesheetSemuaKegiatan } from "./lib/timesheetDrive";
import { kegiatanDariKaitan, satukanKegiatanKembar } from "./lib/kegiatanSama";
import {
  simpanBuktiOffline,
  ambilSemuaBuktiOffline,
  hapusBuktiOffline,
  formatNamaFileBukti,
  konversiDataUrlKeBlob,
} from "./lib/buktiStorage";
import { Topbar } from "./components/Topbar";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { RiwayatView } from "./components/RiwayatView";
import { AsetView } from "./components/AsetView";
import { TambahView } from "./components/TambahView";
import { GrafikView } from "./components/GrafikView";
import { PengaturanView } from "./components/PengaturanView";
import { SayaView } from "./components/SayaView";
import { DialogDepresiasi, ModeDialogDepresiasi } from "./components/DialogDepresiasi";
import { KUNCI_LENCANA_DILIHAT, useLencanaBaru } from "./lib/lencanaDilihat";
import { susunSaranKeuangan } from "./lib/saranKeuangan";
import { DialogSaranKeuangan } from "./components/DialogSaranKeuangan";
import { isTransaksiUntukTarget } from "./components/TargetTabunganView";
import {
  NavigasiKeuangan,
  PERISTIWA_KEMBALI_ANDROID,
  apakahPwaLayarPenuh,
  diAplikasiApk,
  jalankanPenutupTeratas,
  tambahRiwayatMenu,
  usePenutupKembali,
} from "./lib/tombolKembali";
import { sudahTerbukaDiPerangkat, tandaiTerbukaDiPerangkat, lupakanTerbukaDiPerangkat } from "./lib/appLock";
import { itemPerluPeringatan } from "./lib/penyusutan";
import { nilaiTawaranDepresiasi } from "./lib/tawaranDepresiasi";
import { TransaksiBerulangModal } from "./components/TransaksiBerulangModal";
import { AppLockModal } from "./components/AppLockModal";
import { LayarMasukTitikTapak } from "./components/LayarMasukTitikTapak";
import { perbaruiSemuaSalinan } from "./lib/berbagiSalinanDrive";
import { denganDataSendiri, hapusTautanBersama, pilihUntukDigabung, simpanTautanBersama, tautanBersamaAktif } from "./lib/dataBersama";
import { sidikFolder, type UndanganBersama } from "./lib/dataBersamaDrive";
import type { SalinanBerbagi } from "./lib/berbagiSalinan";
import { buatSumberSaran } from "./lib/saranIsian";
import { PenyediaSaran } from "./components/IsianSaran";
import { adaDanaTersensor, ringkasDanaDibagikan } from "./lib/berbagiSalinan";
import { jadwalkanPengingatRutin, pengeluaranRutinBelumDicatat } from "./lib/pengingatRutin";
import { LABEL_DANA } from "./lib/berbagi";
import { AkunTitikTapak, bacaAkunTitikTapak, keluarAkunTitikTapak, masukTitikTapakAktif } from "./lib/akunTitikTapak";
import { hapusTotp } from "./lib/totp";
import { gabungDaftarItem, idYangHilang } from "./lib/sinkronItem";
import { IndikatorTarikSegarkan, jalankanPenyegarTerdaftar, useTarikSegarkan } from "./lib/tarikSegarkan";

/** Kegiatan yang selesai sebelum tanggal ini dianggap lama: file timesheet-nya tidak dibuat otomatis. */
const KUNCI_JEJAK_TIMESHEET = "keuangan-jejak-timesheet";
const KUNCI_MENCURIGAKAN_DIABAIKAN = "keuangan-mencurigakan-diabaikan";
const KUNCI_GANDA_DIABAIKAN = "keuangan-ganda-diabaikan";

const tanggalBatasKegiatanLama = () => new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);

export default function App() {
  const [transaksi, setTransaksi] = useState<Transaksi[]>(() => muatTransaksi());
  const [aset, setAset] = useState<AsetItem[]>(() => muatAset());
  const [harga, setHarga] = useState<DataHarga>(() => muatHarga());
  // Akun Titik Tapak yang sudah masuk di perangkat ini (null = belum masuk). Layar masuk hanya dipaksakan bila
  // alamat server Titik Tapak sudah diatur di build.
  const [akunTitikTapak, setAkunTitikTapak] = useState<AkunTitikTapak | null>(() => bacaAkunTitikTapak());
  // Tampilan aplikasi milik anggota keluarga yang terhubung (baca saja). Data mereka hanya di memori, tidak disimpan.
  const [lihatKeluarga, setLihatKeluarga] = useState<{ salinan: SalinanBerbagi; transaksi: Transaksi[] } | null>(null);
  const lihatKeluargaRef = React.useRef(lihatKeluarga);
  lihatKeluargaRef.current = lihatKeluarga;
  const [pengaturan, setPengaturan] = useState<PengaturanKeuangan>(() => muatPengaturan());
  const [daftarUtangPiutang, setDaftarUtangPiutang] = useState<ItemHutangPiutang[]>(() => muatUtangPiutang());
  const [daftarTargetTabungan, setDaftarTargetTabungan] = useState<TargetTabunganItem[]>(() => muatTargetTabungan());
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig>(() => muatAppLock());
  // PIN cukup sekali per perangkat: kunci hanya tampil bila belum pernah dibuka di perangkat ini (atau sesudah keluar akun).
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    const c = muatAppLock();
    return Boolean(c?.enabled) && !sudahTerbukaDiPerangkat();
  });
  const [targetTabunganAwalId, setTargetTabunganAwalId] = useState<string>("");
  const [profilPelapor, setProfilPelapor] = useState<ProfilPelapor>(() => muatProfilPelapor());
  const [daftarKegiatan, setDaftarKegiatan] = useState<DataKegiatan[]>(() => muatDaftarKegiatan());

  const [anggaran, setAnggaran] = useState<number>(() => {
    const p = muatPengaturan();
    if (typeof p.anggaranHarian === "number" && p.anggaranHarian > 0) {
      return p.anggaranHarian;
    }
    return Number(bacaStorage(BUDGET_KEY, "0")) || 0;
  });

  const [daftarBerulang, setDaftarBerulang] = useState<TransaksiBerulang[]>(() =>
    muatTransaksiBerulang()
  );
  const [modalBerulangBuka, setModalBerulangBuka] = useState(false);
  // Tahap 20: jadwal yang sedang diubah di jendela; kosong = tambah jadwal baru.
  const [berulangDiubah, setBerulangDiubah] = useState<TransaksiBerulang | null>(null);
  // Jadwal rutin yang transaksinya untuk periode ini belum ada: hanya inilah yang diingatkan di Riwayat.
  const rutinBelumDicatat = daftarBerulang.filter((d) => apakahJatuhTempo(d, transaksi));
  // Tahap 17: pengeluaran rutin yang jatuh tempo tapi belum dicatat jadi angka di ubin Rutin dan tab Saya.
  const jumlahPengeluaranRutinBelumDicatat = pengeluaranRutinBelumDicatat(rutinBelumDicatat).length;
  // Tahap 17: ketuk notifikasi pengingat saat aplikasi sudah terbuka -> pindah ke Riwayat (banner Catat sekarang).
  useEffect(() => {
    const keRiwayat = () => {
      setLihatKeluarga(null);
      setCurrentView("riwayat");
      setLastActiveTab("riwayat");
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("bukaRiwayatDariPengingat", keRiwayat);
    return () => window.removeEventListener("bukaRiwayatDariPengingat", keRiwayat);
  }, []);
  // Tahap 17: pasang ulang pengingat di bilah notifikasi HP (APK) setiap kali jadwal atau transaksi berubah.
  useEffect(() => {
    const t = window.setTimeout(() => void jadwalkanPengingatRutin(daftarBerulang, transaksi), 1500);
    return () => window.clearTimeout(t);
  }, [daftarBerulang, transaksi]);
  const kunciPerhatianDepresiasi = itemPerluPeringatan(pengaturan.penyusutan ?? [], hariIni()).map(({ item }) => item.id);

  const [tema, setTema] = useState<TemaId>("neobrutalism");
  const [karakter, setKarakter] = useState<KarakterId>(
    () => (bacaStorage(KARAKTER_KEY, "gojo") as KarakterId) || "gojo"
  );
  const [preferensi, setPreferensi] = useState<PreferensiAplikasi>(() => muatPreferensiAplikasi());
  const preferensiRef = React.useRef<PreferensiAplikasi>(preferensi);
  preferensiRef.current = preferensi;

  const handleUbahPreferensi = useCallback((sebagian: Partial<PreferensiAplikasi>) => {
    const baru = perbaruiPreferensiAplikasi(sebagian);
    preferensiRef.current = baru;
    setPreferensi(baru);
  }, []);

  const [currentView, setCurrentView] = useState<ViewTab>("riwayat");
  // Lencana tab Saya hilang setelah tab Saya dibuka; muncul lagi bila ada barang baru yang perlu perhatian.
  const jumlahPerhatianDepresiasi = useLencanaBaru("saya-depresiasi", kunciPerhatianDepresiasi, currentView === "saya");
  // Menambah transaksi selalu untuk data sendiri: menekan + keluar dari tampilan keluarga.
  useEffect(() => {
    if (lihatKeluarga && currentView === "tambah") setLihatKeluarga(null);
    // Tahap 14: mode data yang dibagikan hanya menampilkan Riwayat.
    else if (lihatKeluarga && currentView !== "riwayat") setCurrentView("riwayat");
  }, [lihatKeluarga, currentView]);
  // Arah geser terakhir (bila pindah menu dengan menggeser jari), untuk animasi masuk halaman.
  const [arahGeser, setArahGeser] = useState<"kiri" | "kanan" | null>(null);
  const [lastActiveTab, setLastActiveTab] = useState<ViewTab>("riwayat");

  useEffect(() => {
    if (currentView !== "tambah") {
      setLastActiveTab(currentView);
    }
  }, [currentView]);
  const [bulanTerpilih, setBulanTerpilih] = useState<string>(() => hariIni().slice(0, 7));
  const [editTransaksi, setEditTransaksi] = useState<Transaksi | null>(null);
  // Tawaran "hitung depresiasi?" setelah pembelian barang tahan lama dicatat, dan permintaan membuka layar Depresiasi Aset di tab Saya.
  const [dialogDepresiasi, setDialogDepresiasi] = useState<ModeDialogDepresiasi | null>(null);
  const [bukaDepresiasiSaya, setBukaDepresiasiSaya] = useState(false);
  const [bukaAkunSaya, setBukaAkunSaya] = useState(false);
  const [fotoProfil, setFotoProfil] = useState<string | null>(() => muatFotoProfil() || muatPengaturan().fotoProfil || null);
  const fotoProfilRef = React.useRef<string | null>(fotoProfil);
  fotoProfilRef.current = fotoProfil;
  // True bila transaksi yang diubah dialihkan dari pemasukan pribadi otomatis ke perdiem Dana Kegiatan-nya.
  const [editDialihkanDariPerdiem, setEditDialihkanDariPerdiem] = useState(false);

  // Google Drive Direct Sync States
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const googleUserRef = React.useRef<User | null>(null);
  googleUserRef.current = googleUser;
  const [googleAccessToken, setGoogleAccessToken] = useState<string>("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [daftarAkunGoogle, setDaftarAkunGoogle] = useState<AkunGoogleTersimpan[]>(() => ambilDaftarAkun());
  const [driveContents, setDriveContents] = useState<KeuanganDriveContents | null>(null);
  const [memuatDrive, setMemuatDrive] = useState(false);

  const [syncPesan, setSyncPesan] = useState<string>("");
  const [syncStatus, setSyncStatus] = useState<{
    pesan: string;
    status: "kerja" | "sukses" | "gagal" | "idle" | "tunggu";
  }>({ pesan: "", status: "idle" });

  const [memuatHarga, setMemuatHarga] = useState(false);
  const [modalPilihanTambahBuka, setModalPilihanTambahBuka] = useState(false);
  const [initialScanMode, setInitialScanMode] = useState<"kamera" | "galeri" | "latihan" | null>(null);
  const [initialScanFile, setInitialScanFile] = useState<File | null>(null);

  // Sediakan helper global untuk membuka latihan OCR tanpa harus menampilkan tombolnya di UI
  useEffect(() => {
    (window as any).bukaLatihanOcr = () => {
      setInitialScanMode("latihan");
      setEditTransaksi(null);
      setCurrentView("tambah");
    };
    if (window.location.search.includes("latihan=1")) {
      (window as any).bukaLatihanOcr();
    }
  }, []);
  useGesekMenu(currentView !== "tambah" && !modalPilihanTambahBuka && !lihatKeluarga, (arah) => {
    const urutan: ViewTab[] = ["riwayat", "aset", "pengaturan", "saya"];
    const tujuan = urutan[urutan.indexOf(currentView) + arah];
    if (!tujuan || (isAppLocked && appLockConfig.enabled)) return;
    setArahGeser(arah === 1 ? "kiri" : "kanan");
    setCurrentView(tujuan);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  });

  // Arah geser hanya dibutuhkan selama animasi masuk halaman; setelah itu dihapus agar tidak terulang di halaman lain.
  useEffect(() => {
    if (!arahGeser) return;
    const jeda = window.setTimeout(() => setArahGeser(null), 450);
    return () => window.clearTimeout(jeda);
  }, [arahGeser, currentView]);

  // Terapkan tema solid Neo-Brutalism, mode Siang/Malam/Sistem, bahasa, font & ukuran teks ke dokumen
  useEffect(() => {
    terapkanPreferensiKeDokumen(preferensi);
    tulisStorage(TEMA_KEY, "neobrutalism");
    if (preferensi.modeTampilan !== "sistem" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => terapkanPreferensiKeDokumen(preferensiRef.current);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [preferensi]);

  useEffect(() => {
    document.documentElement.dataset.karakter = karakter;
    tulisStorage(KARAKTER_KEY, karakter);
  }, [karakter]);

  useEffect(() => {
    document.body.dataset.view = currentView;
  }, [currentView]);

  // Tidak ada lagi kunci otomatis setelah 1 menit di latar belakang: PIN cukup sekali per perangkat (Des 2026).

  // Persist transactions and assets
  // Ref ikut diperbarui seketika (bukan menunggu render berikutnya), supaya langkah kirim yang menyusul tarik data
  // dalam satu rangkaian sinkronisasi selalu memakai hasil gabungan terbaru.
  const perbaruiTransaksi = useCallback((baru: Transaksi[]) => {
    transaksiRef.current = baru;
    setTransaksi(baru);
    simpanTransaksi(baru);
  }, []);

  const perbaruiAset = useCallback((baru: AsetItem[]) => {
    // Yang dipakai adalah versi berwaktu ubah, supaya ubahan di sini tidak kalah oleh versi lama saat menarik dari Drive.
    const berwaktu = simpanAset(baru);
    asetRef.current = berwaktu;
    setAset(berwaktu);
  }, []);

  const perbaruiHargaState = useCallback((baru: DataHarga) => {
    setHarga(baru);
    simpanHarga(baru);
  }, []);

  // Update market prices (multi-source: CoinGecko → jsDelivr Currency CDN → Coinbase)
  const hargaTerkiniRef = React.useRef(harga);
  hargaTerkiniRef.current = harga;
  const ambilHargaBerjalanRef = React.useRef<Promise<void> | null>(null);
  const [galatHarga, setGalatHarga] = useState<string | null>(null);

  const perbaruiHargaPasar = useCallback(async (paksa: boolean = true) => {
    if (ambilHargaBerjalanRef.current) return ambilHargaBerjalanRef.current;
    const intervalMenit = preferensiRef.current.intervalHargaMenit;
    if (!paksa && (intervalMenit === 0 || !hargaBasi(hargaTerkiniRef.current, Date.now(), intervalMenit))) return;
    const kerja = (async () => {
      setMemuatHarga(true);
      try {
        const koinList = koinDipakai(asetRef.current);
        const dataPasar = await ambilHargaPasarLengkap(koinList);
        const lama = hargaTerkiniRef.current;
        const sebelumnya = {
          emasJual: lama.emas?.jual,
          emasBuyback: lama.emas?.buyback,
          crypto: Object.fromEntries(
            Object.entries(lama.crypto || {}).map(([k, v]) => [k, v.idr])
          ),
          waktu: lama.waktu || new Date().toISOString(),
        };
        const hargaBaru: DataHarga = {
          ...lama,
          crypto: {
            ...(lama.crypto || {}),
            ...dataPasar.crypto,
          },
          emas: dataPasar.emas || lama.emas,
          sumberPasar: dataPasar.sumberPasar || lama.sumberPasar,
          sebelumnya: lama.waktu ? sebelumnya : lama.sebelumnya,
          waktu: new Date().toISOString(),
        };
        hargaTerkiniRef.current = hargaBaru;
        perbaruiHargaState(hargaBaru);
        setGalatHarga(null);
      } catch (e: any) {
        console.warn("Gagal memperbarui harga pasar:", e?.message);
        setGalatHarga(
          /429/.test(String(e?.message))
            ? "Penyedia harga sedang membatasi permintaan. Coba lagi beberapa menit lagi atau gunakan Harga Manual."
            : "Harga pasar belum bisa dimuat. Periksa koneksi internet lalu coba lagi atau atur Harga Manual."
        );
      } finally {
        setMemuatHarga(false);
        ambilHargaBerjalanRef.current = null;
      }
    })();
    ambilHargaBerjalanRef.current = kerja;
    return kerja;
  }, [perbaruiHargaState]);

  // Otomatis update harga pasar saat aplikasi dibuka jika data belum ada atau basi
  useEffect(() => {
    void perbaruiHargaPasar(false);
  }, []);

  // Saat tab Aset dibuka: perbarui sesuai interval pengaturan (15m / 30m / 1j) kecuali mode manual (0)
  useEffect(() => {
    if (currentView !== "aset") return;
    const intervalMenit = preferensi.intervalHargaMenit;
    if (intervalMenit === 0) return;
    void perbaruiHargaPasar(false);
    const interval = setInterval(() => {
      void perbaruiHargaPasar(true);
    }, intervalMenit * 60 * 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void perbaruiHargaPasar(false);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [currentView, preferensi.intervalHargaMenit, perbaruiHargaPasar]);

  // ===== Google Drive Direct Synchronization & Auto-Sync =====

  const transaksiRef = React.useRef(transaksi);
  transaksiRef.current = transaksi;
  const asetRef = React.useRef(aset);
  asetRef.current = aset;
  const hargaRef = React.useRef(harga);
  hargaRef.current = harga;
  const pengaturanRef = React.useRef(pengaturan);
  pengaturanRef.current = pengaturan;
  const profilPelaporRef = React.useRef(profilPelapor);
  profilPelaporRef.current = profilPelapor;
  const daftarKegiatanRef = React.useRef(daftarKegiatan);
  daftarKegiatanRef.current = daftarKegiatan;

  const autoSyncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSyncDocxTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDocxKegiatanIdsRef = React.useRef<Set<string>>(new Set());
  // Keterangan hari di semua file timesheet (diambil saat tarik dari Drive), untuk mengenali transaksi nyasar dari file itu.
  const [jejakTimesheet, setJejakTimesheet] = useState<string[]>(() => {
    const data = bacaJsonStorage<string[]>(KUNCI_JEJAK_TIMESHEET, []);
    return Array.isArray(data) ? data.filter((x) => typeof x === "string") : [];
  });
  // Catatan mencurigakan yang sudah dipilih "Biarkan" oleh pengguna tidak ditanyakan lagi.
  const [mencurigakanDiabaikan, setMencurigakanDiabaikan] = useState<string[]>(() => {
    const data = bacaJsonStorage<string[]>(KUNCI_MENCURIGAKAN_DIABAIKAN, []);
    return Array.isArray(data) ? data : [];
  });
  // Kelompok catatan kembar yang dipilih "Biarkan": dikenali dari ID anggotanya, jadi kembaran baru tetap ditanyakan.
  const [gandaDiabaikan, setGandaDiabaikan] = useState<string[]>(() => {
    const data = bacaJsonStorage<string[]>(KUNCI_GANDA_DIABAIKAN, []);
    return Array.isArray(data) ? data : [];
  });
  const [modalGandaBuka, setModalGandaBuka] = useState(false);
  const autoTimesheetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTimesheetIdsRef = React.useRef<Set<string>>(new Set());
  // Kegiatan yang sudah dicoba disiapkan file timesheet-nya pada sesi ini, supaya perubahan kecil tidak mengulang.
  const percobaanTimesheetRef = React.useRef<Set<string>>(new Set());
  const syncPendingRef = React.useRef<boolean>(false);
  const initialPullDoneRef = React.useRef<boolean>(false);
  // Naik setiap kali akun aktif berubah / keluar; seluruh tugas async Drive yang berjalan memeriksa nomor ini
  // supaya permintaan tertunda milik akun sebelumnya tidak pernah menimpa state atau Drive akun baru.
  const sesiAkunVersionRef = React.useRef<number>(0);
  const segarTimesheetBerjalanRef = React.useRef(false);
  const segarTimesheetTerakhirRef = React.useRef(Date.now());
  // Diisi setelah handleTarikDariDrive dan jadwalkanAutoSync didefinisikan (keduanya dibuat sesudah jalankanAutoKirimKeDrive).
  const tarikDuluRef = React.useRef<((auto?: boolean, diam?: boolean) => Promise<void>) | null>(null);
  // Kiriman susulan data bersama yang berturut-turut; dibatasi supaya dua perangkat tidak saling memicu tanpa henti.
  const kirimSusulanRef = React.useRef(0);
  const jadwalkanAutoSyncRef = React.useRef<(() => void) | null>(null);

  const batalkanSemuaTimerSync = useCallback(() => {
    sesiAkunVersionRef.current += 1;
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    if (autoSyncDocxTimerRef.current) {
      clearTimeout(autoSyncDocxTimerRef.current);
      autoSyncDocxTimerRef.current = null;
    }
    if (autoTimesheetTimerRef.current) {
      clearTimeout(autoTimesheetTimerRef.current);
      autoTimesheetTimerRef.current = null;
    }
    pendingDocxKegiatanIdsRef.current.clear();
    pendingTimesheetIdsRef.current.clear();
    percobaanTimesheetRef.current.clear();
    syncPendingRef.current = false;
    segarTimesheetBerjalanRef.current = false;
    segarTimesheetTerakhirRef.current = 0;
    resetStatusTarik();
    resetSetupDrive();
  }, []);

  // Mengembalikan true bila folder Keuangan baru saja dibuat (isinya masih kosong, jadi tidak ada yang perlu ditarik).
  const periksaDriveOtomatis = useCallback(async (token: string): Promise<boolean> => {
    const sesiVersi = sesiAkunVersionRef.current;
    setMemuatDrive(true);
    try {
      let folder = await cariFolderKeuangan(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      if (!folder) {
        // Belum ada folder (mis. aplikasi baru dipasang): siapkan otomatis, tetapi hanya bila pencarian benar-benar
        // berhasil dan folder memang tidak ada, supaya gangguan sesaat tidak membuat folder Keuangan kedua.
        const ada = await periksaKeberadaanFolder(token);
        if (sesiVersi !== sesiAkunVersionRef.current) return false;
        if (ada.status === "tidak-ada") {
          const hasil = await siapkanFolderKeuangan(token);
          if (sesiVersi !== sesiAkunVersionRef.current) return false;
          setDriveContents(hasil.contents);
          setSyncPesan(ringkasSetup(hasil));
          setSyncStatus({ pesan: "Folder Keuangan disiapkan otomatis di Google Drive", status: "sukses" });
          setTimeout(() => setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev)), 6000);
          return true;
        }
        setSyncPesan(
          ada.status === "galat"
            ? `Folder 'Keuangan' belum bisa diperiksa: ${ada.pesan}. Coba lagi sebentar lagi.`
            : "Folder 'Keuangan' belum ditemukan di Google Drive Anda."
        );
        setDriveContents(null);
        return false;
      }
      const contents = await ambilIsiFolderKeuangan(token, folder.id);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      setDriveContents(contents);
      setSyncPesan(
        `Folder 'Keuangan' ditemukan di Google Drive (${contents.allFiles.length} file).`
      );
    } catch (err: any) {
      if (sesiVersi === sesiAkunVersionRef.current) {
        setSyncPesan(`Gagal memeriksa Google Drive: ${err.message}`);
      }
    } finally {
      if (sesiVersi === sesiAkunVersionRef.current) {
        setMemuatDrive(false);
      }
    }
    return false;
  }, []);

  const jalankanAutoKirimKeDrive = useCallback(async () => {
    const sesiVersi = sesiAkunVersionRef.current;
    let token = await getAccessToken();
    if (sesiVersi !== sesiAkunVersionRef.current) return;
    if (!token) {
      syncPendingRef.current = false;
      return;
    }
    const statusSesi = cekStatusSesiGoogle();
    if (!statusSesi.aktif) {
      syncPendingRef.current = false;
      return;
    }

    if (!navigator.onLine) {
      syncPendingRef.current = true;
      setSyncStatus({ pesan: "Belum tersinkron", status: "tunggu" });
      return;
    }

    // Pasang ulang atau sesi baru: data lokal bisa kosong atau belum lengkap. Tarik dulu; kirim baru dijadwalkan setelah itu
    // (supaya state hasil tarik sudah terpasang), jadi isi Drive tidak pernah tertimpa data lokal yang belum lengkap.
    if (!sudahTarikLengkap()) {
      setSyncStatus({ pesan: "Menarik data dari Drive dulu…", status: "kerja" });
      await tarikDuluRef.current?.(true);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      if (sudahTarikLengkap()) {
        jadwalkanAutoSyncRef.current?.();
      } else {
        syncPendingRef.current = true;
        setSyncStatus({ pesan: "Belum tersinkron", status: "gagal" });
      }
      return;
    }

    setSyncStatus({ pesan: "Menyinkronkan ke Drive…", status: "kerja" });
    try {
      await kirimSemuaKeDrive(
        token,
        transaksiRef.current,
        asetRef.current,
        pengaturanRef.current,
        muatLaporanKegiatanFile()
      );
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      syncPendingRef.current = false;
      setSyncStatus({ pesan: "Data tersinkron ke Google Drive", status: "sukses" });
      // Salinan bersensor untuk keluarga yang terhubung ikut diperbarui (diam-diam; gagal tidak mengganggu sinkron).
      void (async () => {
        try {
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          // Data bersama milik akun lain bukan data saya, jadi tidak disalin ke orang yang terhubung dengan saya.
          if (tautanBersamaAktif()) return;
          const folder = await cariFolderKeuangan(token!);
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          const u = googleUserRef.current;
          if (!folder || !u?.email) return;
          await perbaruiSemuaSalinan(token!, folder.id, transaksiRef.current, {
            nama: u.displayName || u.email.split("@")[0],
            email: u.email,
          });
        } catch (e) {
          console.warn("Salinan keluarga belum diperbarui:", e);
        }
      })();
      setTimeout(() => {
        setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev));
      }, 3500);
    } catch (err: any) {
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      console.warn("Auto-sync ke Drive gagal:", err);
      syncPendingRef.current = true;
      // Tahap 26: Drive direset dari perangkat lain; jadwalkan lagi supaya tarik berjalan dulu, baru kirim.
      if (err instanceof GalatBelumTarik) {
        setSyncStatus({ pesan: "Menarik data dari Drive dulu…", status: "kerja" });
        jadwalkanAutoSyncRef.current?.();
        return;
      }
      const is401 = String(err?.message || "").includes("401");
      setSyncStatus({
        pesan: is401 ? "Akses Drive kedaluwarsa — Ketuk untuk perbarui" : "Belum tersinkron",
        status: "gagal",
      });
    }
  }, []);

  const jadwalkanAutoSync = useCallback(() => {
    syncPendingRef.current = true;
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
    }

    if (!navigator.onLine) {
      setSyncStatus({ pesan: "Belum tersinkron", status: "tunggu" });
      return;
    }

    // Kirim ke Drive sekitar 5 detik kemudian tanpa dialog konfirmasi
    autoSyncTimerRef.current = setTimeout(() => {
      void jalankanAutoKirimKeDrive();
    }, 5000);
  }, [jalankanAutoKirimKeDrive]);
  jadwalkanAutoSyncRef.current = jadwalkanAutoSync;

  // Otomatis buat dan perbarui dokumen Word SPJ di Drive: Keuangan / Laporan Kegiatan / "Laporan Keuangan – <nama kegiatan>.docx" (jeda ±10 detik)
  const jalankanAutoSyncDocxKegiatan = useCallback(async () => {
    const sesiVersi = sesiAkunVersionRef.current;
    let token = await getAccessToken();
    if (sesiVersi !== sesiAkunVersionRef.current) return;
    if (!token) return;
    const statusSesi = cekStatusSesiGoogle();
    if (!statusSesi.aktif || !navigator.onLine) return;

    const targetIds = Array.from(pendingDocxKegiatanIdsRef.current);
    pendingDocxKegiatanIdsRef.current.clear();
    if (targetIds.length === 0) return;

    try {
      let folderKeuangan = await cariFolderKeuangan(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      if (!folderKeuangan) {
        folderKeuangan = (await pastikanFolderKeuangan(token)).folder;
      }
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      const folderLaporan = await dapatkanFolderLaporanKegiatan(token, folderKeuangan.id);
      if (sesiVersi !== sesiAkunVersionRef.current) return;

      for (const kgId of targetIds) {
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        const kg = daftarKegiatanRef.current.find((k) => k.id === kgId);
        if (!kg) continue;

        try {
          const blob = await buatDokumenLaporanKegiatanDocx({
            transaksi: transaksiRef.current,
            kegiatan: kg,
            daftarKegiatan: daftarKegiatanRef.current,
            profilPelapor: profilPelaporRef.current,
            urutanTransaksiIds: kg.urutanTransaksi,
            sertakanDaftarPeriksa: kg.sertakanDaftarPeriksa !== false,
            googleToken: token,
          });
          if (sesiVersi !== sesiAkunVersionRef.current) return;

          const namaFileDrive = `Laporan Keuangan – ${kg.nama}.docx`;
          const res = await simpanDocxLaporanKeDrive(
            token,
            folderLaporan.id,
            namaFileDrive,
            blob,
            kg.docxDriveId
          );
          if (sesiVersi !== sesiAkunVersionRef.current) return;

          if (res.id && res.id !== kg.docxDriveId) {
            setDaftarKegiatan((prev) => {
              const updated = prev.map((item) =>
                item.id === kg.id ? { ...item, docxDriveId: res.id } : item
              );
              simpanDaftarKegiatan(updated);
              return updated;
            });
          }
        } catch (errKg: any) {
          console.warn(`Gagal auto-sync docx kegiatan ${kg.nama}:`, errKg);
        }
      }
    } catch (err: any) {
      console.warn("Gagal sinkron docx laporan kegiatan ke Drive:", err);
    }
  }, []);

  const jadwalkanAutoSyncDocx = useCallback(
    (kegiatanIds: string[]) => {
      kegiatanIds.forEach((id) => pendingDocxKegiatanIdsRef.current.add(id));
      if (autoSyncDocxTimerRef.current) {
        clearTimeout(autoSyncDocxTimerRef.current);
      }
      if (!navigator.onLine) return;

      // Jeda ±10 detik sesuai instruksi
      autoSyncDocxTimerRef.current = setTimeout(() => {
        void jalankanAutoSyncDocxKegiatan();
      }, 10000);
    },
    [jalankanAutoSyncDocxKegiatan]
  );

  // Tiap kegiatan baru (atau kegiatan yang baru diberi batch): pakai file timesheet batch dan tahunnya di folder Keuangan,
  // dan bila belum ada buat salinan dari file timesheet terbaru. Isi Keterangan/Lokasi ditarik dari file itu.
  const jalankanAutoTimesheet = useCallback(async () => {
    const sesiVersi = sesiAkunVersionRef.current;
    const ids = Array.from(pendingTimesheetIdsRef.current);
    pendingTimesheetIdsRef.current.clear();
    if (ids.length === 0) return;
    const token = await getAccessToken();
    if (sesiVersi !== sesiAkunVersionRef.current) return;
    if (!token || !cekStatusSesiGoogle().aktif || !navigator.onLine) return;

    try {
      const folder = await cariFolderKeuangan(token);
      if (sesiVersi !== sesiAkunVersionRef.current || !folder) return;
      const contents = await ambilIsiFolderKeuangan(token, folder.id);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      let daftar = daftarKegiatanRef.current;
      let berubah = false;
      for (const id of ids) {
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        const k = daftar.find((x) => x.id === id);
        if (!k || !batchKegiatan(k)) continue;
        try {
          // File baru hanya dibuat otomatis untuk kegiatan yang batch-nya diisi dan belum lama selesai; kegiatan lama cukup ditarik.
          const bolehBuat = Boolean(k.batch) && k.tanggalSelesai >= tanggalBatasKegiatanLama();
          const h = await siapkanTimesheetKegiatan(token, contents, k, profilPelaporRef.current, transaksiRef.current, daftar, { bolehBuat });
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          if (h.kegiatan !== k) {
            daftar = daftar.map((x) => (x.id === k.id ? h.kegiatan : x));
            if (h.berubah) berubah = true;
          }
        } catch (errKg: any) {
          console.warn(`Timesheet kegiatan ${k.nama} belum bisa disiapkan:`, errKg);
        }
      }
      if (sesiVersi === sesiAkunVersionRef.current && daftar !== daftarKegiatanRef.current) {
        daftarKegiatanRef.current = daftar;
        setDaftarKegiatan(daftar);
        simpanDaftarKegiatan(daftar);
        if (berubah) {
          jadwalkanAutoSync();
          jadwalkanAutoSyncDocx(ids);
        }
      }
    } catch (err) {
      console.warn("Gagal menyiapkan file timesheet:", err);
    }
  }, [jadwalkanAutoSync, jadwalkanAutoSyncDocx]);

  const jadwalkanAutoTimesheet = useCallback(
    (kegiatan: DataKegiatan) => {
      if (!batchKegiatan(kegiatan) || percobaanTimesheetRef.current.has(kegiatan.id)) return;
      percobaanTimesheetRef.current.add(kegiatan.id);
      pendingTimesheetIdsRef.current.add(kegiatan.id);
      if (autoTimesheetTimerRef.current) clearTimeout(autoTimesheetTimerRef.current);
      if (!navigator.onLine) return;
      autoTimesheetTimerRef.current = setTimeout(() => {
        void jalankanAutoTimesheet();
      }, 4000);
    },
    [jalankanAutoTimesheet]
  );

  // Kegiatan yang sama tercatat dua kali (mis. lewat Penerimaan Dana dan lewat Timesheet, judul beda tipis) disatukan otomatis:
  // isinya digabung, transaksinya dialihkan ke satu kegiatan, tidak ada yang dihapus selain catatan kembarannya.
  useEffect(() => {
    const hasil = satukanKegiatanKembar(daftarKegiatan, transaksiRef.current);
    const idDilebur = Object.keys(hasil.dilebur);
    if (idDilebur.length === 0) return;
    setDaftarKegiatan(hasil.daftar);
    simpanDaftarKegiatan(hasil.daftar);
    if (hasil.transaksi !== transaksiRef.current) perbaruiTransaksi(hasil.transaksi);
    jadwalkanAutoSync();
    jadwalkanAutoSyncDocx(Array.from(new Set(idDilebur.map((id) => hasil.dilebur[id]))));
    setSyncStatus({ pesan: `${idDilebur.length} catatan kegiatan kembar disatukan`, status: "sukses" });
    setTimeout(() => setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev)), 6000);
  }, [daftarKegiatan, perbaruiTransaksi, jadwalkanAutoSync, jadwalkanAutoSyncDocx]);

  // Sisa pembacaan keliru versi lama: baris file timesheet yang masuk sebagai pemasukan Dana Kegiatan yang tidak pernah
  // dicatat. Dikenali dengan ketat (lihat cariTransaksiNyasarTimesheet), dihapus, dan ID-nya dicatat sebagai terhapus.
  useEffect(() => {
    const nyasar = cariTransaksiNyasarTimesheet(transaksi, daftarKegiatan, jejakTimesheet);
    if (nyasar.length === 0) return;
    const ids = new Set(nyasar.map((t) => t.id));
    ids.forEach((id) => tambahIdTerhapus(id));
    perbaruiTransaksi(transaksi.filter((t) => !ids.has(t.id)));
    jadwalkanAutoSync();
    setSyncStatus({ pesan: `${nyasar.length} catatan nyasar dari file timesheet dibersihkan`, status: "sukses" });
    setTimeout(() => setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev)), 6000);
  }, [transaksi, daftarKegiatan, jejakTimesheet, perbaruiTransaksi, jadwalkanAutoSync]);

  const catatanMencurigakan = React.useMemo(
    () => cariCatatanMencurigakan(transaksi).filter((t) => !mencurigakanDiabaikan.includes(t.id)),
    [transaksi, mencurigakanDiabaikan]
  );

  const hapusCatatanMencurigakan = useCallback(() => {
    const ids = new Set(catatanMencurigakan.map((t) => t.id));
    ids.forEach((id) => tambahIdTerhapus(id));
    perbaruiTransaksi(transaksi.filter((t) => !ids.has(t.id)));
    jadwalkanAutoSync();
  }, [catatanMencurigakan, transaksi, perbaruiTransaksi, jadwalkanAutoSync]);

  const abaikanCatatanMencurigakan = useCallback(() => {
    const baru = [...new Set([...mencurigakanDiabaikan, ...catatanMencurigakan.map((t) => t.id)])];
    setMencurigakanDiabaikan(baru);
    tulisStorage(KUNCI_MENCURIGAKAN_DIABAIKAN, JSON.stringify(baru));
  }, [catatanMencurigakan, mencurigakanDiabaikan]);

  const cariIdKegiatanTerdampak = useCallback(
    (daftarTrx: Transaksi[]): string[] => {
      const ids = new Set<string>();
      for (const t of daftarTrx) {
        if (t.kegiatanId) {
          ids.add(t.kegiatanId);
        }
        if (t.dana === "Dana Kegiatan" && t.kaitan) {
          const kg = kegiatanDariKaitan(daftarKegiatanRef.current, t.kaitan, t.tanggal);
          if (kg) ids.add(kg.id);
        }
      }
      return Array.from(ids);
    },
    []
  );

  // Catatan kembar: hanya saran. Dihapus lewat jendela periksa, yang menjaga satu catatan tiap kelompok.
  const tandaKelompokGanda = (ids: string[]) => [...ids].sort().join("+");
  const kelompokGanda = React.useMemo(
    () => cariDataGanda(transaksi).filter((k) => !gandaDiabaikan.includes(tandaKelompokGanda(k.anggota.map((t) => t.id)))),
    [transaksi, gandaDiabaikan]
  );
  const abaikanDataGanda = useCallback(() => {
    const baru = [...new Set([...gandaDiabaikan, ...kelompokGanda.map((k) => tandaKelompokGanda(k.anggota.map((t) => t.id)))])];
    setGandaDiabaikan(baru);
    tulisStorage(KUNCI_GANDA_DIABAIKAN, JSON.stringify(baru));
  }, [kelompokGanda, gandaDiabaikan]);
  const hapusDataGanda = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      const terdampak = cariIdKegiatanTerdampak(transaksi.filter((t) => set.has(t.id)));
      set.forEach((id) => tambahIdTerhapus(id));
      perbaruiTransaksi(transaksi.filter((t) => !set.has(t.id)));
      jadwalkanAutoSync();
      if (terdampak.length > 0) jadwalkanAutoSyncDocx(terdampak);
      setModalGandaBuka(false);
      setSyncStatus({ pesan: `${set.size} catatan ganda dihapus`, status: "sukses" });
      setTimeout(() => setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev)), 6000);
    },
    [transaksi, cariIdKegiatanTerdampak, perbaruiTransaksi, jadwalkanAutoSync, jadwalkanAutoSyncDocx]
  );

  // Unggah bukti transaksi ke Google Drive atau simpan ke antrean offline jika jaringan belum siap
  const prosesUnggahBuktiTransaksi = useCallback(
    async (trx: Transaksi) => {
      if (!trx.bukti || trx.bukti.length === 0) return;
      const buktiPerluDiunggah = trx.bukti.filter((b) => !b.driveLink && b.dataUrl);
      if (buktiPerluDiunggah.length === 0) return;

      const sesiVersi = sesiAkunVersionRef.current;
      const token = await getAccessToken();
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      const statusSesi = cekStatusSesiGoogle();
      const online = navigator.onLine && token && statusSesi.aktif;

      if (!online) {
        // Simpan foto di IndexedDB untuk diunggah otomatis saat online (Requirement A6)
        for (const b of buktiPerluDiunggah) {
          try {
            const blob = konversiDataUrlKeBlob(b.dataUrl!);
            const ext = b.tipe === "application/pdf" ? "pdf" : "jpg";
            const namaFile = formatNamaFileBukti(trx.tanggal, trx.deskripsi, b.id, ext);
            await simpanBuktiOffline({
              id: b.id,
              trxId: trx.id,
              namaFile,
              tipe: b.tipe,
              blob,
              dana: trx.dana,
              waktu: b.waktu || new Date().toISOString(),
            });
          } catch (e) {
            console.warn("Gagal menyimpan bukti ke antrean offline:", e);
          }
        }
        return;
      }

      // Online: unggah langsung ke folder target Drive (Requirement A3 & A4)
      try {
        let folder = await cariFolderKeuangan(token);
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        if (!folder) {
          folder = (await pastikanFolderKeuangan(token)).folder;
        }
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        const targetFolder = await dapatkanFolderBuktiTarget(token, folder.id, trx.dana);
        if (sesiVersi !== sesiAkunVersionRef.current) return;

        let adaPerubahan = false;
        const buktiBaru = [...trx.bukti];

        for (let i = 0; i < buktiBaru.length; i++) {
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          const item = buktiBaru[i];
          if (!item.driveLink && item.dataUrl) {
            try {
              const blob = konversiDataUrlKeBlob(item.dataUrl);
              const ext = item.tipe === "application/pdf" ? "pdf" : "jpg";
              const namaFile = formatNamaFileBukti(trx.tanggal, trx.deskripsi, item.id, ext);
              const hasilUnggah = await unggahBuktiKeDrive(
                token,
                targetFolder.id,
                blob,
                namaFile,
                item.tipe
              );
              if (sesiVersi !== sesiAkunVersionRef.current) return;
              buktiBaru[i] = {
                ...item,
                driveId: hasilUnggah.driveId,
                driveLink: hasilUnggah.driveLink,
              };
              adaPerubahan = true;
            } catch (errUnggah) {
              console.warn("Gagal mengunggah bukti ke Drive, menyimpan ke antrean offline:", errUnggah);
              const blob = konversiDataUrlKeBlob(item.dataUrl);
              const ext = item.tipe === "application/pdf" ? "pdf" : "jpg";
              const namaFile = formatNamaFileBukti(trx.tanggal, trx.deskripsi, item.id, ext);
              await simpanBuktiOffline({
                id: item.id,
                trxId: trx.id,
                namaFile,
                tipe: item.tipe,
                blob,
                dana: trx.dana,
                waktu: item.waktu || new Date().toISOString(),
              });
            }
          }
        }

        if (adaPerubahan && sesiVersi === sesiAkunVersionRef.current) {
          const updatedTrx = { ...trx, bukti: buktiBaru, diubah: new Date().toISOString() };
          perbaruiTransaksi(
            transaksiRef.current.map((t) => (t.id === updatedTrx.id ? updatedTrx : t))
          );
          jadwalkanAutoSync();
          const affectedKgIds = cariIdKegiatanTerdampak([updatedTrx]);
          if (affectedKgIds.length > 0) {
            jadwalkanAutoSyncDocx(affectedKgIds);
          }
        }
      } catch (err: any) {
        console.warn("Proses unggah bukti transaksi gagal:", err);
      }
    },
    [jadwalkanAutoSync, perbaruiTransaksi, cariIdKegiatanTerdampak, jadwalkanAutoSyncDocx]
  );

  // Proses antrean foto/file bukti yang tersimpan di IndexedDB saat offline (khusus milik transaksi akun aktif)
  const prosesAntreanBuktiOffline = useCallback(async () => {
    const sesiVersi = sesiAkunVersionRef.current;
    const token = await getAccessToken();
    if (!token || sesiVersi !== sesiAkunVersionRef.current) return;
    const statusSesi = cekStatusSesiGoogle();
    if (!statusSesi.aktif || !navigator.onLine) return;

    try {
      const semuaAntrean = await ambilSemuaBuktiOffline();
      if (!semuaAntrean || semuaAntrean.length === 0) return;
      if (sesiVersi !== sesiAkunVersionRef.current) return;

      // Hanya unggah bukti offline milik transaksi akun yang sedang aktif agar bukti akun A tidak naik ke Drive akun B.
      const idTrxAkunAktif = new Set(transaksiRef.current.map((t) => t.id));
      const antrean = semuaAntrean.filter((item) => idTrxAkunAktif.has(item.trxId));
      if (antrean.length === 0) return;

      let folder = await cariFolderKeuangan(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      if (!folder) {
        folder = (await pastikanFolderKeuangan(token)).folder;
      }
      if (sesiVersi !== sesiAkunVersionRef.current) return;

      let adaPerubahan = false;
      let listTrx = [...transaksiRef.current];

      for (const item of antrean) {
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        try {
          const targetFolder = await dapatkanFolderBuktiTarget(token, folder.id, item.dana);
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          const hasilUnggah = await unggahBuktiKeDrive(
            token,
            targetFolder.id,
            item.blob,
            item.namaFile,
            item.tipe
          );
          if (sesiVersi !== sesiAkunVersionRef.current) return;

          // Update transaksi bersangkutan
          listTrx = listTrx.map((t) => {
            if (t.id === item.trxId && t.bukti) {
              const buktiTerupdate = t.bukti.map((b) =>
                b.id === item.id
                  ? { ...b, driveId: hasilUnggah.driveId, driveLink: hasilUnggah.driveLink }
                  : b
              );
              return { ...t, bukti: buktiTerupdate, diubah: new Date().toISOString() };
            }
            return t;
          });

          await hapusBuktiOffline(item.id);
          adaPerubahan = true;
        } catch (errUpload) {
          console.warn(`Gagal memproses antrean bukti ${item.id}:`, errUpload);
        }
      }

      if (adaPerubahan && sesiVersi === sesiAkunVersionRef.current) {
        perbaruiTransaksi(listTrx);
        jadwalkanAutoSync();
        const affectedKgIds = cariIdKegiatanTerdampak(listTrx);
        if (affectedKgIds.length > 0) {
          jadwalkanAutoSyncDocx(affectedKgIds);
        }
      }
    } catch (err: any) {
      console.warn("Gagal memproses antrean bukti offline:", err);
    }
  }, [jadwalkanAutoSync, perbaruiTransaksi, cariIdKegiatanTerdampak, jadwalkanAutoSyncDocx]);

  // Pantau status online/offline untuk otomatis mengirim ulang saat kembali online
  useEffect(() => {
    const handleOnline = () => {
      void prosesAntreanBuktiOffline();
      if (syncPendingRef.current) {
        void jalankanAutoKirimKeDrive();
      }
    };

    const handleOffline = () => {
      if (syncPendingRef.current) {
        setSyncStatus({ pesan: "Belum tersinkron", status: "tunggu" });
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [jalankanAutoKirimKeDrive, prosesAntreanBuktiOffline]);

  const muatUlangSemuaState = useCallback(() => {
    const trxBaru = muatTransaksi();
    setTransaksi(trxBaru);
    transaksiRef.current = trxBaru;

    const asetBaru = muatAset();
    setAset(asetBaru);
    asetRef.current = asetBaru;

    const hargaBaru = muatHarga();
    setHarga(hargaBaru);
    hargaRef.current = hargaBaru;
    hargaTerkiniRef.current = hargaBaru;

    const pengBaru = muatPengaturan();
    setPengaturan(pengBaru);
    pengaturanRef.current = pengBaru;

    const anggaranBaru =
      typeof pengBaru.anggaranHarian === "number" && pengBaru.anggaranHarian > 0
        ? pengBaru.anggaranHarian
        : Number(bacaStorage(BUDGET_KEY, "0")) || 0;
    setAnggaran(anggaranBaru);

    setDaftarUtangPiutang(muatUtangPiutang());
    setDaftarTargetTabungan(muatTargetTabungan());

    const kegBaru = muatDaftarKegiatan();
    setDaftarKegiatan(kegBaru);
    daftarKegiatanRef.current = kegBaru;

    const profBaru = muatProfilPelapor();
    setProfilPelapor(profBaru);
    profilPelaporRef.current = profBaru;

    setDaftarBerulang(muatTransaksiBerulang());
    setAppLockConfig(muatAppLock());

    const jejakBaru = bacaJsonStorage<string[]>(KUNCI_JEJAK_TIMESHEET, []);
    setJejakTimesheet(Array.isArray(jejakBaru) ? jejakBaru.filter((x) => typeof x === "string") : []);
    const mencurigakanBaru = bacaJsonStorage<string[]>(KUNCI_MENCURIGAKAN_DIABAIKAN, []);
    setMencurigakanDiabaikan(Array.isArray(mencurigakanBaru) ? mencurigakanBaru : []);
    const gandaBaru = bacaJsonStorage<string[]>(KUNCI_GANDA_DIABAIKAN, []);
    setGandaDiabaikan(Array.isArray(gandaBaru) ? gandaBaru : []);

    const fotoBaru = muatFotoProfil() || pengBaru.fotoProfil || null;
    fotoProfilRef.current = fotoBaru;
    setFotoProfil(fotoBaru);
  }, []);

  /** `diam`: penyegaran data bersama di latar belakang, tanpa pesan status dan tanpa memindahkan bulan yang sedang dilihat. */
  const handleTarikDariDrive = async (isAuto = false, diam = false) => {
    const sesiVersi = sesiAkunVersionRef.current;
    let token = await getAccessToken({ interactive: !isAuto });
    if (sesiVersi !== sesiAkunVersionRef.current) return;
    if (!token) {
      if (isAuto) {
        setSyncStatus({ pesan: "Akses Drive kedaluwarsa — Ketuk untuk perbarui", status: "gagal" });
        return;
      }
      token = await handlePerbaruiAksesDrive();
      if (!token) return;
      return;
    }

    // Yang dicatat, diubah, atau dihapus selama penarikan berjalan tidak boleh tertimpa hasilnya.
    const transaksiAwal = transaksiRef.current;
    const asetAwal = asetRef.current;
    setMemuatDrive(true);
    if (!diam) setSyncStatus({
      pesan: isAuto ? "Menyinkronkan data dari Google Drive…" : "Menarik data dari folder Keuangan Google Drive…",
      status: "kerja",
    });

    try {
      const res = await tarikSemuaDariDrive(
        token,
        transaksiAwal,
        asetAwal,
        hargaRef.current
      );
      if (sesiVersi !== sesiAkunVersionRef.current) return;

      if (transaksiRef.current !== transaksiAwal) {
        const lama = new Set(transaksiAwal);
        res.transaksi = gabungTransaksi(res.transaksi, transaksiRef.current.filter((t) => !lama.has(t)), muatIdTerhapus());
      }
      if (asetRef.current !== asetAwal) {
        const lama = new Set(asetAwal);
        res.aset = gabungDaftarItem(res.aset, asetRef.current.filter((a) => !lama.has(a)), muatItemTerhapus().aset);
      }
      if (res.pengaturan && !res.resetDariDrive) {
        res.pengaturan = gabungPengaturan(
          pengaturanRef.current,
          res.pengaturan,
          {
            utangPiutang: muatUtangPiutang(),
            targetTabungan: muatTargetTabungan(),
            penyusutan: muatPengaturan().penyusutan ?? [],
            transaksiBerulang: muatTransaksiBerulang(),
          },
          muatItemTerhapus()
        );
      }

      perbaruiTransaksi(res.transaksi);
      perbaruiAset(res.aset);
      perbaruiHargaState(res.harga);
      setDriveContents(res.contents);

      if (res.pengaturan) {
        // Pengaturan.json lama tidak memuat pantauan umur barang atau foto profil: yang ada di perangkat dipertahankan.
        if (!Array.isArray(res.pengaturan.penyusutan)) res.pengaturan.penyusutan = pengaturanRef.current.penyusutan ?? [];
        if (!res.pengaturan.fotoProfil && fotoProfilRef.current) {
          res.pengaturan.fotoProfil = fotoProfilRef.current;
        }
        pengaturanRef.current = res.pengaturan;
        setPengaturan(res.pengaturan);
        simpanPengaturan(res.pengaturan);
        if (typeof res.pengaturan.anggaranHarian === "number" && (res.pengaturan.anggaranHarian > 0 || res.resetDariDrive)) {
          setAnggaran(res.pengaturan.anggaranHarian);
          tulisStorage(BUDGET_KEY, String(res.pengaturan.anggaranHarian));
        }
        if (Array.isArray(res.pengaturan.utangPiutang)) {
          setDaftarUtangPiutang(res.pengaturan.utangPiutang);
          simpanUtangPiutang(res.pengaturan.utangPiutang);
        }
        if (Array.isArray(res.pengaturan.targetTabungan)) {
          setDaftarTargetTabungan(res.pengaturan.targetTabungan);
          simpanTargetTabungan(res.pengaturan.targetTabungan);
        }
        if (Array.isArray(res.pengaturan.transaksiBerulang)) {
          daftarBerulangRef.current = res.pengaturan.transaksiBerulang;
          setDaftarBerulang(res.pengaturan.transaksiBerulang);
          simpanTransaksiBerulang(res.pengaturan.transaksiBerulang);
        }
        if (res.pengaturan.appLock) {
          setAppLockConfig(res.pengaturan.appLock);
          simpanAppLock(res.pengaturan.appLock);
        }
        if (res.pengaturan.fotoProfil) {
          fotoProfilRef.current = res.pengaturan.fotoProfil;
          setFotoProfil(res.pengaturan.fotoProfil);
          simpanFotoProfil(res.pengaturan.fotoProfil);
        }
      }

      if (res.laporanKegiatan) {
        if (res.laporanKegiatan.profilPelapor) {
          profilPelaporRef.current = res.laporanKegiatan.profilPelapor;
          setProfilPelapor(res.laporanKegiatan.profilPelapor);
        }
        if (Array.isArray(res.laporanKegiatan.daftarKegiatan)) {
          daftarKegiatanRef.current = res.laporanKegiatan.daftarKegiatan;
          setDaftarKegiatan(res.laporanKegiatan.daftarKegiatan);
        }
        // Muat ulang transaksi lokal jika rincian kegiatan disinkronkan
        perbaruiTransaksi(muatTransaksi());
      }

      if (tautanBersamaAktif()?.gabungTertunda && sudahTarikLengkap()) gabungkanDataSendiri();
      if (res.perluKirim && kirimSusulanRef.current < 3) {
        kirimSusulanRef.current += 1;
        jadwalkanAutoSync();
      } else if (!res.perluKirim) {
        kirimSusulanRef.current = 0;
      }
      if (diam) return;

      // Tarik Keterangan/Lokasi dari file timesheet tiap kegiatan & otomatis baca file timesheet baru di Drive (mis. Batch 5).
      let timesheetBaruNama: string[] = [];
      try {
        const daftarSekarang = res.laporanKegiatan?.daftarKegiatan ?? daftarKegiatanRef.current;
        const ts = await tarikTimesheetSemuaKegiatan(token, res.contents, daftarSekarang);
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        if (ts.berubah) {
          daftarKegiatanRef.current = ts.daftar;
          setDaftarKegiatan(ts.daftar);
          simpanDaftarKegiatan(ts.daftar);
          jadwalkanAutoSync();
          jadwalkanAutoSyncDocx(ts.daftar.map((k) => k.id));
        }
        if (ts.ditambahkan.length > 0) {
          timesheetBaruNama = ts.ditambahkan.map((k) => (k.batch ? `Batch ${k.batch}` : k.nama));
        }
        if (ts.galat.length) console.warn("Sebagian timesheet gagal ditarik:", ts.galat);
        simpanIndeksTimesheet((res.contents.timesheets ?? []).map((f) => f.name));
        const jejak = await kumpulkanKeteranganTimesheet(token, res.contents);
        if (sesiVersi !== sesiAkunVersionRef.current) return;
        if (jejak.length > 0) {
          const dibatasi = jejak.slice(0, 3000);
          tulisStorage(KUNCI_JEJAK_TIMESHEET, JSON.stringify(dibatasi));
          setJejakTimesheet(dibatasi);
        }
      } catch (errTs) {
        console.warn("Gagal menarik timesheet:", errTs);
      }

      if (sesiVersi !== sesiAkunVersionRef.current) return;

      if (res.transaksi.length > 0) {
        const blnTerbaru = res.transaksi[0].tanggal.slice(0, 7);
        const adaDiBulanIni = res.transaksi.some((t) => t.tanggal.startsWith(bulanTerpilih));
        if (!adaDiBulanIni && blnTerbaru) {
          setBulanTerpilih(blnTerbaru);
        }
      }

      const infoTimesheetBaru = timesheetBaruNama.length > 0 ? ` Timesheet baru otomatis dibaca: ${timesheetBaruNama.join(", ")}.` : "";
      const infoReset = res.resetDariDrive
        ? " Data di Google Drive sudah direset dari perangkat lain, jadi data lama di HP ini ikut dihapus."
        : "";
      const pesanSukses = `Sinkronisasi berhasil: ${res.totalTrxDitarik} transaksi, ${res.totalAsetDitarik} aset, dan pengaturan ditarik dari folder 'Keuangan' Google Drive.${infoReset}${infoTimesheetBaru}`;
      setSyncPesan(pesanSukses);
      setSyncStatus({
        pesan: timesheetBaruNama.length > 0 ? `Tersinkron · Timesheet ${timesheetBaruNama.join(", ")} terbaca` : "Data tersinkron dari Google Drive",
        status: "sukses",
      });
      setTimeout(() => {
        setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev));
      }, 4000);
    } catch (err: any) {
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      if (diam) {
        console.warn("Penyegaran data bersama gagal:", err);
        return;
      }
      const msg = `Gagal menarik dari Drive: ${err.message}`;
      setSyncPesan(msg);
      const is401 = String(err.message || "").includes("401");
      if (is401 && !isAuto) {
        try {
          const tokenBaru = await handlePerbaruiAksesDrive();
          if (tokenBaru) return;
        } catch {}
      }
      setSyncStatus({
        pesan: isAuto
          ? is401
            ? "Akses Drive kedaluwarsa — Ketuk untuk perbarui"
            : "Belum tersinkron"
          : `Sinkron Drive gagal: ${err.message}`,
        status: "gagal",
      });
    } finally {
      if (sesiVersi === sesiAkunVersionRef.current) {
        setMemuatDrive(false);
      }
    }
  };

  tarikDuluRef.current = handleTarikDariDrive;

  /** Tahap 27: salin catatan milik sendiri ke data bersama (dipilih saat menyambung). Data aslinya tidak diubah. */
  const gabungkanDataSendiri = () => {
    const tautan = tautanBersamaAktif();
    if (!tautan) return;
    const milik = denganDataSendiri(() => ({
      transaksi: muatTransaksi(),
      aset: muatAset(),
      utang: muatUtangPiutang(),
      target: muatTargetTabungan(),
      penyusutan: muatPengaturan().penyusutan ?? [],
      rutin: muatTransaksiBerulang(),
      kegiatan: muatDaftarKegiatan(),
    }));
    const hapus = muatItemTerhapus();
    perbaruiTransaksi(
      [...transaksiRef.current, ...pilihUntukDigabung(milik.transaksi, transaksiRef.current, muatIdTerhapus())].sort((a, b) =>
        b.tanggal.localeCompare(a.tanggal)
      )
    );
    perbaruiAset([...asetRef.current, ...pilihUntukDigabung(milik.aset, asetRef.current, hapus.aset)]);
    const utang = [...muatUtangPiutang(), ...pilihUntukDigabung(milik.utang, muatUtangPiutang(), hapus.utang)];
    const target = [...muatTargetTabungan(), ...pilihUntukDigabung(milik.target, muatTargetTabungan(), hapus.target)];
    const pantauan = pengaturanRef.current.penyusutan ?? [];
    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturanRef.current,
      utangPiutang: utang,
      targetTabungan: target,
      penyusutan: [...pantauan, ...pilihUntukDigabung(milik.penyusutan, pantauan, hapus.penyusutan)],
    };
    pengaturanRef.current = pengaturanBaru;
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    setDaftarUtangPiutang(utang);
    setDaftarTargetTabungan(target);
    const rutin = [...muatTransaksiBerulang(), ...pilihUntukDigabung(milik.rutin, muatTransaksiBerulang(), hapus.rutin)];
    daftarBerulangRef.current = rutin;
    setDaftarBerulang(rutin);
    simpanTransaksiBerulang(rutin);
    // Berkas laporan dan timesheet milik sendiri ada di Drive sendiri, jadi kaitannya tidak ikut disalin.
    const kegiatan = [
      ...daftarKegiatanRef.current,
      ...pilihUntukDigabung(milik.kegiatan, daftarKegiatanRef.current).map((k) => ({
        ...k,
        docxDriveId: undefined,
        timesheetId: undefined,
        timesheetNama: undefined,
        timesheetSinkron: undefined,
        timesheetDibuatApp: undefined,
      })),
    ];
    daftarKegiatanRef.current = kegiatan;
    setDaftarKegiatan(kegiatan);
    simpanDaftarKegiatan(kegiatan);
    simpanTautanBersama({ ...tautan, gabungTertunda: false });
    jadwalkanAutoSync();
  };

  /** Pindah antara data sendiri dan data bersama: muat partisi yang sesuai lalu tarik dari folder yang sesuai. */
  const muatSesudahPindahData = async () => {
    muatUlangSemuaState();
    setDriveContents(null);
    kirimSusulanRef.current = 0;
    const token = await getAccessToken();
    if (!token) {
      setSyncStatus({ pesan: "Akses Drive kedaluwarsa — Ketuk untuk perbarui", status: "gagal" });
      return;
    }
    const folderBaru = await periksaDriveOtomatis(token);
    if (!folderBaru) await tarikDuluRef.current?.(true);
  };

  const handleSambungkanBersama = async (u: UndanganBersama, gabungkan: boolean) => {
    simpanStateAkunSaatIni();
    // Ubahan sendiri yang belum terkirim dikirim dulu; bila gagal tetap tersimpan di perangkat dan dikirim saat kembali.
    if (syncPendingRef.current) await handleKirimSebelumKeluar();
    batalkanSemuaTimerSync();
    simpanTautanBersama({ ...u, sejak: new Date().toISOString(), gabungTertunda: gabungkan });
    await muatSesudahPindahData();
  };

  /** Mengembalikan false bila pengguna batal memutuskan karena masih ada ubahan yang belum terkirim. */
  const handlePutuskanBersama = async (): Promise<boolean> => {
    if (syncPendingRef.current) {
      await tarikDuluRef.current?.(true, true);
      const kirim = await handleKirimSebelumKeluar();
      if (
        !kirim.ok &&
        !window.confirm("Ada catatan yang belum terkirim ke data bersama. Bila diputuskan sekarang, catatan itu hilang. Tetap putuskan?")
      ) {
        jadwalkanAutoSync();
        return false;
      }
    }
    batalkanSemuaTimerSync();
    // PIN dan foto profil bisa berubah selama tersambung; keduanya milik akun ini, jadi dibawa kembali.
    const kunci = muatAppLock();
    const foto = muatFotoProfil();
    hapusTautanBersama();
    const p = muatPengaturan();
    if (JSON.stringify(p.appLock) !== JSON.stringify(kunci) || (p.fotoProfil ?? null) !== foto) {
      simpanPengaturan({ ...p, appLock: kunci, fotoProfil: foto ?? undefined, diubah: new Date().toISOString() });
    }
    await muatSesudahPindahData();
    jadwalkanAutoSync();
    return true;
  };

  // Tahap 27: selama data dipakai dua akun, periksa tiap 30 detik (dan saat aplikasi dibuka lagi) apakah akun lain
  // mengirim sesuatu. Yang dibaca hanya daftar berkas; isinya baru ditarik bila memang berubah.
  useEffect(() => {
    if (!googleUser) return;
    let berjalan = false;
    const periksa = async () => {
      if (berjalan || !sedangBersama() || document.visibilityState !== "visible" || !navigator.onLine || memuatDriveRef.current) return;
      const folderId = folderKeuanganIdRef.current;
      if (!folderId) return;
      berjalan = true;
      const sesiVersi = sesiAkunVersionRef.current;
      try {
        const token = await getAccessToken();
        if (!token) return;
        const sidik = await sidikFolder(token, folderId);
        if (sesiVersi !== sesiAkunVersionRef.current || memuatDriveRef.current) return;
        if (sidik !== sidikTarikTerakhir()) await tarikDuluRef.current?.(true, true);
      } catch (err) {
        console.warn("Gagal memeriksa data bersama:", err);
      } finally {
        berjalan = false;
      }
    };
    const pewaktu = setInterval(() => void periksa(), 30 * 1000);
    const saatTerlihat = () => void periksa();
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      clearInterval(pewaktu);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [googleUser]);

  // Timesheet di folder Keuangan dibaca ulang otomatis selama aplikasi terbuka: setiap 10 menit dan saat aplikasi dibuka
  // lagi dari latar belakang. Hanya file yang berubah sejak tarikan terakhir yang dibaca isinya; file timesheet batch baru
  // langsung menjadi kegiatan. Tanpa ini, perubahan di Drive baru terbaca saat aplikasi ditutup lalu dibuka lagi.
  const memuatDriveRef = React.useRef(memuatDrive);
  memuatDriveRef.current = memuatDrive;
  const folderKeuanganIdRef = React.useRef<string | null>(null);
  folderKeuanganIdRef.current = driveContents?.folder.id ?? null;

  const segarkanTimesheetDrive = useCallback(async () => {
    const sesiVersi = sesiAkunVersionRef.current;
    if (segarTimesheetBerjalanRef.current || memuatDriveRef.current || !navigator.onLine) return;
    if (Date.now() - segarTimesheetTerakhirRef.current < 2 * 60 * 1000) return;
    const folderId = folderKeuanganIdRef.current;
    if (!folderId) return;
    const token = await getAccessToken();
    if (!token || sesiVersi !== sesiAkunVersionRef.current) return;
    segarTimesheetBerjalanRef.current = true;
    segarTimesheetTerakhirRef.current = Date.now();
    try {
      const contents = await ambilIsiFolderKeuangan(token, folderId);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      setDriveContents(contents);
      const ts = await tarikTimesheetSemuaKegiatan(token, contents, daftarKegiatanRef.current);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      simpanIndeksTimesheet((contents.timesheets ?? []).map((f) => f.name));
      if (ts.berubah) {
        daftarKegiatanRef.current = ts.daftar;
        setDaftarKegiatan(ts.daftar);
        simpanDaftarKegiatan(ts.daftar);
        jadwalkanAutoSync();
        jadwalkanAutoSyncDocx(ts.daftar.map((k) => k.id));
      }
      if (ts.ditambahkan.length > 0) {
        const nama = ts.ditambahkan.map((k) => (k.batch ? `Batch ${k.batch}` : k.nama)).join(", ");
        setSyncStatus({ pesan: `Timesheet ${nama} terbaca dari folder Keuangan`, status: "sukses" });
        setTimeout(() => setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev)), 5000);
      }
      if (ts.galat.length) console.warn("Sebagian timesheet gagal dibaca ulang:", ts.galat);
    } catch (err) {
      console.warn("Gagal membaca ulang timesheet dari Drive:", err);
    } finally {
      if (sesiVersi === sesiAkunVersionRef.current) {
        segarTimesheetBerjalanRef.current = false;
      }
    }
  }, [jadwalkanAutoSync, jadwalkanAutoSyncDocx]);

  // Tahap 22: tarik layar ke bawah di tab mana pun: harga aset, data Drive (kalau akses masih aktif), timesheet,
  // dan layar yang mendaftarkan penyegarnya sendiri (Laporan, Keluarga). Tidak membuka jendela login.
  const segarkanSemuaTampilan = useCallback(async () => {
    const tugas: Promise<unknown>[] = [perbaruiHargaPasar(true), jalankanPenyegarTerdaftar()];
    if (googleUser && navigator.onLine && !lihatKeluargaRef.current) {
      tugas.push(
        (async () => {
          const token = await getAccessToken();
          if (!token) return;
          await periksaDriveOtomatis(token);
          await tarikDuluRef.current?.(true);
          segarTimesheetTerakhirRef.current = 0;
          await segarkanTimesheetDrive();
        })()
      );
    }
    await Promise.allSettled(tugas);
  }, [googleUser, perbaruiHargaPasar, periksaDriveOtomatis, segarkanTimesheetDrive]);
  const tarikLayar = useTarikSegarkan(segarkanSemuaTampilan);

  useEffect(() => {
    if (!googleUser) return;
    const saatTerlihat = () => {
      if (document.visibilityState === "visible") void segarkanTimesheetDrive();
    };
    const pewaktu = setInterval(saatTerlihat, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", saatTerlihat);
    window.addEventListener("online", saatTerlihat);
    return () => {
      clearInterval(pewaktu);
      document.removeEventListener("visibilitychange", saatTerlihat);
      window.removeEventListener("online", saatTerlihat);
    };
  }, [googleUser, segarkanTimesheetDrive]);

  const handlePerbaruiAksesDrive = useCallback(async (): Promise<string | null> => {
    const emailSebelum = (googleUserRef.current?.email || ambilAkunAktif()?.email || "").toLowerCase();
    setGoogleLoading(true);
    setSyncStatus({ pesan: "Menyambungkan ke Google Drive…", status: "kerja" });
    try {
      const tokenBaru = await perbaruiTokenDrive({ interactive: true });
      if (tokenBaru) {
        const akunSekarang = ambilAkunAktif();
        const emailSesudah = (akunSekarang?.email || "").toLowerCase();
        // Jika pengguna memilih akun Google yang berbeda saat memperbarui akses, isolasi dan muat ulang state akun baru!
        if (akunSekarang && emailSesudah && emailSesudah !== emailSebelum) {
          batalkanSemuaTimerSync();
          muatUlangSemuaState();
          setDriveContents(null);
          setGoogleUser({
            uid: akunSekarang.uid,
            email: akunSekarang.email,
            displayName: akunSekarang.displayName,
            photoURL: akunSekarang.photoURL,
          } as User);
        }
        setDaftarAkunGoogle(ambilDaftarAkun());
        setGoogleAccessToken(tokenBaru);
        setSyncStatus({ pesan: "Akses Google Drive berhasil diperbarui!", status: "sukses" });
        setTimeout(() => {
          setSyncStatus((prev) => (prev.status === "sukses" ? { pesan: "", status: "idle" } : prev));
        }, 3500);
        const folderBaru = await periksaDriveOtomatis(tokenBaru);
        if (!folderBaru) {
          await tarikDuluRef.current?.(true);
        }
        return tokenBaru;
      }
      setSyncStatus({ pesan: "Akses Drive kedaluwarsa — Ketuk untuk perbarui", status: "gagal" });
      return null;
    } catch (err: any) {
      console.warn("Gagal memperbarui akses Google Drive:", err);
      setSyncPesan(`Pembaruan akses Drive gagal: ${err.message || err}`);
      setSyncStatus({ pesan: "Gagal memperbarui akses — Coba lagi", status: "gagal" });
      return null;
    } finally {
      setGoogleLoading(false);
    }
  }, [batalkanSemuaTimerSync, muatUlangSemuaState, periksaDriveOtomatis]);

  // Aplikasi baru dipasang di perangkat (PWA): bila sudah masuk Google, siapkan folder Keuangan saat itu juga. Bila belum
  // masuk, penyiapan berjalan pada masuk pertama lewat periksaDriveOtomatis.
  useEffect(() => {
    const saatTerpasang = async () => {
      const token = await getAccessToken();
      if (token) void periksaDriveOtomatis(token);
    };
    window.addEventListener("appinstalled", saatTerpasang);
    return () => window.removeEventListener("appinstalled", saatTerpasang);
  }, [periksaDriveOtomatis]);

  // Firebase Google Auth Listener, Token Refresher & Auto-pull saat aplikasi dibuka jika sudah login
  useEffect(() => {
    daftarkanTokenRefresher(async () => {
      const tokenBaru = await getAccessToken({ forceRefresh: true, interactive: false });
      if (tokenBaru) return tokenBaru;
      setSyncStatus({ pesan: "Akses Drive kedaluwarsa — Ketuk untuk perbarui", status: "gagal" });
      return null;
    });

    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setDaftarAkunGoogle(ambilDaftarAkun());
        if (token) {
          setGoogleAccessToken(token);
          void (async () => {
            const folderBaru = await periksaDriveOtomatis(token);
            void prosesAntreanBuktiOffline();
            // Saat aplikasi dibuka dan sudah login, tarik data sekali otomatis setelah pemeriksaan folder selesai
            if (!initialPullDoneRef.current) {
              initialPullDoneRef.current = true;
              if (!folderBaru) {
                if (navigator.onLine) {
                  await tarikDuluRef.current?.(true);
                } else {
                  setSyncStatus({ pesan: "Belum tersinkron", status: "tunggu" });
                }
              }
            }
          })();
        } else {
          setGoogleAccessToken("");
          setSyncStatus({ pesan: "Akses Drive perlu diperbarui (1 ketukan)", status: "tunggu" });
        }
      },
      (alasan) => {
        setGoogleUser(null);
        setGoogleAccessToken("");
        setDriveContents(null);
        setDaftarAkunGoogle(ambilDaftarAkun());
        if (alasan) {
          setSyncPesan(alasan);
        }
      }
    );
    return () => unsubscribe();
  }, [periksaDriveOtomatis, prosesAntreanBuktiOffline]);

  const simpanStateAkunSaatIni = () => {
    simpanTransaksi(transaksiRef.current);
    simpanAset(asetRef.current);
    simpanPengaturan(pengaturanRef.current);
    simpanDaftarKegiatan(daftarKegiatanRef.current);
    simpanProfilPelapor(profilPelaporRef.current);
    simpanFotoProfil(fotoProfilRef.current);
  };

  const handleBeralihAkun = async (emailOrUid: string) => {
    // 1. Simpan dulu perubahan di memori ke partisi akun saat ini sebelum berpindah
    simpanStateAkunSaatIni();
    // 2. Batalkan seluruh timer dan pekerjaan Drive tertunda dari akun sebelumnya
    batalkanSemuaTimerSync();

    // 3. Alihkan akun aktif
    const target = beralihAkunGoogle(emailOrUid);
    if (!target) return;

    // 4. Muat ulang seluruh state dari partisi akun baru
    muatUlangSemuaState();
    setDriveContents(null);
    setDaftarAkunGoogle(ambilDaftarAkun());

    // 5. Perbarui data profil Google user di state
    setGoogleUser({
      uid: target.uid,
      email: target.email,
      displayName: target.displayName,
      photoURL: target.photoURL,
    } as User);

    const sesiVersi = sesiAkunVersionRef.current;
    const token = await getAccessToken();
    if (sesiVersi !== sesiAkunVersionRef.current) return;
    if (token) {
      setGoogleAccessToken(token);
      setSyncStatus({ pesan: `Beralih ke akun ${target.email || target.displayName}`, status: "sukses" });
      const folderBaru = await periksaDriveOtomatis(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return;
      void prosesAntreanBuktiOffline();
      // Folder yang baru dibuat masih kosong; menariknya hanya akan menimpa pesan penyiapan dengan "0 transaksi".
      if (!folderBaru) await handleTarikDariDrive(true);
    } else {
      setGoogleAccessToken("");
      setSyncPesan(`Berhasil beralih ke ${target.email}. Ketuk Perbarui Akses Drive (1 ketukan) untuk menyinkronkan Drive akun ini.`);
      setSyncStatus({ pesan: `Akses ${target.email} perlu diperbarui (1 ketukan)`, status: "tunggu" });
    }
  };

  const handleTambahAkun = async (): Promise<string | null> => {
    simpanStateAkunSaatIni();
    batalkanSemuaTimerSync();

    setGoogleLoading(true);
    try {
      const res = await googleSignIn({ forceSelectAccount: true });
      if (res) {
        const sesiVersi = sesiAkunVersionRef.current;
        setGoogleUser(res.user);
        setGoogleAccessToken(res.accessToken);
        setDaftarAkunGoogle(ambilDaftarAkun());
        muatUlangSemuaState();
        setDriveContents(null);
        setSyncStatus({ pesan: `Terhubung dengan ${res.user.email}`, status: "sukses" });
        const folderBaru = await periksaDriveOtomatis(res.accessToken);
        if (sesiVersi !== sesiAkunVersionRef.current) return res.accessToken;
        void prosesAntreanBuktiOffline();
        if (!folderBaru) await handleTarikDariDrive(true);
        return res.accessToken;
      }
      return null;
    } catch (err: any) {
      setSyncPesan(`Login Google gagal: ${err.message}`);
      setSyncStatus({ pesan: `Login Google gagal: ${err.message}`, status: "gagal" });
      return null;
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleHapusAkun = async (emailOrUid: string) => {
    batalkanSemuaTimerSync();
    hapusAkunDariDaftar(emailOrUid);
    setDaftarAkunGoogle(ambilDaftarAkun());
    const aktif = ambilAkunAktif();
    if (!aktif) {
      await logoutGoogle(false);
      setGoogleUser(null);
      setGoogleAccessToken("");
      setDriveContents(null);
      muatUlangSemuaState();
    } else {
      await handleBeralihAkun(aktif.email || aktif.uid);
    }
    setSyncStatus({ pesan: "Akun berhasil dihapus dari perangkat ini", status: "sukses" });
  };

  const handleGoogleLogin = async (): Promise<string | null> => {
    return handleTambahAkun();
  };

  const handleGoogleLogout = async () => {
    lupakanTerbukaDiPerangkat();
    simpanStateAkunSaatIni();
    batalkanSemuaTimerSync();
    await logoutGoogle(false);
    setGoogleUser(null);
    setGoogleAccessToken("");
    setDriveContents(null);
    setDaftarAkunGoogle(ambilDaftarAkun());
    muatUlangSemuaState();
    setSyncPesan("Koneksi akun Google diputuskan. Data lokal tetap tersimpan di perangkat.");
    setSyncStatus({ pesan: "", status: "idle" });
  };

  // Sebelum data dihapus dari perangkat: kirim ke Drive. Hanya bila sesi ini sudah menarik isi Drive dengan lengkap; kalau tidak,
  // data lokal bisa belum lengkap dan mengirimnya akan menimpa isi Drive.
  const handleKirimSebelumKeluar = async (): Promise<{ ok: boolean; pesan?: string }> => {
    try {
      const token = await getAccessToken();
      if (!token) return { ok: false, pesan: "Sambungan ke Google Drive tidak aktif." };
      if (!navigator.onLine) return { ok: false, pesan: "Perangkat sedang tidak terhubung ke internet." };
      if (!sudahTarikLengkap() && sedangBersama()) await tarikDuluRef.current?.(true, true);
      if (!sudahTarikLengkap()) {
        return { ok: false, pesan: "Isi Drive belum ditarik lengkap di sesi ini, jadi data tidak dikirim supaya isi Drive tidak tertimpa. Tekan Tarik Data dulu." };
      }
      await kirimSemuaKeDrive(token, transaksiRef.current, asetRef.current, pengaturanRef.current, muatLaporanKegiatanFile());
      syncPendingRef.current = false;
      return { ok: true };
    } catch (err: any) {
      return { ok: false, pesan: `Kirim ke Drive gagal: ${err?.message ?? err}.` };
    }
  };

  // Keluar sekaligus membersihkan perangkat: tanpa ini salinan data tertinggal di browser dan ikut tertulis balik ke Drive
  // (atau terlihat orang lain) pada sambungan berikutnya. Halaman dimuat ulang supaya semua keadaan di memori ikut bersih.
  const handleKeluarDanHapus = async () => {
    lupakanTerbukaDiPerangkat();
    batalkanSemuaTimerSync();
    await logoutGoogle();
    await bersihkanDataPerangkat();
    window.location.reload();
  };

  /** Kirim data lokal ke Drive. `tanpaKonfirmasi`: dipakai sinkronisasi tahan-3-detik, yang sendiri sudah merupakan konfirmasi. Mengembalikan true bila berhasil. */
  const handleKirimKeDrive = async (opsi?: { tanpaKonfirmasi?: boolean }): Promise<boolean> => {
    let token = await getAccessToken({ interactive: true });
    if (!token) {
      token = await handlePerbaruiAksesDrive();
      if (!token) return false;
    }
    const sesiVersi = sesiAkunVersionRef.current;

    // Setelah pasang ulang data lokal bisa kosong: tarik dulu, jangan kirim sebelum isi Drive terbaca lengkap.
    if (!sudahTarikLengkap()) {
      await handleTarikDariDrive(false);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      if (sudahTarikLengkap()) {
        setSyncPesan("Data dari Google Drive ditarik dulu supaya isinya tidak tertimpa. Tekan kirim lagi bila masih ingin menyimpan.");
      } else {
        setSyncPesan(
          "Tarik data dari folder Keuangan dulu sampai berhasil tanpa galat. Sebagian isi Drive belum terbaca, jadi data tidak dikirim supaya isi Drive tidak tertimpa."
        );
        setSyncStatus({ pesan: "Kirim ditahan: tarik data dulu", status: "gagal" });
      }
      return false;
    }

    // Konfirmasi eksplisit untuk tombol manual
    if (!opsi?.tanpaKonfirmasi) {
      const confirmed = window.confirm(
        `Apakah Anda yakin ingin menyinkronkan data lokal ke folder 'Keuangan' di Google Drive?\n\nTindakan ini akan memperbarui:\n- ${transaksiRef.current.length} transaksi ke spreadsheet per tahun\n- ${asetRef.current.length} aset ke file Aset.json\n- Anggaran & pengaturan ke file Pengaturan.json\n- Data kegiatan & pelapor ke file Laporan Kegiatan.json\n\nLanjutkan pembaruan?`
      );
      if (!confirmed) return false;
    }

    setMemuatDrive(true);
    setSyncStatus({ pesan: "Menulis data ke folder Keuangan di Google Drive…", status: "kerja" });

    try {
      let folder = await cariFolderKeuangan(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      if (!folder) {
        const buat = window.confirm(
          "Folder 'Keuangan' belum ada di Google Drive Anda. Buat folder baru 'Keuangan' sekarang?"
        );
        if (!buat) return false;
        folder = (await pastikanFolderKeuangan(token)).folder;
      }
      if (sesiVersi !== sesiAkunVersionRef.current) return false;

      const res = await kirimSemuaKeDrive(
        token,
        transaksiRef.current,
        asetRef.current,
        pengaturanRef.current,
        muatLaporanKegiatanFile()
      );
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      syncPendingRef.current = false;

      const contents = await ambilIsiFolderKeuangan(token, folder.id);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      setDriveContents(contents);

      setSyncPesan(
        `Berhasil disimpan ke Google Drive: ${res.jumlahTrx} transaksi diperbarui di spreadsheet, ${res.jumlahAset} aset disimpan di Aset.json, Pengaturan.json diperbarui, dan Laporan Kegiatan.json disinkronkan.`
      );
      setSyncStatus({ pesan: "Data tersimpan di Google Drive", status: "sukses" });
      setTimeout(() => setSyncStatus({ pesan: "", status: "idle" }), 4000);
      return true;
    } catch (err: any) {
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      if (err instanceof GalatBelumTarik) {
        // Akun lain baru saja mengirim: tarik dulu lalu kirim berjalan sendiri.
        setSyncPesan("Ada perubahan baru di Drive. Data ditarik dulu, lalu dikirim otomatis.");
        jadwalkanAutoSync();
        return true;
      }
      setSyncPesan(`Gagal menyimpan ke Google Drive: ${err.message}`);
      setSyncStatus({ pesan: `Simpan ke Drive gagal: ${err.message}`, status: "gagal" });
      return false;
    } finally {
      if (sesiVersi === sesiAkunVersionRef.current) {
        setMemuatDrive(false);
      }
    }
  };

  /**
   * Sinkronisasi satu langkah (tombol lingkaran di tab Saya): pastikan akses Drive, siapkan folder Keuangan bila belum ada,
   * tarik dan gabungkan isi Drive, lalu kirim hasilnya. Kirim hanya berjalan bila tarik lengkap, jadi isi Drive tidak tertimpa.
   * Mengembalikan true bila seluruh rangkaian berhasil.
   */
  const handleSinkronkanData = async (): Promise<boolean> => {
    let token = await getAccessToken({ interactive: true });
    let sudahPeriksaDanTarik = false;
    if (!token) {
      token = await handlePerbaruiAksesDrive();
      if (!token) return false;
      sudahPeriksaDanTarik = true;
    }
    const sesiVersi = sesiAkunVersionRef.current;
    if (!sudahPeriksaDanTarik) {
      if (!driveContents) await periksaDriveOtomatis(token);
      if (sesiVersi !== sesiAkunVersionRef.current) return false;
      await handleTarikDariDrive(false);
    }
    if (sesiVersi !== sesiAkunVersionRef.current) return false;
    if (!sudahTarikLengkap()) return false;
    return handleKirimKeDrive({ tanpaKonfirmasi: true });
  };

  const handleUbahFotoProfil = useCallback((dataUrl: string | null) => {
    fotoProfilRef.current = dataUrl;
    setFotoProfil(dataUrl);
    simpanFotoProfil(dataUrl);
    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturanRef.current,
      fotoProfil: dataUrl ?? undefined,
      diubah: new Date().toISOString(),
    };
    pengaturanRef.current = pengaturanBaru;
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  }, [jadwalkanAutoSync]);

  const handleSimpanProfilPelapor = useCallback((p: ProfilPelapor) => {
    profilPelaporRef.current = p;
    setProfilPelapor(p);
    simpanProfilPelapor(p);
    jadwalkanAutoSync();
  }, [jadwalkanAutoSync]);

  const handleTambahKegiatan = useCallback(
    (kegiatan: DataKegiatan) => {
      setDaftarKegiatan((prev) => {
        const baru = [...prev.filter((k) => k.id !== kegiatan.id), kegiatan];
        simpanDaftarKegiatan(baru);
        return baru;
      });
      jadwalkanAutoSync();
      jadwalkanAutoSyncDocx([kegiatan.id]);
      jadwalkanAutoTimesheet(kegiatan);
    },
    [jadwalkanAutoSync, jadwalkanAutoSyncDocx, jadwalkanAutoTimesheet]
  );

  const handleUpdateKegiatan = useCallback(
    (kegiatan: DataKegiatan) => {
      setDaftarKegiatan((prev) => {
        const baru = prev.map((k) => (k.id === kegiatan.id ? kegiatan : k));
        simpanDaftarKegiatan(baru);
        return baru;
      });
      jadwalkanAutoSync();
      jadwalkanAutoSyncDocx([kegiatan.id]);
      if (!kegiatan.timesheetId) jadwalkanAutoTimesheet(kegiatan);
    },
    [jadwalkanAutoSync, jadwalkanAutoSyncDocx, jadwalkanAutoTimesheet]
  );

  // Transaction CRUD handlers dengan field diubah dan auto-sync
  // `hapusIds`: transaksi yang ikut dihapus pada penyimpanan yang sama, mis. pemasukan pribadi perdiem yang dilepas.
  const handleSimpanTransaksi = (t: Transaksi | Transaksi[], hapusIds: string[] = []) => {
    const listBaru = Array.isArray(t) ? t : [t];
    const daftarTerupdate = listBaru.map((item) => ({
      ...item,
      diubah: new Date().toISOString(),
    }));

    let hasilTransaksi = [...transaksi];
    for (const item of daftarTerupdate) {
      const idx = hasilTransaksi.findIndex((x) => x.id === item.id);
      if (idx >= 0) {
        hasilTransaksi[idx] = item;
      } else {
        hasilTransaksi = [item, ...hasilTransaksi];
      }
    }

    const dilepas = transaksi.filter((x) => hapusIds.includes(x.id));
    if (dilepas.length > 0) {
      dilepas.forEach((x) => tambahIdTerhapus(x.id));
      hasilTransaksi = hasilTransaksi.filter((x) => !hapusIds.includes(x.id));
    }

    perbaruiTransaksi(hasilTransaksi);
    mainkanUmpanBalik("simpan");
    if (listBaru.length > 0) rayakan(listBaru[0].jenis === "pemasukan" ? "masuk" : "keluar");
    setEditTransaksi(null);
    setCurrentView("riwayat");
    jadwalkanAutoSync();

    // Harga barang yang dipantau (Depresiasi Aset) mengikuti pengeluaran asalnya bila jumlahnya diubah.
    const daftarPantauan = pengaturanRef.current.penyusutan ?? [];
    const pantauanSelaras = daftarPantauan.map((p) => {
      const asal = daftarTerupdate.find((x) => x.id === p.transaksiId && x.jenis === "pengeluaran");
      return asal && asal.jumlah !== p.harga ? { ...p, harga: asal.jumlah, diubah: new Date().toISOString() } : p;
    });
    if (pantauanSelaras.some((p, i) => p !== daftarPantauan[i])) simpanDaftarPenyusutan(pantauanSelaras);

    const affectedKgIds = cariIdKegiatanTerdampak([...daftarTerupdate, ...dilepas]);
    if (affectedKgIds.length > 0) {
      jadwalkanAutoSyncDocx(affectedKgIds);
    }

    for (const item of daftarTerupdate) {
      void prosesUnggahBuktiTransaksi(item);
    }
  };

  // Tahap 25: jadwal Rutin ikut tersinkron ke Drive; yang dihapus dicatat supaya tidak muncul lagi dari Drive atau HP lain.
  const daftarBerulangRef = React.useRef(daftarBerulang);
  daftarBerulangRef.current = daftarBerulang;
  const simpanDaftarBerulangSinkron = (daftar: TransaksiBerulang[]) => {
    tambahItemTerhapus("rutin", idYangHilang(daftarBerulangRef.current, daftar));
    daftarBerulangRef.current = daftar;
    setDaftarBerulang(daftar);
    simpanTransaksiBerulang(daftar);
    jadwalkanAutoSync();
  };

  // Konfirmasi dari banner Riwayat: catat semua jadwal rutin yang transaksinya untuk periode ini belum ada,
  // dengan tanggal, jumlah, kategori, dan dana sesuai jadwalnya.
  const handleTerapkanRutin = () => {
    // Tahap 24: jadwal dengan jumlah berubah dicatat sendiri di menu Rutin setelah jumlahnya diisi.
    const jatuhTempo = daftarBerulang.filter((d) => !d.jumlahBervariasi && apakahJatuhTempo(d, transaksi));
    if (jatuhTempo.length === 0) return;
    handleSimpanTransaksi(jatuhTempo.map((d) => buatTransaksiDariBerulang(d, tanggalJadwalSaatIni(d))));
    const sekarangIso = formatTanggalIso(new Date());
    const daftarBaru = daftarBerulang.map((x) => (jatuhTempo.some((j) => j.id === x.id) ? { ...x, terakhirDiterapkan: sekarangIso } : x));
    simpanDaftarBerulangSinkron(daftarBaru);
  };

  const handleHapusTransaksi = (id: string) => {
    const target = transaksi.find((t) => t.id === id);
    const idsToHapus = [id];
    if (target?.pasanganId) {
      const pasangan = transaksi.find((t) => t.pasanganId === target.pasanganId && t.id !== id);
      if (pasangan) {
        idsToHapus.push(pasangan.id);
      }
    }
    // Perdiem Dana Kegiatan dan pemasukan pribadi otomatisnya satu kesatuan: hapus salah satu, hapus keduanya.
    const pasanganPerdiem = target ? cariPasanganPerdiem(target, transaksi) : undefined;
    if (pasanganPerdiem && !idsToHapus.includes(pasanganPerdiem.id)) {
      idsToHapus.push(pasanganPerdiem.id);
    }

    const affectedKgIds = cariIdKegiatanTerdampak(
      transaksi.filter((t) => idsToHapus.includes(t.id))
    );

    idsToHapus.forEach((hId) => tambahIdTerhapus(hId));
    const baru = transaksi.filter((t) => !idsToHapus.includes(t.id));
    perbaruiTransaksi(baru);
    mainkanUmpanBalik("hapus");
    // Pantauan umur barang milik transaksi yang dihapus ikut dihapus.
    const penyusutanTersisa = (pengaturanRef.current.penyusutan ?? []).filter((x) => !x.transaksiId || !idsToHapus.includes(x.transaksiId));
    if (penyusutanTersisa.length !== (pengaturanRef.current.penyusutan ?? []).length) simpanDaftarPenyusutan(penyusutanTersisa);
    jadwalkanAutoSync();

    if (affectedKgIds.length > 0) {
      jadwalkanAutoSyncDocx(affectedKgIds);
    }
  };

  const handleToggleStatusTalangan = (id: string) => {
    const target = transaksi.find((t) => t.id === id);
    if (!target) return;
    const statusBaru: "belum_diganti" | "sudah_diganti" =
      target.statusTalangan === "sudah_diganti" ? "belum_diganti" : "sudah_diganti";

    const baru: Transaksi[] = transaksi.map((t) => {
      if (t.id === id || (target.pasanganId && t.pasanganId === target.pasanganId)) {
        return {
          ...t,
          statusTalangan: statusBaru,
          diubah: new Date().toISOString(),
        };
      }
      return t;
    });

    perbaruiTransaksi(baru);
    mainkanUmpanBalik("sukses");
    jadwalkanAutoSync();

    const affectedKgIds = cariIdKegiatanTerdampak([target]);
    if (affectedKgIds.length > 0) {
      jadwalkanAutoSyncDocx(affectedKgIds);
    }
  };

  const handleMulaiEditTransaksi = (t: Transaksi) => {
    // Pemasukan pribadi otomatis tidak diubah sendiri: yang dibuka adalah perdiem Dana Kegiatan sumbernya.
    const sumberPerdiem = adalahPemasukanPerdiemOtomatis(t) ? cariPasanganPerdiem(t, transaksi) : undefined;
    setEditDialihkanDariPerdiem(Boolean(sumberPerdiem));
    setEditTransaksi(sumberPerdiem ?? t);
    setCurrentView("tambah");
  };

  // Otomatis sinkronkan Aset.json ke Google Drive saat ada perubahan jika sesi aktif dan isi Drive sudah ditarik lengkap
  const autoSimpanAsetKeDrive = useCallback(
    async (asetTerbaru: AsetItem[]) => {
      const sesiVersi = sesiAkunVersionRef.current;
      try {
        const token = await getAccessToken();
        if (!token || sesiVersi !== sesiAkunVersionRef.current) return;
        const status = cekStatusSesiGoogle();
        if (!status.aktif) return;

        // Jangan menimpa Aset.json di Drive sebelum tarik lengkap di sesi ini selesai. Data bersama selalu lewat tarik
        // lalu kirim, karena akun lain bisa saja baru mengubah asetnya.
        if (!sudahTarikLengkap() || sedangBersama()) {
          jadwalkanAutoSync();
          return;
        }

        let folderId = driveContents?.folder?.id;
        if (!folderId) {
          const folder = await cariFolderKeuangan(token);
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          if (folder) folderId = folder.id;
        }

        if (folderId) {
          const fileAsetId = await simpanAsetKeDrive(
            token,
            folderId,
            driveContents?.fileAset?.id || null,
            asetTerbaru
          );
          if (sesiVersi !== sesiAkunVersionRef.current) return;
          if (driveContents && !driveContents.fileAset) {
            setDriveContents({
              ...driveContents,
              fileAset: { id: fileAsetId, name: "Aset.json", mimeType: "application/json" },
            });
          }
          setSyncStatus({ pesan: "Aset tersinkron otomatis ke Google Drive", status: "sukses" });
          setTimeout(() => setSyncStatus({ pesan: "", status: "idle" }), 2500);
        }
      } catch (e: any) {
        console.warn("Auto-sync aset ke Drive:", e.message);
      }
    },
    [driveContents, jadwalkanAutoSync]
  );

  // Asset CRUD handlers
  const handleTambahAset = (item: AsetItem) => {
    const baru = [...aset, item];
    perbaruiAset(baru);
    mainkanUmpanBalik("simpan");
    rayakan("aset");
    void autoSimpanAsetKeDrive(baru);
    if (item.jenis === "crypto" || item.jenis === "emas") {
      setTimeout(() => {
        void perbaruiHargaPasar();
      }, 50);
    }
  };

  const handleUbahAset = (item: AsetItem) => {
    const baru = aset.map((a) => (a.id === item.id ? item : a));
    perbaruiAset(baru);
    mainkanUmpanBalik("simpan");
    void autoSimpanAsetKeDrive(baru);
    if (item.jenis === "crypto" || item.jenis === "emas") {
      setTimeout(() => {
        void perbaruiHargaPasar();
      }, 50);
    }
  };

  const handleHapusAset = (id: string) => {
    const baru = aset.filter((a) => a.id !== id);
    // Tahap 25: dicatat di Sinkron.json supaya aset ini tidak muncul lagi saat menarik dari Drive.
    tambahItemTerhapus("aset", [id]);
    perbaruiAset(baru);
    mainkanUmpanBalik("hapus");
    void autoSimpanAsetKeDrive(baru);
    jadwalkanAutoSync();
  };

  const handleSimpanHargaManual = (jual: number, buyback?: number) => {
    const baru: DataHarga = {
      ...harga,
      manual: {
        ...(harga.manual || {}),
        emas: {
          jual,
          buyback,
          waktu: new Date().toISOString(),
        },
      },
      waktu: new Date().toISOString(),
    };
    perbaruiHargaState(baru);
  };

  const handleHapusHargaManualEmas = () => {
    const manualLama = { ...(harga.manual || {}) };
    delete manualLama.emas;
    const baru: DataHarga = {
      ...harga,
      manual: Object.keys(manualLama).length > 0 ? manualLama : undefined,
    };
    perbaruiHargaState(baru);
  };

  const handleSimpanHargaManualKoin = (koinId: string, idr: number) => {
    const baru: DataHarga = {
      ...harga,
      manual: {
        ...(harga.manual || {}),
        crypto: {
          ...(harga.manual?.crypto || {}),
          [koinId]: {
            idr,
            waktu: new Date().toISOString(),
          },
        },
      },
      waktu: new Date().toISOString(),
    };
    perbaruiHargaState(baru);
  };

  const handleHapusHargaManualKoin = (koinId: string) => {
    const cryptoManual = { ...(harga.manual?.crypto || {}) };
    delete cryptoManual[koinId];
    const manualBaru = { ...(harga.manual || {}) };
    if (Object.keys(cryptoManual).length > 0) {
      manualBaru.crypto = cryptoManual;
    } else {
      delete manualBaru.crypto;
    }
    const baru: DataHarga = {
      ...harga,
      manual: Object.keys(manualBaru).length > 0 ? manualBaru : undefined,
    };
    perbaruiHargaState(baru);
  };

  const handleSetAnggaran = (nilai: number) => {
    setAnggaran(nilai);
    tulisStorage(BUDGET_KEY, String(nilai));
    const baruPengaturan: PengaturanKeuangan = {
      ...pengaturan,
      anggaranHarian: nilai,
      diubah: new Date().toISOString(),
    };
    setPengaturan(baruPengaturan);
    simpanPengaturan(baruPengaturan);
    jadwalkanAutoSync();
  };

  const handleSetAnggaranKategori = (dana: NamaDana, kategori: string, nilai: number) => {
    const baruPengaturan: PengaturanKeuangan = {
      ...pengaturan,
      anggaranKategori: {
        ...(pengaturan.anggaranKategori || { "Dana Pribadi": {}, "Dana Kegiatan": {} }),
        [dana]: {
          ...(pengaturan.anggaranKategori?.[dana] || {}),
          [kategori]: nilai,
        },
      },
      diubah: new Date().toISOString(),
    };
    setPengaturan(baruPengaturan);
    simpanPengaturan(baruPengaturan);
    jadwalkanAutoSync();
  };

  const handleSimpanUtangPiutang = (item: ItemHutangPiutang) => {
    const ada = daftarUtangPiutang.some((x) => x.id === item.id);
    const baru = ada
      ? daftarUtangPiutang.map((x) => (x.id === item.id ? item : x))
      : [item, ...daftarUtangPiutang];
    setDaftarUtangPiutang(baru);
    simpanUtangPiutang(baru);

    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturan,
      utangPiutang: baru,
      diubah: new Date().toISOString(),
    };
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  const handleHapusUtangPiutang = (id: string) => {
    tambahItemTerhapus("utang", [id]);
    const baru = daftarUtangPiutang.filter((x) => x.id !== id);
    setDaftarUtangPiutang(baru);
    simpanUtangPiutang(baru);

    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturan,
      utangPiutang: baru,
      diubah: new Date().toISOString(),
    };
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  const handleSimpanTargetTabungan = (item: TargetTabunganItem) => {
    const ada = daftarTargetTabungan.some((x) => x.id === item.id);
    const baru = ada
      ? daftarTargetTabungan.map((x) => (x.id === item.id ? item : x))
      : [item, ...daftarTargetTabungan];
    setDaftarTargetTabungan(baru);
    simpanTargetTabungan(baru);
    if (!ada) rayakan("target");

    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturan,
      targetTabungan: baru,
      diubah: new Date().toISOString(),
    };
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  const handleHapusTargetTabungan = (id: string) => {
    tambahItemTerhapus("target", [id]);
    const baru = daftarTargetTabungan.filter((x) => x.id !== id);
    setDaftarTargetTabungan(baru);
    simpanTargetTabungan(baru);

    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturan,
      targetTabungan: baru,
      diubah: new Date().toISOString(),
    };
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  // Pantauan penyusutan dan umur barang disimpan bersama pengaturan (ikut tersinkron ke Drive seperti utang dan target tabungan).
  const simpanDaftarPenyusutan = (baru: ItemPenyusutan[]) => {
    // Tahap 25: pantauan yang hilang dari daftar (dihapus sendiri atau ikut transaksinya) dicatat sebagai terhapus.
    tambahItemTerhapus("penyusutan", idYangHilang(pengaturanRef.current.penyusutan, baru));
    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturanRef.current,
      penyusutan: baru,
      diubah: new Date().toISOString(),
    };
    pengaturanRef.current = pengaturanBaru;
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  const handleSimpanPenyusutan = (item: ItemPenyusutan) => {
    const daftar = pengaturanRef.current.penyusutan ?? [];
    simpanDaftarPenyusutan(daftar.some((x) => x.id === item.id) ? daftar.map((x) => (x.id === item.id ? item : x)) : [item, ...daftar]);
  };

  const handleHapusPenyusutan = (id: string) => {
    simpanDaftarPenyusutan((pengaturanRef.current.penyusutan ?? []).filter((x) => x.id !== id));
  };

  const handleSimpanAppLockConfig = (cfg: AppLockConfig) => {
    // Pemilik baru saja memasang atau mengubah PIN di perangkat ini, jadi perangkat ini tidak perlu diminta PIN lagi.
    if (cfg.enabled) tandaiTerbukaDiPerangkat();
    // Authenticator hanyalah langkah kedua setelah PIN; tanpa kunci aplikasi tidak ada yang memintanya, jadi rahasianya dibuang.
    if (!cfg.enabled) hapusTotp();
    setAppLockConfig(cfg);
    simpanAppLock(cfg);

    const pengaturanBaru: PengaturanKeuangan = {
      ...pengaturan,
      appLock: cfg,
      diubah: new Date().toISOString(),
    };
    setPengaturan(pengaturanBaru);
    simpanPengaturan(pengaturanBaru);
    jadwalkanAutoSync();
  };

  /* ---------- Saran keuangan (Tahap 10, Des 2026) ---------- */
  const [dialogSaranBuka, setDialogSaranBuka] = useState(false);
  usePenutupKembali(dialogSaranBuka, () => setDialogSaranBuka(false));
  // Riwayat untuk saran samar di kotak isian; selalu data sendiri, tidak pernah data keluarga yang sedang dilihat.
  const sumberSaran = React.useMemo(
    () =>
      buatSumberSaran({
        transaksi,
        aset,
        utangPiutang: pengaturan.utangPiutang,
        targetTabungan: pengaturan.targetTabungan,
        penyusutan: pengaturan.penyusutan,
        berulang: daftarBerulang,
        kegiatan: daftarKegiatan,
      }),
    [transaksi, aset, pengaturan.utangPiutang, pengaturan.targetTabungan, pengaturan.penyusutan, daftarBerulang, daftarKegiatan]
  );
  const saranKeuangan = React.useMemo(
    () =>
      susunSaranKeuangan({
        transaksi,
        hariIni: hariIni(),
        anggaranHarian: anggaran,
        utangPiutang: daftarUtangPiutang,
        targetTabungan: daftarTargetTabungan,
        terkumpulTarget: (target) =>
          transaksi
            .filter((t) => isTransaksiUntukTarget(t, target, daftarTargetTabungan.length))
            .reduce((s, t) => s + t.jumlah, 0),
      }),
    [transaksi, anggaran, daftarUtangPiutang, daftarTargetTabungan]
  );
  const kunciSaran = React.useMemo(() => saranKeuangan.map((x) => x.id), [saranKeuangan]);
  // Tanda "Baru" di dialog: saran yang belum dilihat saat dialog dibuka.
  const [saranBaruSaatDibuka, setSaranBaruSaatDibuka] = useState<Set<string>>(new Set());
  const jumlahSaranBaru = useLencanaBaru("saran", kunciSaran, dialogSaranBuka);
  const bukaDialogSaran = useCallback(() => {
    const catatan = (() => {
      try {
        return JSON.parse(localStorage.getItem(KUNCI_LENCANA_DILIHAT) || "{}")?.saran ?? [];
      } catch {
        return [];
      }
    })() as string[];
    const dilihat = new Set(catatan);
    setSaranBaruSaatDibuka(new Set(kunciSaran.filter((k) => !dilihat.has(k))));
    setDialogSaranBuka(true);
  }, [kunciSaran]);

  /* ---------- Tombol kembali (Tahap 9, Des 2026) ----------
   * Kembali menutup panel/dialog terakhir, lalu mundur ke menu yang terakhir dilihat, lalu ke Riwayat, dan di layar
   * awal menanyakan "Keluar dari aplikasi?". APK: peristiwa dari MainActivity. PWA terpasang: entri riwayat penjaga. */
  const [konfirmasiKeluar, setKonfirmasiKeluar] = useState(false);
  const riwayatMenuRef = React.useRef<ViewTab[]>([]);
  const viewSebelumnyaRef = React.useRef<ViewTab>(currentView);
  const sedangMundurRef = React.useRef(false);

  useEffect(() => {
    const sebelumnya = viewSebelumnyaRef.current;
    if (sebelumnya !== currentView) {
      if (sedangMundurRef.current) {
        sedangMundurRef.current = false;
      } else {
        riwayatMenuRef.current = tambahRiwayatMenu(riwayatMenuRef.current, sebelumnya);
      }
      viewSebelumnyaRef.current = currentView;
    }
  }, [currentView]);

  const tanganiTombolKembali = useCallback(() => {
    if (isAppLocked && appLockConfig.enabled) return;
    if (konfirmasiKeluar) {
      setKonfirmasiKeluar(false);
      return;
    }
    if (jalankanPenutupTeratas()) return;
    if (modalPilihanTambahBuka) {
      setModalPilihanTambahBuka(false);
      return;
    }
    if (lihatKeluarga) {
      setLihatKeluarga(null);
      return;
    }
    const mundur = (tujuan: ViewTab) => {
      sedangMundurRef.current = true;
      if (currentView === "tambah") setEditTransaksi(null);
      setCurrentView(tujuan);
      if (tujuan !== "tambah") setLastActiveTab(tujuan);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    const riwayat = riwayatMenuRef.current;
    while (riwayat.length > 0 && riwayat[riwayat.length - 1] === currentView) riwayat.pop();
    const tujuan = riwayat.pop();
    if (tujuan) {
      mundur(tujuan);
      return;
    }
    if (currentView !== "riwayat") {
      mundur("riwayat");
      return;
    }
    mainkanUmpanBalik("ketuk");
    setKonfirmasiKeluar(true);
  }, [isAppLocked, appLockConfig.enabled, konfirmasiKeluar, modalPilihanTambahBuka, lihatKeluarga, currentView]);

  const tanganiRef = React.useRef(tanganiTombolKembali);
  tanganiRef.current = tanganiTombolKembali;
  const pwaKeluarRef = React.useRef(false);

  useEffect(() => {
    const diApk = diAplikasiApk();
    const dariAndroid = () => tanganiRef.current();
    window.addEventListener(PERISTIWA_KEMBALI_ANDROID, dariAndroid);
    // PWA terpasang di Android: satu entri penjaga supaya tombol kembali tidak langsung menutup aplikasi.
    const pakaiPenjaga = !diApk && apakahPwaLayarPenuh();
    const onPopState = () => {
      if (pwaKeluarRef.current) return;
      tanganiRef.current();
      window.history.pushState({ penjagaKembali: true }, "");
    };
    if (pakaiPenjaga) {
      window.history.pushState({ penjagaKembali: true }, "");
      window.addEventListener("popstate", onPopState);
    }
    return () => {
      window.removeEventListener(PERISTIWA_KEMBALI_ANDROID, dariAndroid);
      if (pakaiPenjaga) window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const keluarAplikasi = async () => {
    setKonfirmasiKeluar(false);
    if (diAplikasiApk()) {
      try {
        await NavigasiKeuangan.keluar();
      } catch {
        // APK lama tanpa plugin navigasi: biarkan pengguna menutup aplikasi sendiri
      }
      return;
    }
    // PWA: lepas entri penjaga lalu coba tutup jendela; bila peramban menolak, tekan kembali sekali lagi menutupnya.
    pwaKeluarRef.current = true;
    window.history.back();
    window.setTimeout(() => window.close(), 150);
  };

  return (
    <PenyediaSaran value={sumberSaran}>
      <div className={`app-layout${lihatKeluarga ? " app-layout--lihat-keluarga" : ""}`}>
        <aside className="sidebar" aria-label="Bilah navigasi samping">
          <Sidebar
            currentView={currentView === "tambah" ? lastActiveTab : currentView}
            onSelectView={(v) => {
              if (editTransaksi) setEditTransaksi(null);
              setCurrentView(v);
              setLastActiveTab(v);
              window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
            }}
            onBukaMenuTambah={() => {
              setEditTransaksi(null);
              setInitialScanMode(null);
              setCurrentView("tambah");
            }}
            karakter={karakter}
            lencanaSaya={jumlahPerhatianDepresiasi + jumlahPengeluaranRutinBelumDicatat}
            preferensi={preferensi}
          />
        </aside>

        <div className="main-content-wrapper">
          <Topbar
            karakter={karakter}
            bulanTerpilih={bulanTerpilih}
            onPilihBulan={setBulanTerpilih}
            transaksi={lihatKeluarga ? lihatKeluarga.transaksi : transaksi}
            preferensi={preferensi}
            profilPengguna={
              lihatKeluarga
                ? {
                    nama: lihatKeluarga.salinan.pemilik.nama,
                    email: "Mode hanya lihat · Keluarga",
                    foto: null,
                    driveTerhubung: true,
                  }
                : {
                    nama:
                      akunTitikTapak?.nama ||
                      googleUser?.displayName ||
                      profilPelapor.nama?.trim() ||
                      "Pengguna Lokal",
                    email:
                      akunTitikTapak?.email ||
                      googleUser?.email ||
                      "Ketuk untuk kelola profil & Google Drive",
                    foto: fotoProfil || googleUser?.photoURL || null,
                    driveTerhubung: Boolean(googleUser),
                  }
            }
            sensorRingkasan={Boolean(lihatKeluarga && adaDanaTersensor(lihatKeluarga.salinan.izin))}
            onBukaSaran={lihatKeluarga ? undefined : bukaDialogSaran}
            jumlahSaranBaru={lihatKeluarga ? 0 : jumlahSaranBaru}
            onBukaAkun={() => {
              setLihatKeluarga(null);
              setArahGeser(null);
              setBukaAkunSaya(true);
              setLastActiveTab("saya");
              setCurrentView("saya");
              window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
            }}
          />

          <IndikatorTarikSegarkan jarak={tarikLayar.jarak} keadaan={tarikLayar.keadaan} />
          <main className="container" data-geser={arahGeser ?? undefined}>
            {!lihatKeluarga && tautanBersamaAktif() && (
              <div className="banner-data-bersama no-print" role="status" data-testid="banner-data-bersama">
                Data bersama {tautanBersamaAktif()!.pemilikNama}
              </div>
            )}
            {lihatKeluarga && (
              <div className="banner-lihat-keluarga no-print" role="status">
                <span>
                  Melihat data <strong>{lihatKeluarga.salinan.pemilik.nama}</strong> · hanya lihat
                </span>
                <button
                  type="button"
                  className="banner-lihat-keluarga__keluar"
                  onClick={() => {
                    setLihatKeluarga(null);
                    setCurrentView("saya");
                    setLastActiveTab("saya");
                  }}
                >
                  Keluar
                </button>
              </div>
            )}
            {lihatKeluarga && (
              <div className="ringkas-dana-keluarga no-print" data-testid="ringkas-dana-keluarga">
                {ringkasDanaDibagikan(lihatKeluarga.transaksi, lihatKeluarga.salinan.izin, bulanTerpilih).map((r) => (
                  <div key={r.dana} className={`ringkas-dana-keluarga__ubin${r.saldo === null ? " ringkas-dana-keluarga__ubin--sensor" : ""}`}>
                    <span>{LABEL_DANA[r.dana]}</span>
                    <strong className={r.saldo !== null && r.saldo < 0 ? "negative" : undefined}>
                      {r.saldo === null ? "Rp *****" : formatRupiah(r.saldo)}
                    </strong>
                    <small>{r.saldo === null ? "tidak dibagikan" : "saldo bulan ini"}</small>
                  </div>
                ))}
              </div>
            )}
            {(currentView === "riwayat" || (currentView === "tambah" && lastActiveTab === "riwayat")) && (
              <div className={currentView === "tambah" ? "view-bg-pc-only" : undefined}>
                {currentView === "riwayat" && !lihatKeluarga && kelompokGanda.length > 0 && catatanMencurigakan.length === 0 && (
                  <KartuDataGanda
                    jumlahKelompok={kelompokGanda.length}
                    jumlahLebih={kelompokGanda.reduce((n, k) => n + k.anggota.length - 1, 0)}
                    onPeriksa={() => setModalGandaBuka(true)}
                    onAbaikan={abaikanDataGanda}
                  />
                )}
                {currentView === "riwayat" && !lihatKeluarga && catatanMencurigakan.length > 0 && (
                  <KartuCatatanMencurigakan
                    daftar={catatanMencurigakan}
                    onHapus={hapusCatatanMencurigakan}
                    onAbaikan={abaikanCatatanMencurigakan}
                  />
                )}
                <RiwayatView
                  transaksi={lihatKeluarga ? lihatKeluarga.transaksi : transaksi}
                  bulanTerpilih={bulanTerpilih}
                  anggaran={anggaran}
                  syncStatus={syncStatus}
                  onEdit={handleMulaiEditTransaksi}
                  onDelete={handleHapusTransaksi}
                  onToggleStatusTalangan={handleToggleStatusTalangan}
                  onGeserBulan={(delta) => {
                    const [th, bl] = bulanTerpilih.split("-").map(Number);
                    const d = new Date(th, bl - 1 + delta, 1);
                    setBulanTerpilih(
                      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
                    );
                  }}
                  rutinBelumDicatat={lihatKeluarga ? [] : rutinBelumDicatat}
                  onTerapkanRutin={handleTerapkanRutin}
                  daftarUtangPiutang={lihatKeluarga ? [] : daftarUtangPiutang}
                  onSimpanUtangPiutang={handleSimpanUtangPiutang}
                  onHapusUtangPiutang={handleHapusUtangPiutang}
                  daftarBerulang={lihatKeluarga ? [] : daftarBerulang}
                  onCatatPembayaranUtang={(t) => handleSimpanTransaksi(t)}
                  daftarTargetTabungan={lihatKeluarga ? [] : daftarTargetTabungan}
                  onSimpanTargetTabungan={handleSimpanTargetTabungan}
                  onHapusTargetTabungan={handleHapusTargetTabungan}
                  daftarPenyusutan={lihatKeluarga ? [] : pengaturan.penyusutan ?? []}
                  onBukaUmurBarang={() => {
                    setArahGeser(null);
                    setBukaDepresiasiSaya(true);
                    setLastActiveTab("saya");
                    setCurrentView("saya");
                    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                  }}
                  onBukaTambahTabungan={(targetId, _targetNama) => {
                    setTargetTabunganAwalId(targetId);
                    setEditTransaksi(null);
                    setInitialScanMode(null);
                    setCurrentView("tambah");
                  }}
                  googleToken={googleAccessToken || undefined}
                  onPerbaruiAksesDrive={async () => {
                    await handlePerbaruiAksesDrive();
                  }}
                  bacaSaja={Boolean(lihatKeluarga)}
                  preferensi={preferensi}
                />
              </div>
            )}

            {(currentView === "aset" || (currentView === "tambah" && lastActiveTab === "aset")) && (
              <div className={currentView === "tambah" ? "view-bg-pc-only" : undefined}>
                {lihatKeluarga ? (
                  <div className="card">
                    <p className="help" style={{ margin: 0 }}>
                      Aset {lihatKeluarga.salinan.pemilik.nama} tidak ikut dibagikan. Yang bisa dilihat hanya riwayat dan grafik
                      transaksinya.
                    </p>
                  </div>
                ) : (
                <AsetView
                  aset={aset}
                  harga={harga}
                  onTambahAset={handleTambahAset}
                  onUbahAset={handleUbahAset}
                  onHapusAset={handleHapusAset}
                  onPerbaruiHarga={() => perbaruiHargaPasar(true)}
                  galatHarga={galatHarga}
                  onSimpanHargaManual={handleSimpanHargaManual}
                  onHapusHargaManualEmas={handleHapusHargaManualEmas}
                  onSimpanHargaManualKoin={handleSimpanHargaManualKoin}
                  onHapusHargaManualKoin={handleHapusHargaManualKoin}
                  memuatHarga={memuatHarga}
                  googleUser={googleUser}
                  onTarikDrive={handleTarikDariDrive}
                  onKirimDrive={() => void handleKirimKeDrive()}
                  memuatDrive={memuatDrive}
                  preferensi={preferensi}
                  onUbahPreferensi={handleUbahPreferensi}
                />
                )}
              </div>
            )}

            {(currentView === "pengaturan" || (currentView === "tambah" && lastActiveTab === "pengaturan")) && (
              <div className={currentView === "tambah" ? "view-bg-pc-only" : undefined}>
                <section className="view" id="view-pengaturan" data-view="pengaturan">
                  <PengaturanView
                    preferensi={preferensi}
                    onUbahPreferensi={handleUbahPreferensi}
                    anggaranHarian={anggaran}
                    onSimpanAnggaranHarian={handleSetAnggaran}
                  />
                </section>
              </div>
            )}

            {(currentView === "grafik" || (currentView === "tambah" && lastActiveTab === "grafik")) && (
              <div className={currentView === "tambah" ? "view-bg-pc-only" : undefined}>
                <div className="saya-appbar no-print" style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className="saya-kembali"
                    onClick={() => {
                      mainkanUmpanBalik("ketuk");
                      setCurrentView("saya");
                    }}
                    aria-label="Kembali ke Menu"
                  >
                    <ArrowLeft size={22} strokeWidth={2.6} />
                  </button>
                  <span
                    className="saya-appbar-ikon"
                    data-app="grafik"
                    style={{ "--ikon-1": "#226CE0", "--ikon-2": "#226CE0" } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    <BarChart3 size={18} strokeWidth={2.4} />
                  </span>
                  <h2 className="saya-appbar-judul">Grafik</h2>
                </div>
                <GrafikView
                  transaksi={lihatKeluarga ? lihatKeluarga.transaksi : transaksi}
                  bulanTerpilih={bulanTerpilih}
                  anggaran={anggaran}
                  onSetAnggaran={handleSetAnggaran}
                  anggaranKategori={pengaturan.anggaranKategori}
                  onSetAnggaranKategori={handleSetAnggaranKategori}
                />
              </div>
            )}

            {(currentView === "saya" || (currentView === "tambah" && lastActiveTab === "saya")) && (
              <div className={currentView === "tambah" ? "view-bg-pc-only" : undefined}>
                <SayaView
                  tema={tema}
                  karakter={karakter}
                  onGantiTema={setTema}
                  onGantiKarakter={setKarakter}
                  preferensi={preferensi}
                  onUbahPreferensi={handleUbahPreferensi}
                  anggaranHarian={anggaran}
                  onSimpanAnggaranHarian={handleSetAnggaran}
                  onBukaGrafik={() => setCurrentView("grafik")}
                  onBukaPengaturan={() => setCurrentView("pengaturan")}
                  googleUser={googleUser}
                  googleLoading={googleLoading}
                  onGoogleLogin={async () => {
                    await handleGoogleLogin();
                  }}
                  onGoogleLogout={handleGoogleLogout}
                  daftarAkunGoogle={daftarAkunGoogle}
                  onBeralihAkun={handleBeralihAkun}
                  onTambahAkun={handleTambahAkun}
                  onHapusAkun={handleHapusAkun}
                  onKirimSebelumKeluar={handleKirimSebelumKeluar}
                  onKeluarDanHapus={handleKeluarDanHapus}
                  akunTitikTapak={akunTitikTapak}
                  onLihatAplikasiKeluarga={(data) => {
                    setLihatKeluarga(data);
                    setCurrentView("riwayat");
                    setLastActiveTab("riwayat");
                    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                  }}
                  masukTitikTapakAktif={masukTitikTapakAktif()}
                  onKeluarTitikTapak={() => {
                    lupakanTerbukaDiPerangkat();
                    keluarAkunTitikTapak();
                    setAkunTitikTapak(null);
                  }}
                  onResetData={async () => {
                    if (googleUser) {
                      if (memuatDrive) throw new Error("Sinkronisasi sedang berjalan. Tunggu sampai selesai, lalu ulangi reset.");
                      // Tahap 26: kosongkan juga isi folder Keuangan di Drive, supaya sinkron berikutnya tidak menarik data lama.
                      batalkanSemuaTimerSync();
                      let token = await getAccessToken({ interactive: true });
                      if (!token) token = await handlePerbaruiAksesDrive();
                      if (!token) {
                        throw new Error("Akses Google Drive diperlukan untuk mengosongkan data di Drive. Masuk lagi lalu ulangi reset.");
                      }
                      const hasil = await resetIsiDrive(token);
                      if (hasil.folderId) simpanResetTerlihat(hasil.folderId, hasil.resetPada);
                      await handleKeluarDanHapus();
                    } else {
                      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
                      await bersihkanDataPerangkat();
                      window.location.reload();
                    }
                  }}
                  onSambungkanBersama={handleSambungkanBersama}
                  onPutuskanBersama={handlePutuskanBersama}
                  onTarikBersama={async () => tarikDuluRef.current?.(true)}
                  driveContents={driveContents}
                  memuatDrive={memuatDrive}
                  onPeriksaDrive={async () => {
                    let token = await getAccessToken({ interactive: true });
                    if (!token) token = await handlePerbaruiAksesDrive();
                    if (token) await periksaDriveOtomatis(token);
                    else alert("Silakan masuk dengan Google terlebih dahulu.");
                  }}
                  onTarikDariDrive={handleTarikDariDrive}
                  onKirimKeDrive={async () => {
                    await handleKirimKeDrive();
                  }}
                  onSinkronkan={handleSinkronkanData}
                  onPerbaruiAksesDrive={handlePerbaruiAksesDrive}
                  transaksi={transaksi}
                  aset={aset}
                  syncStatusPesan={syncPesan}
                  onBukaTransaksiBerulang={() => {
                    setBerulangDiubah(null);
                    setModalBerulangBuka(true);
                  }}
                  onUbahTransaksiBerulang={(item) => {
                    setBerulangDiubah(item);
                    setModalBerulangBuka(true);
                  }}
                  daftarBerulang={daftarBerulang}
                  onSimpanDaftarBerulang={(daftar) => {
                    simpanDaftarBerulangSinkron(daftar);
                  }}
                  onCatatTransaksiRutin={(t) => handleSimpanTransaksi(t)}
                  jumlahTransaksiBerulang={daftarBerulang.filter((d) => d.aktif).length}
                  jumlahRutinBelumDicatat={jumlahPengeluaranRutinBelumDicatat}
                  appLockConfig={appLockConfig}
                  onSimpanAppLockConfig={handleSimpanAppLockConfig}
                  profilPelapor={profilPelapor}
                  onSimpanProfilPelapor={handleSimpanProfilPelapor}
                  daftarKegiatan={daftarKegiatan}
                  onUpdateKegiatan={handleUpdateKegiatan}
                  onTambahKegiatan={handleTambahKegiatan}
                  googleToken={googleAccessToken || undefined}
                  ambilToken={getAccessToken}
                  daftarPenyusutan={pengaturan.penyusutan ?? []}
                  onSimpanPenyusutan={handleSimpanPenyusutan}
                  onHapusPenyusutan={handleHapusPenyusutan}
                  bukaDepresiasi={bukaDepresiasiSaya}
                  onDepresiasiDibuka={() => setBukaDepresiasiSaya(false)}
                  fotoProfil={fotoProfil}
                  onUbahFotoProfil={handleUbahFotoProfil}
                  bukaAkun={bukaAkunSaya}
                  onAkunDibuka={() => setBukaAkunSaya(false)}
                />
              </div>
            )}

            {currentView === "tambah" && (
              <TambahView
                editTransaksi={editTransaksi}
                dialihkanDariPerdiemPribadi={Boolean(editTransaksi) && editDialihkanDariPerdiem}
                onSimpan={(trx, hapusIds, opsi) => {
                  handleSimpanTransaksi(trx, hapusIds);
                  setTargetTabunganAwalId("");
                  setCurrentView(lastActiveTab);
                  // Pembelian baru yang tampak tahan lama: tawarkan untuk dihitung depresiasinya (hanya yang disetujui masuk daftar),
                  // kecuali pengguna sudah memutuskan lewat kotak centang di formulir.
                  if (!editTransaksi && !Array.isArray(trx) && !opsi?.sudahMemutuskanDepresiasi) {
                    const tawaran = nilaiTawaranDepresiasi(trx);
                    if (tawaran.tawar) setDialogDepresiasi({ jenis: "tawaran", transaksi: trx, preset: tawaran.preset, alasan: tawaran.alasan });
                  }
                }}
                onBatalEdit={() => {
                  setEditTransaksi(null);
                  setInitialScanMode(null);
                  setInitialScanFile(null);
                  setTargetTabunganAwalId("");
                  setCurrentView(lastActiveTab);
                }}
                initialScanMode={initialScanMode}
                onResetInitialScanMode={() => setInitialScanMode(null)}
                initialScanFile={initialScanFile}
                onResetInitialScan={() => setInitialScanFile(null)}
                daftarTransaksi={transaksi}
                daftarTargetTabungan={daftarTargetTabungan}
                targetTabunganAwalId={targetTabunganAwalId}
                daftarKegiatan={daftarKegiatan}
                onTambahKegiatan={handleTambahKegiatan}
                daftarPenyusutan={pengaturan.penyusutan ?? []}
                onSimpanPenyusutan={handleSimpanPenyusutan}
                onHapusPenyusutan={handleHapusPenyusutan}
              />
            )}
          </main>
        </div>
      </div>

      <PemberitahuanPembaruan />
      <Perayaan />
      <PengintipCuan halaman={currentView} />

      <Navbar
        currentView={currentView}
        onSelectView={(v) => {
          if (v === "tambah" && editTransaksi) {
            setEditTransaksi(null);
          }
          setArahGeser(null);
          setCurrentView(v);
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        }}
        onBukaMenuTambah={() => setModalPilihanTambahBuka(true)}
        lencanaSaya={jumlahPerhatianDepresiasi + jumlahPengeluaranRutinBelumDicatat}
        preferensi={preferensi}
      />

      {/* Modal Pilihan Pengisian Struk Belanja / Transaksi saat Ikon Plus Ditekan */}
      {modalPilihanTambahBuka && (
        <div
          className="modal-backdrop neo-modal-backdrop"
          onClick={() => setModalPilihanTambahBuka(false)}
        >
          <div
            className="card neo-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", display: "flex", alignItems: "center", gap: "8px" }}>
                <span><Simbol e="➕" /></span> Tambah Transaksi
              </h3>
              <button
                type="button"
                className="btn-ikon"
                onClick={() => setModalPilihanTambahBuka(false)}
                aria-label="Tutup"
                style={{ fontSize: "1.2rem", lineHeight: 1 }}
              >
                <Simbol e="✕" />
              </button>
            </div>

            <p className="help" style={{ margin: "0 0 16px", fontSize: "0.85rem" }}>
              Pilih metode pencatatan transaksi:
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <label className="btn-pilihan-tambah">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    mainkanUmpanBalik("ketuk");
                    setModalPilihanTambahBuka(false);
                    setInitialScanMode(null);
                    setInitialScanFile(file);
                    setEditTransaksi(null);
                    setCurrentView("tambah");
                  }}
                />
                <span className="pilihan-ikon"><Simbol e="📸" /></span>
                <div className="pilihan-teks">
                  <strong>Foto / Scan Struk (Kamera HP)</strong>
                  <span>Buka kamera bawaan HP untuk foto atau scan struk langsung ke pengeluaran</span>
                </div>
                <span className="pilihan-panah"><Simbol e="→" /></span>
              </label>

              <label className="btn-pilihan-tambah">
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    mainkanUmpanBalik("ketuk");
                    setModalPilihanTambahBuka(false);
                    setInitialScanMode(null);
                    setInitialScanFile(file);
                    setEditTransaksi(null);
                    setCurrentView("tambah");
                  }}
                />
                <span className="pilihan-ikon"><Simbol e="🖼" /></span>
                <div className="pilihan-teks">
                  <strong>Pilih Foto / Scan Struk (Galeri)</strong>
                  <span>Pilih foto atau hasil scan struk dari galeri HP untuk masuk ke pengeluaran</span>
                </div>
                <span className="pilihan-panah"><Simbol e="→" /></span>
              </label>

              <button
                type="button"
                className="btn-pilihan-tambah manual"
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  setModalPilihanTambahBuka(false);
                  setInitialScanMode(null);
                  setInitialScanFile(null);
                  setEditTransaksi(null);
                  setCurrentView("tambah");
                }}
              >
                <span className="pilihan-ikon"><Simbol e="✍" /></span>
                <div className="pilihan-teks">
                  <strong>Isi Formulir Manual</strong>
                  <span>Ketik nominal, kategori, dan uraian secara manual</span>
                </div>
                <span className="pilihan-panah"><Simbol e="→" /></span>
              </button>
            </div>
          </div>
        </div>
      )}

      {modalGandaBuka && (
        <DataGandaModal kelompok={kelompokGanda} onHapus={hapusDataGanda} onTutup={() => setModalGandaBuka(false)} />
      )}
      {dialogDepresiasi && (
        <DialogDepresiasi
          mode={dialogDepresiasi}
          onSimpan={(item) => {
            handleSimpanPenyusutan(item);
            setDialogDepresiasi(null);
          }}
          onTutup={() => setDialogDepresiasi(null)}
        />
      )}
      <TransaksiBerulangModal
        isOpen={modalBerulangBuka}
        onClose={() => {
          setModalBerulangBuka(false);
          setBerulangDiubah(null);
        }}
        itemUbah={berulangDiubah}
        daftarBerulang={daftarBerulang}
        onSimpanDaftar={(daftar) => {
          simpanDaftarBerulangSinkron(daftar);
        }}
      />

      {/* Layar masuk dengan akun Titik Tapak (sekali per perangkat) */}
      {!akunTitikTapak && masukTitikTapakAktif() && <LayarMasukTitikTapak onMasuk={setAkunTitikTapak} />}

      {dialogSaranBuka && (
        <DialogSaranKeuangan
          saran={saranKeuangan}
          baru={saranBaruSaatDibuka}
          onTutup={() => setDialogSaranBuka(false)}
          onBukaAkun={() => {
            setDialogSaranBuka(false);
            setLihatKeluarga(null);
            setArahGeser(null);
            setBukaAkunSaya(true);
            setLastActiveTab("saya");
            setCurrentView("saya");
            window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
          }}
        />
      )}

      {/* Konfirmasi keluar dari tombol kembali (Tahap 9) */}
      {konfirmasiKeluar && (
        <div className="modal-backdrop konfirmasi-keluar-latar" role="dialog" aria-modal="true" aria-labelledby="judul-konfirmasi-keluar">
          <div className="card konfirmasi-keluar">
            <h2 id="judul-konfirmasi-keluar" className="konfirmasi-keluar__judul">Keluar dari aplikasi?</h2>
            <div className="konfirmasi-keluar__tombol">
              <button type="button" className="btn-secondary" autoFocus onClick={() => setKonfirmasiKeluar(false)}>
                Tidak
              </button>
              <button type="button" className="btn-primary" onClick={() => void keluarAplikasi()}>
                Ya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layar Kunci Aplikasi (PIN 4–6 digit & WebAuthn Biometrik) */}
      {isAppLocked && appLockConfig.enabled && (
        <AppLockModal
          config={appLockConfig}
          fotoProfil={fotoProfil || googleUser?.photoURL || null}
          namaPengguna={akunTitikTapak?.nama || googleUser?.displayName || profilPelapor?.nama || "Pengguna Lokal"}
          onUnlock={() => {
            tandaiTerbukaDiPerangkat();
            setIsAppLocked(false);
          }}
        />
      )}
    </PenyediaSaran>
  );
}
