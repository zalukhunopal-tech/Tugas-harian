import React, { useState, useMemo, useRef } from "react";
import { NominalMuat } from "./TeksLayar";
import { bulatkanSen } from "../lib/angkaIndonesia";
import { Transaksi, NamaDana, ItemHutangPiutang, ItemPenyusutan, TargetTabunganItem, TransaksiBerulang } from "../types";
import { BannerUmurBarang, LencanaUmur } from "./UmurBarangUI";
import { hitungPenyusutan, itemPerluPeringatan } from "../lib/penyusutan";
import {
  formatRupiah,
  formatAngka,
  hariIni,
  namaBulan,
  namaBulanPendek,
  namaHari,
  METODE_BAYAR,
  KATEGORI,
  labelKategori,
} from "../lib/constants";
import { BuktiPreviewModal } from "./BuktiPreviewModal";
import { UtangPiutangView } from "./UtangPiutangView";
import { hitungUtangPiutang } from "../lib/utangPiutang";
import { TargetTabunganView } from "./TargetTabunganView";
import { LembarDetailTransaksi } from "./LembarDetailTransaksi";
import { PilihanNeo } from "./PilihanNeo";
import { pesanHapusPerdiem } from "../lib/perdiemOtomatis";
import { hitungTotalHarian } from "../lib/totalHarian";
import { ringkasStatusKlaimKegiatan } from "../lib/ketentuanKegiatan";
import { formatUangPreferensi, muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { bacaSuasanaCuan } from "../lib/suasanaCuan";
import { CuanKosong, PanggungCuan } from "./Cuan";
import { useLencanaBaru } from "../lib/lencanaDilihat";
import { IsianSaran } from "./IsianSaran";

interface RiwayatViewProps {
  transaksi: Transaksi[];
  bulanTerpilih: string;
  anggaran: number;
  syncStatus?: { pesan: string; status: "kerja" | "sukses" | "gagal" | "idle" | "tunggu" } | null;
  onEdit: (t: Transaksi) => void;
  onDelete: (id: string) => void;
  onGeserBulan: (delta: number) => void;
  /** Jadwal rutin yang transaksinya untuk periode ini belum ada; dikonfirmasi lewat tombol "Catat sekarang". */
  rutinBelumDicatat?: TransaksiBerulang[];
  onTerapkanRutin?: () => void;
  onToggleStatusTalangan?: (id: string) => void;
  daftarUtangPiutang?: ItemHutangPiutang[];
  onSimpanUtangPiutang?: (item: ItemHutangPiutang) => void;
  onHapusUtangPiutang?: (id: string) => void;
  /** Jadwal Rutin, supaya pembayaran kartu/paylater memakai kategori yang sama dan tidak diingatkan lagi. */
  daftarBerulang?: TransaksiBerulang[];
  onCatatPembayaranUtang?: (t: Transaksi) => void;
  daftarTargetTabungan?: TargetTabunganItem[];
  onSimpanTargetTabungan?: (item: TargetTabunganItem) => void;
  onHapusTargetTabungan?: (id: string) => void;
  /** Pantauan umur barang: banner peringatan di dashboard dan lencana pada transaksi pembeliannya. */
  daftarPenyusutan?: ItemPenyusutan[];
  onBukaUmurBarang?: () => void;
  onBukaTambahTabungan?: (targetId: string, targetNama: string) => void;
  /** Tampilan data milik orang lain (keluarga): tanpa ubah, hapus, atau detail; baris tersensor tampil *****. */
  bacaSaja?: boolean;
  subTabAwal?: "transaksi" | "utang_piutang" | "target_tabungan";
  googleToken?: string;
  onPerbaruiAksesDrive?: () => void | Promise<void>;
  preferensi?: PreferensiAplikasi;
}

/**
 * Tab Riwayat (Transaksi, Utang & Piutang, Target Tabungan):
 * - Bebas simbol/ikon sepenuhnya (tipografi Neo-Brutalism solid yang tajam).
 * - Lencana notifikasi Utang Piutang & Target Tabungan di sudut kanan atas tombol tab.
 * - Transaksi per hari terlipat di balik kartu overview harian; ketuk overview untuk membuka rincian.
 * - Pembedaan tegas Dana Pribadi (Biru Kobalt) vs Dana Kegiatan (Kuning SPJ + status prasyarat klaim).
 */
export const RiwayatView: React.FC<RiwayatViewProps> = ({
  transaksi,
  bulanTerpilih,
  anggaran,
  onEdit,
  onDelete,
  onGeserBulan,
  rutinBelumDicatat = [],
  onTerapkanRutin,
  onToggleStatusTalangan,
  daftarUtangPiutang = [],
  onSimpanUtangPiutang,
  onHapusUtangPiutang,
  daftarBerulang = [],
  onCatatPembayaranUtang,
  daftarTargetTabungan = [],
  onSimpanTargetTabungan,
  onHapusTargetTabungan,
  daftarPenyusutan = [],
  onBukaUmurBarang,
  onBukaTambahTabungan,
  subTabAwal = "transaksi",
  googleToken,
  bacaSaja = false,
  preferensi,
}) => {
  const pref = preferensi ?? muatPreferensiAplikasi();
  const [subTab, setSubTab] = useState<"transaksi" | "utang_piutang" | "target_tabungan">(subTabAwal);
  const [transaksiDetail, setTransaksiDetail] = useState<Transaksi | null>(null);
  const [menuLongPress, setMenuLongPress] = useState<Transaksi | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  // Set tanggal yang rincian hariannya sedang dibuka (bawaan kosong = semua hari tampil sebagai overview ringkas)
  const [hariTerbuka, setHariTerbuka] = useState<Record<string, boolean>>({});

  const handleTouchStart = (item: Transaksi) => {
    longPressTriggeredRef.current = false;
    if (bacaSaja) return;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      mainkanUmpanBalik("tahan");
      setMenuLongPress(item);
    }, 500);
  };

  const handleTouchEndOrMove = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Filter States
  const [filterDana, setFilterDana] = useState<string>("");
  const [cariTeks, setCariTeks] = useState<string>("");
  const [filterKategori, setFilterKategori] = useState<string>("");
  const [filterMetode, setFilterMetode] = useState<string>("");
  const [filterTglMulai, setFilterTglMulai] = useState<string>("");
  const [filterTglSelesai, setFilterTglSelesai] = useState<string>("");
  const [filterStatusTalangan, setFilterStatusTalangan] = useState<string>("");
  const [panelSaringBuka, setPanelSaringBuka] = useState<boolean>(false);

  const [talanganBuka, setTalanganBuka] = useState<boolean>(false);
  const [transaksiLihatBukti, setTransaksiLihatBukti] = useState<Transaksi | null>(null);

  const daftarKategoriTersedia = useMemo(() => {
    const set = new Set<string>();
    KATEGORI["Dana Pribadi"].pengeluaran.forEach((k) => set.add(k));
    KATEGORI["Dana Pribadi"].pemasukan.forEach((k) => set.add(k));
    KATEGORI["Dana Kegiatan"].pengeluaran.forEach((k) => set.add(k));
    KATEGORI["Dana Kegiatan"].pemasukan.forEach((k) => set.add(k));
    set.add("Pindah Dana");
    transaksi.forEach((t) => {
      if (t.kategori && t.kategori.trim()) set.add(t.kategori.trim());
    });
    return Array.from(set).sort();
  }, [transaksi]);

  const hitungSaldoKumulatif = (dana: NamaDana) => {
    const trx = transaksi.filter((p) => p.dana === dana);
    const masuk = trx.filter((p) => p.jenis === "pemasukan").reduce((s, p) => s + p.jumlah, 0);
    const keluar = trx.filter((p) => p.jenis === "pengeluaran").reduce((s, p) => s + p.jumlah, 0);
    return masuk - keluar;
  };

  const hitungArusBulan = (dana: NamaDana) => {
    const trx = transaksi.filter(
      (p) => p.dana === dana && p.tanggal.startsWith(bulanTerpilih) && p.kategori !== "Pindah Dana"
    );
    const masuk = trx.filter((p) => p.jenis === "pemasukan").reduce((s, p) => s + p.jumlah, 0);
    const keluar = trx.filter((p) => p.jenis === "pengeluaran").reduce((s, p) => s + p.jumlah, 0);
    return { masuk, keluar };
  };

  const saldoPribadi = hitungSaldoKumulatif("Dana Pribadi");
  const saldoKegiatan = hitungSaldoKumulatif("Dana Kegiatan");
  const arusPribadi = hitungArusBulan("Dana Pribadi");
  const arusKegiatan = hitungArusBulan("Dana Kegiatan");

  const ringkasKlaimBulanKegiatan = useMemo(() => {
    const list = transaksi.filter(
      (p) => p.dana === "Dana Kegiatan" && p.tanggal.startsWith(bulanTerpilih) && p.kategori !== "Pindah Dana"
    );
    let siap = 0;
    for (const item of list) {
      if (ringkasStatusKlaimKegiatan(item).siapKlaim) siap++;
    }
    return { siap, total: list.length };
  }, [transaksi, bulanTerpilih]);

  const [thBln, blBln] = bulanTerpilih.split("-").map(Number);
  const teksNamaBulan = namaBulan.format(new Date(thBln, blBln - 1, 1));

  const daftarTalanganBelum = useMemo(() => {
    return transaksi.filter((t) => t.isTalangan && t.statusTalangan !== "sudah_diganti");
  }, [transaksi]);

  const totalTalanganBelum = useMemo(() => {
    return daftarTalanganBelum.reduce((sum, t) => sum + t.jumlah, 0);
  }, [daftarTalanganBelum]);

  const saringanAktif = Boolean(
    cariTeks.trim() ||
      filterKategori ||
      filterMetode ||
      filterTglMulai ||
      filterTglSelesai ||
      filterStatusTalangan ||
      filterDana
  );

  const resetSemuaSaringan = () => {
    mainkanUmpanBalik("ketuk");
    setCariTeks("");
    setFilterKategori("");
    setFilterMetode("");
    setFilterTglMulai("");
    setFilterTglSelesai("");
    setFilterStatusTalangan("");
    setFilterDana("");
  };

  const transaksiDifilter = useMemo(() => {
    const q = cariTeks.trim().toLowerCase();

    return transaksi.filter((t) => {
      if (filterDana && t.dana !== filterDana) return false;
      if (filterKategori && t.kategori !== filterKategori) return false;
      if (filterMetode && t.metode !== filterMetode) return false;

      if (filterStatusTalangan === "semua_talangan" && !t.isTalangan) return false;
      if (filterStatusTalangan === "belum_diganti" && (!t.isTalangan || t.statusTalangan === "sudah_diganti")) {
        return false;
      }
      if (filterStatusTalangan === "sudah_diganti" && (!t.isTalangan || t.statusTalangan !== "sudah_diganti")) {
        return false;
      }

      if (filterTglMulai || filterTglSelesai) {
        if (filterTglMulai && t.tanggal < filterTglMulai) return false;
        if (filterTglSelesai && t.tanggal > filterTglSelesai) return false;
      } else {
        if (!t.tanggal.startsWith(bulanTerpilih)) return false;
      }

      if (q) {
        const cocok =
          (t.deskripsi || "").toLowerCase().includes(q) ||
          (t.catatan || "").toLowerCase().includes(q) ||
          (t.kaitan || "").toLowerCase().includes(q) ||
          (t.talanganUntuk || "").toLowerCase().includes(q);
        if (!cocok) return false;
      }

      return true;
    });
  }, [
    transaksi,
    filterDana,
    filterKategori,
    filterMetode,
    filterStatusTalangan,
    filterTglMulai,
    filterTglSelesai,
    cariTeks,
    bulanTerpilih,
  ]);

  const perHariMap = new Map<string, Transaksi[]>();
  for (const t of transaksiDifilter) {
    const list = perHariMap.get(t.tanggal) || [];
    list.push(t);
    perHariMap.set(t.tanggal, list);
  }
  const daftarTanggal = Array.from(perHariMap.keys()).sort((a, b) => b.localeCompare(a));

  const semuaHariTerbuka = daftarTanggal.length > 0 && daftarTanggal.every((t) => Boolean(hariTerbuka[t]));

  const toggleHari = (tgl: string) => {
    mainkanUmpanBalik("ketuk");
    setHariTerbuka((prev) => ({ ...prev, [tgl]: !prev[tgl] }));
  };

  const toggleSemuaHari = () => {
    mainkanUmpanBalik("ketuk");
    const targetBuka = !semuaHariTerbuka;
    const next: Record<string, boolean> = {};
    for (const t of daftarTanggal) next[t] = targetBuka;
    setHariTerbuka(next);
  };

  const tglHariIni = hariIni();
  const keluarHariIni = bulatkanSen(transaksi
    .filter((t) => t.tanggal === tglHariIni && t.jenis === "pengeluaran" && t.kategori !== "Pindah Dana")
    .reduce((s, t) => s + t.jumlah, 0));

  // Kabar Cuan selalu tentang bulan berjalan, walaupun pengguna sedang membuka bulan lain.
  const arusBulanBerjalan = transaksi
    .filter((t) => t.tanggal.startsWith(tglHariIni.slice(0, 7)) && t.kategori !== "Pindah Dana")
    .reduce(
      (s, t) => (t.jenis === "pemasukan" ? { ...s, masuk: s.masuk + t.jumlah } : { ...s, keluar: s.keluar + t.jumlah }),
      { masuk: 0, keluar: 0 }
    );

  const persenAnggaran = anggaran > 0 ? (keluarHariIni / anggaran) * 100 : 0;
  const lebih = keluarHariIni > anggaran;

  const [th, bl] = bulanTerpilih.split("-").map(Number);
  const tglBulanLalu = new Date(th, bl - 2, 1);
  const labelBulanLalu = `${namaBulanPendek.format(tglBulanLalu)} ${tglBulanLalu.getFullYear()}`;

  // Hitungan notifikasi sudut kanan atas untuk Utang & Piutang
  const { jumlahOverdueUtang, kunciUtang } = useMemo(() => {
    const today = hariIni();
    let overdue = 0;
    let aktif = 0;
    const kunci: string[] = [];
    const hitungan = hitungUtangPiutang(daftarUtangPiutang || [], transaksi, today);
    for (const item of daftarUtangPiutang || []) {
      const { sisa, lewatTempo: lewat } = hitungan.get(item.id)!;
      if (sisa > 0) {
        aktif++;
        if (lewat) overdue++;
        // Catatan yang baru lewat jatuh tempo dihitung sebagai notifikasi baru
        kunci.push(`${item.id}:${lewat ? "lewat" : "aktif"}`);
      }
    }
    return { jumlahOverdueUtang: overdue, jumlahAktifUtang: aktif, kunciUtang: kunci };
  }, [daftarUtangPiutang, transaksi]);

  // Lencana hilang setelah tabnya dibuka; muncul lagi hanya untuk catatan atau target baru (permintaan pemilik, Des 2026).
  // Kartu peringatan depresiasi hanya tampil untuk barang yang belum dilihat di menu Depresiasi.
  const kunciDepresiasi = useMemo(
    () => itemPerluPeringatan(daftarPenyusutan, hariIni()).map(({ item }) => item.id),
    [daftarPenyusutan]
  );
  const depresiasiBaru = useLencanaBaru("depresiasi", kunciDepresiasi, false);
  const kunciTarget = useMemo(() => daftarTargetTabungan.map((t) => t.id), [daftarTargetTabungan]);
  const badgeUtang = useLencanaBaru("riwayat-utang", kunciUtang, subTab === "utang_piutang");
  const badgeTarget = useLencanaBaru("riwayat-target", kunciTarget, subTab === "target_tabungan");

  const formatNominalBertanda = (nominal: number, jenis: "pemasukan" | "pengeluaran") => {
    const nilai = jenis === "pemasukan" ? Math.abs(nominal) : -Math.abs(nominal);
    if (pref.mataUang === "IDR") {
      return `${nilai >= 0 ? "+" : "−"}Rp${formatAngka(Math.abs(nilai))}`;
    }
    return formatUangPreferensi(nilai, { preferensi: pref, bertanda: true });
  };

  const kabarCuan = bacaSuasanaCuan({
    jam: new Date().getHours(),
    jumlahCatatanHariIni: transaksi.filter((t) => t.tanggal === tglHariIni).length,
    keluarHariIni,
    anggaran,
    masukBulanIni: arusBulanBerjalan.masuk,
    keluarBulanIni: arusBulanBerjalan.keluar,
    formatUang: (n) => formatRupiah(n, { ringkas: pref.formatRingkas }),
    bahasa: pref.bahasa,
  });

  return (
    <section className="view" id="view-riwayat" data-view="riwayat">
      {!bacaSaja && subTab === "transaksi" && <PanggungCuan suasana={kabarCuan.suasana} kalimat={kabarCuan.kalimat} />}
      {/* Sub-Tabs Navigasi Riwayat: 0 Simbol + Lencana Notifikasi di Sudut Kanan Atas */}
      <div className="riwayat-subtabs no-print" role="tablist">
        <button
          type="button"
          className="chip riwayat-subtab"
          aria-checked={subTab === "transaksi"}
          role="tab"
          onClick={() => {
            mainkanUmpanBalik("ketuk");
            setSubTab("transaksi");
          }}
        >
          <span>{teks("tab_transaksi", pref.bahasa)}</span>
        </button>
        <button
          type="button"
          className={`chip riwayat-subtab${jumlahOverdueUtang > 0 ? " is-alert" : ""}`}
          aria-checked={subTab === "utang_piutang"}
          role="tab"
          onClick={() => {
            mainkanUmpanBalik("ketuk");
            setSubTab("utang_piutang");
          }}
        >
          <span>{teks("tab_utang", pref.bahasa)}</span>
          {badgeUtang > 0 && (
            <span
              className={`tab-badge-corner ${jumlahOverdueUtang > 0 ? "tab-badge-corner--danger" : "tab-badge-corner--info"}`}
              aria-label={`${badgeUtang} catatan utang piutang baru`}
            >
              {badgeUtang}
            </span>
          )}
        </button>
        <button
          type="button"
          className="chip riwayat-subtab"
          aria-checked={subTab === "target_tabungan"}
          role="tab"
          onClick={() => {
            mainkanUmpanBalik("ketuk");
            setSubTab("target_tabungan");
          }}
        >
          <span>{teks("tab_target", pref.bahasa)}</span>
          {badgeTarget > 0 && (
            <span
              className="tab-badge-corner tab-badge-corner--pink"
              aria-label={`${badgeTarget} target tabungan baru`}
            >
              {badgeTarget}
            </span>
          )}
        </button>
      </div>

      {subTab === "utang_piutang" ? (
        <UtangPiutangView
          daftar={daftarUtangPiutang}
          onSimpan={onSimpanUtangPiutang || (() => {})}
          onHapus={onHapusUtangPiutang || (() => {})}
          transaksi={transaksi}
          daftarBerulang={daftarBerulang}
          onCatatPembayaran={onCatatPembayaranUtang}
        />
      ) : subTab === "target_tabungan" ? (
        <TargetTabunganView
          daftarTarget={daftarTargetTabungan}
          transaksi={transaksi}
          onSimpanTarget={onSimpanTargetTabungan || (() => {})}
          onHapusTarget={onHapusTargetTabungan || (() => {})}
          onBukaTambahTabungan={onBukaTambahTabungan}
        />
      ) : (
        <>
          {depresiasiBaru > 0 && <BannerUmurBarang daftar={daftarPenyusutan} onBuka={onBukaUmurBarang} tanpaSimbol />}
          {rutinBelumDicatat.length > 0 && onTerapkanRutin && (
            <section className="rutin-banner no-print" role="status" aria-label="Transaksi rutin belum dicatat" data-testid="banner-rutin">
              <div className="rutin-banner__isi">
                <strong>
                  {rutinBelumDicatat.length} transaksi rutin bulan ini belum dicatat
                </strong>
                <span className="rutin-banner__daftar">
                  {rutinBelumDicatat
                    .slice(0, 3)
                    .map((r) => `${r.nama} (${r.jumlahBervariasi ? "isi jumlahnya di menu Rutin" : formatRupiah(r.jumlah)})`)
                    .join(", ")}
                  {rutinBelumDicatat.length > 3 ? `, dan ${rutinBelumDicatat.length - 3} lainnya` : ""}
                </span>
              </div>
              {rutinBelumDicatat.some((r) => !r.jumlahBervariasi) && (
              <button
                type="button"
                className="btn-primary rutin-banner__aksi tombol-penuh"
                data-aksi="catat-rutin"
                onClick={() => {
                  mainkanUmpanBalik("simpan");
                  onTerapkanRutin();
                }}
              >
                Catat sekarang
              </button>
              )}
            </section>
          )}

          {/* Kartu Ringkasan Saldo per Dana: Pembedaan Tegas Dana Pribadi (Garis Atas Kobalt) vs Dana Kegiatan (Garis Atas Kuning) */}
          <section className="balances" aria-label="Saldo per dana">
            <button
              type="button"
              className={`balance balance--pribadi${filterDana === "Dana Pribadi" ? " is-terpilih" : ""}`}
              data-dana="Dana Pribadi"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setFilterDana((prev) => (prev === "Dana Pribadi" ? "" : "Dana Pribadi"));
              }}
            >
              <div className="balance-head">
                <span className="dana-tag dana-tag--pribadi">PRIBADI</span>
              </div>
              <span className={`balance-value ${saldoPribadi < 0 ? "negative" : ""}`}>
                <NominalMuat teks={formatRupiah(saldoPribadi, { ringkas: pref.formatRingkas })} muat={15} />
              </span>
              <div className="balance-flow">
                <span className="balance-flow-row flow-in">
                  Masuk <strong>{formatRupiah(arusPribadi.masuk, { ringkas: pref.formatRingkas })}</strong>
                </span>
              </div>
            </button>
            <button
              type="button"
              className={`balance balance--kegiatan${filterDana === "Dana Kegiatan" ? " is-terpilih" : ""}`}
              data-dana="Dana Kegiatan"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setFilterDana((prev) => (prev === "Dana Kegiatan" ? "" : "Dana Kegiatan"));
              }}
            >
              <div className="balance-head">
                <span className="dana-tag dana-tag--kegiatan">KEGIATAN</span>
              </div>
              <span className={`balance-value ${saldoKegiatan < 0 ? "negative" : ""}`}>
                <NominalMuat teks={formatRupiah(saldoKegiatan, { ringkas: pref.formatRingkas })} muat={15} />
              </span>
              <div className="balance-flow">
                {ringkasKlaimBulanKegiatan.total > 0 ? (
                  <span className="balance-flow-row flow-spj">
                    SPJ <strong>{ringkasKlaimBulanKegiatan.siap}/{ringkasKlaimBulanKegiatan.total} Siap Klaim</strong>
                  </span>
                ) : (
                  <span className="balance-flow-row flow-in">
                    Masuk <strong>{formatRupiah(arusKegiatan.masuk, { ringkas: pref.formatRingkas })}</strong>
                  </span>
                )}
              </div>
            </button>
          </section>

          {/* Kartu Daftar Talangan Belum Diganti (0 Simbol, 100% Solid) */}
          {daftarTalanganBelum.length > 0 && (
            <section className="card riwayat-talangan-card">
              <button
                type="button"
                className="riwayat-talangan-toggle"
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  setTalanganBuka((prev) => !prev);
                }}
              >
                <div className="riwayat-talangan-head">
                  <span className="dana-tag dana-tag--danger">TALANGAN</span>
                  <div>
                    <h3 className="riwayat-talangan-judul">
                      Talangan Belum Diganti ({daftarTalanganBelum.length})
                    </h3>
                    <span className="riwayat-talangan-sub">
                      Total: <strong>{formatRupiah(totalTalanganBelum)}</strong>
                    </span>
                  </div>
                </div>
                <span className="riwayat-toggle-pill">{talanganBuka ? "Tutup" : "Lihat"}</span>
              </button>

              {talanganBuka && (
                <div className="riwayat-talangan-list">
                  {daftarTalanganBelum.map((item) => (
                    <div key={item.id} className="riwayat-talangan-item">
                      <div className="riwayat-talangan-item-info">
                        <div className="riwayat-talangan-item-desc">{item.deskripsi}</div>
                        <div className="riwayat-talangan-item-meta">
                          {item.tanggal} · {labelKategori(item.kategori)} · {item.dana}
                          {item.talanganUntuk ? ` (${item.talanganUntuk})` : ""}
                        </div>
                      </div>
                      <div className="riwayat-talangan-item-kanan">
                        <span className="riwayat-talangan-nominal">{formatRupiah(item.jumlah)}</span>
                        {onToggleStatusTalangan && (
                          <button
                            type="button"
                            className="btn-primary btn-lunas-talangan"
                            onClick={() => {
                              mainkanUmpanBalik("sukses");
                              onToggleStatusTalangan(item.id);
                            }}
                          >
                            Tandai LUNAS
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Saringan Cepat Dana (3 kolom seragam, 0 simbol) */}
          <div className="filter-chips riwayat-dana-chips" role="radiogroup" aria-label="Saring dana">
            <button
              type="button"
              className="chip"
              data-dana=""
              aria-checked={filterDana === ""}
              role="radio"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setFilterDana("");
              }}
            >
              {teks("semua_dana", pref.bahasa)}
            </button>
            <button
              type="button"
              className="chip chip--pribadi"
              data-dana="Dana Pribadi"
              aria-checked={filterDana === "Dana Pribadi"}
              role="radio"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setFilterDana("Dana Pribadi");
              }}
            >
              {teks("dana_pribadi", pref.bahasa)}
            </button>
            <button
              type="button"
              className="chip chip--kegiatan"
              data-dana="Dana Kegiatan"
              aria-checked={filterDana === "Dana Kegiatan"}
              role="radio"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setFilterDana("Dana Kegiatan");
              }}
            >
              {teks("dana_kegiatan", pref.bahasa)}
            </button>
          </div>

          {/* Kotak Pencarian & Saringan Riwayat (0 Simbol + Custom Neo Dropdown) */}
          <section className={`card card-cari-saring${saringanAktif ? " is-aktif" : ""}`}>
            <div className="riwayat-cari-baris">
              <div className="riwayat-cari-input-wrap">
                <IsianSaran
                  kolom={bacaSaja ? undefined : "cariTransaksi"}
                  type="search"
                  placeholder="Cari uraian, catatan, sumber/tujuan, kegiatan..."
                  value={cariTeks}
                  onChange={(e) => setCariTeks(e.target.value)}
                  className="riwayat-cari-input"
                />
                {cariTeks && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    className="riwayat-cari-hapus"
                    onClick={() => {
                      mainkanUmpanBalik("ketuk");
                      setCariTeks("");
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`btn-secondary riwayat-filter-btn${panelSaringBuka ? " is-open" : ""}`}
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  setPanelSaringBuka((prev) => !prev);
                }}
              >
                {panelSaringBuka ? "Tutup Filter" : "Filter"}
              </button>
              {saringanAktif && (
                <button
                  type="button"
                  className="btn-secondary riwayat-reset-btn"
                  onClick={resetSemuaSaringan}
                >
                  Reset
                </button>
              )}
            </div>

            {panelSaringBuka && (
              <div className="riwayat-filter-grid">
                <div>
                  <label className="riwayat-filter-label">Kategori</label>
                  <PilihanNeo
                    value={filterKategori}
                    onChange={setFilterKategori}
                    ariaLabel="Saring kategori"
                    tanpaSimbol
                    options={[
                      { value: "", label: "Semua Kategori" },
                      ...daftarKategoriTersedia.map((kat) => ({
                        value: kat,
                        label: labelKategori(kat),
                      })),
                    ]}
                  />
                </div>

                <div>
                  <label className="riwayat-filter-label">Metode Bayar</label>
                  <PilihanNeo
                    value={filterMetode}
                    onChange={setFilterMetode}
                    ariaLabel="Saring metode bayar"
                    tanpaSimbol
                    options={[
                      { value: "", label: "Semua Metode" },
                      ...METODE_BAYAR.map((m) => ({ value: m, label: m })),
                    ]}
                  />
                </div>

                <div>
                  <label className="riwayat-filter-label" htmlFor="filter-tgl-mulai">
                    Tanggal Mulai
                  </label>
                  <input
                    id="filter-tgl-mulai"
                    type="date"
                    value={filterTglMulai}
                    onChange={(e) => setFilterTglMulai(e.target.value)}
                  />
                </div>

                <div>
                  <label className="riwayat-filter-label" htmlFor="filter-tgl-selesai">
                    Tanggal Selesai
                  </label>
                  <input
                    id="filter-tgl-selesai"
                    type="date"
                    value={filterTglSelesai}
                    onChange={(e) => setFilterTglSelesai(e.target.value)}
                  />
                </div>

                <div>
                  <label className="riwayat-filter-label">Status Talangan</label>
                  <PilihanNeo
                    value={filterStatusTalangan}
                    onChange={setFilterStatusTalangan}
                    ariaLabel="Saring status talangan"
                    tanpaSimbol
                    options={[
                      { value: "", label: "Semua Status" },
                      { value: "semua_talangan", label: "Semua Talangan" },
                      { value: "belum_diganti", label: "Talangan Belum Diganti" },
                      { value: "sudah_diganti", label: "Talangan Sudah Diganti" },
                    ]}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Anggaran Harian Meter: hanya tampil bila anggaran sudah diisi di Grafik (Des 2026: kotak "belum diatur" dihapus) */}
          {anggaran > 0 && (
          <div className="budget" id="kartu-anggaran">
            <div className="budget-row">
              <span className="budget-judul">Anggaran pengeluaran hari ini</span>
              <div className="budget-kanan">
                {anggaran > 0 && !lebih && (
                  <span className="stempel-pop stempel-pop--kuning">HEMAT!</span>
                )}
                {anggaran > 0 && lebih && (
                  <span className="stempel-pop stempel-pop--merah">MELEBIHI</span>
                )}
                <span className="budget-nilai" id="anggaran-ringkas">
                  {anggaran > 0 ? `batas ${formatRupiah(anggaran)}` : "belum diatur"}
                </span>
              </div>
            </div>
            {anggaran > 0 && (
              <div id="status-anggaran" className={`budget-status ${lebih ? "over" : ""}`}>
                <div
                  className="meter"
                  role="progressbar"
                  aria-labelledby="teks-anggaran"
                  aria-valuenow={Math.round(persenAnggaran)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="meter-fill"
                    id="meter-anggaran"
                    style={{ width: `${Math.min(100, Math.max(0, persenAnggaran))}%` }}
                  />
                </div>
                <p id="teks-anggaran" className="budget-text">
                  {lebih
                    ? `Hari ini melebihi anggaran ${formatRupiah(keluarHariIni - anggaran)} (${Math.round(persenAnggaran)}%)`
                    : `Hari ini terpakai ${formatRupiah(keluarHariIni)} (${Math.round(persenAnggaran)}%), sisa ${formatRupiah(anggaran - keluarHariIni)}`}
                </p>
              </div>
            )}
          </div>
          )}

          {/* Header Daftar Harian + Tombol Buka/Tutup Semua */}
          {daftarTanggal.length > 0 && (
            <div className="riwayat-harian-toolbar no-print">
              <span className="riwayat-harian-hint">{teks("ringkasan_harian", pref.bahasa)}</span>
              <button
                type="button"
                className="riwayat-harian-semua-btn"
                onClick={toggleSemuaHari}
              >
                {semuaHariTerbuka ? teks("tutup_semua", pref.bahasa) : teks("buka_semua", pref.bahasa)}
              </button>
            </div>
          )}

          {/* Daftar Transaksi per Hari: Overview Terlipat di Depan, Ketuk untuk Rincian (0 Simbol) */}
          <div id="daftar-hari" className="daftar-hari">
            {daftarTanggal.map((tgl) => {
              const itemHari = perHariMap.get(tgl) || [];
              const { masuk: masukHari, keluar: keluarHari, bersih: bersihHari } = hitungTotalHarian(itemHari);
              const terbuka = Boolean(hariTerbuka[tgl]);

              const [y, m, d] = tgl.split("-").map(Number);
              const dObj = new Date(y, m - 1, d);

              return (
                <section key={tgl} className={`hari hari-overview-card${terbuka ? " is-terbuka" : ""}`} data-tanggal={tgl}>
                  <button
                    type="button"
                    className="hari-overview-btn"
                    aria-expanded={terbuka}
                    onClick={() => toggleHari(tgl)}
                  >
                    <div className="hari-overview-atas">
                      <div className="hari-overview-tgl">
                        <strong>
                          {d} {namaBulanPendek.format(dObj)}
                        </strong>{" "}
                        <span className="hari-nama">· {namaHari.format(dObj)}</span>
                        <span className="hari-overview-jml">{itemHari.length} transaksi</span>
                      </div>
                      <span
                        className={`hari-total-bersih ${bersihHari > 0 ? "is-masuk" : bersihHari < 0 ? "is-keluar" : ""}`}
                        title={`Pemasukan ${formatRupiah(masukHari)} − pengeluaran ${formatRupiah(keluarHari)}`}
                      >
                        {bersihHari > 0
                          ? formatNominalBertanda(bersihHari, "pemasukan")
                          : bersihHari < 0
                            ? formatNominalBertanda(Math.abs(bersihHari), "pengeluaran")
                            : formatRupiah(0)}
                      </span>
                    </div>

                    <div className="hari-overview-bawah">
                      <div className="hari-overview-metrik">
                        <span className="hari-overview-label">Masuk</span>
                        <strong className="hari-overview-val is-masuk">
                          {formatRupiah(masukHari, { ringkas: pref.formatRingkas })}
                        </strong>
                      </div>
                      <div className="hari-overview-metrik">
                        <span className="hari-overview-label">Keluar</span>
                        <strong className="hari-overview-val is-keluar">
                          {formatRupiah(keluarHari, { ringkas: pref.formatRingkas })}
                        </strong>
                      </div>
                      <div className="hari-overview-aksi">
                        <span className={`hari-overview-cue${terbuka ? " is-buka" : ""}`}>
                          {terbuka ? teks("tutup_rincian", pref.bahasa) : teks("lihat_rincian", pref.bahasa)}
                        </span>
                      </div>
                    </div>
                  </button>

                  {terbuka && (
                    <ul className="expense-list riwayat-detail-list">
                      {itemHari.map((item) => {
                        const adalahKegiatan = item.dana === "Dana Kegiatan";
                        const statusKlaim = adalahKegiatan && item.kategori !== "Pindah Dana"
                          ? ringkasStatusKlaimKegiatan(item)
                          : null;
                        const pantauan = daftarPenyusutan.find((x) => x.transaksiId === item.id);
                        const hasilUmur = pantauan ? hitungPenyusutan(pantauan, hariIni()) : null;

                        return (
                          <li
                            key={item.id}
                            className={`kartu-transaksi-bertingkat kartu-transaksi-tanpa-simbol ${
                              adalahKegiatan ? "is-kegiatan" : "is-pribadi"
                            } ${item.jenis === "pemasukan" ? "is-masuk" : "is-keluar"}`}
                            onClick={() => {
                              if (longPressTriggeredRef.current) {
                                longPressTriggeredRef.current = false;
                                return;
                              }
                              if (bacaSaja) return;
                              mainkanUmpanBalik("ketuk");
                              setTransaksiDetail(item);
                            }}
                            onTouchStart={() => handleTouchStart(item)}
                            onTouchMove={handleTouchEndOrMove}
                            onTouchEnd={handleTouchEndOrMove}
                            onTouchCancel={handleTouchEndOrMove}
                          >
                            <div className="trx-tanpa-simbol-isi">
                              <div className="trx-tanpa-simbol-desc">{item.deskripsi}</div>

                              <div className="trx-tanpa-simbol-meta">
                                <span className={`dana-tag ${adalahKegiatan ? "dana-tag--kegiatan" : "dana-tag--pribadi"}`}>
                                  {adalahKegiatan ? "KEGIATAN" : "PRIBADI"}
                                </span>
                                {item.tersensor ? (
                                  <span className="label-sensor" aria-label="Label disembunyikan">*****</span>
                                ) : (
                                  <span className="trx-kat-pill">{labelKategori(item.kategori)}</span>
                                )}
                                {item.metode && <span className="trx-metode-teks">{item.metode}</span>}
                                {hasilUmur && <LencanaUmur hasil={hasilUmur} tanpaSimbol />}
                                {item.bukti && item.bukti.length > 0 && (
                                  <span className="trx-bukti-pill">{item.bukti.length} bukti</span>
                                )}
                                {statusKlaim && statusKlaim.totalWajib > 0 && (
                                  <span className={`trx-klaim-pill ${statusKlaim.siapKlaim ? "is-siap" : "is-kurang"}`}>
                                    {statusKlaim.siapKlaim
                                      ? "SIAP KLAIM"
                                      : `PRASYARAT ${statusKlaim.terpenuhi}/${statusKlaim.totalWajib}`}
                                  </span>
                                )}
                                {item.isTalangan && (
                                  <span
                                    className={`trx-talangan-pill ${
                                      item.statusTalangan === "sudah_diganti" ? "is-lunas" : "is-belum"
                                    }`}
                                  >
                                    {item.statusTalangan === "sudah_diganti" ? "LUNAS" : "Talangan"}
                                  </span>
                                )}
                              </div>

                              {item.kaitan && (
                                <div className="trx-baris-kaitan" title={item.kaitan}>
                                  {item.kaitan}
                                </div>
                              )}
                              {item.catatan && (
                                <div className="trx-baris-catatan" title={item.catatan}>
                                  {item.catatan}
                                </div>
                              )}
                            </div>

                            <div className="trx-tanpa-simbol-kanan">
                              <span
                                className={`trx-tanpa-simbol-nominal ${
                                  item.jenis === "pemasukan" ? "is-masuk" : "is-keluar"
                                }`}
                              >
                                {item.tersensor ? "Rp *****" : formatNominalBertanda(item.jumlah, item.jenis)}
                              </span>
                              {!bacaSaja && (
                                <div className="trx-aksi-teks no-print">
                                  <button
                                    type="button"
                                    className="btn-small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      mainkanUmpanBalik("ketuk");
                                      onEdit(item);
                                    }}
                                  >
                                    Ubah
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-small btn-delete"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const isPindah = item.kategori === "Pindah Dana" || Boolean(item.pasanganId);
                                      const pesan = isPindah
                                        ? `Transaksi "${item.deskripsi}" merupakan transaksi Pindah Dana. Menghapus transaksi ini juga akan otomatis menghapus transaksi pasangannya di dana terkait. Lanjutkan?`
                                        : pesanHapusPerdiem(item, transaksi) ??
                                          `Hapus transaksi "${item.deskripsi}" (${item.jenis === "pemasukan" ? "+" : "−"}Rp${formatAngka(item.jumlah)})?`;
                                      if (window.confirm(pesan)) {
                                        mainkanUmpanBalik("hapus");
                                        onDelete(item.id);
                                      }
                                    }}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          {daftarTanggal.length === 0 && <CuanKosong />}
          {daftarTanggal.length === 0 && (
            <p id="kosong" className="empty">
              {saringanAktif
                ? "Tidak ada transaksi"
                : "Belum ada transaksi pada bulan ini."}
            </p>
          )}

          {/* Navigasi Bulan Lalu (0 Simbol) */}
          {!filterTglMulai && !filterTglSelesai && (
            <div className="actions tengah">
              <button
                type="button"
                id="bulan-lalu"
                className="btn-secondary btn-pil tombol-penuh"
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onGeserBulan(-1);
                }}
              >
                Lihat {labelBulanLalu}
              </button>
            </div>
          )}
        </>
      )}

      <LembarDetailTransaksi
        transaksi={transaksiDetail}
        isOpen={Boolean(transaksiDetail)}
        onClose={() => setTransaksiDetail(null)}
        onEdit={onEdit}
        onDelete={onDelete}
        onToggleStatusTalangan={onToggleStatusTalangan}
        googleToken={googleToken}
        daftarTransaksi={transaksi}
      />

      {/* Menu Tekan Lama (Long Press) di HP — 0 Simbol */}
      {menuLongPress && (
        <div
          className="lembar-backdrop"
          onClick={() => setMenuLongPress(null)}
          style={{ zIndex: 1050 }}
        >
          <div
            className="lembar-detail-card"
            style={{ padding: "18px 20px 24px", maxWidth: "420px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lembar-drag-handle" onClick={() => setMenuLongPress(null)}>
              <div className="lembar-drag-bar" />
            </div>
            <h3 style={{ margin: "4px 0 2px", fontSize: "1.05rem", fontWeight: 800 }}>
              {menuLongPress.deskripsi}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "0.85rem", color: "var(--muted)" }}>
              {formatNominalBertanda(menuLongPress.jumlah, menuLongPress.jenis)} · {labelKategori(menuLongPress.kategori)} · {menuLongPress.dana}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const trx = menuLongPress;
                  setMenuLongPress(null);
                  mainkanUmpanBalik("ketuk");
                  onEdit(trx);
                }}
              >
                Ubah Transaksi
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  const trx = menuLongPress;
                  setMenuLongPress(null);
                  const isPindah = trx.kategori === "Pindah Dana" || Boolean(trx.pasanganId);
                  const pesan = isPindah
                    ? `Transaksi "${trx.deskripsi}" merupakan transaksi Pindah Dana. Menghapus transaksi ini juga akan otomatis menghapus transaksi pasangannya di dana terkait. Lanjutkan?`
                    : pesanHapusPerdiem(trx, transaksi) ??
                      `Hapus transaksi "${trx.deskripsi}" (${trx.jenis === "pemasukan" ? "+" : "−"}Rp${formatAngka(trx.jumlah)})?`;
                  if (window.confirm(pesan)) {
                    mainkanUmpanBalik("hapus");
                    onDelete(trx.id);
                  }
                }}
              >
                Hapus Transaksi
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setMenuLongPress(null)}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      <BuktiPreviewModal
        transaksi={transaksiLihatBukti}
        isOpen={Boolean(transaksiLihatBukti)}
        onClose={() => setTransaksiLihatBukti(null)}
      />
    </section>
  );
};
