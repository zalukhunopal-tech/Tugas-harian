import React, { useState } from "react";
import { formatRupiahIdr } from "../lib/constants";
import { IsianDesimal } from "./IsianAngka";
import {
  DAFTAR_MATA_UANG,
  perbaruiKursOtomatis,
  resetPreferensiAplikasi,
  type BahasaId,
  type GayaFont,
  type TokohCuan,
  type IntensitasGetar,
  type KodeMataUang,
  type ModeTampilan,
  type PreferensiAplikasi,
  type ProfilSuara,
  type UkuranTeks,
} from "../lib/preferensiAplikasi";
import { panggilCuan } from "../lib/kunjunganCuan";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { PilihanNeo } from "./PilihanNeo";
import { BagianLipat } from "./BagianLipat";
import {
  Globe,
  Moon,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Type,
  UserRound,
  Volume2,
  Coins,
  Monitor,
} from "lucide-react";

interface PengaturanViewProps {
  preferensi: PreferensiAplikasi;
  onUbahPreferensi: (sebagian: Partial<PreferensiAplikasi>) => void;
  anggaranHarian: number;
  onSimpanAnggaranHarian?: (nilai: number) => void;
}

/**
 * Menu Pengaturan Terpadu:
 * - Tampilan disederhanakan: Siang, Malam, atau Ikuti Sistem (semuanya 100% solid Neo-Brutalism).
 * - Bahasa (Indonesia / English), Kurs / Mata Uang (otomatis + manual), Font & Ukuran Teks.
 * - Umpan balik Getar (Haptic) & Suara Interaksi (Web Audio sintetis offline + uji langsung).
 * - Preferensi tambahan: Format nominal ringkas, Hemat gerak, Anggaran harian, dan Reset preferensi.
 */
