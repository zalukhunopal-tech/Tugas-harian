import { BagianLipat } from "./BagianLipat";
import React, { useMemo, useState } from "react";
import { AsetItem, DataHarga, JenisAset, SkemaInvestasi } from "../types";
import { DAFTAR_KOIN, formatRupiah, formatPersen } from "../lib/constants";
import {
  ringkasAset,
  JENIS_ASET,
  hargaEmasEfektif,
  hargaKoin,
  koinDipakai,
  KOIN_DEFAULT,
  hitungAlokasiAset,
  ringkasJmo,
  jumlahDimiliki,
} from "../lib/aset";
import { ambilIhsg, muatIhsgTersimpan, perubahanIhsgPersen, type DataIhsg } from "../lib/ihsg";
import {
  muatPreferensiAplikasi,
  perbaruiPreferensiAplikasi,
  teks,
  type IntervalHargaMenit,
  type ModeValuasiEmas,
  type PreferensiAplikasi,
} from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { PilihanNeo } from "./PilihanNeo";
import { Simbol } from "./Simbol";
import { Cloud, RefreshCw, SlidersHorizontal, RotateCcw } from "lucide-react";
import { IkonAset } from "./IkonAset";

interface AsetViewProps {
  aset: AsetItem[];
  harga: DataHarga;
  onTambahAset: (item: AsetItem) => void;
  onUbahAset: (item: AsetItem) => void;
  onHapusAset: (id: string) => void;
  onPerbaruiHarga: () => Promise<void>;
  /** Pesan bila pembaruan harga terakhir gagal (nilai yang tampil memakai harga lama). */
  galatHarga?: string | null;
  onSimpanHargaManual?: (jual: number, buyback?: number) => void;
  onHapusHargaManualEmas?: () => void;
  onSimpanHargaManualKoin?: (koinId: string, idr: number) => void;
  onHapusHargaManualKoin?: (koinId: string) => void;
  memuatHarga: boolean;
  googleUser?: unknown;
  onTarikDrive?: () => void;
  onKirimDrive?: () => void;
  memuatDrive?: boolean;
  preferensi?: PreferensiAplikasi;
  onUbahPreferensi?: (sebagian: Partial<PreferensiAplikasi>) => void;
}


const NAMA_JENIS_ASET: Record<JenisAset, string> = {
  emas: "Emas",
  crypto: "Kripto",
  jmo: "JMO · JHT",
  investasi: "Investasi",
};

