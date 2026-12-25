import React, { useState } from "react";
import { Transaksi, TransaksiBerulang } from "../types";
import { formatRupiah, labelKategori } from "../lib/constants";
import {
  apakahJatuhTempo,
  buatTransaksiDariBerulang,
  formatTanggalIso,
  hitungTanggalBerikutnya,
  tanggalJadwalSaatIni,
} from "../lib/transaksiBerulang";
import { Simbol } from "./Simbol";
import { Check, Pause, Pencil, Plus, Trash2 } from "lucide-react";

/**
 * Tahap 20: daftar jadwal transaksi berulang langsung di menu Rutin (bukan di dalam jendela). Jendela
 * TransaksiBerulangModal hanya terbuka untuk menambah atau mengubah satu jadwal.
 */
interface Props {
  daftarBerulang: TransaksiBerulang[];
  daftarTransaksi?: Transaksi[];
  onSimpanDaftar: (daftar: TransaksiBerulang[]) => void;
  onTambahTransaksi: (t: Transaksi | Transaksi[]) => void;
  onTambah: () => void;
  onUbah: (item: TransaksiBerulang) => void;
}

function teksFrekuensi(item: TransaksiBerulang): string {
  if (item.frekuensi === "bulanan") return `Tiap tgl ${item.hariDalamBulan || 1}`;
  if (item.frekuensi === "mingguan") return "Tiap minggu";
  if (item.frekuensi === "harian") return "Tiap hari";
  return "Tiap tahun";
}