export const PengaturanView: React.FC<PengaturanViewProps> = ({
  preferensi,
  onUbahPreferensi,
  anggaranHarian,
  onSimpanAnggaranHarian,
}) => {
  const [memuatKurs, setMemuatKurs] = useState(false);
  const [statusKurs, setStatusKurs] = useState<string | null>(null);
  const [kursManualInput, setKursManualInput] = useState<string>("");
  const [anggaranInput, setAnggaranInput] = useState<string>(anggaranHarian > 0 ? String(anggaranHarian) : "");
  const [statusSimpan, setStatusSimpan] = useState<string | null>(null);

  const isEn = preferensi.bahasa === "en";
  const mataUangAktif = DAFTAR_MATA_UANG.find((m) => m.kode === preferensi.mataUang) ?? DAFTAR_MATA_UANG[0];
  const idrPerUnitAktif =
    preferensi.mataUang === "IDR"
      ? 1
      : Math.round(1 / (preferensi.kursPerIdr[preferensi.mataUang] || 1 / mataUangAktif.defaultIdrPerUnit));

  const setMode = (mode: ModeTampilan) => {
    mainkanUmpanBalik("ketuk");
    onUbahPreferensi({ modeTampilan: mode });
  };

  const jalankanUpdateKurs = async () => {
    mainkanUmpanBalik("ketuk");
    setMemuatKurs(true);
    setStatusKurs(null);
    try {
      const hasil = await perbaruiKursOtomatis();
      onUbahPreferensi({ kursPerIdr: hasil.kursPerIdr, waktuKurs: hasil.waktu });
      mainkanUmpanBalik("sukses");
      setStatusKurs(isEn ? "Exchange rates updated." : "Kurs terbaru berhasil diperbarui.");
    } catch (e) {
      mainkanUmpanBalik("peringatan");
      setStatusKurs(e instanceof Error ? e.message : "Gagal memperbarui kurs.");
    } finally {
      setMemuatKurs(false);
    }
  };

  const simpanKursManual = (e: React.FormEvent) => {
    e.preventDefault();
    const idrPer1 = Number(kursManualInput) || 0;
    if (idrPer1 <= 0 || preferensi.mataUang === "IDR") return;
    onUbahPreferensi({
      kursPerIdr: {
        ...preferensi.kursPerIdr,
        [preferensi.mataUang]: 1 / idrPer1,
      },
      waktuKurs: new Date().toISOString(),
    });
    mainkanUmpanBalik("simpan");
    setKursManualInput("");
    setStatusKurs(`Kurs manual disimpan: 1 ${preferensi.mataUang} = Rp ${idrPer1.toLocaleString("id-ID")}.`);
  };

  const simpanAnggaran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSimpanAnggaranHarian) return;
    const nilai = Number(anggaranInput) || 0;
    onSimpanAnggaranHarian(nilai);
    mainkanUmpanBalik("simpan");
    setStatusSimpan(nilai > 0 ? `Batas anggaran harian disimpan: ${formatRupiahIdr(nilai)}` : "Batas anggaran harian dinonaktifkan.");
    setTimeout(() => setStatusSimpan(null), 3000);
  };

  const resetSemuaPreferensi = () => {
    if (!window.confirm("Kembalikan seluruh pengaturan tampilan, bahasa, kurs, font, karakter, getar, dan suara ke bawaan? Data transaksi Anda tidak dihapus.")) {
      return;
    }
    const def = resetPreferensiAplikasi();
    onUbahPreferensi(def);
    mainkanUmpanBalik("sukses");
    setStatusSimpan("Pengaturan dikembalikan ke bawaan.");
    setTimeout(() => setStatusSimpan(null), 3000);
  };

  return (
    <div className="pengaturan-view">
      {/* Kartu Induk Pengaturan dengan aksen selotip sudut kiri (persis Pratinjau v3) */}
      <div className="pengaturan-master-card">
        <span className="selotip-kiri" aria-hidden="true" />
        <div className="pengaturan-master-head">
          <h3 className="pengaturan-master-judul">
            {isEn ? "App Settings" : "Pengaturan Aplikasi"}
          </h3>
        </div>

        {/* 1. TAMPILAN: Siang / Malam / Sistem */}
        <BagianLipat className="pengaturan-subblok" ikon={Sun} judul={isEn ? "Appearance" : "Tampilan"}>
          <div className="pengaturan-seg-3" role="radiogroup" aria-label="Mode tampilan">
            <button
              type="button"
              role="radio"
              aria-checked={preferensi.modeTampilan === "siang"}
              className={`pengaturan-seg-btn${preferensi.modeTampilan === "siang" ? " is-active" : ""}`}
              onClick={() => setMode("siang")}
            >
              <Sun size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isEn ? "Day" : "Siang"}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={preferensi.modeTampilan === "malam"}
              className={`pengaturan-seg-btn${preferensi.modeTampilan === "malam" ? " is-active" : ""}`}
              onClick={() => setMode("malam")}
            >
              <Moon size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isEn ? "Night" : "Malam"}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={preferensi.modeTampilan === "sistem"}
              className={`pengaturan-seg-btn${preferensi.modeTampilan === "sistem" ? " is-active" : ""}`}
              onClick={() => setMode("sistem")}
            >
              <Monitor size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isEn ? "System" : "Sistem"}</span>
            </button>
          </div>
        </BagianLipat>

        {/* 2. BAHASA & KURS: 2 kolom sejajar tetap identik di 390px & 320px */}
        <BagianLipat className="pengaturan-subblok" ikon={Globe} judul={isEn ? "Language & currency" : "Bahasa dan mata uang"}>
          <div className="pengaturan-grid-2" aria-label="Bahasa dan kurs">
          <section className="pengaturan-subblok">
            <label className="pengaturan-subblok__head">
              <Globe size={14} strokeWidth={2.6} aria-hidden="true" />
              <span>{isEn ? "Language" : "Bahasa"}</span>
            </label>
            <PilihanNeo
              id="pengaturan-bahasa"
              value={preferensi.bahasa}
              ariaLabel="Pilih bahasa aplikasi"
              onChange={(v) => onUbahPreferensi({ bahasa: v as BahasaId })}
              options={[
                { value: "id", label: "Indonesia", badge: "ID" },
                { value: "en", label: "English", badge: "EN" },
              ]}
            />
          </section>

          <section className="pengaturan-subblok">
            <label className="pengaturan-subblok__head">
              <Coins size={14} strokeWidth={2.6} aria-hidden="true" />
              <span>{isEn ? "Currency" : "Kurs"}</span>
            </label>
            <PilihanNeo
              id="pengaturan-kurs"
              value={preferensi.mataUang}
              ariaLabel="Pilih mata uang tampilan"
              onChange={(v) => onUbahPreferensi({ mataUang: v as KodeMataUang })}
              options={DAFTAR_MATA_UANG.map((m) => ({
                value: m.kode,
                label: `${m.kode} (${m.simbol})`,
                badge: m.kode === "IDR" ? "1×" : m.simbol,
              }))}
            />
          </section>
          </div>
        </BagianLipat>

        {/* 3. FONT & UKURAN dalam 1 blok kompak */}
        <BagianLipat className="pengaturan-subblok" ikon={Type} judul={isEn ? "Font & text size" : "Font dan ukuran teks"}>
          <div className="pengaturan-seg-3" role="radiogroup" aria-label="Gaya huruf">
            {(
              [
                ["jakarta", "Jakarta"],
                ["grotesk", "Grotesk"],
                ["struk", "Struk"],
              ] as Array<[GayaFont, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={preferensi.gayaFont === k}
                className={`pengaturan-seg-btn pengaturan-seg-btn--cyan${preferensi.gayaFont === k ? " is-active" : ""}`}
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onUbahPreferensi({ gayaFont: k });
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="pengaturan-seg-3" role="radiogroup" aria-label="Ukuran teks">
            {(
              [
                ["kecil", isEn ? "Small" : "Kecil"],
                ["normal", "Normal"],
                ["besar", isEn ? "Large" : "Besar"],
              ] as Array<[UkuranTeks, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={preferensi.ukuranTeks === k}
                className={`pengaturan-seg-btn${preferensi.ukuranTeks === k ? " is-active" : ""}`}
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onUbahPreferensi({ ukuranTeks: k });
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </BagianLipat>

        {/* Karakter: cowok atau cewek. Tokoh yang dipilih langsung mengintip untuk menyapa. */}
        <BagianLipat className="pengaturan-subblok" ikon={UserRound} judul={isEn ? "Character" : "Karakter"}>
          <div className="pengaturan-seg-3 pengaturan-seg-2" role="radiogroup" aria-label={isEn ? "Choose a character" : "Pilih karakter"}>
            {(
              [
                ["cowok", isEn ? "Boy" : "Cowok"],
                ["cewek", isEn ? "Girl" : "Cewek"],
              ] as Array<[TokohCuan, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={preferensi.tokohCuan === k}
                className={`pengaturan-seg-btn${preferensi.tokohCuan === k ? " is-active" : ""}`}
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onUbahPreferensi({ tokohCuan: k });
                  panggilCuan("sapa");
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </BagianLipat>

        {/* 4. GETAR & SUARA + Profil Suara Custom Neo Dropdown + 3 Tombol Uji */}
        <BagianLipat className="pengaturan-subblok" ikon={Volume2} judul={isEn ? "Vibration & sound" : "Getar dan suara"}>

          <div className="pengaturan-grid-2">
            <button
              type="button"
              className={`pengaturan-toggle-card${preferensi.getarAktif ? " is-on" : ""}`}
              aria-pressed={preferensi.getarAktif}
              onClick={() => {
                const next = !preferensi.getarAktif;
                onUbahPreferensi({ getarAktif: next });
                if (next) mainkanUmpanBalik("ketuk", { paksaGetar: true });
              }}
            >
              <Smartphone size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Getar: {preferensi.getarAktif ? "AKTIF" : "NONAKTIF"}</span>
            </button>

            <button
              type="button"
              className={`pengaturan-toggle-card${preferensi.suaraAktif ? " is-on" : ""}`}
              aria-pressed={preferensi.suaraAktif}
              onClick={() => {
                const next = !preferensi.suaraAktif;
                onUbahPreferensi({ suaraAktif: next });
                if (next) mainkanUmpanBalik("simpan", { paksaSuara: true });
              }}
            >
              <Volume2 size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Suara: {preferensi.suaraAktif ? "AKTIF" : "NONAKTIF"}</span>
            </button>
          </div>

          <div className="pengaturan-grid-2">
            <div className="pengaturan-field">
              <span className="pengaturan-sublabel">Profil Suara</span>
              <PilihanNeo
                id="pengaturan-profil-suara"
                value={preferensi.profilSuara}
                ariaLabel="Pilih profil suara interaksi"
                onChange={(v) => {
                  onUbahPreferensi({ profilSuara: v as ProfilSuara });
                  setTimeout(() => mainkanUmpanBalik("simpan", { paksaSuara: true }), 10);
                }}
                options={[
                  { value: "kasir", label: "Kasir Pop (Cha-ching!)", badge: "Pop" },
                  { value: "minimal", label: "Minimalis Halus", badge: "Soft" },
                  { value: "arcade", label: "Arcade Retro", badge: "8-bit" },
                ]}
              />
            </div>

            <div className="pengaturan-field">
              <span className="pengaturan-sublabel">Intensitas Getar</span>
              <PilihanNeo
                id="pengaturan-intensitas-getar"
                value={preferensi.intensitasGetar}
                ariaLabel="Pilih intensitas getar"
                onChange={(v) => {
                  onUbahPreferensi({ intensitasGetar: v as IntensitasGetar });
                  setTimeout(() => mainkanUmpanBalik("ketuk", { paksaGetar: true }), 10);
                }}
                options={[
                  { value: "ringan", label: "Ringan" },
                  { value: "sedang", label: "Sedang", badge: "Bawaan" },
                  { value: "tegas", label: "Tegas" },
                ]}
              />
            </div>
          </div>

          <div className="pengaturan-uji-grid">
            <button
              type="button"
              className="pengaturan-uji-btn pengaturan-uji-btn--ketuk"
              onClick={() => mainkanUmpanBalik("ketuk", { paksaGetar: true, paksaSuara: true })}
            >
              Uji Ketuk
            </button>
            <button
              type="button"
              className="pengaturan-uji-btn pengaturan-uji-btn--simpan"
              onClick={() => mainkanUmpanBalik("simpan", { paksaGetar: true, paksaSuara: true })}
            >
              Uji Simpan
            </button>
            <button
              type="button"
              className="pengaturan-uji-btn pengaturan-uji-btn--sukses"
              onClick={() => mainkanUmpanBalik("sukses", { paksaGetar: true, paksaSuara: true })}
            >
              Uji Sukses
            </button>
          </div>
        </BagianLipat>

        {/* 5. Pembaruan Kurs & Preferensi Tambahan */}
        <BagianLipat className="pengaturan-subblok" ikon={SlidersHorizontal} judul={isEn ? "Rates & extras" : "Kurs dan preferensi lain"}>

          <div className="pengaturan-kurs-row">
            <span className="pengaturan-kurs-teks">
              {preferensi.mataUang === "IDR"
                ? "Mata uang dasar Rupiah Indonesia (IDR)."
                : `1 ${preferensi.mataUang} ≈ Rp ${idrPerUnitAktif.toLocaleString("id-ID")}`}
            </span>
            <button
              type="button"
              className="btn-small tombol-penuh"
              disabled={memuatKurs}
              onClick={() => void jalankanUpdateKurs()}
            >
              <RefreshCw size={12} strokeWidth={2.6} className={memuatKurs ? "ikon-putar" : ""} aria-hidden="true" />{" "}
              {memuatKurs ? "Memuat…" : "Perbarui Kurs"}
            </button>
          </div>
          {preferensi.mataUang !== "IDR" && (
            <form className="pengaturan-kurs-manual" onSubmit={simpanKursManual}>
              <IsianDesimal
                uang
                maksPecahan={6}
                min={1}
                value={kursManualInput}
                onChange={setKursManualInput}
                placeholder={`Kurs manual (Rp per 1 ${preferensi.mataUang})`}
              />
              <button type="submit" className="btn-secondary">
                Simpan Kurs
              </button>
            </form>
          )}
          {statusKurs && <p className="pengaturan-status">{statusKurs}</p>}

          <div className="pengaturan-field">
            <div className="pengaturan-kurs-row">
              <span className="pengaturan-sublabel">Volume Suara</span>
              <strong>{Math.round(preferensi.volumeSuara * 100)}%</strong>
            </div>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={preferensi.volumeSuara}
              aria-label="Volume suara interaksi"
              onChange={(e) => onUbahPreferensi({ volumeSuara: Number(e.target.value) })}
            />
          </div>

          <div className="pengaturan-switch-row">
            <div>
              <strong>Format Nominal Ringkas</strong>
              <p className="help" style={{ margin: 0 }}>
                Tampilkan jutaan lebih singkat (mis. Rp 1,85 jt).
              </p>
            </div>
            <button
              type="button"
              className={`btn-small${preferensi.formatRingkas ? " btn-primary" : ""}`}
              aria-pressed={preferensi.formatRingkas}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                onUbahPreferensi({ formatRingkas: !preferensi.formatRingkas });
              }}
            >
              {preferensi.formatRingkas ? "AKTIF" : "NONAKTIF"}
            </button>
          </div>

          <div className="pengaturan-switch-row">
            <div>
              <strong>Hemat Gerak</strong>
              <p className="help" style={{ margin: 0 }}>
                Kurangi animasi agar perpindahan layar instan.
              </p>
            </div>
            <button
              type="button"
              className={`btn-small${preferensi.hematGerak ? " btn-primary" : ""}`}
              aria-pressed={preferensi.hematGerak}
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                onUbahPreferensi({ hematGerak: !preferensi.hematGerak });
              }}
            >
              {preferensi.hematGerak ? "AKTIF" : "NONAKTIF"}
            </button>
          </div>


          {statusSimpan && <p className="pengaturan-status">{statusSimpan}</p>}

          <button
            type="button"
            className="btn-secondary pengaturan-reset-btn tombol-penuh"
            onClick={resetSemuaPreferensi}
          >
            <RotateCcw size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Reset Pengaturan ke Bawaan</span>
          </button>
        </BagianLipat>
      </div>
    </div>
  );
};

export default PengaturanView;
