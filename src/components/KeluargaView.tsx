import { aksesDriveAkunAktif, mintaAksesDrivePenuh } from "../lib/googleAuth";
import { MoreHorizontal, QrCode, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, ScanLine, ShieldAlert } from "lucide-react";
import { Simbol } from "./Simbol";
import { PilihanNeo } from "./PilihanNeo";
import type { User } from "firebase/auth";
import { Transaksi } from "../types";
import { formatRupiah, labelKategori } from "../lib/constants";
import type { KeuanganDriveContents } from "../lib/gdriveSync";
import {
  BerkasDibagikan,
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

const namaBulan = (ym: string): string => {
  const [t, b] = ym.split("-").map(Number);
  return new Date(t, (b || 1) - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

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

/** Tampilan baca-saja data keuangan yang dibagikan orang lain. Tidak disimpan dan tidak digabung dengan data saya. */
const DataDibagikan: React.FC<{
  pemilik: PemilikDibagikan;
  ambilToken: () => Promise<string | null>;
}> = ({ pemilik, ambilToken }) => {
  const danaAda = SEMUA_DANA.filter((d) => pemilik.berkas[d].length > 0);
  const [dana, setDana] = useState<DanaBerbagi>(danaAda[0]);
  const [indeks, setIndeks] = useState(0);
  const [transaksi, setTransaksi] = useState<Transaksi[] | null>(null);
  const [galat, setGalat] = useState("");
  const berkas: BerkasDibagikan | undefined = pemilik.berkas[dana][indeks];

  useEffect(() => {
    let batal = false;
    setTransaksi(null);
    setGalat("");
    if (!berkas) return;
    void (async () => {
      try {
        const token = await ambilToken();
        if (!token) throw new Error("Belum masuk Google.");
        const data = await bacaDataDibagikan(token, berkas, dana);
        if (!batal) setTransaksi(data);
      } catch (err) {
        if (!batal) setGalat(`Data tidak bisa dibaca. Mungkin ${pemilik.nama} sudah mencabut aksesnya. (${pesanGalat(err)})`);
      }
    })();
    return () => {
      batal = true;
    };
  }, [berkas?.id, dana, ambilToken, pemilik.nama]);

  const ringkas = useMemo(() => {
    const peta = new Map<string, { masuk: number; keluar: number }>();
    for (const t of transaksi ?? []) {
      const ym = t.tanggal.slice(0, 7);
      const r = peta.get(ym) ?? { masuk: 0, keluar: 0 };
      if (t.jenis === "pemasukan") r.masuk += t.jumlah;
      else r.keluar += t.jumlah;
      peta.set(ym, r);
    }
    return [...peta.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [transaksi]);

  const total = useMemo(
    () =>
      (transaksi ?? []).reduce(
        (a, t) => (t.jenis === "pemasukan" ? { ...a, masuk: a.masuk + t.jumlah } : { ...a, keluar: a.keluar + t.jumlah }),
        { masuk: 0, keluar: 0 }
      ),
    [transaksi]
  );

  const terbaru = useMemo(() => [...(transaksi ?? [])].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 40), [transaksi]);

  return (
    <div className="keluarga-lihat" data-lihat={pemilik.email}>
      <div className="keluarga-lihat-kepala">
        <span className="keluarga-baca-saja">Hanya lihat</span>
      </div>

      {danaAda.length > 1 && (
        <div className="keluarga-pilih" role="tablist" aria-label="Dana">
          {danaAda.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === dana}
              className={d === dana ? "aktif" : ""}
              onClick={() => {
                setDana(d);
                setIndeks(0);
              }}
            >
              {LABEL_DANA[d]}
            </button>
          ))}
        </div>
      )}
      {pemilik.berkas[dana].length > 1 && (
        <PilihanNeo
          className="keluarga-tahun"
          ariaLabel="Berkas"
          value={String(indeks)}
          options={pemilik.berkas[dana].map((f, i) => ({ value: String(i), label: f.nama }))}
          onChange={(v) => setIndeks(Number(v))}
        />
      )}
      {danaAda.length === 1 && pemilik.berkas[dana].length === 1 && <p className="help">{berkas?.nama}</p>}

      {galat && <p className="keluarga-galat">{galat}</p>}
      {!galat && transaksi === null && <p className="help">Membaca data…</p>}
      {transaksi && (
        <>
          <div className="keluarga-total">
            <div>
              <span>Pemasukan</span>
              <strong>{formatRupiah(total.masuk)}</strong>
            </div>
            <div>
              <span>Pengeluaran</span>
              <strong>{formatRupiah(total.keluar)}</strong>
            </div>
            <div>
              <span>Saldo</span>
              <strong>{formatRupiah(total.masuk - total.keluar)}</strong>
            </div>
          </div>
          {transaksi.length === 0 ? (
            <p className="help">Belum ada transaksi di berkas ini.</p>
          ) : (
            <>
              <table className="keluarga-tabel">
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th>Pemasukan</th>
                    <th>Pengeluaran</th>
                  </tr>
                </thead>
                <tbody>
                  {ringkas.map(([ym, r]) => (
                    <tr key={ym}>
                      <td>{namaBulan(ym)}</td>
                      <td>{formatRupiah(r.masuk)}</td>
                      <td>{formatRupiah(r.keluar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="keluarga-transaksi">
                {terbaru.map((t) => (
                  <li key={t.id}>
                    <span className="keluarga-transaksi-teks">
                      <span>{t.deskripsi || t.kategori}</span>
                      <small>
                        {t.tanggal} · {labelKategori(t.kategori)}
                      </small>
                    </span>
                    <strong className={t.jenis === "pemasukan" ? "masuk" : "keluar"}>
                      {t.jenis === "pemasukan" ? "+" : "−"}
                      {formatRupiah(t.jumlah)}
                    </strong>
                  </li>
                ))}
              </ul>
              {transaksi.length > terbaru.length && <p className="help">Menampilkan {terbaru.length} transaksi terbaru dari {transaksi.length}.</p>}
            </>
          )}
        </>
      )}
    </div>
  );
};

export const KeluargaView: React.FC<KeluargaViewProps> = ({
  googleUser,
  ambilToken,
  driveContents,
  namaPelapor,
  onPeriksaDrive,
  transaksi,
  onLihatAplikasi,
  onPerbaruiAksesDrive,
}) => {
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
  const [dilihat, setDilihat] = useState<string | null>(null);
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
    () => anggota.filter((a) => !(salinanSaya ?? []).some((x) => x.untuk === a.email)),
    [anggota, salinanSaya]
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

  const pemilikDilihat = kelompok?.find((p) => p.email === dilihat) ?? null;

  // Tahap 15: jumlah orang yang terhubung, ke dua arah (saya bagikan ke dan dibagikan kepada saya).
  const jumlahTerhubung = new Set([
    ...(salinanSaya ?? []).map((x) => x.untuk),
    ...anggotaLama.map((a) => a.email),
    ...(salinanUntukSaya ?? []).map((x) => x.pemilikEmail),
    ...(kelompok ?? []).map((p) => p.email),
  ]).size;
  const adaDibagikanKeSaya = (salinanUntukSaya ?? []).length > 0 || (kelompok ?? []).length > 0;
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
              <ScanLine size={18} aria-hidden="true" /> Pindai kode
            </button>
          ) : (
            <button type="button" className="btn-primary kel-hero__tombol" disabled={memuat} onClick={() => void onPeriksaDrive()}>
              Siapkan folder Keuangan
            </button>
          )}
          <button type="button" className="btn-secondary kel-hero__tombol" id="keluarga-kode-saya" onClick={() => setLembarKode(true)}>
            <QrCode size={18} aria-hidden="true" /> Kode saya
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
          <p className="kel-ket">Pilih dana yang boleh dilihatnya. Angka dana lain tampil *****.</p>
          {SEMUA_DANA.map((d) => (
            <Saklar key={d} label={LABEL_DANA[d]} nilai={pilihan[d]} onUbah={() => setPilihan({ ...pilihan, [d]: !pilihan[d] })} nonaktif={sibuk} />
          ))}
          <div className="keluarga-aksi">
            <button
              type="button"
              className="btn-primary"
              disabled={sibuk}
              onClick={async () => {
                await hubungkan(tamu, pilihan);
                setTamu(null);
              }}
            >
              {sibuk ? "Memproses…" : "Hubungkan"}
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

      <h3 className="kel-judul">Dibagikan kepada saya</h3>
      <div id="keluarga-dibagikan">
        {aksesDasar && (
          <div className="sinkron-akses-penuh" data-testid="keluarga-perlu-akses-penuh">
            <p className="help" style={{ margin: 0 }}>
              Untuk melihat data yang dibagikan keluarga, aplikasi perlu akses Drive penuh. Google akan menampilkan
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
          <p className="kel-kosong">Belum ada yang membagikan datanya. Perlihatkan Kode saya supaya dipindai.</p>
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
            {(kelompok ?? []).map((p) => (
              <li key={p.email} className="kel-kartu keluarga-anggota" data-pemilik={p.email}>
                <div className="kel-baris">
                  <span className="keluarga-avatar" aria-hidden="true">
                    {p.nama[0]?.toUpperCase()}
                  </span>
                  <span className="keluarga-anggota-nama">
                    <strong>{p.nama}</strong>
                    <small>Cara lama</small>
                  </span>
                  <button type="button" className="btn-secondary kel-lihat" onClick={() => setDilihat(dilihat === p.email ? null : p.email)}>
                    <Eye size={15} aria-hidden="true" /> {dilihat === p.email ? "Tutup" : "Lihat"}
                  </button>
                </div>
                <div className="kel-chip-baris">
                  {SEMUA_DANA.map((d) => (
                    <span key={d} className={`kel-chip ${p.berkas[d].length > 0 ? "kel-chip--ok" : "kel-chip--sensor"}`}>
                      {LABEL_DANA[d]} {p.berkas[d].length > 0 ? "terlihat" : "tidak dibagikan"}
                    </span>
                  ))}
                </div>
                {pemilikDilihat?.email === p.email && <DataDibagikan pemilik={p} ambilToken={ambilToken} />}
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
              <p className="kel-kosong">Belum ada. Ketuk Pindai kode untuk membagikan data Anda.</p>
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
        <div className="kel-lembar" role="dialog" aria-modal="true" aria-label="Kode saya" onClick={() => setLembarKode(false)}>
          <div className="kel-lembar__isi" onClick={(e) => e.stopPropagation()}>
            <div className="kel-lembar__kepala">
              <strong>Kode saya</strong>
              <button type="button" className="kel-lembar__tutup" aria-label="Tutup" onClick={() => setLembarKode(false)}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {kodeSaya ? (
              <>
                <p className="kel-ket">Perlihatkan kode ini supaya dipindai. Isinya hanya nama dan email Google Anda.</p>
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