export const AsetView: React.FC<AsetViewProps> = ({
  aset,
  harga,
  onTambahAset,
  onUbahAset,
  onHapusAset,
  onPerbaruiHarga,
  galatHarga,
  onSimpanHargaManual,
  onHapusHargaManualEmas,
  onSimpanHargaManualKoin,
  onHapusHargaManualKoin,
  memuatHarga,
  googleUser,
  onTarikDrive,
  memuatDrive = false,
  preferensi,
  onUbahPreferensi,
}) => {
  const pref = preferensi ?? muatPreferensiAplikasi();
  const modeValuasi: ModeValuasiEmas = pref.modeValuasiEmas;
  const intervalMenit: IntervalHargaMenit = pref.intervalHargaMenit;

  const [formBuka, setFormBuka] = useState(false);
  const [editAset, setEditAset] = useState<AsetItem | null>(null);

  // Pusat Update Harga Pasar: editor manual & status
  const [editorHargaBuka, setEditorHargaBuka] = useState(false);
  const [manualEmasJual, setManualEmasJual] = useState("");
  const [manualEmasBuyback, setManualEmasBuyback] = useState("");
  const [koinManualPilih, setKoinManualPilih] = useState("bitcoin");
  const [manualKoinIdr, setManualKoinIdr] = useState("");
  const [pesanHargaBaru, setPesanHargaBaru] = useState<string | null>(null);

  // Form states
  const [jenis, setJenis] = useState<JenisAset>("emas");
  const [nama, setNama] = useState("");
  const [catatan, setCatatan] = useState("");
  const [gram, setGram] = useState("");
  const [hargaBeliEmas, setHargaBeliEmas] = useState("");
  const [koin, setKoin] = useState("bitcoin");
  const [jumlahKoin, setJumlahKoin] = useState("");
  const [hargaBeliKoin, setHargaBeliKoin] = useState("");
  const [saldoJmo, setSaldoJmo] = useState("");
  const [tanggalJmo, setTanggalJmo] = useState("");
  const [gajiJmo, setGajiJmo] = useState("");
  const [iuranJmo, setIuranJmo] = useState("5.7");
  const [hasilJmo, setHasilJmo] = useState("5.5");
  const [iuranTambahanJmo, setIuranTambahanJmo] = useState("0");
  const [modalInvestasi, setModalInvestasi] = useState("");
  const [mulaiInvestasi, setMulaiInvestasi] = useState("");
  const [bungaInvestasi, setBungaInvestasi] = useState("");
  const [skemaInvestasi, setSkemaInvestasi] = useState<SkemaInvestasi>("majemuk-bulanan");

  const ringkasan = useMemo(
    () => ringkasAset(aset, harga, new Date(), modeValuasi),
    [aset, harga, modeValuasi]
  );
  const alokasi = useMemo(() => hitungAlokasiAset(ringkasan), [ringkasan]);
  const emasAktif = useMemo(() => hargaEmasEfektif(harga), [harga]);
  const daftarKoinPantau = useMemo(() => koinDipakai(aset), [aset]);
  const jmoRingkas = useMemo(() => ringkasJmo(aset), [aset]);
  const [ihsg, setIhsg] = useState<DataIhsg | null>(() => muatIhsgTersimpan());
  const [galatIhsg, setGalatIhsg] = useState<string | null>(null);
  const perbaruiIhsg = React.useCallback(async () => {
    try {
      const d = await ambilIhsg();
      if (d) {
        setIhsg(d);
        setGalatIhsg(null);
      }
    } catch (err: any) {
      setGalatIhsg(err?.message || "IHSG belum bisa dimuat");
    }
  }, []);
  React.useEffect(() => {
    void perbaruiIhsg();
    const pewaktu = setInterval(() => void perbaruiIhsg(), Math.max(15, Number(pref.intervalHargaMenit) || 30) * 60 * 1000);
    return () => clearInterval(pewaktu);
  }, [perbaruiIhsg, pref.intervalHargaMenit]);

  const kelompokMap = new Map<JenisAset, typeof ringkasan.item>();
  for (const x of ringkasan.item) {
    const list = kelompokMap.get(x.aset.jenis) || [];
    list.push(x);
    kelompokMap.set(x.aset.jenis, list);
  }

  const simpanPref = (sebagian: Partial<PreferensiAplikasi>) => {
    if (onUbahPreferensi) onUbahPreferensi(sebagian);
    else perbaruiPreferensiAplikasi(sebagian);
  };

  const setValuasi = (m: ModeValuasiEmas) => {
    mainkanUmpanBalik("ketuk");
    simpanPref({ modeValuasiEmas: m });
  };

  const toggleEditorHarga = () => {
    mainkanUmpanBalik("ketuk");
    if (!editorHargaBuka) {
      setManualEmasJual(emasAktif?.jual ? String(Math.round(emasAktif.jual)) : "");
      setManualEmasBuyback(emasAktif?.buyback ? String(Math.round(emasAktif.buyback)) : "");
      const kFirst = daftarKoinPantau[0] || "bitcoin";
      setKoinManualPilih(kFirst);
      const hk = hargaKoin(harga, kFirst);
      setManualKoinIdr(hk?.idr ? String(Math.round(hk.idr)) : "");
    }
    setEditorHargaBuka((v) => !v);
  };

  const jalankanPerbaruiHarga = async () => {
    mainkanUmpanBalik("ketuk");
    setPesanHargaBaru(null);
    await Promise.all([onPerbaruiHarga(), perbaruiIhsg()]);
    mainkanUmpanBalik("sukses");
    setPesanHargaBaru("Harga Emas, Kripto, dan IHSG berhasil diperbarui.");
    setTimeout(() => setPesanHargaBaru(null), 3500);
  };

  const simpanManualEmas = (e: React.FormEvent) => {
    e.preventDefault();
    const jual = Number(manualEmasJual.replace(/\D/g, "")) || 0;
    const bb = Number(manualEmasBuyback.replace(/\D/g, "")) || Math.round(jual * 0.91);
    if (jual <= 0) return;
    onSimpanHargaManual?.(jual, bb);
    mainkanUmpanBalik("simpan");
    setPesanHargaBaru(`Harga emas manual disimpan (${formatRupiah(jual)}/gr).`);
    setTimeout(() => setPesanHargaBaru(null), 3500);
  };

  const simpanManualKoin = (e: React.FormEvent) => {
    e.preventDefault();
    const nilai = Number(manualKoinIdr.replace(/\D/g, "")) || 0;
    if (!koinManualPilih || nilai <= 0) return;
    onSimpanHargaManualKoin?.(koinManualPilih, nilai);
    mainkanUmpanBalik("simpan");
    setPesanHargaBaru(`Harga manual ${koinManualPilih.toUpperCase()} disimpan (${formatRupiah(nilai)}).`);
    setTimeout(() => setPesanHargaBaru(null), 3500);
  };

  const bukaFormTambah = () => {
    mainkanUmpanBalik("ketuk");
    setEditAset(null);
    setJenis("emas");
    setNama("");
    setCatatan("");
    setGram("");
    setHargaBeliEmas("");
    setKoin("bitcoin");
    setJumlahKoin("");
    setHargaBeliKoin("");
    setSaldoJmo("");
    setTanggalJmo(new Date().toISOString().slice(0, 10));
    setGajiJmo("");
    setIuranJmo("5.7");
    setHasilJmo("5.5");
    setIuranTambahanJmo("0");
    setModalInvestasi("");
    setMulaiInvestasi(new Date().toISOString().slice(0, 10));
    setBungaInvestasi("6");
    setSkemaInvestasi("majemuk-bulanan");
    setFormBuka(true);
  };

  const bukaFormUbah = (item: AsetItem) => {
    mainkanUmpanBalik("ketuk");
    setEditAset(item);
    setJenis(item.jenis);
    setNama(item.nama);
    setCatatan(item.catatan || "");

    if (item.jenis === "emas") {
      setGram(item.gram ? String(item.gram) : "");
      setHargaBeliEmas(item.hargaBeli ? String(item.hargaBeli) : "");
    } else if (item.jenis === "crypto") {
      setKoin(item.koin || "bitcoin");
      setJumlahKoin(item.jumlah ? String(item.jumlah) : "");
      setHargaBeliKoin(item.hargaBeli ? String(item.hargaBeli) : "");
    } else if (item.jenis === "jmo") {
      setSaldoJmo(item.saldoAwal ? String(item.saldoAwal) : "");
      setTanggalJmo(item.tanggalSaldo || "");
      setGajiJmo(item.gaji ? String(item.gaji) : "");
      setIuranJmo(item.iuranPersen ? String(item.iuranPersen) : "5.7");
      setHasilJmo(item.hasilPersen ? String(item.hasilPersen) : "5.5");
      setIuranTambahanJmo(item.iuranTambahan ? String(item.iuranTambahan) : "0");
    } else if (item.jenis === "investasi") {
      setModalInvestasi(item.modal ? String(item.modal) : "");
      setMulaiInvestasi(item.tanggalMulai || "");
      setBungaInvestasi(item.bungaPersen ? String(item.bungaPersen) : "");
      setSkemaInvestasi(item.skema || "majemuk-bulanan");
    }

    setFormBuka(true);
  };

  const simpanForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;

    const id = editAset ? editAset.id : `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const itemDasar: AsetItem = {
      id,
      jenis,
      nama: nama.trim(),
      catatan: catatan.trim(),
      dibuat: editAset?.dibuat || new Date().toISOString(),
    };

    if (jenis === "emas") {
      itemDasar.gram = Number(gram) || 0;
      if (Number(hargaBeliEmas) > 0) itemDasar.hargaBeli = Number(hargaBeliEmas);
    } else if (jenis === "crypto") {
      const koinMeta = DAFTAR_KOIN.find((k) => k.id === koin.toLowerCase());
      itemDasar.koin = koin.toLowerCase().trim();
      itemDasar.simbol = koinMeta ? koinMeta.simbol : koin.toUpperCase().slice(0, 5);
      itemDasar.jumlah = Number(jumlahKoin) || 0;
      if (Number(hargaBeliKoin) > 0) itemDasar.hargaBeli = Number(hargaBeliKoin);
    } else if (jenis === "jmo") {
      itemDasar.saldoAwal = Number(saldoJmo) || 0;
      itemDasar.tanggalSaldo = tanggalJmo;
      itemDasar.gaji = Number(gajiJmo) || 0;
      itemDasar.iuranPersen = Number(iuranJmo) || 5.7;
      itemDasar.hasilPersen = Number(hasilJmo) || 5.5;
      itemDasar.iuranTambahan = Number(iuranTambahanJmo) || 0;
    } else if (jenis === "investasi") {
      itemDasar.modal = Number(modalInvestasi) || 0;
      itemDasar.tanggalMulai = mulaiInvestasi;
      itemDasar.bungaPersen = Number(bungaInvestasi) || 0;
      itemDasar.skema = skemaInvestasi;
    }

    if (editAset) onUbahAset(itemDasar);
    else onTambahAset(itemDasar);
    mainkanUmpanBalik("simpan");
    setFormBuka(false);
  };

  const infoWaktuHarga = (() => {
    if (!harga.waktu) return "Belum dimuat";
    const w = new Date(harga.waktu);
    if (Number.isNaN(w.getTime())) return "Belum dimuat";
    const jam = w.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
    const hariIniTeks = new Date().toDateString() === w.toDateString();
    return hariIniTeks ? `Pukul ${jam}` : `${w.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}, ${jam}`;
  })();

  const deltaEmasJual =
    emasAktif && harga.sebelumnya?.emasJual && !emasAktif.adalahManual
      ? emasAktif.jual - harga.sebelumnya.emasJual
      : null;

  return (
    <section className="view" id="view-aset" data-view="aset">
      {/* KARTU HERO PORTOFOLIO ASET (Selotip sudut + Stempel CUAN! + Toggle Jual/Buyback + Bar Alokasi) */}
      <div className="card aset-total aset-hero-card">
        <span className="selotip-kiri" aria-hidden="true" />
        <span className="selotip-kanan" aria-hidden="true" />

        <div className="aset-total-header">
          <div className="aset-hero-tags">
            <span className="dana-tag dana-tag--kegiatan">INVEST · PORTOFOLIO</span>
            {Boolean(googleUser) && (
              <span className="aset-badge-drive" title="Aset tersinkron otomatis ke Aset.json di Google Drive">
                <Simbol ikon={Cloud} ukuran={13} /> Drive
              </span>
            )}
          </div>
          <div className="aset-valuasi-toggle" role="group" aria-label="Mode valuasi emas">
            <button
              type="button"
              className={`aset-valuasi-btn${modeValuasi === "jual" ? " is-active" : ""}`}
              onClick={() => setValuasi("jual")}
            >
              Jual
            </button>
            <button
              type="button"
              className={`aset-valuasi-btn${modeValuasi === "buyback" ? " is-active" : ""}`}
              onClick={() => setValuasi("buyback")}
            >
              Buyback
            </button>
          </div>
        </div>

        <div className="aset-hero-nilai-row">
          <div className="aset-hero-nilai-kol">
            <span className="aset-total-nilai" id="aset-total">
              {formatRupiah(ringkasan.total)}
            </span>
          </div>
          {ringkasan.untung !== null && ringkasan.persen !== null && (
            <span
              className={`stempel-pop ${ringkasan.untung >= 0 ? "stempel-pop--merah" : "stempel-pop--gelap"}`}
              aria-label={`Performa portofolio ${formatPersen(ringkasan.persen)}`}
            >
              {ringkasan.untung >= 0 ? `CUAN! ${formatPersen(ringkasan.persen)}` : formatPersen(ringkasan.persen)}
            </span>
          )}
        </div>

        {ringkasan.untung !== null ? (
          <span
            className={`aset-total-untung ${ringkasan.untung >= 0 ? "untung" : "rugi"}`}
            id="aset-untung"
          >
            {ringkasan.untung >= 0 ? "+" : "−"}
            {formatRupiah(Math.abs(ringkasan.untung))} ({formatPersen(ringkasan.persen || 0)}) dari modal{" "}
            {formatRupiah(ringkasan.modal)}
          </span>
        ) : (
          <span className="aset-total-untung" id="aset-untung">
            {aset.length ? "Isi harga beli pada aset untuk melihat untung/rugi." : "Tambahkan aset untuk memantau portofolio."}
          </span>
        )}

        {/* Bar Alokasi Portofolio Solid */}
        {alokasi.length > 0 && (
          <div className="aset-alokasi">
            <div className="aset-alokasi-bar" aria-label="Komposisi portofolio aset">
              {alokasi.map((a) => (
                <div
                  key={a.jenis}
                  className={`aset-alokasi-seg aset-alokasi-seg--${a.jenis}`}
                  style={{ width: `${Math.max(4, a.persen)}%` }}
                  title={`${NAMA_JENIS_ASET[a.jenis]}: ${a.persen}% (${formatRupiah(a.nilai)})`}
                />
              ))}
            </div>
            <div className="aset-alokasi-legenda">
              {alokasi.map((a) => (
                <span key={a.jenis} className="aset-alokasi-item">
                  <span className={`aset-alokasi-kotak aset-alokasi-seg--${a.jenis}`} aria-hidden="true" />
                  <span>
                    {NAMA_JENIS_ASET[a.jenis]} <strong>{a.persen}%</strong>
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="sync-buttons aset-hero-actions">
          <button
            type="button"
            id="btn-tambah-aset"
            className="btn-primary"
            onClick={bukaFormTambah}
          >
            {teks("aset_tambah", pref.bahasa)}
          </button>
        </div>
      </div>

      {/* PUSAT UPDATE HARGA ASET (DESAIN & FITUR BARU: Multi-Sumber + Ticker + Delta + Editor Manual Emas & Kripto) */}
      <BagianLipat className="aset-lipat" ikon={RefreshCw} judul={teks("aset_pusat_harga", pref.bahasa)}>
      <section className="card aset-pasar-card latar-kertas-kotak" aria-label="Pusat update harga aset">
        <div className="aset-pasar-head">
          <div className="aset-pasar-judul-wrap">
            <div>
              <h3 className="aset-pasar-judul">{teks("aset_pusat_harga", pref.bahasa)}</h3>
              <p className="aset-pasar-sub" id="aset-harga-info">
                <strong>{harga.sumberPasar || emasAktif?.sumber || "CoinGecko + Cadangan CDN"}</strong> · {infoWaktuHarga}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-perbarui-harga"
            className="btn-primary aset-pasar-refresh"
            disabled={memuatHarga}
            onClick={() => void jalankanPerbaruiHarga()}
          >
            <RefreshCw size={14} strokeWidth={2.6} className={memuatHarga ? "ikon-putar" : ""} aria-hidden="true" />
            <span>{memuatHarga ? "Memuat…" : teks("aset_perbarui", pref.bahasa)}</span>
          </button>
        </div>

        {galatHarga && !memuatHarga && (
          <p className="aset-pasar-galat" role="status">
            {galatHarga} Nilai tetap memakai harga terakhir yang berhasil dimuat.
          </p>
        )}
        {pesanHargaBaru && (
          <p className="aset-pasar-sukses" role="status">
            {pesanHargaBaru}
          </p>
        )}

        {/* Grid Ticker Pasar Solid: Emas + Koin yang Dipakai */}
        <div className="aset-ticker-grid">
          <div className="aset-ticker-item aset-ticker-item--emas">
            <div className="aset-ticker-top">
              <span className="aset-ticker-kode">EMAS (Au / gr)</span>
              <span className={`aset-ticker-badge ${emasAktif?.adalahManual ? "is-manual" : "is-auto"}`}>
                {emasAktif?.adalahManual ? "MANUAL" : "AUTO"}
              </span>
            </div>
            <div className="aset-ticker-harga">
              {emasAktif ? formatRupiah(emasAktif.jual) : "Belum dimuat"}
            </div>
            <div className="aset-ticker-sub">
              {emasAktif?.buyback ? `Buyback: ${formatRupiah(emasAktif.buyback)}` : "Buyback: —"}
            </div>
            {deltaEmasJual !== null && deltaEmasJual !== 0 && (
              <div className={`aset-ticker-delta ${deltaEmasJual > 0 ? "untung" : "rugi"}`}>
                {deltaEmasJual > 0 ? "+" : "−"}
                {formatRupiah(Math.abs(deltaEmasJual))} sejak cek lalu
              </div>
            )}
          </div>

          {/* Ubin kripto di pusat harga: BTC saja, supaya pas empat kotak (Emas, BTC, IHSG, JMO) */}
          {KOIN_DEFAULT.map((idKoin) => {
            const meta = DAFTAR_KOIN.find((k) => k.id === idKoin);
            const hk = hargaKoin(harga, idKoin);
            const labelSimbol = meta ? meta.simbol : idKoin.toUpperCase().slice(0, 6);
            const ub = hk?.perubahan24;
            const prevIdr = harga.sebelumnya?.crypto?.[idKoin];
            const deltaIdr = hk && prevIdr && !hk.adalahManual ? hk.idr - prevIdr : null;

            return (
              <div key={idKoin} className="aset-ticker-item">
                <div className="aset-ticker-top">
                  <span className="aset-ticker-kode">{labelSimbol} / IDR</span>
                  {hk?.adalahManual ? (
                    <span className="aset-ticker-badge is-manual">MANUAL</span>
                  ) : typeof ub === "number" ? (
                    <span className={`aset-ticker-badge ${ub >= 0 ? "is-naik" : "is-turun"}`}>
                      {ub >= 0 ? "+" : ""}
                      {ub.toFixed(1)}%
                    </span>
                  ) : (
                    <span className="aset-ticker-badge is-auto">AUTO</span>
                  )}
                </div>
                <div className="aset-ticker-harga">
                  {hk ? formatRupiah(hk.idr) : "Belum dimuat"}
                </div>
                <div className="aset-ticker-sub">
                  {meta ? meta.nama : idKoin} · {hk?.sumber || "Pasar"}
                </div>
                {deltaIdr !== null && deltaIdr !== 0 && (
                  <div className={`aset-ticker-delta ${deltaIdr > 0 ? "untung" : "rugi"}`}>
                    {deltaIdr > 0 ? "+" : "−"}
                    {formatRupiah(Math.abs(deltaIdr))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="aset-ticker-item aset-ticker-item--ihsg" data-testid="ticker-ihsg">
            <div className="aset-ticker-top">
              <span className="aset-ticker-kode">IHSG</span>
              {(() => {
                const ub = ihsg ? perubahanIhsgPersen(ihsg) : null;
                return typeof ub === "number" ? (
                  <span className={`aset-ticker-badge ${ub >= 0 ? "is-naik" : "is-turun"}`}>
                    {ub >= 0 ? "+" : ""}
                    {ub.toFixed(1)}%
                  </span>
                ) : (
                  <span className="aset-ticker-badge is-auto">AUTO</span>
                );
              })()}
            </div>
            <div className="aset-ticker-harga">
              {ihsg ? ihsg.nilai.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "Belum dimuat"}
            </div>
            <div className="aset-ticker-sub">
              {ihsg?.waktuPasar
                ? `Bursa ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(ihsg.waktuPasar))}`
                : galatIhsg
                  ? "Data belum tersedia"
                  : "Indeks Harga Saham Gabungan"}
            </div>
          </div>

          {jmoRingkas.jumlahAset > 0 && (
            <div className="aset-ticker-item aset-ticker-item--jmo" data-testid="ticker-jmo">
              <div className="aset-ticker-top">
                <span className="aset-ticker-kode">JMO · JHT</span>
                <span className="aset-ticker-badge is-auto">HITUNG</span>
              </div>
              <div className="aset-ticker-harga">{formatRupiah(jmoRingkas.nilai)}</div>
              <div className="aset-ticker-sub">
                Hasil {jmoRingkas.hasil >= 0 ? "+" : "−"}
                {formatRupiah(Math.abs(jmoRingkas.hasil))}
              </div>
              <div className="aset-ticker-sub">Iuran {formatRupiah(jmoRingkas.iuranBulanan)}/bln</div>
              <div className="aset-ticker-sub">12 bln: {formatRupiah(jmoRingkas.proyeksi12)}</div>
            </div>
          )}
        </div>

        {/* Kontrol Interval & Editor Harga Manual */}
        <div className="aset-pasar-footer">
          <div className="aset-interval-wrap">
            <span className="aset-interval-label">Auto-Update</span>
            <PilihanNeo
              value={String(intervalMenit)}
              ariaLabel="Interval pembaruan otomatis harga pasar"
              onChange={(v) => simpanPref({ intervalHargaMenit: Number(v) as IntervalHargaMenit })}
              options={[
                { value: "15", label: "Tiap 15 menit", badge: "Cepat" },
                { value: "30", label: "Tiap 30 menit", badge: "Standar" },
                { value: "60", label: "Tiap 1 jam", badge: "Hemat" },
                { value: "0", label: "Manual saja" },
              ]}
            />
          </div>
          <button
            type="button"
            className={`btn-secondary aset-editor-toggle${editorHargaBuka ? " is-open" : ""}`}
            onClick={toggleEditorHarga}
          >
            <SlidersHorizontal size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>{editorHargaBuka ? "Tutup Editor Manual" : "Atur Harga Manual"}</span>
          </button>
        </div>

        {/* Panel Editor Harga Manual (Emas Antam/Pegadaian + Kripto per Koin) */}
        {editorHargaBuka && (
          <div className="aset-manual-panel">
            <form className="aset-manual-form" onSubmit={simpanManualEmas}>
              <div className="aset-manual-head">
                <strong>Override Harga Emas (Antam / UBS / Pegadaian)</strong>
                {emasAktif?.adalahManual && onHapusHargaManualEmas && (
                  <button
                    type="button"
                    className="btn-small"
                    onClick={() => {
                      mainkanUmpanBalik("ketuk");
                      onHapusHargaManualEmas();
                      setPesanHargaBaru("Harga emas kembali mengikuti pasar otomatis.");
                    }}
                  >
                    <RotateCcw size={12} strokeWidth={2.5} aria-hidden="true" /> Reset Auto
                  </button>
                )}
              </div>
              <div className="aset-manual-grid">
                <div>
                  <label htmlFor="manual-emas-jual">Harga Jual / gram (Rp)</label>
                  <input
                    id="manual-emas-jual"
                    type="number"
                    min="1000"
                    step="1000"
                    value={manualEmasJual}
                    onChange={(e) => setManualEmasJual(e.target.value)}
                    placeholder="Contoh: 2180000"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="manual-emas-bb">Harga Buyback / gram (Rp)</label>
                  <input
                    id="manual-emas-bb"
                    type="number"
                    min="1000"
                    step="1000"
                    value={manualEmasBuyback}
                    onChange={(e) => setManualEmasBuyback(e.target.value)}
                    placeholder="Otomatis 91% jika kosong"
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary">
                Simpan Harga Emas Manual
              </button>
            </form>

            {onSimpanHargaManualKoin && (
              <form className="aset-manual-form" onSubmit={simpanManualKoin}>
                <div className="aset-manual-head">
                  <strong>Override Harga Kripto Manual</strong>
                  {hargaKoin(harga, koinManualPilih)?.adalahManual && onHapusHargaManualKoin && (
                    <button
                      type="button"
                      className="btn-small"
                      onClick={() => {
                        mainkanUmpanBalik("ketuk");
                        onHapusHargaManualKoin(koinManualPilih);
                        setPesanHargaBaru(`Harga ${koinManualPilih.toUpperCase()} kembali otomatis.`);
                      }}
                    >
                      <RotateCcw size={12} strokeWidth={2.5} aria-hidden="true" /> Reset Auto
                    </button>
                  )}
                </div>
                <div className="aset-manual-grid">
                  <div>
                    <label>Pilih Koin</label>
                    <PilihanNeo
                      value={koinManualPilih}
                      ariaLabel="Pilih koin untuk override manual"
                      onChange={(val) => {
                        setKoinManualPilih(val);
                        const hk = hargaKoin(harga, val);
                        setManualKoinIdr(hk?.idr ? String(Math.round(hk.idr)) : "");
                      }}
                      options={daftarKoinPantau.map((id) => {
                        const meta = DAFTAR_KOIN.find((k) => k.id === id);
                        return {
                          value: id,
                          label: meta ? `${meta.simbol} — ${meta.nama}` : id.toUpperCase(),
                        };
                      })}
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-koin-idr">Harga per Koin (Rp)</label>
                    <input
                      id="manual-koin-idr"
                      type="number"
                      min="1"
                      step="1"
                      value={manualKoinIdr}
                      onChange={(e) => setManualKoinIdr(e.target.value)}
                      placeholder="Masukkan harga IDR"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn-secondary">
                  Simpan Harga Koin Manual
                </button>
              </form>
            )}
          </div>
        )}
      </section>
      </BagianLipat>

      {/* DAFTAR ASET BERKELOMPOK */}
      <div id="daftar-aset" className="daftar-aset">
        {JENIS_ASET.filter((j) => kelompokMap.has(j)).map((jns) => {
          const list = kelompokMap.get(jns) || [];
          const subtotal = list.reduce((s, x) => s + (x.tersedia ? x.nilai : 0), 0);

          return (
            <section key={jns} className="hari">
              <div className="hari-kepala">
                <strong>{NAMA_JENIS_ASET[jns]}</strong>
                <span className="hari-total">{formatRupiah(subtotal)}</span>
              </div>
              <ul className="expense-list">
                {list.map((x) => (
                  <li key={x.aset.id} className="expense-item aset-baris">
                    {/* Tahap 24: ikon neo-brutalism; label hanya nama aset dan jumlah yang dimiliki, sejajar ikon */}
                    <span className="aset-baris__ikon">
                      <IkonAset jenis={jns} />
                    </span>
                    <div className="expense-info aset-baris__info">
                      <div className="expense-desc">{x.aset.nama}</div>
                      <div className="expense-meta" data-testid="aset-jumlah-dimiliki">
                        {jumlahDimiliki(x.aset)}
                      </div>
                    </div>
                    <div className="expense-kanan">
                      <span className="expense-amount">
                        {x.tersedia ? formatRupiah(x.nilai) : "—"}
                      </span>
                      {x.untung !== null && (
                        <span className={`aset-untung ${x.untung >= 0 ? "untung" : "rugi"}`}>
                          {x.untung >= 0 ? "+" : "−"}
                          {formatRupiah(Math.abs(x.untung))} ({formatPersen(x.persen || 0)})
                        </span>
                      )}
                      <div className="expense-buttons">
                        <button
                          type="button"
                          className="btn-small"
                          onClick={() => bukaFormUbah(x.aset)}
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          className="btn-small btn-delete"
                          onClick={() => {
                            if (confirm(`Hapus aset "${x.aset.nama}"?`)) {
                              mainkanUmpanBalik("hapus");
                              onHapusAset(x.aset.id);
                            }
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {aset.length === 0 && (
        <p id="aset-kosong" className="empty">
          Belum ada aset. Tambahkan emas, kripto, saldo JHT (JMO), atau investasi lain.
        </p>
      )}

      {/* MODAL FORM TAMBAH / UBAH ASET (100% Solid + PilihanNeo) */}
      {formBuka && (
        <div
          className="aset-form-dialog-wrapper"
          onClick={() => setFormBuka(false)}
        >
          <div
            className="card"
            id="kartu-form-aset"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aset-dialog-topbar">
              <h2 id="judul-form-aset">{editAset ? "Ubah Aset" : "Tambah Aset"}</h2>
              <button
                type="button"
                className="btn-ikon aset-dialog-close"
                onClick={() => setFormBuka(false)}
                aria-label="Tutup form aset"
                title="Tutup form aset"
              >
                <Simbol e="✕" />
              </button>
            </div>
            <form id="form-aset" onSubmit={simpanForm}>
              <fieldset className="field segmented wide">
                <legend>Jenis aset</legend>
                <div className="segmented-options empat">
                  {(["emas", "crypto", "jmo", "investasi"] as JenisAset[]).map((j) => (
                    <label key={j}>
                      <input
                        type="radio"
                        name="jenis-aset"
                        value={j}
                        checked={jenis === j}
                        onChange={() => {
                          mainkanUmpanBalik("ketuk");
                          setJenis(j);
                        }}
                      />
                      <span>{j === "jmo" ? "JMO/JHT" : NAMA_JENIS_ASET[j]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="field wide">
                <label htmlFor="aset-nama">Nama</label>
                <input
                  type="text"
                  id="aset-nama"
                  maxLength={80}
                  placeholder={
                    jenis === "emas"
                      ? "Contoh: Emas Antam 5 gr"
                      : jenis === "crypto"
                        ? "Contoh: Bitcoin di Indodax"
                        : jenis === "jmo"
                          ? "Contoh: JHT BPJS Ketenagakerjaan"
                          : "Contoh: Deposito BRI 12 bulan"
                  }
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                />
              </div>

              {jenis === "emas" && (
                <>
                  <div className="field">
                    <label htmlFor="aset-gram">Berat (gram)</label>
                    <input
                      type="number"
                      id="aset-gram"
                      min="0.001"
                      step="0.001"
                      placeholder="5"
                      value={gram}
                      onChange={(e) => setGram(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-emas-beli">Harga beli per gram (Rp, opsional)</label>
                    <input
                      type="number"
                      id="aset-emas-beli"
                      min="0"
                      step="1"
                      placeholder="1250000"
                      value={hargaBeliEmas}
                      onChange={(e) => setHargaBeliEmas(e.target.value)}
                    />
                  </div>
                </>
              )}

              {jenis === "crypto" && (
                <>
                  <div className="field">
                    <label htmlFor="aset-koin">Koin (id CoinGecko)</label>
                    <input
                      type="text"
                      id="aset-koin"
                      list="daftar-koin"
                      placeholder="bitcoin"
                      value={koin}
                      onChange={(e) => setKoin(e.target.value)}
                      required
                    />
                    <datalist id="daftar-koin">
                      {DAFTAR_KOIN.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.simbol} - {k.nama}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jumlah-koin">Jumlah koin</label>
                    <input
                      type="number"
                      id="aset-jumlah-koin"
                      min="0"
                      step="any"
                      placeholder="0.01"
                      value={jumlahKoin}
                      onChange={(e) => setJumlahKoin(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-koin-beli">Harga beli per koin (Rp, opsional)</label>
                    <input
                      type="number"
                      id="aset-koin-beli"
                      min="0"
                      step="1"
                      placeholder="900000000"
                      value={hargaBeliKoin}
                      onChange={(e) => setHargaBeliKoin(e.target.value)}
                    />
                  </div>
                </>
              )}

              {jenis === "jmo" && (
                <>
                  <div className="field">
                    <label htmlFor="aset-jmo-saldo">Saldo JHT di JMO (Rp)</label>
                    <input
                      type="number"
                      id="aset-jmo-saldo"
                      min="0"
                      step="1"
                      placeholder="12500000"
                      value={saldoJmo}
                      onChange={(e) => setSaldoJmo(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jmo-tanggal">Tanggal saldo itu</label>
                    <input
                      type="date"
                      id="aset-jmo-tanggal"
                      value={tanggalJmo}
                      onChange={(e) => setTanggalJmo(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jmo-gaji">Upah bulanan dasar iuran (Rp)</label>
                    <input
                      type="number"
                      id="aset-jmo-gaji"
                      min="0"
                      step="1"
                      placeholder="5000000"
                      value={gajiJmo}
                      onChange={(e) => setGajiJmo(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jmo-iuran">Iuran JHT (% upah)</label>
                    <input
                      type="number"
                      id="aset-jmo-iuran"
                      min="0"
                      max="100"
                      step="0.1"
                      value={iuranJmo}
                      onChange={(e) => setIuranJmo(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jmo-hasil">Hasil pengembangan (% per tahun)</label>
                    <input
                      type="number"
                      id="aset-jmo-hasil"
                      min="0"
                      max="100"
                      step="0.01"
                      value={hasilJmo}
                      onChange={(e) => setHasilJmo(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-jmo-tambahan">Iuran tambahan per bulan (Rp, opsional)</label>
                    <input
                      type="number"
                      id="aset-jmo-tambahan"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={iuranTambahanJmo}
                      onChange={(e) => setIuranTambahanJmo(e.target.value)}
                    />
                  </div>
                </>
              )}

              {jenis === "investasi" && (
                <>
                  <div className="field">
                    <label htmlFor="aset-modal">Modal (Rp)</label>
                    <input
                      type="number"
                      id="aset-modal"
                      min="0"
                      step="1"
                      placeholder="10000000"
                      value={modalInvestasi}
                      onChange={(e) => setModalInvestasi(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-mulai">Tanggal mulai</label>
                    <input
                      type="date"
                      id="aset-mulai"
                      value={mulaiInvestasi}
                      onChange={(e) => setMulaiInvestasi(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="aset-bunga">Bunga / imbal hasil rata-rata (% per tahun)</label>
                    <input
                      type="number"
                      id="aset-bunga"
                      min="0"
                      max="1000"
                      step="0.01"
                      placeholder="6"
                      value={bungaInvestasi}
                      onChange={(e) => setBungaInvestasi(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Skema bunga</label>
                    <PilihanNeo
                      id="aset-skema"
                      value={skemaInvestasi}
                      ariaLabel="Skema bunga investasi"
                      onChange={(v) => setSkemaInvestasi(v as SkemaInvestasi)}
                      options={[
                        { value: "majemuk-bulanan", label: "Majemuk bulanan (reksa dana, tabungan)" },
                        { value: "majemuk-tahunan", label: "Majemuk tahunan" },
                        { value: "sederhana", label: "Sederhana (deposito, obligasi kupon)" },
                      ]}
                    />
                  </div>
                </>
              )}

              <div className="field wide">
                <label htmlFor="aset-catatan">Catatan (opsional)</label>
                <input
                  type="text"
                  id="aset-catatan"
                  maxLength={200}
                  placeholder="Contoh: disimpan di brankas"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                />
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  id="btn-batal-aset"
                  className="btn-secondary"
                  onClick={() => setFormBuka(false)}
                >
                  Batal
                </button>
                <button type="submit" id="btn-simpan-aset" className="btn-primary">
                  {editAset ? "Perbarui aset" : "Simpan aset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
