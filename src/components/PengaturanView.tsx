import React, { useState } from "react";
import {
  DAFTAR_MATA_UANG,
  perbaruiKursOtomatis,
  resetPreferensiAplikasi,
  type BahasaId,
  type GayaFont,
  type IntensitasGetar,
  type KodeMataUang,
  type ModeTampilan,
  type PreferensiAplikasi,
  type ProfilSuara,
  type UkuranTeks,
} from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { PilihanNeo } from "./PilihanNeo";
import {
  Globe,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Type,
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
    const idrPer1 = Number(kursManualInput.replace(/\D/g, "")) || 0;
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
    const nilai = Number(anggaranInput.replace(/\D/g, "")) || 0;
    onSimpanAnggaranHarian(nilai);
    mainkanUmpanBalik("simpan");
    setStatusSimpan(nilai > 0 ? `Batas anggaran harian disimpan: Rp ${nilai.toLocaleString("id-ID")}` : "Batas anggaran harian dinonaktifkan.");
    setTimeout(() => setStatusSimpan(null), 3000);
  };

  const resetSemuaPreferensi = () => {
    if (!window.confirm("Kembalikan seluruh pengaturan tampilan, bahasa, kurs, font, getar, dan suara ke bawaan? Data transaksi Anda tidak dihapus.")) {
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
      {/* Header Pengaturan dengan aksen selotip */}
      <div className="pengaturan-hero">
        <span className="selotip-kiri" aria-hidden="true" />
        <div className="pengaturan-hero__row">
          <span className="neo-ikon-ubin neo-ikon-ubin--pink" aria-hidden="true">
            <Settings size={20} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
          </span>
          <div>
            <h3 className="pengaturan-hero__judul">
              {isEn ? "App Settings" : "Pengaturan Aplikasi"}
            </h3>
            <p className="pengaturan-hero__sub">
              {isEn
                ? "Appearance, language, currency, font, haptics & sound."
                : "Tampilan, bahasa, kurs, font, getar, suara, dan kenyamanan."}
            </p>
          </div>
        </div>
      </div>

      {/* 1. TAMPILAN: Sederhana (Siang, Malam, Ikuti Sistem) */}
      <section className="pengaturan-blok" aria-label="Pengaturan tampilan">
        <div className="pengaturan-blok__head">
          <Sun size={16} strokeWidth={2.5} aria-hidden="true" />
          <strong>{isEn ? "Appearance" : "Tampilan"}</strong>
        </div>
        <div className="pengaturan-seg-3" role="radiogroup" aria-label="Mode tampilan">
          <button
            type="button"
            role="radio"
            aria-checked={preferensi.modeTampilan === "siang"}
            className={`pengaturan-seg-btn${preferensi.modeTampilan === "siang" ? " is-active" : ""}`}
            onClick={() => setMode("siang")}
          >
            <Sun size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>{isEn ? "Day" : "Siang"}</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={preferensi.modeTampilan === "malam"}
            className={`pengaturan-seg-btn${preferensi.modeTampilan === "malam" ? " is-active" : ""}`}
            onClick={() => setMode("malam")}
          >
            <Moon size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>{isEn ? "Night" : "Malam"}</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={preferensi.modeTampilan === "sistem"}
            className={`pengaturan-seg-btn${preferensi.modeTampilan === "sistem" ? " is-active" : ""}`}
            onClick={() => setMode("sistem")}
          >
            <Monitor size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>{isEn ? "System" : "Ikuti Sistem"}</span>
          </button>
        </div>
      </section>

      {/* 2. BAHASA & KURS (2 kolom proporsional + Custom Neo-Brutalism Dropdown) */}
      <section className="pengaturan-blok" aria-label="Bahasa dan kurs">
        <div className="pengaturan-grid-2">
          <div className="pengaturan-field">
            <label className="pengaturan-label">
              <Globe size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isEn ? "Language" : "Bahasa"}</span>
            </label>
            <PilihanNeo
              id="pengaturan-bahasa"
              value={preferensi.bahasa}
              ariaLabel="Pilih bahasa aplikasi"
              onChange={(v) => onUbahPreferensi({ bahasa: v as BahasaId })}
              options={[
                { value: "id", label: "Bahasa Indonesia", badge: "ID" },
                { value: "en", label: "English", badge: "EN" },
              ]}
            />
          </div>

          <div className="pengaturan-field">
            <label className="pengaturan-label">
              <Coins size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{isEn ? "Currency / Rate" : "Kurs / Mata Uang"}</span>
            </label>
            <PilihanNeo
              id="pengaturan-kurs"
              value={preferensi.mataUang}
              ariaLabel="Pilih mata uang tampilan"
              onChange={(v) => onUbahPreferensi({ mataUang: v as KodeMataUang })}
              options={DAFTAR_MATA_UANG.map((m) => ({
                value: m.kode,
                label: `${m.kode} (${m.simbol})`,
                badge: m.simbol,
              }))}
            />
          </div>
        </div>

        <div className="pengaturan-kurs-info">
          <div className="pengaturan-kurs-row">
            <span>
              {preferensi.mataUang === "IDR"
                ? "Mata uang dasar Rupiah Indonesia (IDR)."
                : `Kurs aktif: 1 ${preferensi.mataUang} ≈ Rp ${idrPerUnitAktif.toLocaleString("id-ID")}`}
            </span>
            <button
              type="button"
              className="btn-small"
              disabled={memuatKurs}
              onClick={() => void jalankanUpdateKurs()}
            >
              <RefreshCw size={12} strokeWidth={2.6} className={memuatKurs ? "ikon-putar" : ""} aria-hidden="true" />{" "}
              {memuatKurs ? "Memuat…" : "Perbarui Kurs"}
            </button>
          </div>
          {preferensi.mataUang !== "IDR" && (
            <form className="pengaturan-kurs-manual" onSubmit={simpanKursManual}>
              <input
                type="number"
                min="1"
                step="1"
                value={kursManualInput}
                onChange={(e) => setKursManualInput(e.target.value)}
                placeholder={`Atur kurs manual (Rp per 1 ${preferensi.mataUang})`}
              />
              <button type="submit" className="btn-secondary">
                Simpan Kurs
              </button>
            </form>
          )}
          <p className="help" style={{ margin: 0 }}>
            Data transaksi di perangkat &amp; Google Drive tetap tersimpan dalam IDR; kurs hanya diterapkan pada tampilan layar.
          </p>
          {statusKurs && <p className="pengaturan-status">{statusKurs}</p>}
        </div>
      </section>

      {/* 3. FONT & UKURAN TEKS */}
      <section className="pengaturan-blok" aria-label="Font dan ukuran teks">
        <div className="pengaturan-blok__head">
          <Type size={16} strokeWidth={2.5} aria-hidden="true" />
          <strong>{isEn ? "Font & Text Size" : "Font & Ukuran Teks"}</strong>
        </div>

        <div className="pengaturan-field">
          <span className="pengaturan-sublabel">Gaya Huruf</span>
          <div className="pengaturan-seg-3" role="radiogroup" aria-label="Gaya huruf">
            {(
              [
                ["jakarta", "Jakarta Sans"],
                ["grotesk", "Grotesk Tegas"],
                ["struk", "Struk Mono"],
              ] as Array<[GayaFont, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={preferensi.gayaFont === k}
                className={`pengaturan-seg-btn${preferensi.gayaFont === k ? " is-active" : ""}`}
                onClick={() => {
                  mainkanUmpanBalik("ketuk");
                  onUbahPreferensi({ gayaFont: k });
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="pengaturan-field">
          <span className="pengaturan-sublabel">Ukuran Teks</span>
          <div className="pengaturan-seg-3" role="radiogroup" aria-label="Ukuran teks">
            {(
              [
                ["kecil", "Kecil"],
                ["normal", "Normal"],
                ["besar", "Besar"],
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
        </div>
      </section>

      {/* 4. GETAR (HAPTIC) & SUARA INTERAKSI */}
      <section className="pengaturan-blok" aria-label="Getar dan suara interaksi">
        <div className="pengaturan-blok__head">
          <Volume2 size={16} strokeWidth={2.5} aria-hidden="true" />
          <strong>{isEn ? "Haptics & Interaction Sound" : "Getar & Suara Interaksi"}</strong>
        </div>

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
            <Smartphone size={16} strokeWidth={2.5} aria-hidden="true" />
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
            <Volume2 size={16} strokeWidth={2.5} aria-hidden="true" />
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

        <div className="pengaturan-uji-grid">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => mainkanUmpanBalik("ketuk", { paksaGetar: true, paksaSuara: true })}
          >
            Uji Ketuk
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => mainkanUmpanBalik("simpan", { paksaGetar: true, paksaSuara: true })}
          >
            Uji Simpan
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => mainkanUmpanBalik("sukses", { paksaGetar: true, paksaSuara: true })}
          >
            Uji Sukses
          </button>
        </div>
      </section>

      {/* 5. LAINNYA: Format Nominal Ringkas, Hemat Gerak, Anggaran Harian & Reset */}
      <section className="pengaturan-blok" aria-label="Pengaturan lainnya">
        <div className="pengaturan-blok__head">
          <SlidersHorizontal size={16} strokeWidth={2.5} aria-hidden="true" />
          <strong>{isEn ? "Additional Preferences" : "Preferensi Tambahan"}</strong>
        </div>

        <div className="pengaturan-switch-row">
          <div>
            <strong>Format Nominal Ringkas</strong>
            <p className="help" style={{ margin: 0 }}>
              Tampilkan nominal jutaan lebih ringkas di ringkasan (mis. Rp 1,85 jt).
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
            <strong>Hemat Gerak (Kurangi Animasi)</strong>
            <p className="help" style={{ margin: 0 }}>
              Matikan transisi &amp; efek pantul agar perpindahan layar terasa instan.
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

        {onSimpanAnggaranHarian && (
          <form className="pengaturan-anggaran-form" onSubmit={simpanAnggaran}>
            <label htmlFor="pengaturan-anggaran-harian">
              <strong>Batas Anggaran Pengeluaran Harian (Rp)</strong>
            </label>
            <div className="pengaturan-kurs-manual">
              <input
                id="pengaturan-anggaran-harian"
                type="number"
                min="0"
                step="5000"
                value={anggaranInput}
                onChange={(e) => setAnggaranInput(e.target.value)}
                placeholder="Contoh: 150000 (0 = nonaktif)"
              />
              <button type="submit" className="btn-primary">
                Simpan
              </button>
            </div>
          </form>
        )}

        {statusSimpan && <p className="pengaturan-status">{statusSimpan}</p>}

        <button
          type="button"
          className="btn-secondary pengaturan-reset-btn"
          onClick={resetSemuaPreferensi}
        >
          <RotateCcw size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Reset Pengaturan ke Bawaan</span>
        </button>
      </section>
    </div>
  );
};

export default PengaturanView;
