import React, { useEffect, useState } from "react";
import { KarakterId, Transaksi } from "../types";
import { formatRupiah, namaBulanPendek } from "../lib/constants";
import { ambilInisialNama } from "../lib/fotoProfil";
import { Simbol } from "./Simbol";
import { ChevronLeft, ChevronRight, ChevronDown, UserRound } from "lucide-react";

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
}

export const Topbar: React.FC<TopbarProps> = ({
  karakter: _karakter,
  bulanTerpilih,
  onPilihBulan,
  transaksi,
  profilPengguna,
  onBukaAkun,
}) => {
  const [fotoGagal, setFotoGagal] = useState(false);

  useEffect(() => {
    setFotoGagal(false);
  }, [profilPengguna?.foto]);

  const geserBulan = (delta: number) => {
    const [th, bl] = bulanTerpilih.split("-").map(Number);
    const d = new Date(th, bl - 1 + delta, 1);
    const baru = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    onPilihBulan(baru);
  };

  const [tahun, bulanAngka] = bulanTerpilih.split("-").map(Number);
  const tanggalObj = new Date(tahun, bulanAngka - 1, 1);
  // Bulan terpilih ditulis lengkap (mis. "Desember"); bulan tetangga tetap singkat.
  const teksBulan = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(tanggalObj);
  // Nama bulan tetangga (sebelum dan sesudah) ditampilkan di kiri-kanan pemilih supaya jelas ke mana panah membawa.
  const bulanSebelum = namaBulanPendek.format(new Date(tahun, bulanAngka - 2, 1));
  const bulanSesudah = namaBulanPendek.format(new Date(tahun, bulanAngka, 1));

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

  return (
    <header className="topbar">
      {profilPengguna && (
        <div className="topbar-row topbar-profil-row">
          <button
            type="button"
            className="topbar-profil-btn"
            onClick={() => onBukaAkun?.()}
            aria-label={`Buka menu akun ${profilPengguna.nama}`}
            title="Buka menu Akun & ganti foto profil"
          >
            <span className="topbar-profil-avatar" aria-hidden="true">
              {fotoValid && profilPengguna.foto ? (
                <img
                  src={profilPengguna.foto}
                  alt=""
                  width={36}
                  height={36}
                  decoding="async"
                  onError={() => setFotoGagal(true)}
                />
              ) : profilPengguna.nama ? (
                <span className="topbar-profil-inisial">{ambilInisialNama(profilPengguna.nama)}</span>
              ) : (
                <UserRound size={17} strokeWidth={2.1} />
              )}
            </span>
            <span className="topbar-profil-info">
              <span className="topbar-profil-nama">{profilPengguna.nama}</span>
              <span className="topbar-profil-email">{profilPengguna.email}</span>
            </span>
            <span className={`topbar-profil-status${profilPengguna.driveTerhubung ? " is-terhubung" : ""}`}>
              {profilPengguna.driveTerhubung ? (
                <>
                  <span className="topbar-profil-titik" aria-hidden="true" />
                  <span>Drive</span>
                </>
              ) : (
                <span>Akun</span>
              )}
              <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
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
            <span className="bulan-nama" id="bulan-nama">
              {teksBulan} <Simbol ikon={ChevronDown} />
            </span>
            <input
              type="month"
              id="bulan"
              aria-label="Pilih bulan"
              value={bulanTerpilih}
              onChange={(e) => {
                if (e.target.value) onPilihBulan(e.target.value);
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
          <div className="stat-bulan">
            <span className="stat-label">Pengeluaran</span>
            <span className="stat-value" id="keluar-bulan">
              {formatRupiah(totalKeluar)}
            </span>
          </div>
          <div className="stat-bulan">
            <span className="stat-label">Pemasukan</span>
            <span className="stat-value" id="masuk-bulan">
              {formatRupiah(totalMasuk)}
            </span>
          </div>
          <div className="stat-bulan">
            <span className="stat-label">Saldo</span>
            <span
              className={`stat-value ${saldoBulan < 0 ? "negative" : ""}`}
              id="saldo-bulan"
            >
              {formatRupiah(saldoBulan)}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
