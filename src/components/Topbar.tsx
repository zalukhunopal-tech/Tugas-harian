import React, { useEffect, useState } from "react";
import { NominalMuat } from "./TeksLayar";
import { KarakterId, Transaksi } from "../types";
import { formatRupiah } from "../lib/constants";
import { ambilInisialNama } from "../lib/fotoProfil";
import { lokalBahasa, muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { Simbol } from "./Simbol";
import { ChevronLeft, ChevronRight, UserRound } from "lucide-react";

export interface ProfilTopbar {
  nama: string;
  email: string;
  foto?: string | null;
  driveTerhubung?: boolean;
}

interface TopbarProps {
  karakter: KarakterId;
  bulanTerpilih: string; // YYYY-MM
  onPilihBulan: (bulan: string) => void;
  transaksi: Transaksi[];
  onTarikDrive?: () => void;
  memuatDrive?: boolean;
  profilPengguna?: ProfilTopbar;
  onBukaAkun?: () => void;
  /** Tahap 10: ketuk ikon profil membuka saran keuangan; angka saran yang belum dilihat tampil di sudut ikon. */
  onBukaSaran?: () => void;
  jumlahSaranBaru?: number;
  preferensi?: PreferensiAplikasi;
  /** Tahap 15: data keluarga dengan dana yang disensor. Total bulan tidak lengkap, jadi tampil Rp *****. */
  sensorRingkasan?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  karakter: _karakter,
  bulanTerpilih,
  onPilihBulan,
  transaksi,
  profilPengguna,
  onBukaAkun,
  onBukaSaran,
  jumlahSaranBaru = 0,
  preferensi,
  sensorRingkasan = false,
}) => {
  const pref = preferensi ?? muatPreferensiAplikasi();
  const [fotoGagal, setFotoGagal] = useState(false);

  useEffect(() => {
    setFotoGagal(false);
  }, [profilPengguna?.foto]);

  const geserBulan = (delta: number) => {
    mainkanUmpanBalik("ketuk");
    const [th, bl] = bulanTerpilih.split("-").map(Number);
    const d = new Date(th, bl - 1 + delta, 1);
    const baru = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    onPilihBulan(baru);
  };

  const [tahun, bulanAngka] = bulanTerpilih.split("-").map(Number);
  const tanggalObj = new Date(tahun, bulanAngka - 1, 1);
  const lokal = lokalBahasa(pref.bahasa);
  const teksBulan = new Intl.DateTimeFormat(lokal, { month: "long" }).format(tanggalObj);
  const fmtPendek = new Intl.DateTimeFormat(lokal, { month: "short" });
  const bulanSebelum = fmtPendek.format(new Date(tahun, bulanAngka - 2, 1));
  const bulanSesudah = fmtPendek.format(new Date(tahun, bulanAngka, 1));

  // Hitung ringkasan bulan terpilih (Kategori Pindah Dana tidak dihitung sebagai pemasukan/pengeluaran)
  const transaksiBulan = transaksi.filter((t) => t.tanggal.startsWith(bulanTerpilih));
  const totalKeluar = transaksiBulan
    .filter((t) => t.jenis === "pengeluaran" && t.kategori !== "Pindah Dana")
    .reduce((s, t) => s + t.jumlah, 0);
  const totalMasuk = transaksiBulan
    .filter((t) => t.jenis === "pemasukan" && t.kategori !== "Pindah Dana")
    .reduce((s, t) => s + t.jumlah, 0);
  const saldoBulan = totalMasuk - totalKeluar;

  const fotoValid = Boolean(profilPengguna?.foto && !fotoGagal);
  const ringkas = pref.formatRingkas;

  return (
    <header className="topbar">
      {profilPengguna && (
        <div className="topbar-row topbar-profil-row">
          <button
            type="button"
            className="topbar-profil-btn"
            onClick={() => {
              mainkanUmpanBalik("ketuk");
              if (onBukaSaran) onBukaSaran();
              else onBukaAkun?.();
            }}
            aria-label={
              onBukaSaran
                ? `Saran keuangan untuk ${profilPengguna.nama}${jumlahSaranBaru > 0 ? `, ${jumlahSaranBaru} saran baru` : ""}`
                : `Buka menu akun ${profilPengguna.nama}`
            }
            title={onBukaSaran ? "Saran keuangan" : "Buka menu Akun & ganti foto profil"}
          >
            <span className="topbar-profil-avatar" aria-hidden="true">
              {jumlahSaranBaru > 0 && (
                <span className="topbar-saran-lencana" data-testid="lencana-saran">
                  {jumlahSaranBaru > 9 ? "9+" : jumlahSaranBaru}
                </span>
              )}
              {fotoValid && profilPengguna.foto ? (
                <img
                  src={profilPengguna.foto}
                  alt=""
                  width={38}
                  height={38}
                  decoding="async"
                  onError={() => setFotoGagal(true)}
                />
              ) : profilPengguna.nama ? (
                <span className="topbar-profil-inisial">{ambilInisialNama(profilPengguna.nama)}</span>
              ) : (
                <UserRound size={17} strokeWidth={2.4} />
              )}
            </span>
            <span className="topbar-profil-info">
              <span className="topbar-profil-nama">{profilPengguna.nama}</span>
              <span className="topbar-profil-email">{profilPengguna.email}</span>
            </span>
            <span className={`topbar-profil-status${profilPengguna.driveTerhubung ? " is-terhubung" : ""}`}>
              {profilPengguna.driveTerhubung ? teks("topbar_drive", pref.bahasa) : teks("topbar_akun", pref.bahasa)}
            </span>
          </button>
        </div>
      )}

      <div className="topbar-row topbar-row-utama topbar-tanpa-judul">
        <div className="pilih-bulan">
          <button
            type="button"
            className="bulan-tetangga"
            aria-label={`Pindah ke ${bulanSebelum}`}
            onClick={() => geserBulan(-1)}
          >
            {bulanSebelum}
          </button>
          <button
            type="button"
            id="bulan-prev"
            className="btn-ikon"
            aria-label="Bulan sebelumnya"
            onClick={() => geserBulan(-1)}
          >
            <Simbol ikon={ChevronLeft} />
          </button>
          <label className="bulan-label">
            <span className="bulan-tahun" id="bulan-tahun">
              {tahun}
            </span>
            {/* Simbol panah gulir ke bawah dihapus sesuai permintaan; kotak tetap dapat diketuk untuk memilih bulan */}
            <span className="bulan-nama" id="bulan-nama">
              {teksBulan}
            </span>
            <input
              type="month"
              id="bulan"
              aria-label="Pilih bulan"
              value={bulanTerpilih}
              onChange={(e) => {
                if (e.target.value) {
                  mainkanUmpanBalik("ketuk");
                  onPilihBulan(e.target.value);
                }
              }}
            />
          </label>
          <button
            type="button"
            id="bulan-next"
            className="btn-ikon"
            aria-label="Bulan berikutnya"
            onClick={() => geserBulan(1)}
          >
            <Simbol ikon={ChevronRight} />
          </button>
          <button
            type="button"
            className="bulan-tetangga"
            aria-label={`Pindah ke ${bulanSesudah}`}
            onClick={() => geserBulan(1)}
          >
            {bulanSesudah}
          </button>
        </div>
      </div>

      <div className="topbar-row ringkasan-bulan">
        <div className="ringkasan-bulan-stats">
          <div className="stat-bulan stat-bulan--keluar">
            <span className="stat-label">{teks("topbar_keluar", pref.bahasa)}</span>
            <span className="stat-value" id="keluar-bulan">
              <NominalMuat teks={sensorRingkasan ? "Rp *****" : formatRupiah(totalKeluar, { ringkas })} muat={13} />
            </span>
          </div>
          <div className="stat-bulan stat-bulan--masuk">
            <span className="stat-label">{teks("topbar_masuk", pref.bahasa)}</span>
            <span className="stat-value" id="masuk-bulan">
              <NominalMuat teks={sensorRingkasan ? "Rp *****" : formatRupiah(totalMasuk, { ringkas })} muat={13} />
            </span>
          </div>
          <div className="stat-bulan stat-bulan--saldo">
            <span className="stat-label">{teks("topbar_saldo", pref.bahasa)}</span>
            <span
              className={`stat-value ${saldoBulan < 0 && !sensorRingkasan ? "negative" : ""}`}
              id="saldo-bulan"
            >
              <NominalMuat teks={sensorRingkasan ? "Rp *****" : formatRupiah(saldoBulan, { ringkas })} muat={13} />
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
