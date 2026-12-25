import React, { useState, useMemo } from "react";
import { IsianTanggal } from "./IsianTanggal";
import { ItemHutangPiutang, CicilanItem, JenisHutang } from "../types";
import { formatRupiah, hariIni } from "../lib/constants";
import { buatId } from "../lib/storage";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { JagoKosong } from "./Jago";

interface UtangPiutangViewProps {
  daftar: ItemHutangPiutang[];
  onSimpan: (item: ItemHutangPiutang) => void;
  onHapus: (id: string) => void;
}

/**
 * Sub-tab Utang & Piutang di dalam Tab Riwayat:
 * Bebas simbol/ikon sepenuhnya, 100% solid bergaya Neo-Brutalism, dengan stempel LUNAS.
 */
export const UtangPiutangView: React.FC<UtangPiutangViewProps> = ({
  daftar,
  onSimpan,
  onHapus,
}) => {
  const [cariTeks, setCariTeks] = useState<string>("");

  const [modalFormBuka, setModalFormBuka] = useState<boolean>(false);
  const [editItem, setEditItem] = useState<ItemHutangPiutang | null>(null);

  const [formJenis, setFormJenis] = useState<JenisHutang>("utang");
  const [formNamaOrang, setFormNamaOrang] = useState<string>("");
  const [formJumlah, setFormJumlah] = useState<string>("");
  const [formJatuhTempo, setFormJatuhTempo] = useState<string>(hariIni());
  const [formCatatan, setFormCatatan] = useState<string>("");

  const [modalCicilanItem, setModalCicilanItem] = useState<ItemHutangPiutang | null>(null);
  const [inputCicilanJumlah, setInputCicilanJumlah] = useState<string>("");
  const [inputCicilanTanggal, setInputCicilanTanggal] = useState<string>(hariIni());
  const [inputCicilanCatatan, setInputCicilanCatatan] = useState<string>("");

  const today = hariIni();

  const hitungItem = (item: ItemHutangPiutang) => {
    const totalCicilan = (item.cicilan || []).reduce((s, c) => s + c.jumlah, 0);
    const sisa = Math.max(0, item.jumlah - totalCicilan);
    const isLunas = sisa === 0;
    const isJatuhTempo = !isLunas && item.jatuhTempo < today;
    const persen = item.jumlah > 0 ? Math.min(100, Math.round((totalCicilan / item.jumlah) * 100)) : 100;
    return { totalCicilan, sisa, isLunas, isJatuhTempo, persen };
  };

  const ringkasan = useMemo(() => {
    let totalUtangSisa = 0;
    let totalPiutangSisa = 0;
    let jumlahJatuhTempo = 0;

    for (const item of daftar) {
      const { sisa, isLunas, isJatuhTempo } = hitungItem(item);
      if (!isLunas) {
        if (item.jenis === "utang") totalUtangSisa += sisa;
        else totalPiutangSisa += sisa;
        if (isJatuhTempo) jumlahJatuhTempo += 1;
      }
    }

    return { totalUtangSisa, totalPiutangSisa, jumlahJatuhTempo };
  }, [daftar, today]);

  const daftarTersaring = useMemo(() => {
    return daftar.filter((item) => {
      if (cariTeks.trim()) {
        const q = cariTeks.toLowerCase();
        const namaCocok = item.namaOrang.toLowerCase().includes(q);
        const catatanCocok = (item.catatan || "").toLowerCase().includes(q);
        if (!namaCocok && !catatanCocok) return false;
      }
      return true;
    });
  }, [daftar, cariTeks]);

  const handleBukaTambah = () => {
    mainkanUmpanBalik("ketuk");
    setEditItem(null);
    setFormJenis("utang");
    setFormNamaOrang("");
    setFormJumlah("");
    setFormJatuhTempo(hariIni());
    setFormCatatan("");
    setModalFormBuka(true);
  };

  const handleBukaEdit = (item: ItemHutangPiutang) => {
    mainkanUmpanBalik("ketuk");
    setEditItem(item);
    setFormJenis(item.jenis);
    setFormNamaOrang(item.namaOrang);
    setFormJumlah(String(item.jumlah));
    setFormJatuhTempo(item.jatuhTempo);
    setFormCatatan(item.catatan || "");
    setModalFormBuka(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const jml = Number(formJumlah.replace(/\D/g, "")) || 0;
    if (!formNamaOrang.trim() || jml <= 0) return;

    if (editItem) {
      onSimpan({
        ...editItem,
        jenis: formJenis,
        namaOrang: formNamaOrang.trim(),
        jumlah: jml,
        jatuhTempo: formJatuhTempo || hariIni(),
        catatan: formCatatan.trim(),
        diubah: new Date().toISOString(),
      });
    } else {
      onSimpan({
        id: buatId(),
        jenis: formJenis,
        namaOrang: formNamaOrang.trim(),
        jumlah: jml,
        jatuhTempo: formJatuhTempo || hariIni(),
        catatan: formCatatan.trim(),
        cicilan: [],
        dibuat: new Date().toISOString(),
        diubah: new Date().toISOString(),
      });
    }

    mainkanUmpanBalik("simpan");
    setModalFormBuka(false);
  };

  const handleBukaModalCicilan = (item: ItemHutangPiutang) => {
    mainkanUmpanBalik("ketuk");
    const { sisa } = hitungItem(item);
    setModalCicilanItem(item);
    setInputCicilanJumlah(String(sisa));
    setInputCicilanTanggal(hariIni());
    setInputCicilanCatatan("");
  };

  const handleSubmitCicilan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCicilanItem) return;
    const jml = Number(inputCicilanJumlah.replace(/\D/g, "")) || 0;
    if (jml <= 0) return;

    const cicilanBaru: CicilanItem = {
      id: buatId(),
      tanggal: inputCicilanTanggal || hariIni(),
      jumlah: jml,
      catatan: inputCicilanCatatan.trim() || "Cicilan",
      diubah: new Date().toISOString(),
    };

    onSimpan({
      ...modalCicilanItem,
      cicilan: [...(modalCicilanItem.cicilan || []), cicilanBaru],
      diubah: new Date().toISOString(),
    });
    mainkanUmpanBalik("simpan");
    setModalCicilanItem(null);
  };

  const handleHapusSatuCicilan = (item: ItemHutangPiutang, cicilanId: string) => {
    if (!window.confirm("Hapus catatan cicilan ini?")) return;
    mainkanUmpanBalik("hapus");
    onSimpan({
      ...item,
      cicilan: (item.cicilan || []).filter((c) => c.id !== cicilanId),
      diubah: new Date().toISOString(),
    });
  };

  const handleTandaiLunas = (item: ItemHutangPiutang) => {
    const { sisa } = hitungItem(item);
    if (sisa <= 0) return;
    if (!window.confirm(`Tandai lunas sisa ${formatRupiah(sisa)} untuk ${item.namaOrang}?`)) return;

    const pelunasan: CicilanItem = {
      id: buatId(),
      tanggal: hariIni(),
      jumlah: sisa,
      catatan: "Pelunasan penuh",
      diubah: new Date().toISOString(),
    };

    onSimpan({
      ...item,
      cicilan: [...(item.cicilan || []), pelunasan],
      diubah: new Date().toISOString(),
    });
    mainkanUmpanBalik("sukses");
  };

  return (
    <div className="utang-piutang-container">
      {/* Kartu Ringkasan Atas (Solid, Proporsional, 0 Simbol) */}
      <div className="riwayat-ringkas-grid">
        <div className="card riwayat-stat-card riwayat-stat-card--keluar">
          <div className="riwayat-stat-label">Total Utang</div>
          <div className="riwayat-stat-nilai is-keluar">{formatRupiah(ringkasan.totalUtangSisa)}</div>
          <div className="riwayat-stat-ket">Kewajiban dikembalikan</div>
        </div>

        <div className="card riwayat-stat-card riwayat-stat-card--masuk">
          <div className="riwayat-stat-label">Total Piutang</div>
          <div className="riwayat-stat-nilai is-masuk">{formatRupiah(ringkasan.totalPiutangSisa)}</div>
          <div className="riwayat-stat-ket">Tagihan ke orang lain</div>
        </div>

        <div className={`card riwayat-stat-card ${ringkasan.jumlahJatuhTempo > 0 ? "riwayat-stat-card--bahaya" : ""}`}>
          <div className="riwayat-stat-label">Jatuh Tempo</div>
          <div className={`riwayat-stat-nilai ${ringkasan.jumlahJatuhTempo > 0 ? "is-keluar" : ""}`}>
            {ringkasan.jumlahJatuhTempo} Catatan
          </div>
          <div className="riwayat-stat-ket">
            {ringkasan.jumlahJatuhTempo > 0 ? "Segera tindak lanjuti" : "Semua dalam batas waktu"}
          </div>
        </div>
      </div>

      {/* Pencarian & Tambah Cepat (0 Simbol) */}
      {daftar.length > 0 && (
        <div className="card riwayat-aksi-bar">
          <input
            type="search"
            value={cariTeks}
            onChange={(e) => setCariTeks(e.target.value)}
            placeholder="Cari nama orang atau catatan…"
            className="riwayat-cari-input"
          />
          <button type="button" className="btn-primary tombol-penuh" onClick={handleBukaTambah}>
            Tambah Catatan
          </button>
        </div>
      )}

      {/* Daftar Item Utang & Piutang */}
      {daftarTersaring.length === 0 ? (
        <div className="card riwayat-kosong-card">
          <JagoKosong />
          <h3>{daftar.length === 0 ? "Belum Ada Catatan Utang / Piutang" : "Catatan Tidak Ditemukan"}</h3>
          <p className="help">
            {daftar.length === 0
              ? "Catat pinjaman uang, jatuh tempo, serta pembayaran cicilan secara rapi."
              : `Tidak ada catatan yang cocok dengan kata kunci "${cariTeks}".`}
          </p>
          <div className="riwayat-kosong-aksi">
            {cariTeks && (
              <button type="button" className="btn-secondary tombol-penuh" onClick={() => setCariTeks("")}>
                Reset Pencarian
              </button>
            )}
            <button type="button" className="btn-primary tombol-penuh" onClick={handleBukaTambah}>
              {daftar.length === 0 ? "Buat Catatan Pertama" : "Tambah Catatan"}
            </button>
          </div>
        </div>
      ) : (
        <div className="riwayat-kartu-daftar">
          {daftarTersaring.map((item) => {
            const { totalCicilan, sisa, isLunas, isJatuhTempo, persen } = hitungItem(item);
            const isUtang = item.jenis === "utang";

            return (
              <div
                key={item.id}
                className={`card utang-item-card ${
                  isJatuhTempo ? "is-tempo" : isLunas ? "is-lunas" : isUtang ? "is-utang" : "is-piutang"
                }`}
              >
                <div className="utang-item-head">
                  <div>
                    <div className="utang-badge-row">
                      <span className={`dana-tag ${isUtang ? "dana-tag--danger" : "dana-tag--pribadi"}`}>
                        {isUtang ? "PAY · Utang Saya" : "Piutang (Tagihan)"}
                      </span>
                      {isLunas ? (
                        <span className="stempel-pop stempel-pop--hijau">LUNAS</span>
                      ) : isJatuhTempo ? (
                        <span className="dana-tag dana-tag--kuning">Lewat Tempo ({item.jatuhTempo})</span>
                      ) : (
                        <span className="trx-kat-pill">Tempo: {item.jatuhTempo}</span>
                      )}
                    </div>
                    <h3 className="utang-item-nama">{item.namaOrang}</h3>
                    {item.catatan && <p className="help utang-item-catatan">{item.catatan}</p>}
                  </div>

                  <div className="utang-item-nominal">
                    <span className="utang-item-nominal-label">Sisa</span>
                    <strong className={isLunas ? "is-masuk" : isUtang ? "is-keluar" : ""}>
                      {formatRupiah(sisa)}
                    </strong>
                    <span className="utang-item-pokok">Pokok: {formatRupiah(item.jumlah)}</span>
                  </div>
                </div>

                <div className="utang-progres">
                  <div className="utang-progres-meta">
                    <span>Dicicil: {formatRupiah(totalCicilan)}</span>
                    <strong>{persen}%</strong>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${isLunas ? "is-lunas" : isUtang ? "is-utang" : "is-piutang"}`}
                      style={{ width: `${persen}%` }}
                    />
                  </div>
                </div>

                {item.cicilan && item.cicilan.length > 0 && (
                  <details className="utang-cicilan-details">
                    <summary>Lihat {item.cicilan.length} riwayat cicilan</summary>
                    <div className="utang-cicilan-list">
                      {item.cicilan.map((c) => (
                        <div key={c.id} className="utang-cicilan-row">
                          <div>
                            <strong>{formatRupiah(c.jumlah)}</strong>
                            <span>
                              {" "}· {c.tanggal} {c.catatan ? `(${c.catatan})` : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn-small btn-delete"
                            onClick={() => handleHapusSatuCicilan(item, c.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                <div className="utang-item-footer">
                  <div className="utang-item-footer-kiri">
                    {!isLunas && (
                      <>
                        <button type="button" className="btn-primary" onClick={() => handleBukaModalCicilan(item)}>
                          Bayar Cicilan
                        </button>
                        <button type="button" className="btn-secondary" onClick={() => handleTandaiLunas(item)}>
                          Tandai LUNAS
                        </button>
                      </>
                    )}
                  </div>
                  <div className="utang-item-footer-kanan">
                    <button type="button" className="btn-small" onClick={() => handleBukaEdit(item)}>
                      Ubah
                    </button>
                    <button
                      type="button"
                      className="btn-small btn-delete"
                      onClick={() => {
                        if (window.confirm(`Hapus catatan utang/piutang untuk ${item.namaOrang}?`)) {
                          mainkanUmpanBalik("hapus");
                          onHapus(item.id);
                        }
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Utang Piutang (0 Simbol, 100% Solid) */}
      {modalFormBuka && (
        <div className="modal-backdrop neo-modal-backdrop" onClick={() => setModalFormBuka(false)}>
          <div className="card neo-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="neo-modal-head">
              <h3>{editItem ? "Ubah Utang / Piutang" : "Catat Utang / Piutang Baru"}</h3>
              <button type="button" className="btn-small" onClick={() => setModalFormBuka(false)}>
                Tutup
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="neo-modal-form">
              <div className="filter-chips">
                <button
                  type="button"
                  className="chip"
                  aria-checked={formJenis === "utang"}
                  onClick={() => {
                    mainkanUmpanBalik("ketuk");
                    setFormJenis("utang");
                  }}
                >
                  Utang Saya
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-checked={formJenis === "piutang"}
                  onClick={() => {
                    mainkanUmpanBalik("ketuk");
                    setFormJenis("piutang");
                  }}
                >
                  Piutang Saya
                </button>
              </div>

              <div className="form-group">
                <label htmlFor="input-nama-orang">Nama Orang / Lembaga</label>
                <input
                  id="input-nama-orang"
                  type="text"
                  value={formNamaOrang}
                  onChange={(e) => setFormNamaOrang(e.target.value)}
                  placeholder="Contoh: Pak Budi / Bank / Teman Kantor"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-jumlah-pokok">Jumlah Pokok (Rp)</label>
                <input
                  id="input-jumlah-pokok"
                  type="text"
                  inputMode="numeric"
                  value={formJumlah}
                  onChange={(e) => {
                    const angka = e.target.value.replace(/\D/g, "");
                    setFormJumlah(angka ? Number(angka).toLocaleString("id-ID") : "");
                  }}
                  placeholder="0"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-jatuh-tempo">Tanggal Jatuh Tempo</label>
                <IsianTanggal
                  id="input-jatuh-tempo"
                  value={formJatuhTempo}
                  onChange={setFormJatuhTempo}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="input-catatan-utang">Catatan / Keterangan (Opsional)</label>
                <textarea
                  id="input-catatan-utang"
                  rows={2}
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Contoh: Pinjaman modal usaha / Renovasi rumah"
                />
              </div>

              <div className="neo-modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalFormBuka(false)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary">
                  {editItem ? "Simpan Perubahan" : "Simpan Catatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Bayar Cicilan (0 Simbol, 100% Solid) */}
      {modalCicilanItem && (
        <div className="modal-backdrop neo-modal-backdrop" onClick={() => setModalCicilanItem(null)}>
          <div className="card neo-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="neo-modal-head">
              <h3>Bayar Cicilan · {modalCicilanItem.namaOrang}</h3>
              <button type="button" className="btn-small" onClick={() => setModalCicilanItem(null)}>
                Tutup
              </button>
            </div>
            <form onSubmit={handleSubmitCicilan} className="neo-modal-form">
              <div className="form-group">
                <label htmlFor="input-cicilan-jumlah">Nominal Cicilan (Rp)</label>
                <input
                  id="input-cicilan-jumlah"
                  type="text"
                  inputMode="numeric"
                  value={inputCicilanJumlah}
                  onChange={(e) => {
                    const angka = e.target.value.replace(/\D/g, "");
                    setInputCicilanJumlah(angka ? Number(angka).toLocaleString("id-ID") : "");
                  }}
                  required
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label htmlFor="input-cicilan-tanggal">Tanggal Bayar</label>
                <IsianTanggal
                  id="input-cicilan-tanggal"
                  value={inputCicilanTanggal}
                  onChange={setInputCicilanTanggal}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="input-cicilan-catatan">Catatan (Opsional)</label>
                <input
                  id="input-cicilan-catatan"
                  type="text"
                  value={inputCicilanCatatan}
                  onChange={(e) => setInputCicilanCatatan(e.target.value)}
                  placeholder="Contoh: Transfer tahap 1"
                />
              </div>
              <div className="neo-modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalCicilanItem(null)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary">
                  Simpan Cicilan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
