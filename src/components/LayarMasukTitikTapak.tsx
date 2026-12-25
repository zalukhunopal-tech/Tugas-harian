import React, { useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { berkasMusim } from "../lib/agustus";
import {
  AkunTitikTapak,
  URL_DAFTAR_TITIK_TAPAK,
  masukDenganTitikTapak,
  simpanAkunTitikTapak,
} from "../lib/akunTitikTapak";

interface Props {
  onMasuk: (akun: AkunTitikTapak) => void;
}

/** Layar pertama saat aplikasi belum pernah masuk: memakai email dan kata sandi akun Titik Tapak. */
export const LayarMasukTitikTapak: React.FC<Props> = ({ onMasuk }) => {
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [kode, setKode] = useState("");
  const [perluKode, setPerluKode] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (memuat) return;
    if (!email.trim() || !sandi) {
      setGalat("Isi email dan kata sandi.");
      return;
    }
    if (perluKode && !/^\d{6}$|^[A-Za-z0-9-]{8,}$/.test(kode.replace(/\s+/g, ""))) {
      setGalat("Isi kode 6 angka dari Google Authenticator.");
      return;
    }
    setMemuat(true);
    setGalat(null);
    const hasil = await masukDenganTitikTapak(email, sandi, perluKode ? kode : "");
    setMemuat(false);
    if (hasil.status === "perlu-kode") {
      setPerluKode(true);
      setGalat(null);
      return;
    }
    if (hasil.status === "gagal") {
      setGalat(hasil.pesan);
      return;
    }
    setSandi("");
    setKode("");
    simpanAkunTitikTapak(hasil.akun);
    onMasuk(hasil.akun);
  };

  return (
    <div className="layar-masuk-tt" role="dialog" aria-modal="true" aria-labelledby="judul-masuk-tt">
      <form className="layar-masuk-tt__kartu" onSubmit={kirim} noValidate>
        <img
          src={`${import.meta.env.BASE_URL}cuan/${berkasMusim("banner")}.webp`}
          alt="Mulai cuan hari ini! Menabung &amp; Investasi Tanpa Ribet"
          width={1280}
          height={720}
          className="layar-masuk-tt__banner"
        />
        <h1 id="judul-masuk-tt">Catatan Keuangan</h1>
        <p className="layar-masuk-tt__sub">Masuk dengan akun Titik Tapak</p>

        <label className="layar-masuk-tt__isian">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setGalat(null);
            }}
            disabled={memuat || perluKode}
            required
          />
        </label>

        <label className="layar-masuk-tt__isian">
          <span>Kata sandi</span>
          <span className="layar-masuk-tt__sandi">
            <input
              type={lihatSandi ? "text" : "password"}
              autoComplete="current-password"
              value={sandi}
              onChange={(e) => {
                setSandi(e.target.value);
                setGalat(null);
              }}
              disabled={memuat || perluKode}
              required
            />
            <button
              type="button"
              className="layar-masuk-tt__mata"
              onClick={() => setLihatSandi((v) => !v)}
              aria-label={lihatSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              {lihatSandi ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>

        {perluKode && (
          <label className="layar-masuk-tt__isian">
            <span>Kode Google Authenticator</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={20}
              value={kode}
              onChange={(e) => {
                setKode(e.target.value);
                setGalat(null);
              }}
              disabled={memuat}
              autoFocus
            />
            <small>Akun ini memakai Authenticator. Boleh juga kode pemulihan Titik Tapak.</small>
          </label>
        )}

        <p className="layar-masuk-tt__galat" aria-live="polite" aria-atomic="true">
          {galat ?? ""}
        </p>

        <button type="submit" className="btn-primary layar-masuk-tt__tombol" disabled={memuat}>
          <LogIn size={18} /> {memuat ? "Memeriksa…" : "Masuk"}
        </button>

        {perluKode && (
          <button
            type="button"
            className="layar-masuk-tt__tautan"
            onClick={() => {
              setPerluKode(false);
              setKode("");
              setGalat(null);
            }}
          >
            Ganti email atau kata sandi
          </button>
        )}

        <p className="layar-masuk-tt__catatan">
          {URL_DAFTAR_TITIK_TAPAK ? (
            <>
              Belum punya akun?{" "}
              <a href={URL_DAFTAR_TITIK_TAPAK} target="_blank" rel="noopener noreferrer">
                Daftar di Titik Tapak
              </a>
            </>
          ) : (
            "Belum punya akun? Daftar lewat aplikasi Titik Tapak, lalu masuk di sini."
          )}
        </p>
        <p className="layar-masuk-tt__catatan">Kata sandi diperiksa oleh server Titik Tapak dan tidak disimpan di aplikasi ini.</p>
      </form>
    </div>
  );
};
