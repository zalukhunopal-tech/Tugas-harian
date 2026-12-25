import { aksesDriveAkunAktif, mintaAksesDrivePenuh } from "../lib/googleAuth";
import { MoreHorizontal, QrCode, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSaatSegarkan } from "../lib/tarikSegarkan";
import { Eye, ScanLine, ShieldAlert } from "lucide-react";
import { Simbol } from "./Simbol";
import type { User } from "firebase/auth";
import { Transaksi } from "../types";
import type { KeuanganDriveContents } from "../lib/gdriveSync";
import {
  BerkasKeuangan,
  DanaBerbagi,
  KodeAnggota,
  LABEL_DANA,
  PemilikDibagikan,
  RencanaBerbagi,
  SEMUA_DANA,
  adalahEmail,
  akunPemilikDariIzin,
  berkasTautanPublik,
  buatKodeAnggota,
  kelompokkanDibagikan,
  rencanaBerbagi,
  ringkasAnggota,
} from "../lib/berbagi";
import {
  ambilIzinBerkas,
  bacaDataDibagikan,
  batasiTautanPublik,
  daftarDibagikanKeSaya,
  muatBerkasKeuangan,
  tautanBerkas,
  terapkanRencana,
} from "../lib/berbagiDrive";
import {
  SalinanSaya,
  SalinanUntukSaya,
  bacaSalinanDibagikan,
  daftarSalinanSaya,
  daftarSalinanUntukSaya,
  hapusSalinan,
  tulisSalinan,
} from "../lib/berbagiSalinanDrive";
import type { SalinanBerbagi } from "../lib/berbagiSalinan";
import { tautanBersamaAktif } from "../lib/dataBersama";
import {
  AnggotaBersama,
  UndanganBersama,
  cabutKelolaBersama,
  daftarAnggotaBersama,
  daftarUndanganBersama,
  izinkanKelolaBersama,
} from "../lib/dataBersamaDrive";
import { KodeQR } from "./KodeQR";
import { usePenutupKembali } from "../lib/tombolKembali";
import { PemindaiKode } from "./PemindaiKode";

interface KeluargaViewProps {
  googleUser: User | null;
  /** Token Google saat ini (di mode artefak: pengganti yang dipahami konektor). */
  ambilToken: () => Promise<string | null>;
  driveContents: KeuanganDriveContents | null;
  /** Nama untuk kode saya bila pengguna belum mengisi sendiri. */
  namaPelapor?: string;
  onPeriksaDrive: () => Promise<void>;
  /** Transaksi saya sendiri: sumber salinan bersensor yang dibagikan. */
  transaksi: Transaksi[];
  /** Buka tampilan aplikasi milik orang yang terhubung (baca saja). */
  onLihatAplikasi?: (data: { salinan: SalinanBerbagi; transaksi: Transaksi[] }) => void;
  /** Tahap 14: perbarui akses Drive (1 jam dari Google) langsung dari menu Keluarga. Mengembalikan token baru atau null. */
  onPerbaruiAksesDrive?: () => Promise<string | null | void>;
  /** Tahap 27: pakai data milik akun lain; `gabungkan` = salin juga catatan saya ke sana. */
  onSambungkanBersama?: (undangan: UndanganBersama, gabungkan: boolean) => Promise<void>;
  /** Kembali ke data sendiri. False bila dibatalkan. */
  onPutuskanBersama?: () => Promise<boolean>;
  /** Tarik ulang sesudah folder mulai dipakai bersama. */
  onTarikBersama?: () => Promise<void>;
}

const KUNCI_NAMA = "keuangan_nama_tampil";
const KUNCI_EMAIL = "keuangan_email_saya";
const KUNCI_NAMA_ANGGOTA = "keuangan_nama_anggota";

function bacaLokal(kunci: string): string {
  try {
    return localStorage.getItem(kunci) ?? "";
  } catch {
    return "";
  }
}

function tulisLokal(kunci: string, nilai: string): void {
  try {
    localStorage.setItem(kunci, nilai);
  } catch {
    // penyimpanan tidak tersedia; isian hanya berlaku selama halaman terbuka
  }
}

/** Nama anggota dari kode QR yang pernah dipindai di perangkat ini: dipakai bila Google tidak memberi nama untuk izinnya. */
function bacaNamaAnggota(): Record<string, string> {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_NAMA_ANGGOTA) || "{}");
    return d && typeof d === "object" ? (d as Record<string, string>) : {};
  } catch {
    return {};
  }
}

const pesanGalat = (err: unknown): string => (err instanceof Error ? err.message : String(err));


interface SaklarProps {
  label: string;
  /** "mixed" untuk sebagian (mis. hanya beberapa tahun terbuka). */
  nilai: boolean | "mixed";
  onUbah: () => void;
  nonaktif?: boolean;
  keterangan?: string;
}

const Saklar: React.FC<SaklarProps> = ({ label, nilai, onUbah, nonaktif, keterangan }) => (
  <button
    type="button"
    role="switch"
    aria-checked={nilai}
    aria-label={label}
    className={`saklar ${nilai === true ? "nyala" : nilai === "mixed" ? "sebagian" : ""}`}
    disabled={nonaktif}
    onClick={onUbah}
  >
    <span className="saklar-teks">
      {label}
      {keterangan && <small>{keterangan}</small>}
    </span>
    <span className="saklar-rel" aria-hidden="true">
      <span className="saklar-bulat" />
    </span>
  </button>
);

