import React, { useState, useMemo } from "react";
import { bulatkanSen } from "../lib/angkaIndonesia";
import { IsianDesimal } from "./IsianAngka";
import { IsianTanggal } from "./IsianTanggal";
import { TargetTabunganItem, Transaksi } from "../types";
import { formatRupiah, hariIni } from "../lib/constants";
import { buatId } from "../lib/storage";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { CuanKosong, PelariTarget } from "./Cuan";
import { IsianSaran, IsianSaranArea } from "./IsianSaran";

interface TargetTabunganViewProps {
  daftarTarget: TargetTabunganItem[];
  transaksi: Transaksi[];
  onSimpanTarget: (item: TargetTabunganItem) => void;
  onHapusTarget: (id: string) => void;
  onBukaTambahTabungan?: (targetId: string, targetNama: string) => void;
}

export function isTransaksiUntukTarget(t: Transaksi, target: TargetTabunganItem, totalTargetCount: number): boolean {
  if (t.kategori !== "Tabungan") return false;
  if (t.targetTabunganId) {
    return t.targetTabunganId === target.id;
  }
  const namaTargetKecil = target.nama.trim().toLowerCase();
  const deskripsiKecil = (t.deskripsi || "").toLowerCase();
  const kaitanKecil = (t.kaitan || "").toLowerCase();
  const catatanKecil = (t.catatan || "").toLowerCase();

  if (
    deskripsiKecil.includes(namaTargetKecil) ||
    kaitanKecil.includes(namaTargetKecil) ||
    catatanKecil.includes(namaTargetKecil)
  ) {
    return true;
  }

  if (totalTargetCount === 1) {
    return true;
  }

  return false;
}

/**
 * Sub-tab Target Tabungan di dalam Tab Riwayat:
 * Bebas simbol/ikon sepenuhnya (termasuk emoji), 100% solid bergaya Neo-Brutalism.
 */
