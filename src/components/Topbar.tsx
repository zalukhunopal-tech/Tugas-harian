import React from "react";
import { KarakterId, Transaksi } from "../types";
import { formatRupiah, namaBulanPendek } from "../lib/constants";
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
  karakter: _karakter,
  bulanTerpilih,
  onPilihBulan,
  transaksi,
}) => {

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

  return (
    <header className="topbar">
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
