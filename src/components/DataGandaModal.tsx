import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, X } from "lucide-react";
import { Transaksi } from "../types";
import { formatRupiah, formatTanggalPanjang } from "../lib/constants";
import { KelompokGanda, waktuDariId } from "../lib/dataGanda";

interface KartuDataGandaProps {
  jumlahKelompok: number;
  jumlahLebih: number;
  onPeriksa: () => void;
  onAbaikan: () => void;
}

/** Peringatan di Riwayat: ada catatan yang tampak tercatat dua kali. Hanya tampil bila ada. */
export const KartuDataGanda: React.FC<KartuDataGandaProps> = ({ jumlahKelompok, jumlahLebih, onPeriksa, onAbaikan }) => (
  <section className="ganda-kartu" role="alert" data-testid="kartu-data-ganda">
    <span className="ganda-ikon" aria-hidden="true">
      <Copy size={24} strokeWidth={2.4} />
    </span>
    <strong className="ganda-kartu__judul">{jumlahLebih} catatan kemungkinan tercatat dua kali</strong>
    <p className="ganda-kartu__isi">
      Ada {jumlahKelompok} kelompok catatan dengan tanggal, jumlah, dan uraian yang sama. Periksa, lalu hapus salinan yang tidak perlu.
    </p>
    <div className="ganda-aksi">
      <button type="button" className="btn-secondary tombol-bagi" onClick={onAbaikan}>
        Biarkan
      </button>
      <button type="button" className="btn-primary tombol-bagi" id="ganda-periksa" onClick={onPeriksa}>
        Periksa
      </button>
    </div>
  </section>
);

interface DataGandaModalProps {
  kelompok: KelompokGanda[];
  onHapus: (ids: string[]) => void;
  onTutup: () => void;
}

const tanggalDibuat = (id: string): string => {
  const waktu = waktuDariId(id);
  return waktu > 0 ? new Date(waktu).toISOString().slice(0, 10) : "";
};

const ringkasan = (t: Transaksi): string[] => {
  const bagian = [t.metode, t.kategori];
  if (t.kaitan) bagian.push(`kaitan: ${t.kaitan}`);
  if (t.catatan) bagian.push(t.catatan.length > 60 ? `${t.catatan.slice(0, 57)}…` : t.catatan);
  if (t.bukti?.length) bagian.push(`${t.bukti.length} bukti`);
  const dibuat = tanggalDibuat(t.id);
  if (dibuat) bagian.push(`dicatat ${formatTanggalPanjang(dibuat)}`);
  return bagian;
};

/**
 * Daftar kelompok catatan kembar. Yang disarankan dihapus sudah dicentang (yang berketerangan paling banyak, lalu yang
 * paling baru dicatat, dipertahankan), tetapi pengguna bebas mengubah. Satu kelompok tidak bisa dihapus seluruhnya.
 */
export const DataGandaModal: React.FC<DataGandaModalProps> = ({ kelompok, onHapus, onTutup }) => {
  const awal = useMemo(() => new Set(kelompok.flatMap((k) => k.anggota.slice(1).map((t) => t.id))), [kelompok]);
  const [hapus, setHapus] = useState<Set<string>>(awal);
  const [yakin, setYakin] = useState(false);

  const alihkan = (k: KelompokGanda, id: string) => {
    setYakin(false);
    setHapus((lama) => {
      const baru = new Set(lama);
      if (baru.has(id)) baru.delete(id);
      else if (k.anggota.some((t) => t.id !== id && !baru.has(t.id))) baru.add(id);
      return baru;
    });
  };

  return createPortal(
    <div
      className="modal-backdrop ganda-latar"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-ganda"
      data-testid="data-ganda-modal"
      onClick={onTutup}
    >
      <div className="ganda-dialog" onClick={(e) => e.stopPropagation()}>
        <header className="ganda-dialog__kepala">
          <span className="ganda-ikon ganda-ikon--kecil" aria-hidden="true">
            <Copy size={18} strokeWidth={2.4} />
          </span>
          <h3 id="judul-ganda">Transaksi Dobel</h3>
          <button type="button" className="btn-ikon ganda-dialog__tutup" onClick={onTutup} aria-label="Tutup">
            <X size={18} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </header>

        <div className="ganda-dialog__isi">
          <p className="ganda-dialog__ket">
            Centang catatan yang mau dihapus. Satu catatan di tiap kelompok selalu dipertahankan. Penghapusan ikut berlaku di
            spreadsheet Drive pada sinkron berikutnya.
          </p>

          {kelompok.length === 0 && (
            <p className="empty" data-testid="data-ganda-kosong">
              Tidak ada lagi catatan ganda
            </p>
          )}

          {kelompok.map((k) => {
            const contoh = k.anggota[0];
            return (
              <section key={k.kunci} className="ganda-kelompok" data-testid="kelompok-ganda">
                <div className="ganda-kelompok__kepala" data-tanpa-rata>
                  <strong>{contoh.deskripsi}</strong>
                  <b>{formatRupiah(contoh.jumlah)}</b>
                  <span>
                    {formatTanggalPanjang(contoh.tanggal)} · {contoh.dana} ·{" "}
                    {contoh.jenis === "pemasukan" ? "pemasukan" : "pengeluaran"}
                  </span>
                </div>
                <ul className="ganda-daftar">
                  {k.anggota.map((t) => {
                    const dicentang = hapus.has(t.id);
                    const satuSisa = !dicentang && k.anggota.filter((x) => !hapus.has(x.id)).length === 1;
                    return (
                      <li key={t.id}>
                        <label className={`ganda-baris${dicentang ? " is-hapus" : ""}${satuSisa ? " is-terkunci" : ""}`}>
                          <input
                            type="checkbox"
                            className="ganda-hapus"
                            data-id={t.id}
                            checked={dicentang}
                            disabled={satuSisa}
                            onChange={() => alihkan(k, t.id)}
                          />
                          <span className="ganda-baris__ket" data-tanpa-rata>
                            {ringkasan(t).join(" · ")}
                          </span>
                          <span className="ganda-baris__status">{dicentang ? "Hapus" : "Simpan"}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <footer className="ganda-dialog__kaki">
          {yakin && <p className="ganda-dialog__yakin">Hapus {hapus.size} catatan? Ini tidak bisa dibatalkan.</p>}
          <div className="ganda-aksi">
            {!yakin ? (
              <>
                <button type="button" className="btn-secondary" onClick={onTutup}>
                  Tutup
                </button>
                <button type="button" className="btn-danger" id="ganda-hapus" disabled={hapus.size === 0} onClick={() => setYakin(true)}>
                  Hapus
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={() => setYakin(false)}>
                  Batal
                </button>
                <button type="button" className="btn-danger" id="ganda-yakin" onClick={() => onHapus([...hapus])}>
                  Ya, hapus
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
};