export const DaftarTransaksiBerulang: React.FC<Props> = ({
  daftarBerulang,
  daftarTransaksi,
  onSimpanDaftar,
  onTambahTransaksi,
  onTambah,
  onUbah,
}) => {
  const [pesan, setPesan] = useState("");
  const tampilkan = (teks: string) => {
    setPesan(teks);
    window.setTimeout(() => setPesan(""), 3500);
  };

  const semuaJatuhTempo = daftarBerulang.filter((x) => apakahJatuhTempo(x, daftarTransaksi));
  // Tahap 24: jadwal dengan jumlah berubah tidak bisa dicatat otomatis; jumlahnya diisi di kartunya.
  const itemJatuhTempo = semuaJatuhTempo.filter((x) => !x.jumlahBervariasi);
  const jumlahPerluDiisi = semuaJatuhTempo.length - itemJatuhTempo.length;
  const [isianJumlah, setIsianJumlah] = useState<Record<string, string>>({});

  const terapkanSatu = (item: TransaksiBerulang, jumlahKhusus?: number) => {
    const nominal = jumlahKhusus ?? item.jumlah;
    onTambahTransaksi(buatTransaksiDariBerulang({ ...item, jumlah: nominal }));
    const hari = formatTanggalIso(new Date());
    onSimpanDaftar(daftarBerulang.map((x) => (x.id === item.id ? { ...x, terakhirDiterapkan: hari } : x)));
    tampilkan(`"${item.nama}" sebesar ${formatRupiah(nominal)} dicatat ke Riwayat.`);
  };

  const catatBervariasi = (item: TransaksiBerulang) => {
    const nominal = Number(isianJumlah[item.id]);
    if (!nominal || nominal <= 0) {
      tampilkan(`Isi jumlah "${item.nama}" dulu.`);
      return;
    }
    terapkanSatu(item, nominal);
    setIsianJumlah((p) => ({ ...p, [item.id]: "" }));
  };

  const terapkanSemua = () => {
    if (itemJatuhTempo.length === 0) return;
    const hari = formatTanggalIso(new Date());
    onTambahTransaksi(itemJatuhTempo.map((item) => buatTransaksiDariBerulang(item, tanggalJadwalSaatIni(item))));
    onSimpanDaftar(daftarBerulang.map((x) => (itemJatuhTempo.some((j) => j.id === x.id) ? { ...x, terakhirDiterapkan: hari } : x)));
    tampilkan(`${itemJatuhTempo.length} transaksi rutin dicatat ke Riwayat.`);
  };

  const hapus = (item: TransaksiBerulang) => {
    if (confirm(`Hapus jadwal "${item.nama}"?`)) onSimpanDaftar(daftarBerulang.filter((x) => x.id !== item.id));
  };

  const ubahAktif = (id: string) => onSimpanDaftar(daftarBerulang.map((x) => (x.id === id ? { ...x, aktif: !x.aktif } : x)));

  return (
    <div className="rutin-daftar" data-testid="daftar-berulang">
      {pesan && (
        <p className="rutin-daftar__pesan" role="status">
          <Simbol ikon={Check} /> {pesan}
        </p>
      )}

      {semuaJatuhTempo.length > 0 && (
        <div className="rutin-daftar__tempo">
          <strong>{semuaJatuhTempo.length} transaksi rutin jatuh tempo</strong>
          {jumlahPerluDiisi > 0 && (
            <span className="rutin-daftar__perlu-isi">{jumlahPerluDiisi} perlu diisi jumlahnya di kartunya</span>
          )}
          {itemJatuhTempo.length > 0 && (
            <button type="button" className="btn-primary tombol-penuh" onClick={terapkanSemua}>
              Catat semua ({itemJatuhTempo.length})
            </button>
          )}
        </div>
      )}

      <div className="rutin-daftar__kepala">
        <strong>Daftar Jadwal ({daftarBerulang.length})</strong>
      </div>
      <button type="button" className="btn-secondary rutin-daftar__tambah tombol-penuh" onClick={onTambah}>
        <Simbol ikon={Plus} /> Tambah Jadwal Baru
      </button>

      {daftarBerulang.length === 0 ? (
        <p className="rutin-daftar__kosong">Belum ada jadwal. Tambahkan tagihan kos, cicilan, langganan, atau gaji bulanan.</p>
      ) : (
        <ul className="rutin-daftar__isi">
          {daftarBerulang.map((item) => {
            const jatuhTempo = apakahJatuhTempo(item, daftarTransaksi);
            return (
              <li
                key={item.id}
                className={`rutin-kartu${jatuhTempo ? " rutin-kartu--tempo" : ""}${item.aktif ? "" : " rutin-kartu--jeda"}`}
                data-id={item.id}
              >
                <div className="rutin-kartu__kepala">
                  <span className="rutin-kartu__nama">{item.nama}</span>
                  <button type="button" className="rutin-kartu__hapus" onClick={() => hapus(item)} aria-label={`Hapus ${item.nama}`}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                  {item.jumlahBervariasi ? (
                    <span className="rutin-kartu__nominal is-berubah">Jumlah berubah</span>
                  ) : (
                    <span className={`rutin-kartu__nominal ${item.jenis === "pemasukan" ? "is-masuk" : "is-keluar"}`}>
                      {item.jenis === "pemasukan" ? "+" : "-"}
                      {formatRupiah(item.jumlah)}
                    </span>
                  )}
                </div>
                <div className="rutin-kartu__info">
                  <span className="rutin-kartu__chip">{item.jenis === "pemasukan" ? "Pemasukan" : "Pengeluaran"}</span>
                  <span className="rutin-kartu__chip">{teksFrekuensi(item)}</span>
                  <span>
                    {labelKategori(item.kategori)} · {item.dana}
                  </span>
                </div>
                <div className={`rutin-kartu__status${jatuhTempo ? " is-tempo" : ""}`}>
                  {jatuhTempo ? "Sudah jatuh tempo untuk dicatat" : `Jadwal berikutnya: ${hitungTanggalBerikutnya(item)}`}
                </div>
                <div className="rutin-kartu__aksi">
                  <button type="button" className="btn-secondary" onClick={() => ubahAktif(item.id)} aria-pressed={item.aktif}>
                    {item.aktif ? (
                      <>
                        <Simbol ikon={Check} /> Aktif
                      </>
                    ) : (
                      <>
                        <Simbol ikon={Pause} /> Jeda
                      </>
                    )}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => onUbah(item)}>
                    <Simbol ikon={Pencil} /> Ubah
                  </button>
                </div>
                {item.jumlahBervariasi ? (
                  <form
                    className="rutin-kartu__isi-jumlah"
                    onSubmit={(e) => {
                      e.preventDefault();
                      catatBervariasi(item);
                    }}
                  >
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      placeholder={item.frekuensi === "bulanan" ? "Jumlah bulan ini (Rp)" : "Jumlah kali ini (Rp)"}
                      aria-label={`Jumlah ${item.nama}`}
                      value={isianJumlah[item.id] ?? ""}
                      onChange={(e) => setIsianJumlah((p) => ({ ...p, [item.id]: e.target.value }))}
                    />
                    <button type="submit" className={jatuhTempo ? "btn-primary" : "btn-secondary"}>
                      Catat
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className={`${jatuhTempo ? "btn-primary" : "btn-secondary"} rutin-kartu__terapkan`}
                    onClick={() => terapkanSatu(item)}
                  >
                    Terapkan sekarang
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