export const TargetTabunganView: React.FC<TargetTabunganViewProps> = ({
  daftarTarget,
  transaksi,
  onSimpanTarget,
  onHapusTarget,
  onBukaTambahTabungan,
}) => {
  const [modalFormBuka, setModalFormBuka] = useState<boolean>(false);
  const [editItem, setEditItem] = useState<TargetTabunganItem | null>(null);

  const [formNama, setFormNama] = useState<string>("");
  const [formJumlah, setFormJumlah] = useState<string>("");
  const [formTenggat, setFormTenggat] = useState<string>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });
  const [formCatatan, setFormCatatan] = useState<string>("");

  const today = hariIni();

  const daftarDenganProgres = useMemo(() => {
    return daftarTarget.map((target) => {
      const listTrx = transaksi.filter((t) =>
        isTransaksiUntukTarget(t, target, daftarTarget.length)
      );

      const terkumpul = bulatkanSen(listTrx.reduce((s, t) => s + t.jumlah, 0));
      const sisa = Math.max(0, target.targetJumlah - terkumpul);
      const persen =
        target.targetJumlah > 0
          ? Math.min(100, Math.round((terkumpul / target.targetJumlah) * 100))
          : 100;
      const isTercapai = terkumpul >= target.targetJumlah;
      const isLewatTenggat = !isTercapai && target.tenggat < today;

      const d1 = new Date(today).getTime();
      const d2 = new Date(target.tenggat).getTime();
      const sisaHari = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));

      return {
        target,
        terkumpul,
        sisa,
        persen,
        isTercapai,
        isLewatTenggat,
        sisaHari,
        listTrx,
      };
    });
  }, [daftarTarget, transaksi, today]);

  const ringkasan = useMemo(() => {
    let totalTarget = 0;
    let totalTerkumpul = 0;
    let tercapaiCount = 0;

    for (const item of daftarDenganProgres) {
      totalTarget += item.target.targetJumlah;
      totalTerkumpul += item.terkumpul;
      if (item.isTercapai) tercapaiCount += 1;
    }

    const persenGlobal =
      totalTarget > 0 ? Math.min(100, Math.round((totalTerkumpul / totalTarget) * 100)) : 0;

    return { totalTarget, totalTerkumpul, tercapaiCount, persenGlobal };
  }, [daftarDenganProgres]);

  const handleBukaTambah = () => {
    mainkanUmpanBalik("ketuk");
    setEditItem(null);
    setFormNama("");
    setFormJumlah("");
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    setFormTenggat(d.toISOString().slice(0, 10));
    setFormCatatan("");
    setModalFormBuka(true);
  };

  const handleBukaEdit = (item: TargetTabunganItem) => {
    mainkanUmpanBalik("ketuk");
    setEditItem(item);
    setFormNama(item.nama);
    setFormJumlah(String(item.targetJumlah));
    setFormTenggat(item.tenggat);
    setFormCatatan(item.catatan || "");
    setModalFormBuka(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const jml = Number(formJumlah) || 0;
    if (!formNama.trim() || jml <= 0) return;

    if (editItem) {
      onSimpanTarget({
        ...editItem,
        nama: formNama.trim(),
        targetJumlah: jml,
        tenggat: formTenggat || today,
        catatan: formCatatan.trim(),
        diubah: new Date().toISOString(),
      });
    } else {
      onSimpanTarget({
        id: buatId(),
        nama: formNama.trim(),
        targetJumlah: jml,
        tenggat: formTenggat || today,
        catatan: formCatatan.trim(),
        dibuat: new Date().toISOString(),
        diubah: new Date().toISOString(),
      });
    }

    mainkanUmpanBalik("simpan");
    setModalFormBuka(false);
  };

  return (
    <div className="target-tabungan-container">
      {/* Ringkasan dan kotak Daftar Sasaran Tabungan baru muncul setelah ada target (permintaan pemilik, Des 2026) */}
      {daftarTarget.length > 0 && (
        <>
        {/* Kartu Ringkasan Global (0 Simbol, 100% Solid) */}
        <div className="riwayat-ringkas-grid">
          <div className="card riwayat-stat-card riwayat-stat-card--masuk">
            <div className="riwayat-stat-label">Total Terkumpul</div>
            <div className="riwayat-stat-nilai is-masuk">{formatRupiah(ringkasan.totalTerkumpul)}</div>
            <div className="riwayat-stat-ket">Dari kategori "Tabungan"</div>
          </div>

          <div className="card riwayat-stat-card riwayat-stat-card--pribadi">
            <div className="riwayat-stat-label">Total Sasaran</div>
            <div className="riwayat-stat-nilai">{formatRupiah(ringkasan.totalTarget)}</div>
            <div className="riwayat-stat-ket">{daftarTarget.length} sasaran aktif</div>
          </div>

          <div className="card riwayat-stat-card riwayat-stat-card--pink">
            <div className="riwayat-stat-label">Capaian Global</div>
            <div className="riwayat-stat-nilai">{ringkasan.persenGlobal}% Terpenuhi</div>
            <div className="riwayat-stat-ket">
              {ringkasan.tercapaiCount} dari {daftarTarget.length} target tercapai
            </div>
          </div>
        </div>

        {/* Baris Tombol Buat Target Baru (0 Simbol) */}
        <div className="card riwayat-aksi-bar">
          <div>
            <h3 className="target-header-judul">Daftar Sasaran Tabungan</h3>
            <p className="help target-header-sub">
              Otomatis terisi dari transaksi berkategori <strong>"Tabungan"</strong>.
            </p>
          </div>
          <button type="button" className="btn-primary tombol-penuh" onClick={handleBukaTambah}>
            Target Baru
          </button>
        </div>
        </>
      )}

      {/* Daftar Kartu Target Tabungan */}
      {daftarDenganProgres.length === 0 ? (
        <div className="card riwayat-kosong-card">
          <CuanKosong />
          <h3>Belum ada target tabungan</h3>
          <div className="riwayat-kosong-aksi">
            <button type="button" className="btn-primary tombol-penuh" onClick={handleBukaTambah}>
              Buat Target Pertama
            </button>
          </div>
        </div>
      ) : (
        <div className="riwayat-kartu-daftar">
          {daftarDenganProgres.map(({ target, terkumpul, sisa, persen, isTercapai, isLewatTenggat, sisaHari, listTrx }) => (
            <div
              key={target.id}
              className={`card target-item-card ${isTercapai ? "is-tercapai" : isLewatTenggat ? "is-tempo" : ""}`}
            >
              <div className="utang-item-head">
                <div>
                  <div className="utang-badge-row">
                    <span className="dana-tag dana-tag--pink">TABUNGAN · SAVE</span>
                    {isTercapai ? (
                      <span className="stempel-pop stempel-pop--hijau">TERCAPAI!</span>
                    ) : isLewatTenggat ? (
                      <span className="dana-tag dana-tag--danger">Lewat Tenggat ({target.tenggat})</span>
                    ) : (
                      <span className="trx-kat-pill">
                        Sisa {sisaHari > 0 ? `${sisaHari} hari` : "hari ini"} · {target.tenggat}
                      </span>
                    )}
                  </div>
                  <h3 className="utang-item-nama">{target.nama}</h3>
                  {target.catatan && <p className="help utang-item-catatan">{target.catatan}</p>}
                </div>

                <div className="utang-item-nominal">
                  <span className="utang-item-nominal-label">Terkumpul</span>
                  <strong className="is-masuk">{formatRupiah(terkumpul)}</strong>
                  <span className="utang-item-pokok">Target: {formatRupiah(target.targetJumlah)}</span>
                </div>
              </div>

              <div className="utang-progres">
                <div className="utang-progres-meta">
                  <span>
                    {isTercapai ? "Selamat! Sasaran tabungan terpenuhi." : `Kurang ${formatRupiah(sisa)} lagi`}
                  </span>
                  <strong>{persen}%</strong>
                </div>
                <PelariTarget persen={persen} tercapai={isTercapai} />
                <div className="bar-track">
                  <div
                    className={`bar-fill ${isTercapai ? "is-lunas" : "is-tabungan"}`}
                    style={{ width: `${persen}%` }}
                  />
                </div>
              </div>

              {listTrx.length > 0 && (
                <details className="utang-cicilan-details">
                  <summary>Lihat {listTrx.length} setoran tabungan terhubung</summary>
                  <div className="utang-cicilan-list">
                    {listTrx.map((t) => (
                      <div key={t.id} className="utang-cicilan-row">
                        <div>
                          <strong>{t.deskripsi}</strong>
                          <span> · {t.tanggal}</span>
                        </div>
                        <strong className="is-masuk">+{formatRupiah(t.jumlah)}</strong>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              <div className="utang-item-footer">
                <div className="utang-item-footer-kiri">
                  {onBukaTambahTabungan && !isTercapai && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        mainkanUmpanBalik("ketuk");
                        onBukaTambahTabungan(target.id, target.nama);
                      }}
                    >
                      Tabung Sekarang
                    </button>
                  )}
                </div>
                <div className="utang-item-footer-kanan">
                  <button type="button" className="btn-small" onClick={() => handleBukaEdit(target)}>
                    Ubah
                  </button>
                  <button
                    type="button"
                    className="btn-small btn-delete"
                    onClick={() => {
                      if (window.confirm(`Hapus target tabungan "${target.nama}"? Transaksi tabungan yang sudah ada tidak akan terhapus.`)) {
                        mainkanUmpanBalik("hapus");
                        onHapusTarget(target.id);
                      }
                    }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Target (0 Simbol, 100% Solid) */}
      {modalFormBuka && (
        <div className="modal-backdrop neo-modal-backdrop" onClick={() => setModalFormBuka(false)}>
          <div className="card neo-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="neo-modal-head">
              <h3>{editItem ? "Ubah Target Tabungan" : "Buat Target Tabungan Baru"}</h3>
              <button type="button" className="btn-small" onClick={() => setModalFormBuka(false)}>
                Tutup
              </button>
            </div>

            <form onSubmit={handleSubmit} className="neo-modal-form">
              <div className="form-group">
                <label htmlFor="input-target-nama">Nama Target / Sasaran</label>
                <IsianSaran
                  kolom="namaTarget"
                  id="input-target-nama"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: Dana Darurat / Laptop Baru / Umroh"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-target-jumlah">Target Nominal (Rp)</label>
                <IsianDesimal
                  id="input-target-jumlah"
                  uang
                  min={0.01}
                  value={formJumlah}
                  onChange={setFormJumlah}
                  placeholder="0"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-target-tenggat">Tenggat Waktu</label>
                <IsianTanggal
                  id="input-target-tenggat"
                  value={formTenggat}
                  onChange={setFormTenggat}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-target-catatan">Catatan / Rencana (Opsional)</label>
                <IsianSaranArea
                  kolom="catatanTarget"
                  id="input-target-catatan"
                  rows={2}
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Contoh: Menabung 500rb per bulan dari sisa gaji"
                />
              </div>

              <div className="neo-modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalFormBuka(false)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary">
                  {editItem ? "Simpan Perubahan" : "Simpan Target"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
