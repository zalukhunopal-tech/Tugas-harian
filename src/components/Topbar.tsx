import React from "react";
import { KarakterId, Transaksi } from "../types";
import { KARAKTER, formatRupiah, namaBulanPendek } from "../lib/constants";
import { KarakterAnimasi } from "./KarakterAnimasi";
import { Simbol } from "./Simbol";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

interface TopbarProps {
  karakter: KarakterId;
  bulanTerpilih: string; // YYYY-MM
  onPilihBulan: (bulan: string) => void;
  transaksi: Transaksi[];
  onTarikDrive?: () => void;
  memuatDrive?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  karakter,
  bulanTerpilih,
  onPilihBulan,
  transaksi,
}) => {
  const meta = KARAKTER[karakter] || KARAKTER.gojo;

  const geserBulan = (delta: number) => {
    const [th, bl] = bulanTerpilih.split("-").map(Number);
    const d = new Date(th, bl - 1 + delta, 1);
    const baru = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    onPilihBulan(baru);
  };

  const [tahun, bulanAngka] = bulanTerpilih.split("-").map(Number);
  const tanggalObj = new Date(tahun, bulanAngka - 1, 1);
  const teksBulan = namaBulanPendek.format(tanggalObj);

  // Hitung ringkasan bulan terpilih (Kategori Pindah Dana tidak dihitung sebagai pemasukan/pengeluaran)
  const transaksiBulan = transaksi.filter((t) => t.tanggal.startsWith(bulanTerpilih));
  const totalKeluar = transaksiBulan
    .filter((t) => t.jenis === "pengeluaran" && t.kategori !== "Pindah Dana")
    .reduce((s, t) => s + t.jumlah, 0);
  const totalMasuk = transaksiBulan
    .filter((t) => t.jenis === "pemasukan" && t.kategori !== "Pindah Dana")
    .reduce((s, t) => s + t.jumlah, 0);
  const saldoBulan = totalMasuk - totalKeluar;

  return (
    <header className="topbar">
      <div className="topbar-row topbar-row-utama">
        <div className="brand">
          <div className="hanko" id="hanko" aria-hidden="true">
            <KarakterAnimasi
              karakter={karakter}
              ukuran={40}
              showAura
              title={`Karakter Aktif: ${meta.nama}`}
            />
          </div>
          <div className="brand-text">
            <h1>Catatan Keuangan</h1>
            <p className="tagline" id="tagline">
              {meta.tagline}
            </p>
          </div>
        </div>

        <div className="pilih-bulan">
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
