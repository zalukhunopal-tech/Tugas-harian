import React, { useState, useEffect, useCallback } from "react";
import { AppLockConfig, KarakterId } from "../types";
import { verifyPin, authenticateBiometric, diAplikasiNative } from "../lib/appLock";
import { muatTotp, perluKodeTotp, periksaDanCatatTotp, sisaDetikKunci } from "../lib/totp";
import { ambilInisialNama } from "../lib/fotoProfil";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { Fingerprint, Lock } from "lucide-react";

interface AppLockModalProps {
  config: AppLockConfig;
  karakter?: KarakterId;
  fotoProfil?: string | null;
  namaPengguna?: string;
  onUnlock: () => void;
}

export const AppLockModal: React.FC<AppLockModalProps> = ({
  config,
  karakter: _karakter,
  fotoProfil,
  namaPengguna = "Pengguna Lokal",
  onUnlock,
}) => {
  const [pin, setPin] = useState<string>("");
  const [errorPesan, setErrorPesan] = useState<string>("");
  const [memverifikasi, setMemverifikasi] = useState<boolean>(false);
  // Biometrik berjalan terpisah dari PIN: kalau dialog sidik jari tidak muncul atau tidak menjawab, PIN tetap bisa dipakai.
  const [biometrikBerjalan, setBiometrikBerjalan] = useState<boolean>(false);
  const [goyang, setGoyang] = useState<boolean>(false);
  const [fotoGagal, setFotoGagal] = useState<boolean>(false);
  // Langkah kedua (Google Authenticator) hanya bila diaktifkan dan masa percaya perangkat sudah habis.
  const [tahap, setTahap] = useState<"pin" | "totp">("pin");
  const [kodeTotp, setKodeTotp] = useState<string>("");
  const [sisaKunci, setSisaKunci] = useState<number>(0);

  useEffect(() => {
    setFotoGagal(false);
  }, [fotoProfil]);

  const lanjutSetelahFaktorPertama = useCallback(() => {
    const t = muatTotp();
    if (perluKodeTotp(t, Date.now())) {
      setErrorPesan("");
      setKodeTotp("");
      setSisaKunci(sisaDetikKunci(t, Date.now()));
      setTahap("totp");
    } else {
      onUnlock();
    }
  }, [onUnlock]);

  const handleCobaBiometrik = useCallback(async () => {
    if (!config.webAuthnEnabled || biometrikBerjalan) return;
    setBiometrikBerjalan(true);
    setErrorPesan("");
    try {
      const berhasil = await authenticateBiometric(config.credentialId);
      if (berhasil) {
        lanjutSetelahFaktorPertama();
      } else {
        setErrorPesan("Sidik jari tidak berhasil. Silakan pakai PIN.");
      }
    } catch {
      setErrorPesan("Sidik jari gagal. Silakan pakai PIN.");
    } finally {
      setBiometrikBerjalan(false);
    }
  }, [biometrikBerjalan, config.credentialId, config.webAuthnEnabled, lanjutSetelahFaktorPertama]);

  // Di browser, dialog biometrik dibuka otomatis sekali saat layar kunci muncul. Di APK hanya saat tombolnya diketuk,
  // supaya layar kunci tidak pernah tertahan oleh dialog sidik jari bawaan HP (Des 2026: layar macet di "Memeriksa…").
  const [sudahCobaOtomatis, setSudahCobaOtomatis] = useState(false);
  useEffect(() => {
    if (!config.webAuthnEnabled || tahap !== "pin" || sudahCobaOtomatis || diAplikasiNative()) return;
    const timer = setTimeout(() => {
      setSudahCobaOtomatis(true);
      void handleCobaBiometrik();
    }, 350);
    return () => clearTimeout(timer);
  }, [config.webAuthnEnabled, handleCobaBiometrik, tahap, sudahCobaOtomatis]);

  const prosesVerifikasiPin = useCallback(
    async (pinInput: string) => {
      setMemverifikasi(true);
      setErrorPesan("");
      try {
        const cocok = await verifyPin(pinInput, config);
        if (cocok) {
          mainkanUmpanBalik("sukses");
          lanjutSetelahFaktorPertama();
        } else {
          mainkanUmpanBalik("peringatan");
          setGoyang(true);
          setErrorPesan("PIN salah. Silakan coba lagi.");
          setPin("");
          setTimeout(() => setGoyang(false), 500);
        }
      } catch {
        setErrorPesan("Terjadi kesalahan saat memeriksa PIN.");
      } finally {
        setMemverifikasi(false);
      }
    },
    [config, lanjutSetelahFaktorPertama]
  );

  const handleTekanAngka = (angka: string) => {
    if (pin.length >= 6 || memverifikasi) return;
    mainkanUmpanBalik("ketuk");
    const pinBaru = pin + angka;
    setPin(pinBaru);
    setErrorPesan("");
    if (pinBaru.length === 6) {
      void prosesVerifikasiPin(pinBaru);
    }
  };

  const handleHapusSatu = () => {
    if (pin.length > 0 && !memverifikasi) {
      mainkanUmpanBalik("ketuk");
      setPin((prev) => prev.slice(0, -1));
      setErrorPesan("");
    }
  };

  const handleResetPin = () => {
    if (!memverifikasi) {
      mainkanUmpanBalik("ketuk");
      setPin("");
      setErrorPesan("");
    }
  };

  const handleKirimPin = () => {
    if (pin.length < 4) {
      mainkanUmpanBalik("peringatan");
      setErrorPesan("PIN minimal 4 angka.");
      return;
    }
    void prosesVerifikasiPin(pin);
  };

  // Dengarkan input keyboard fisik
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (memverifikasi || tahap !== "pin") return;
      if (e.key >= "0" && e.key <= "9") {
        handleTekanAngka(e.key);
      } else if (e.key === "Backspace") {
        handleHapusSatu();
      } else if (e.key === "Enter") {
        if (pin.length >= 4) {
          void prosesVerifikasiPin(pin);
        }
      } else if (e.key === "Escape") {
        handleResetPin();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pin, memverifikasi, prosesVerifikasiPin, tahap]);

  // Hitung mundur jeda setelah terlalu banyak salah kode.
  useEffect(() => {
    if (tahap !== "totp" || sisaKunci <= 0) return;
    const timer = setInterval(() => setSisaKunci((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [tahap, sisaKunci > 0]);

  const kirimKodeTotp = useCallback(
    async (kode: string) => {
      if (memverifikasi) return;
      setMemverifikasi(true);
      setErrorPesan("");
      try {
        const hasil = await periksaDanCatatTotp(kode);
        if (hasil.cocok) {
          mainkanUmpanBalik("sukses");
          onUnlock();
        } else {
          mainkanUmpanBalik("peringatan");
          setGoyang(true);
          setErrorPesan(hasil.pesan);
          setKodeTotp("");
          setSisaKunci(hasil.terkunciDetik);
          setTimeout(() => setGoyang(false), 500);
        }
      } catch {
        setErrorPesan("Terjadi kesalahan saat memeriksa kode.");
      } finally {
        setMemverifikasi(false);
      }
    },
    [memverifikasi, onUnlock]
  );

  const ubahKodeTotp = (nilai: string) => {
    const bersih = nilai.replace(/\D/g, "").slice(0, 6);
    setKodeTotp(bersih);
    setErrorPesan("");
    if (bersih.length === 6 && sisaKunci <= 0) void kirimKodeTotp(bersih);
  };

  const fotoValid = Boolean(fotoProfil && !fotoGagal);
  const inisial = ambilInisialNama(namaPengguna || "Pengguna Lokal");

  return (
    <div className="modal-backdrop app-lock-overlay" role="dialog" aria-modal="true" aria-label="Layar kunci aplikasi">
      <div className={`card app-lock-card ${goyang ? "shake-anim" : ""}`}>
        <span className="selotip-kiri" aria-hidden="true" />
        <span className="selotip-kanan" aria-hidden="true" />

        {/* Avatar Foto Profil atau Singkatan Nama bergaya Pop-Art Neo-Brutalism */}
        <div className="app-lock-avatar-wrap">
          <div className="app-lock-avatar" data-testid="app-lock-avatar" aria-hidden="true">
            {fotoValid && fotoProfil ? (
              <img
                src={fotoProfil}
                alt=""
                width={72}
                height={72}
                decoding="async"
                onError={() => setFotoGagal(true)}
              />
            ) : (
              <span className="app-lock-inisial">{inisial}</span>
            )}
          </div>
          <span className="app-lock-nama-pill">{namaPengguna || "Pengguna Lokal"}</span>
        </div>

        <div className="app-lock-head">
          <span className="app-lock-badge-ikon" aria-hidden="true">
            <Lock size={16} strokeWidth={2.8} strokeLinecap="square" />
          </span>
          <h2 className="app-lock-judul">Aplikasi Terkunci</h2>
        </div>

        {tahap === "totp" ? (
          <form
            id="lock-totp"
            className="app-lock-totp"
            onSubmit={(e) => {
              e.preventDefault();
              if (kodeTotp.length === 6 && sisaKunci <= 0) void kirimKodeTotp(kodeTotp);
            }}
          >
            <p className="app-lock-sub">Verifikasi Google Authenticator</p>
            <p className="app-lock-help">
              Masukkan kode 6 angka dari entri <strong>Catatan Keuangan</strong>
              {muatTotp()?.email ? ` (${muatTotp()!.email})` : ""} di Google Authenticator.
            </p>
            <input
              id="lock-kode-totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              value={kodeTotp}
              onChange={(e) => ubahKodeTotp(e.target.value)}
              disabled={memverifikasi}
              placeholder="000000"
              aria-label="Kode Google Authenticator"
              className="app-lock-totp-input"
            />
            {sisaKunci > 0 && (
              <div id="lock-totp-jeda" className="app-lock-warn">
                Dikunci sementara: {sisaKunci} detik
              </div>
            )}
            {errorPesan && (
              <div id="lock-totp-galat" role="alert" className="app-lock-error">
                {errorPesan}
              </div>
            )}
            <button
              type="submit"
              className="btn-primary app-lock-aksi-btn"
              disabled={memverifikasi || kodeTotp.length !== 6 || sisaKunci > 0}
            >
              {memverifikasi ? "Memeriksa…" : "Verifikasi"}
            </button>
            <button
              type="button"
              className="btn-secondary app-lock-aksi-btn"
              onClick={() => {
                mainkanUmpanBalik("ketuk");
                setTahap("pin");
                setPin("");
                setErrorPesan("");
              }}
              disabled={memverifikasi}
            >
              Kembali ke PIN
            </button>
          </form>
        ) : (
          <>
            <p className="app-lock-sub">Masukkan PIN 4–6 angka untuk membuka</p>

            {/* Indikator Titik PIN Neo-Brutalism */}
            <div className="app-lock-dots" aria-label={`${pin.length} dari 6 digit dimasukkan`}>
              {Array.from({ length: 6 }).map((_, idx) => {
                const terisi = idx < pin.length;
                return <span key={idx} className={`app-lock-dot${terisi ? " is-terisi" : ""}`} />;
              })}
            </div>

            {/* Tempat pesan selalu ada supaya kotak dialog tidak bergeser saat pesan muncul */}
            <div className="app-lock-pesan-slot" aria-live="polite">
              {errorPesan && (
                <div className="app-lock-error" role="alert">
                  {errorPesan}
                </div>
              )}
            </div>

            {/* Keypad Angka Neo-Brutalism 100% Solid */}
            <div className="app-lock-keypad">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn-keypad app-lock-key"
                  disabled={memverifikasi}
                  onClick={() => handleTekanAngka(n)}
                >
                  {n}
                </button>
              ))}

              <button
                type="button"
                className="btn-keypad app-lock-key app-lock-key--muted"
                disabled={memverifikasi || pin.length === 0}
                onClick={handleResetPin}
              >
                Hapus
              </button>

              <button
                type="button"
                className="btn-keypad app-lock-key"
                disabled={memverifikasi}
                onClick={() => handleTekanAngka("0")}
              >
                0
              </button>

              <button
                type="button"
                className="btn-keypad app-lock-key app-lock-key--muted"
                disabled={memverifikasi || pin.length === 0}
                onClick={handleHapusSatu}
                aria-label="Hapus satu angka"
              >
                ⌫
              </button>
            </div>

            {/* Tombol Buka kunci selalu tampil di tempatnya (aktif mulai 4 angka), supaya kotak dialog tidak naik saat angka ke-4 diisi */}
            <button
              type="button"
              className="btn-primary app-lock-aksi-btn"
              onClick={handleKirimPin}
              disabled={memverifikasi}
              aria-disabled={pin.length < 4 ? true : undefined}
              data-testid="tombol-buka-kunci"
            >
              {memverifikasi ? "Memeriksa…" : "Buka Kunci"}
            </button>

            {/* Tombol Biometrik WebAuthn */}
            {config.webAuthnEnabled && (
              <button
                type="button"
                className="btn-secondary app-lock-aksi-btn"
                onClick={() => void handleCobaBiometrik()}
                disabled={memverifikasi || biometrikBerjalan}
              >
                <Fingerprint size={17} strokeWidth={2.5} aria-hidden="true" />
                <span>{biometrikBerjalan ? "Menunggu sidik jari…" : "Gunakan Sidik Jari / Wajah"}</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