export const KeluargaView: React.FC<KeluargaViewProps> = ({
  googleUser,
  ambilToken,
  driveContents,
  namaPelapor,
  onPeriksaDrive,
  transaksi,
  onLihatAplikasi,
  onPerbaruiAksesDrive,
  onSambungkanBersama,
  onPutuskanBersama,
  onTarikBersama,
}) => {
  // Tahap 27: kelola data bersama.
  const [tautan, setTautan] = useState(() => tautanBersamaAktif());
  const [anggotaBersama, setAnggotaBersama] = useState<AnggotaBersama[]>([]);
  const [undangan, setUndangan] = useState<UndanganBersama[]>([]);
  const [undanganDipilih, setUndanganDipilih] = useState<UndanganBersama | null>(null);
  const [caraHubung, setCaraHubung] = useState<"lihat" | "bersama">("lihat");
  const [perluAkses, setPerluAkses] = useState(false);
  const [memperbarui, setMemperbarui] = useState(false);
  const [salinanSaya, setSalinanSaya] = useState<SalinanSaya[] | null>(null);
  const [salinanUntukSaya, setSalinanUntukSaya] = useState<SalinanUntukSaya[] | null>(null);
  // Tahap 7: akun dengan akses dasar tidak bisa membaca berkas yang dibagikan orang lain sampai memberi akses penuh.
  const [aksesDasar, setAksesDasar] = useState(() => aksesDriveAkunAktif() === "dasar");
  const [memintaAkses, setMemintaAkses] = useState(false);
  const [membuka, setMembuka] = useState<string | null>(null);
  const [berkas, setBerkas] = useState<BerkasKeuangan[] | null>(null);
  const [folderPublik, setFolderPublik] = useState(false);
  const [galatBerkas, setGalatBerkas] = useState("");
  const [kelompok, setKelompok] = useState<PemilikDibagikan[] | null>(null);
  const [galatDibagikan, setGalatDibagikan] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const [pindai, setPindai] = useState(false);
  const [tamu, setTamu] = useState<KodeAnggota | null>(null);
  const [pilihan, setPilihan] = useState<Record<DanaBerbagi, boolean>>({ pribadi: false, kegiatan: true });
  const [cabutManual, setCabutManual] = useState<Array<{ email: string; nama: string; berkas: BerkasKeuangan[] }>>([]);
  const [nama, setNama] = useState(() => bacaLokal(KUNCI_NAMA));
  const [emailManual, setEmailManual] = useState(() => bacaLokal(KUNCI_EMAIL));
  const [namaAnggota, setNamaAnggota] = useState<Record<string, string>>(bacaNamaAnggota);
  // Tahap 15: lembar Kode saya dan menu ⋯ (Putuskan) per anggota. Tombol kembali Android menutupnya lebih dulu.
  const [lembarKode, setLembarKode] = useState(false);
  const [menuTerbuka, setMenuTerbuka] = useState<string | null>(null);
  usePenutupKembali(lembarKode, () => setLembarKode(false));
  usePenutupKembali(menuTerbuka !== null, () => setMenuTerbuka(null));
  useEffect(() => {
    if (!menuTerbuka) return;
    const tutup = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".kel-menu")) setMenuTerbuka(null);
    };
    document.addEventListener("pointerdown", tutup);
    return () => document.removeEventListener("pointerdown", tutup);
  }, [menuTerbuka]);

  const muat = useCallback(async () => {
    if (!googleUser) return;
    setMemuat(true);
    setGalatBerkas("");
    setGalatDibagikan("");
    try {
      const token = await ambilToken();
      if (!token) {
        // Tahap 14: akses Drive dari Google habis setelah 1 jam. Tombol perbarui tampil di sini (tanpa ke menu Sinkron).
        setPerluAkses(true);
        return;
      }
      setPerluAkses(false);
      const terhubung = tautanBersamaAktif();
      setTautan(terhubung);
      // Sedang memakai data akun lain: folder yang terbuka bukan milik saya, jadi tidak ada yang bisa dibagikan dari sini.
      if (terhubung) return;
      if (driveContents) {
        try {
          setAnggotaBersama(await daftarAnggotaBersama(token, driveContents.folder.id));
        } catch (err) {
          setGalatBerkas(`Daftar kelola bersama tidak bisa dibaca. ${pesanGalat(err)}`);
        }
      }
      try {
        setUndangan(await daftarUndanganBersama(token));
      } catch (err) {
        setGalatDibagikan(`Undangan kelola bersama tidak bisa dibaca. ${pesanGalat(err)}`);
      }
      try {
        setBerkas(driveContents ? await muatBerkasKeuangan(token, driveContents) : []);
      } catch (err) {
        setGalatBerkas(`Daftar berkas keuangan tidak bisa dibaca. ${pesanGalat(err)}`);
      }
      if (driveContents) {
        try {
          const izinFolder = await ambilIzinBerkas(token, driveContents.folder.id);
          setFolderPublik(izinFolder.some((i) => i.type === "anyone" || i.type === "domain"));
        } catch {
          setFolderPublik(false);
        }
      }
      try {
        setSalinanSaya(await daftarSalinanSaya(token));
      } catch (err) {
        setGalatBerkas(`Daftar orang yang terhubung tidak bisa dibaca. ${pesanGalat(err)}`);
      }
      try {
        setSalinanUntukSaya(await daftarSalinanUntukSaya(token));
      } catch (err) {
        setGalatDibagikan(`Data yang dibagikan kepada Anda tidak bisa dibaca. ${pesanGalat(err)}`);
      }
      try {
        setKelompok(kelompokkanDibagikan(await daftarDibagikanKeSaya(token)));
      } catch (err) {
        setGalatDibagikan(`Data yang dibagikan kepada Anda tidak bisa dibaca. ${pesanGalat(err)}`);
      }
    } finally {
      setMemuat(false);
    }
  }, [googleUser, ambilToken, driveContents]);

  useEffect(() => {
    void muat();
  }, [muat]);
  // Tahap 22: tarik layar ke bawah juga memuat ulang daftar Keluarga.
  useSaatSegarkan(muat);

  const emailProfil = googleUser?.email && adalahEmail(googleUser.email) ? googleUser.email.trim().toLowerCase() : "";
  const akunIzin = useMemo(() => (berkas ? akunPemilikDariIzin(berkas) : null), [berkas]);
  const emailSaya = emailProfil || akunIzin?.email || (adalahEmail(emailManual) ? emailManual.trim().toLowerCase() : "");
  const namaProfil = googleUser && googleUser.uid !== "konektor-claude" ? googleUser.displayName ?? "" : "";
  const namaSaya = nama.trim() || namaProfil || namaPelapor?.trim() || akunIzin?.nama || (emailSaya ? emailSaya.split("@")[0] : "");
  const kodeSaya = emailSaya ? buatKodeAnggota({ nama: namaSaya, email: emailSaya }) : "";

  const anggota = useMemo(
    () =>
      (berkas && emailSaya ? ringkasAnggota(berkas, emailSaya) : []).map((a) =>
        // Google tidak selalu memberi nama; ringkasAnggota lalu memakai awalan email. Nama dari QR lebih ramah.
        a.nama === a.email.split("@")[0] && namaAnggota[a.email] ? { ...a, nama: namaAnggota[a.email] } : a
      ),
    [berkas, emailSaya, namaAnggota]
  );
  const anggotaLama = useMemo(
    () =>
      anggota.filter(
        (a) => !(salinanSaya ?? []).some((x) => x.untuk === a.email) && !anggotaBersama.some((b) => b.email === a.email)
      ),
    [anggota, salinanSaya, anggotaBersama]
  );
  const publik = useMemo(() => (berkas ? berkasTautanPublik(berkas) : []), [berkas]);
  const adaBerkas = (berkas?.length ?? 0) > 0;

  const terapkan = async (orang: { email: string; nama: string }, rencana: RencanaBerbagi) => {
    if (rencana.bagikan.length === 0 && rencana.cabut.length === 0) {
      setPesan("Tidak ada yang perlu diubah.");
      return;
    }
    setSibuk(true);
    setPesan("");
    try {
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      const h = await terapkanRencana(token, orang.email, rencana);
      setCabutManual((lama) => [
        ...lama.filter((x) => x.email !== orang.email),
        ...(h.cabutManual.length > 0 ? [{ email: orang.email, nama: orang.nama, berkas: h.cabutManual }] : []),
      ]);
      const bagian: string[] = [];
      if (h.dibagikan > 0) bagian.push(`${h.dibagikan} berkas dibagikan kepada ${orang.nama}`);
      if (h.dicabut > 0) bagian.push(`akses ${h.dicabut} berkas dicabut`);
      if (h.cabutManual.length > 0) bagian.push(`${h.cabutManual.length} berkas harus dicabut sendiri di Google Drive (lihat petunjuk di bawah)`);
      if (h.galat.length > 0) bagian.push(`gagal: ${h.galat.join("; ")}`);
      setPesan(bagian.join(". ") + ".");
      await muat();
    } catch (err) {
      setPesan(`Gagal mengubah akses. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  /**
   * Hubungkan (atau ubah izin) dengan cara salinan bersensor: tulis salinan khusus untuk orang itu, lalu cabut akses lama
   * ke spreadsheet asli bila ada, supaya isi dana yang tidak diizinkan tidak bisa dibuka lewat Drive.
   */
  const hubungkan = async (orang: { email: string; nama: string }, izin: Record<DanaBerbagi, boolean>) => {
    if (!driveContents) return;
    setSibuk(true);
    setPesan("");
    try {
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      const ada = salinanSaya?.find((x) => x.untuk === orang.email);
      await tulisSalinan(token, driveContents.folder.id, transaksi, { nama: namaSaya, email: emailSaya }, orang.email, izin, ada?.id);
      const lama = rencanaBerbagi(berkas ?? [], orang.email, { pribadi: false, kegiatan: false });
      let catatan = "";
      if (lama.cabut.length > 0) {
        const h = await terapkanRencana(token, orang.email, lama);
        if (h.cabutManual.length > 0) {
          setCabutManual((x) => [...x.filter((c) => c.email !== orang.email), { email: orang.email, nama: orang.nama, berkas: h.cabutManual }]);
          catatan = " Akses lama ke spreadsheet asli perlu dicabut sendiri di Google Drive (lihat petunjuk di bawah).";
        }
      }
      const boleh = SEMUA_DANA.filter((d) => izin[d]).map((d) => LABEL_DANA[d]);
      setPesan(
        `${orang.nama} terhubung. ${boleh.length ? `Bisa melihat ${boleh.join(" dan ")}` : "Semua label dan nominal tampil *****"}${
          boleh.length === 1 ? `; ${LABEL_DANA[SEMUA_DANA.find((d) => !izin[d])!]} tampil *****` : ""
        }.${catatan}`
      );
      await muat();
    } catch (err) {
      setPesan(`Gagal menghubungkan. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  /** Tahap 27: orang ini memakai folder Keuangan yang sama dan boleh mengubah isinya. */
  const izinkanBersama = async (orang: { email: string; nama: string }) => {
    if (!driveContents) return;
    setSibuk(true);
    setPesan("");
    try {
      // Tanpa akses penuh, berkas yang dibuat akun lain di folder ini tidak terlihat oleh aplikasi saya.
      if (aksesDriveAkunAktif() === "dasar") {
        const ok = await mintaAksesDrivePenuh();
        setAksesDasar(!ok);
        if (!ok) throw new Error("Akses Drive penuh diperlukan supaya catatan dari kedua akun terbaca.");
      }
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      await izinkanKelolaBersama(token, driveContents.folder.id, orang.email);
      const ada = salinanSaya?.find((x) => x.untuk === orang.email);
      if (ada) await hapusSalinan(token, ada.id);
      await onTarikBersama?.();
      setPesan(`${orang.nama} sudah diizinkan. Minta ${orang.nama} membuka menu Keluarga di HP-nya lalu mengetuk Sambungkan.`);
      await muat();
    } catch (err) {
      setPesan(`Gagal memberi izin. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const cabutBersama = async (a: AnggotaBersama) => {
    if (!driveContents) return;
    if (!window.confirm(`Putuskan ${a.nama}? ${a.nama} tidak bisa lagi melihat atau mengubah data Anda. Catatan yang sudah ada tetap tersimpan.`)) return;
    setSibuk(true);
    setPesan("");
    try {
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      await cabutKelolaBersama(token, driveContents.folder.id, a);
      await onTarikBersama?.();
      setPesan(`${a.nama} diputus dan tidak bisa membuka data Anda lagi.`);
      await muat();
    } catch (err) {
      setPesan(`Gagal memutus. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const sambungkan = async (u: UndanganBersama, gabungkan: boolean) => {
    if (!onSambungkanBersama) return;
    setSibuk(true);
    setPesan("");
    try {
      await onSambungkanBersama(u, gabungkan);
      setUndanganDipilih(null);
      setTautan(tautanBersamaAktif());
    } catch (err) {
      setPesan(`Gagal menyambungkan. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const kembaliKeDataSaya = async () => {
    if (!onPutuskanBersama) return;
    setSibuk(true);
    setPesan("");
    try {
      if (await onPutuskanBersama()) {
        setTautan(null);
        setPesan("Sambungan diputus. Aplikasi memakai data Anda sendiri lagi.");
      }
    } catch (err) {
      setPesan(`Gagal memutus. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const putuskan = async (orang: { email: string; nama: string }) => {
    setSibuk(true);
    setPesan("");
    try {
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      const ada = salinanSaya?.find((x) => x.untuk === orang.email);
      if (ada) await hapusSalinan(token, ada.id);
      const lama = rencanaBerbagi(berkas ?? [], orang.email, { pribadi: false, kegiatan: false });
      if (lama.cabut.length > 0) {
        const h = await terapkanRencana(token, orang.email, lama);
        if (h.cabutManual.length > 0) {
          setCabutManual((x) => [...x.filter((c) => c.email !== orang.email), { email: orang.email, nama: orang.nama, berkas: h.cabutManual }]);
        }
      }
      setPesan(`${orang.nama} diputus dan tidak bisa melihat data Anda lagi.`);
      await muat();
    } catch (err) {
      setPesan(`Gagal memutus. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const bukaAplikasi = async (s: SalinanUntukSaya) => {
    if (!onLihatAplikasi) return;
    setMembuka(s.id);
    setGalatDibagikan("");
    try {
      const token = await ambilToken();
      if (!token) {
        setPerluAkses(true);
        return;
      }
      const hasil = await bacaSalinanDibagikan(token, s.id);
      if (!hasil) throw new Error("Isi berkas tidak dikenali.");
      onLihatAplikasi(hasil);
    } catch (err) {
      setGalatDibagikan(`Aplikasi ${s.pemilikNama} tidak bisa dibuka. ${pesanGalat(err)}`);
    } finally {
      setMembuka(null);
    }
  };

  /**
   * Tahap 16: pemilik yang masih membagikan spreadsheet aslinya (cara lama) dibuka dengan tampilan yang sama seperti
   * salinan bersensor: Riwayat saja, saldo per dana, dan dana yang tidak dibagikan tampil Rp *****.
   */
  const bukaAplikasiLama = async (p: PemilikDibagikan) => {
    if (!onLihatAplikasi) return;
    setMembuka(p.email);
    setGalatDibagikan("");
    try {
      const token = await ambilToken();
      if (!token) {
        setPerluAkses(true);
        return;
      }
      const transaksiLama: Transaksi[] = [];
      for (const d of SEMUA_DANA) {
        for (const b of p.berkas[d]) transaksiLama.push(...(await bacaDataDibagikan(token, b, d)));
      }
      transaksiLama.sort((x, y) => y.tanggal.localeCompare(x.tanggal));
      onLihatAplikasi({
        salinan: {
          versi: 0,
          pemilik: { nama: p.nama, email: p.email },
          untuk: emailSaya,
          dibuat: new Date().toISOString(),
          izin: { pribadi: p.berkas.pribadi.length > 0, kegiatan: p.berkas.kegiatan.length > 0 },
          transaksi: [],
        },
        transaksi: transaksiLama,
      });
    } catch (err) {
      setGalatDibagikan(`Data ${p.nama} tidak bisa dibuka. Mungkin aksesnya sudah dicabut. (${pesanGalat(err)})`);
    } finally {
      setMembuka(null);
    }
  };

  const batasi = async () => {
    setSibuk(true);
    setPesan("");
    try {
      const token = await ambilToken();
      if (!token) throw new Error("Belum masuk Google.");
      const h = await batasiTautanPublik(token, publik);
      setPesan(
        h.dibatasi > 0
          ? `${h.dibatasi} berkas tidak lagi bisa dibuka lewat tautan.${h.manual.length > 0 ? " Sisanya perlu dibatasi sendiri di Google Drive." : ""}`
          : "Tautan umum tidak bisa dicabut dari sini. Batasi lewat Bagikan di Google Drive."
      );
      await muat();
    } catch (err) {
      setPesan(`Gagal membatasi tautan. ${pesanGalat(err)}`);
    } finally {
      setSibuk(false);
    }
  };

  const saatKodeTerbaca = (kode: KodeAnggota) => {
    setPindai(false);
    if (kode.email === emailSaya) {
      setPesan("Itu kode Anda sendiri. Pindai kode milik anggota lain.");
      return;
    }
    const tersimpan = { ...namaAnggota, [kode.email]: kode.nama };
    setNamaAnggota(tersimpan);
    tulisLokal(KUNCI_NAMA_ANGGOTA, JSON.stringify(tersimpan));
    const baru = salinanSaya?.find((x) => x.untuk === kode.email);
    const ada = anggota.find((a) => a.email === kode.email);
    setPilihan(
      baru
        ? { ...baru.izin }
        : ada
          ? { pribadi: ada.dana.pribadi !== "tidak", kegiatan: ada.dana.kegiatan !== "tidak" }
          : { pribadi: false, kegiatan: true }
    );
    setPesan("");
    setCaraHubung("lihat");
    setTamu(kode);
  };

  const salinKode = async () => {
    try {
      await navigator.clipboard.writeText(kodeSaya);
      setPesan("Kode disalin. Tempel di pesan ke pemilik data.");
    } catch {
      setPesan("Kode tidak bisa disalin otomatis. Tekan lama pada kotak kode lalu salin.");
    }
  };

  if (!googleUser) {
    return (
      <p className="help" id="keluarga-belum-masuk">
        Masuk dengan Google di menu <strong>Sinkron</strong> lebih dulu. Berbagi data memakai Google Drive Anda sendiri, tanpa server lain.
      </p>
    );
  }

  if (tautan) {
    return (
      <div className="keluarga keluarga--baru">
        <section className="kel-hero" id="keluarga-data-bersama">
          <div className="kel-hero__kepala">
            <span className="keluarga-avatar kel-hero__avatar" aria-hidden="true">
              {tautan.pemilikNama[0]?.toUpperCase()}
            </span>
            <div className="kel-hero__teks">
              <strong>Memakai data {tautan.pemilikNama}</strong>
              <small>{tautan.pemilikEmail}</small>
            </div>
          </div>
          <p className="kel-ket">
            Yang Anda tambah, ubah, dan hapus ikut berubah di akun {tautan.pemilikNama}, begitu juga sebaliknya. Data Anda
            sendiri tetap tersimpan dan kembali tampil setelah diputuskan.
          </p>
          <button type="button" className="btn-secondary tombol-penuh" id="keluarga-putuskan-bersama" disabled={sibuk} onClick={() => void kembaliKeDataSaya()}>
            {sibuk ? "Memproses…" : "Putuskan"}
          </button>
        </section>
        {pesan && (
          <p className="keluarga-pesan" role="status">
            {pesan}
          </p>
        )}
      </div>
    );
  }

  // Tahap 15: jumlah orang yang terhubung, ke dua arah (saya bagikan ke dan dibagikan kepada saya).
  const jumlahTerhubung = new Set([
    ...(salinanSaya ?? []).map((x) => x.untuk),
    ...anggotaLama.map((a) => a.email),
    ...anggotaBersama.map((a) => a.email),
    ...(salinanUntukSaya ?? []).map((x) => x.pemilikEmail),
    ...(kelompok ?? []).map((p) => p.email),
  ]).size;
  // Pemilik yang sudah punya salinan bersensor untuk saya tidak ditampilkan dua kali lewat cara lama.
  const kelompokLama = (kelompok ?? []).filter((p) => !(salinanUntukSaya ?? []).some((x) => x.pemilikEmail === p.email));
  const adaDibagikanKeSaya = (salinanUntukSaya ?? []).length > 0 || kelompokLama.length > 0;
  const adaSayaBagikan = (salinanSaya ?? []).length > 0 || anggotaLama.length > 0;

  const MenuAnggota: React.FC<{ orang: { email: string; nama: string } }> = ({ orang }) => (
    <div className="kel-menu">
      <button
        type="button"
        className="kel-menu__tombol"
        aria-label={`Pilihan untuk ${orang.nama}`}
        aria-expanded={menuTerbuka === orang.email}
        disabled={sibuk}
        onClick={() => setMenuTerbuka(menuTerbuka === orang.email ? null : orang.email)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {menuTerbuka === orang.email && (
        <div className="kel-menu__isi" role="menu">
          <button
            type="button"
            role="menuitem"
            className="kel-menu__putus"
            disabled={sibuk}
            onClick={() => {
              setMenuTerbuka(null);
              void putuskan(orang);
            }}
          >
            Putuskan
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="keluarga keluarga--baru">
      {perluAkses && (
        <div className="keluarga-perlu-akses" data-testid="keluarga-perlu-akses">
          <p className="help" style={{ margin: 0 }}>
            Akses Google Drive berlaku 1 jam. Ketuk sekali untuk melanjutkan.
          </p>
          <button
            type="button"
            className="btn-primary"
            disabled={memperbarui || !onPerbaruiAksesDrive}
            onClick={async () => {
              if (!onPerbaruiAksesDrive) return;
              setMemperbarui(true);
              try {
                await onPerbaruiAksesDrive();
                await muat();
              } finally {
                setMemperbarui(false);
              }
            }}
          >
            {memperbarui ? "Menyambungkan…" : "Perbarui akses Drive sekarang"}
          </button>
        </div>
      )}

      {galatBerkas && <p className="keluarga-galat">{galatBerkas}</p>}

      {(publik.length > 0 || folderPublik) && (
        <div className="keluarga-peringatan" role="alert" id="keluarga-publik">
          <div className="keluarga-peringatan-judul">
            <ShieldAlert size={18} aria-hidden="true" /> Sebagian data Anda bisa dibuka siapa saja yang punya tautannya
          </div>
          <p>
            Pilihan dana di bawah tidak berlaku untuk berkas ini karena aksesnya "siapa saja yang punya tautan":
            {" "}
            {[...(folderPublik ? ["folder Keuangan"] : []), ...publik.map((p) => p.nama)].join(", ")}.
          </p>
          <p>
            Di Google Drive: buka berkas atau folder <Simbol e="→" /> <strong>Bagikan</strong> <Simbol e="→" /> <strong>Akses umum</strong> <Simbol e="→" /> pilih <strong>Dibatasi</strong>. Bila izinnya
            berasal dari folder Keuangan, ubah di folder (izin turunan folder tidak bisa dicabut dari berkasnya).
          </p>
          <div className="keluarga-aksi">
            {driveContents?.folder.webViewLink && (
              <a className="btn-small" href={driveContents.folder.webViewLink} target="_blank" rel="noreferrer">
                Buka folder di Drive <Simbol e="↗" />
              </a>
            )}
            {publik.length > 0 && publik.every((p) => p.izin.filter((i) => i.type === "anyone").every((i) => i.id)) && (
              <button type="button" className="btn-small" disabled={sibuk} onClick={() => void batasi()}>
                Batasi sekarang
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tahap 15: kartu atas dengan dua tombol utama. Kode QR saya terbuka di lembar terpisah. */}
      <section className="kel-hero" id="keluarga-ringkas">
        <div className="kel-hero__kepala">
          <span className="keluarga-avatar kel-hero__avatar" aria-hidden="true">
            {(namaSaya || "?")[0]?.toUpperCase()}
          </span>
          <div className="kel-hero__teks">
            <strong>Keluarga</strong>
            <small>
              {memuat && salinanSaya === null
                ? "Memeriksa…"
                : jumlahTerhubung > 0
                  ? `${jumlahTerhubung} orang terhubung`
                  : "Belum ada yang terhubung"}
            </small>
          </div>
        </div>
        <div className="kel-hero__aksi">
          {adaBerkas || berkas === null ? (
            <button
              type="button"
              className="btn-primary kel-hero__tombol"
              id="keluarga-pindai"
              disabled={sibuk || !emailSaya || !adaBerkas}
              onClick={() => setPindai(true)}
            >
              <ScanLine size={18} aria-hidden="true" /> Pindai
            </button>
          ) : (
            <button type="button" className="btn-primary kel-hero__tombol" disabled={memuat} onClick={() => void onPeriksaDrive()}>
              Siapkan folder Keuangan
            </button>
          )}
          <button type="button" className="btn-secondary kel-hero__tombol" id="keluarga-kode-saya" onClick={() => setLembarKode(true)}>
            <QrCode size={18} aria-hidden="true" /> Barcode
          </button>
        </div>
      </section>

      {tamu && (
        <section className="kel-kartu keluarga-konfirmasi" id="keluarga-konfirmasi">
          <div className="kel-baris">
            <span className="keluarga-avatar" aria-hidden="true">
              {tamu.nama[0]?.toUpperCase()}
            </span>
            <span className="keluarga-anggota-nama">
              <strong>Hubungkan {tamu.nama}</strong>
              <small>{tamu.email}</small>
            </span>
          </div>
          <div className="kel-cara" role="radiogroup" aria-label="Cara menghubungkan">
            {(["lihat", "bersama"] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={caraHubung === c}
                className={`kel-cara__pilihan ${caraHubung === c ? "aktif" : ""}`}
                disabled={sibuk || anggotaBersama.some((a) => a.email === tamu.email)}
                onClick={() => setCaraHubung(c)}
              >
                {c === "lihat" ? "Hanya melihat" : "Kelola bersama"}
              </button>
            ))}
          </div>
          {anggotaBersama.some((a) => a.email === tamu.email) ? (
            <p className="kel-ket">{tamu.nama} sudah mengelola data ini bersama Anda.</p>
          ) : caraHubung === "lihat" ? (
            <>
              <p className="kel-ket">Pilih dana yang boleh dilihatnya. Angka dana lain tampil *****.</p>
              {SEMUA_DANA.map((d) => (
                <Saklar key={d} label={LABEL_DANA[d]} nilai={pilihan[d]} onUbah={() => setPilihan({ ...pilihan, [d]: !pilihan[d] })} nonaktif={sibuk} />
              ))}
            </>
          ) : (
            <p className="kel-ket" id="keluarga-ket-bersama">
              {`${tamu.nama} akan memakai data yang sama dengan Anda, tanpa sensor. Semua isinya bisa ia lihat, ubah, dan hapus: kedua dana, aset, utang, target, laporan, dan foto bukti. PIN Anda tidak ikut dibagikan.`}
            </p>
          )}
          <div className="keluarga-aksi">
            <button
              type="button"
              className="btn-primary"
              disabled={sibuk || anggotaBersama.some((a) => a.email === tamu.email)}
              onClick={async () => {
                if (caraHubung === "bersama") await izinkanBersama(tamu);
                else await hubungkan(tamu, pilihan);
                setTamu(null);
              }}
            >
              {sibuk ? "Memproses…" : caraHubung === "bersama" ? "Izinkan" : "Hubungkan"}
            </button>
            <button type="button" className="btn-secondary" disabled={sibuk} onClick={() => setTamu(null)}>
              Batal
            </button>
          </div>
        </section>
      )}

      {pesan && (
        <p className="keluarga-pesan" role="status" id="keluarga-pesan">
          {pesan}
        </p>
      )}

      {(undangan.length > 0 || anggotaBersama.length > 0) && <h3 className="kel-judul">Kelola bersama</h3>}
      {undangan.length > 0 && (
        <ul className="kel-daftar" id="keluarga-undangan">
          {undangan.map((u) => (
            <li key={u.folderId} className="kel-kartu keluarga-anggota" data-pemilik={u.pemilikEmail}>
              <div className="kel-baris">
                <span className="keluarga-avatar" aria-hidden="true">
                  {u.pemilikNama[0]?.toUpperCase()}
                </span>
                <span className="keluarga-anggota-nama">
                  <strong>{u.pemilikNama}</strong>
                  <small>Mengajak kelola bersama</small>
                </span>
                {undanganDipilih?.folderId !== u.folderId && (
                  <button type="button" className="btn-primary kel-lihat" disabled={sibuk} onClick={() => setUndanganDipilih(u)}>
                    Sambungkan
                  </button>
                )}
              </div>
              {undanganDipilih?.folderId === u.folderId && (
                <div className="kel-pilih-data">
                  <p className="kel-ket">
                    {`Aplikasi ini akan memakai data ${u.pemilikNama}. Data Anda tidak dihapus dan tampil lagi setelah diputuskan. Catatan Anda yang sekarang mau disimpan terpisah atau ikut disalin?`}
                  </p>
                  <button type="button" className="btn-primary tombol-penuh" disabled={sibuk} onClick={() => void sambungkan(u, false)}>
                    {sibuk ? "Menyambungkan…" : "Simpan terpisah"}
                  </button>
                  <button type="button" className="btn-secondary tombol-penuh" disabled={sibuk} onClick={() => void sambungkan(u, true)}>
                    Salin ke data bersama
                  </button>
                  <button type="button" className="btn-secondary tombol-penuh" disabled={sibuk} onClick={() => setUndanganDipilih(null)}>
                    Batal
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {anggotaBersama.length > 0 && (
        <ul className="kel-daftar" id="keluarga-anggota-bersama">
          {anggotaBersama.map((a) => (
            <li key={a.idIzin} className="kel-kartu keluarga-anggota" data-email={a.email}>
              <div className="kel-baris">
                <span className="keluarga-avatar" aria-hidden="true">
                  {(namaAnggota[a.email] || a.nama)[0]?.toUpperCase()}
                </span>
                <span className="keluarga-anggota-nama">
                  <strong>{namaAnggota[a.email] || a.nama}</strong>
                  <small>Bisa mengubah data</small>
                </span>
                <button type="button" className="btn-secondary kel-lihat" disabled={sibuk} onClick={() => void cabutBersama({ ...a, nama: namaAnggota[a.email] || a.nama })}>
                  Putuskan
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3 className="kel-judul">Dibagikan kepada saya</h3>
      <div id="keluarga-dibagikan">
        {aksesDasar && (
          <div className="sinkron-akses-penuh" data-testid="keluarga-perlu-akses-penuh">
            <p className="help" style={{ margin: 0 }}>
              Untuk melihat atau mengelola data yang dibagikan keluarga, aplikasi perlu akses Drive penuh. Google akan menampilkan
              peringatan karena aplikasi ini belum diverifikasi.
            </p>
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: 8 }}
              disabled={memintaAkses}
              onClick={async () => {
                setMemintaAkses(true);
                try {
                  const ok = await mintaAksesDrivePenuh();
                  setAksesDasar(!ok);
                  if (ok) await muat();
                } catch (err) {
                  setGalatDibagikan(`Akses penuh gagal diminta. ${pesanGalat(err)}`);
                } finally {
                  setMemintaAkses(false);
                }
              }}
            >
              {memintaAkses ? "Meminta izin…" : "Izinkan akses Drive penuh"}
            </button>
          </div>
        )}
        {galatDibagikan && <p className="keluarga-galat">{galatDibagikan}</p>}
        {salinanUntukSaya === null && !galatDibagikan && !perluAkses ? (
          <p className="kel-kosong">Memeriksa…</p>
        ) : !adaDibagikanKeSaya ? (
          <p className="kel-kosong">Belum ada yang membagikan datanya. Perlihatkan Barcode Anda supaya dipindai.</p>
        ) : (
          <ul className="kel-daftar">
            {(salinanUntukSaya ?? []).map((x) => (
              <li key={x.id} className="kel-kartu keluarga-anggota" data-pemilik={x.pemilikEmail}>
                <div className="kel-baris">
                  <span className="keluarga-avatar" aria-hidden="true">
                    {x.pemilikNama[0]?.toUpperCase()}
                  </span>
                  <span className="keluarga-anggota-nama">
                    <strong>{x.pemilikNama}</strong>
                    <small>
                      {x.diubah
                        ? `diperbarui ${new Date(x.diubah).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
                        : x.pemilikEmail}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="btn-primary kel-lihat keluarga-anggota-buka"
                    disabled={membuka !== null || !onLihatAplikasi}
                    onClick={() => void bukaAplikasi(x)}
                    aria-label={`Lihat data ${x.pemilikNama}`}
                  >
                    <Eye size={15} aria-hidden="true" /> {membuka === x.id ? "Membuka…" : "Lihat"}
                  </button>
                </div>
                {x.izin && (
                  <div className="kel-chip-baris">
                    {SEMUA_DANA.map((d) => (
                      <span key={d} className={`kel-chip ${x.izin![d] ? "kel-chip--ok" : "kel-chip--sensor"}`}>
                        {LABEL_DANA[d]} {x.izin![d] ? "terlihat" : "disensor"}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
            {kelompokLama.map((p) => (
              <li key={p.email} className="kel-kartu keluarga-anggota" data-pemilik={p.email}>
                <div className="kel-baris">
                  <span className="keluarga-avatar" aria-hidden="true">
                    {p.nama[0]?.toUpperCase()}
                  </span>
                  <span className="keluarga-anggota-nama">
                    <strong>{p.nama}</strong>
                    <small>{p.email}</small>
                  </span>
                  <button
                    type="button"
                    className="btn-primary kel-lihat keluarga-anggota-buka"
                    disabled={membuka !== null || !onLihatAplikasi}
                    onClick={() => void bukaAplikasiLama(p)}
                    aria-label={`Lihat data ${p.nama}`}
                  >
                    <Eye size={15} aria-hidden="true" /> {membuka === p.email ? "Membuka…" : "Lihat"}
                  </button>
                </div>
                <div className="kel-chip-baris">
                  {SEMUA_DANA.map((d) => (
                    <span key={d} className={`kel-chip ${p.berkas[d].length > 0 ? "kel-chip--ok" : "kel-chip--sensor"}`}>
                      {LABEL_DANA[d]} {p.berkas[d].length > 0 ? "terlihat" : "disensor"}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {adaBerkas && (
        <>
          <h3 className="kel-judul">Saya bagikan ke</h3>
          <div id="keluarga-terhubung">
            {!adaSayaBagikan ? (
              <p className="kel-kosong">Belum ada. Ketuk Pindai untuk membagikan data Anda.</p>
            ) : (
              <ul className="kel-daftar">
                {(salinanSaya ?? []).map((x) => {
                  const namaX = namaAnggota[x.untuk] || x.untuk.split("@")[0];
                  const orang = { email: x.untuk, nama: namaX };
                  return (
                    <li key={x.id} className="kel-kartu keluarga-anggota" data-email={x.untuk}>
                      <div className="kel-baris">
                        <span className="keluarga-avatar" aria-hidden="true">
                          {namaX[0]?.toUpperCase()}
                        </span>
                        <span className="keluarga-anggota-nama">
                          <strong>{namaX}</strong>
                          <small>{x.untuk}</small>
                        </span>
                        <MenuAnggota orang={orang} />
                      </div>
                      {SEMUA_DANA.map((d) => (
                        <Saklar
                          key={d}
                          label={LABEL_DANA[d]}
                          nilai={x.izin[d]}
                          keterangan={x.izin[d] ? "terlihat" : "angka tampil *****"}
                          nonaktif={sibuk}
                          onUbah={() => void hubungkan(orang, { ...x.izin, [d]: !x.izin[d] })}
                        />
                      ))}
                    </li>
                  );
                })}
                {anggotaLama.map((a) => (
                  <li key={a.email} className="kel-kartu keluarga-anggota" data-email={a.email}>
                    <div className="kel-baris">
                      <span className="keluarga-avatar" aria-hidden="true">
                        {a.nama[0]?.toUpperCase()}
                      </span>
                      <span className="keluarga-anggota-nama">
                        <strong>{a.nama}</strong>
                        <small>Cara lama: bisa membuka spreadsheet asli</small>
                      </span>
                      <MenuAnggota orang={a} />
                    </div>
                    <div className="keluarga-aksi">
                      <button
                        type="button"
                        className="btn-small"
                        disabled={sibuk}
                        onClick={() => void hubungkan(a, { pribadi: a.dana.pribadi !== "tidak", kegiatan: a.dana.kegiatan !== "tidak" })}
                      >
                        Pindahkan ke tampilan bersensor
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {cabutManual.length > 0 && (
              <div className="keluarga-peringatan" id="keluarga-cabut-manual">
                <div className="keluarga-peringatan-judul">Cabut akses sendiri di Google Drive</div>
                <p>Versi aplikasi ini tidak bisa mencabut izin. Buka tiap berkas, pilih Bagikan, lalu hapus orangnya:</p>
                <ul>
                  {cabutManual.flatMap((c) =>
                    c.berkas.map((b) => (
                      <li key={`${c.email}-${b.id}`}>
                        <a href={tautanBerkas(b.id)} target="_blank" rel="noreferrer">
                          {b.nama} <Simbol e="↗" />
                        </a>{" "}
                        — hapus <strong>{c.email}</strong>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>
        </>
      )}

      {lembarKode && (
        <div className="kel-lembar" role="dialog" aria-modal="true" aria-label="Barcode saya" onClick={() => setLembarKode(false)}>
          <div className="kel-lembar__isi" onClick={(e) => e.stopPropagation()}>
            <div className="kel-lembar__kepala">
              <strong>Barcode saya</strong>
              <button type="button" className="kel-lembar__tutup" aria-label="Tutup" onClick={() => setLembarKode(false)}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {kodeSaya ? (
              <>
                <p className="kel-ket">Perlihatkan barcode ini supaya dipindai. Isinya hanya nama dan email Google Anda.</p>
                <div className="kel-lembar__qr">
                  <KodeQR teks={kodeSaya} ukuran={220} label={`Kode QR ${namaSaya}`} />
                </div>
                <div className="keluarga-identitas">
                  <label htmlFor="keluarga-nama">Nama yang tampil</label>
                  <input
                    id="keluarga-nama"
                    type="text"
                    value={nama || namaSaya}
                    maxLength={60}
                    onChange={(e) => {
                      setNama(e.target.value);
                      tulisLokal(KUNCI_NAMA, e.target.value);
                    }}
                  />
                  <span className="keluarga-email">{emailSaya}</span>
                  <button type="button" className="btn-secondary" onClick={() => void salinKode()}>
                    Salin kode teks
                  </button>
                </div>
              </>
            ) : (
              <div className="keluarga-identitas">
                <p className="kel-ket">
                  Aplikasi belum tahu email Google Anda{adaBerkas ? "" : " (muncul setelah folder Keuangan terbaca)"}. Isi sendiri supaya kode bisa dibuat.
                </p>
                <label htmlFor="keluarga-email">Email Google saya</label>
                <input
                  id="keluarga-email"
                  type="email"
                  inputMode="email"
                  value={emailManual}
                  placeholder="nama@example.com"
                  onChange={(e) => {
                    setEmailManual(e.target.value);
                    tulisLokal(KUNCI_EMAIL, e.target.value);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {pindai && <PemindaiKode onKode={saatKodeTerbaca} onTutup={() => setPindai(false)} />}
    </div>
  );
};
