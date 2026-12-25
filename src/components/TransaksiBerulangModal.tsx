import React, { useEffect, useState } from "react";
import { IsianBulat, IsianDesimal } from "./IsianAngka";
import { TransaksiBerulang, FrekuensiBerulang, JenisTransaksi, NamaDana } from "../types";
import { KATEGORI, METODE_BAYAR, hariIni } from "../lib/constants";
import { buatId } from "../lib/storage";
import { tandaiLewatJatuhTempoSaatDibuat } from "../lib/transaksiBerulang";
import { Simbol } from "./Simbol";
import { PilihanNeo } from "./PilihanNeo";
import { Repeat, Banknote, House, Wifi, Clapperboard } from "lucide-react";
import { IsianSaran } from "./IsianSaran";

interface TransaksiBerulangModalProps {
  isOpen: boolean;
  onClose: () => void;
  daftarBerulang: TransaksiBerulang[];
  onSimpanDaftar: (daftar: TransaksiBerulang[]) => void;
  /** Tahap 20: jadwal yang diubah; kosong = tambah jadwal baru. Daftar jadwal kini tampil di menu Rutin. */
  itemUbah?: TransaksiBerulang | null;
}

export const TransaksiBerulangModal: React.FC<TransaksiBerulangModalProps> = ({
  isOpen,
  onClose,
  daftarBerulang,
  onSimpanDaftar,
  itemUbah = null,
}) => {
  const [modeForm, setModeForm] = useState<"daftar" | "tambah" | "edit">("tambah");
  const [editId, setEditId] = useState<string | null>(null);

  // Form State
  const [nama, setNama] = useState("");
  const [jenis, setJenis] = useState<JenisTransaksi>("pengeluaran");
  const [dana, setDana] = useState<NamaDana>("Dana Pribadi");
  const [jumlah, setJumlah] = useState("");
  const [jumlahBervariasi, setJumlahBervariasi] = useState(false);
  const [frekuensi, setFrekuensi] = useState<FrekuensiBerulang>("bulanan");
  const [hariDalamBulan, setHariDalamBulan] = useState(1);
  const [hariDalamMinggu, setHariDalamMinggu] = useState(1); // Senin
  const [tanggalMulai, setTanggalMulai] = useState(hariIni());
  const [kategori, setKategori] = useState("Tagihan & Sewa");
  const [metode, setMetode] = useState("Transfer");
  const [kaitan, setKaitan] = useState("");
  const [catatan, setCatatan] = useState("");

  const [pesanSukses, setPesanSukses] = useState("");

  // Tahap 20: jendela langsung membuka formulir tambah (atau ubah bila itemUbah diisi).
  useEffect(() => {
    if (!isOpen) return;
    if (itemUbah) handleMulaiEdit(itemUbah);
    else handleMulaiTambah();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, itemUbah?.id]);

  if (!isOpen) return null;

  const resetForm = () => {
    setNama("");
    setJenis("pengeluaran");
    setDana("Dana Pribadi");
    setJumlah("");
    setJumlahBervariasi(false);
    setFrekuensi("bulanan");
    setHariDalamBulan(new Date().getDate());
    setHariDalamMinggu(1);
    setTanggalMulai(hariIni());
    setKategori(KATEGORI["Dana Pribadi"].pengeluaran[0] || "Tagihan & Sewa");
    setMetode("Transfer");
    setKaitan("");
    setCatatan("");
    setEditId(null);
    setModeForm("daftar");
  };

  const handleMulaiTambah = () => {
    resetForm();
    setModeForm("tambah");
  };

  const handleMulaiEdit = (item: TransaksiBerulang) => {
    setEditId(item.id);
    setNama(item.nama);
    setJenis(item.jenis);
    setDana(item.dana);
    setJumlah(item.jumlahBervariasi ? "" : String(item.jumlah));
    setJumlahBervariasi(Boolean(item.jumlahBervariasi));
    setFrekuensi(item.frekuensi);
    setHariDalamBulan(item.hariDalamBulan || 1);
    setHariDalamMinggu(item.hariDalamMinggu ?? 1);
    setTanggalMulai(item.tanggalMulai || hariIni());
    setKategori(item.kategori);
    setMetode(item.metode || "Transfer");
    setKaitan(item.kaitan || "");
    setCatatan(item.catatan || "");
    setModeForm("edit");
  };

  const handleSimpanForm = (e: React.FormEvent) => {
    e.preventDefault();
    const nominal = jumlahBervariasi ? 0 : Number(jumlah);
    if (!nama.trim() || (!jumlahBervariasi && (isNaN(nominal) || nominal <= 0))) {
      alert(jumlahBervariasi ? "Mohon masukkan nama transaksi." : "Mohon masukkan nama dan jumlah yang valid.");
      return;
    }

    if (editId) {
      // Edit
      const baru = daftarBerulang.map((item) =>
        item.id === editId
          ? {
              ...item,
              nama: nama.trim(),
              jenis,
              dana,
              jumlah: nominal,
              jumlahBervariasi,
              frekuensi,
              hariDalamBulan,
              hariDalamMinggu,
              tanggalMulai,
              kategori,
              metode,
              kaitan: kaitan.trim(),
              catatan: catatan.trim(),
            }
          : item
      );
      onSimpanDaftar(baru);
      setPesanSukses("Jadwal transaksi berulang berhasil diperbarui!");
    } else {
      // Tambah baru
      const baruItem: TransaksiBerulang = {
        id: buatId(),
        nama: nama.trim(),
        jenis,
        dana,
        jumlah: nominal,
        jumlahBervariasi,
        frekuensi,
        hariDalamBulan,
        hariDalamMinggu,
        tanggalMulai,
        kategori,
        metode,
        kaitan: kaitan.trim(),
        catatan: catatan.trim(),
        aktif: true,
      };
      // Tahap 20: jadwal yang dibuat setelah tanggal jatuh tempo periode ini dianggap sudah dibayar untuk periode ini.
      onSimpanDaftar([tandaiLewatJatuhTempoSaatDibuat(baruItem), ...daftarBerulang]);
      setPesanSukses("Jadwal transaksi berulang baru berhasil disimpan!");
    }

    setTimeout(() => setPesanSukses(""), 3000);
    resetForm();
    onClose();
  };

  // Preset Template Cepat
  const pasangTemplate = (
    tplNama: string,
    tplJenis: JenisTransaksi,
    tplKat: string,
    tplNominal: number,
    tplFrek: FrekuensiBerulang,
    tplHari: number
  ) => {
    setNama(tplNama);
    setJenis(tplJenis);
    setKategori(tplKat);
    setJumlah(String(tplNominal));
    setFrekuensi(tplFrek);
    setHariDalamBulan(tplHari);
    setDana("Dana Pribadi");
  };

  const daftarKategori = KATEGORI[dana]?.[jenis] || [];

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0, 0, 0, 0.75)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: "540px",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "0 20px 40px rgba(0, 0, 0, 0.5)",
          position: "relative",
        }}
      >
        {/* Header Modal */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", display: "flex", alignItems: "center", gap: "8px" }}>
              <span><Simbol ikon={Repeat} /></span> Transaksi Berulang
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--muted)" }}>
              Otomatisasi pengeluaran rutin, langganan &amp; pemasukan tetap
            </p>
          </div>
          <button
            type="button"
            className="btn-ikon"
            onClick={onClose}
            aria-label="Tutup"
            style={{ fontSize: "1.4rem", width: "36px", height: "36px", borderRadius: "50%" }}
          >
            <Simbol e="✕" />
          </button>
        </div>

        {/* Notifikasi Pesan Sukses */}
        {pesanSukses && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              background: "rgba(34, 197, 94, 0.15)",
              border: "1px solid #22c55e",
              color: "#22c55e",
              fontSize: "0.86rem",
              fontWeight: 600,
              marginBottom: "14px",
            }}
          >
            <Simbol e="✓" /> {pesanSukses}
          </div>
        )}

        {/* FORM TAMBAH / UBAH TRANSAKSI BERULANG */}
        {(modeForm === "tambah" || modeForm === "edit") && (
          <form onSubmit={handleSimpanForm}>
            {/* Tahap 20: tanpa judul tambah/ubah; Kembali ke Daftar menutup jendela (daftar ada di menu Rutin). */}
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: "14px" }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: "0.78rem", padding: "4px 10px" }}
                onClick={onClose}
              >
                <Simbol e="←" /> Kembali ke Daftar
              </button>
            </div>

            {/* Template Cepat (Hanya saat tambah baru) */}
            {modeForm === "tambah" && (
              <div style={{ marginBottom: "14px" }}>
                <span className="help" style={{ display: "block", marginBottom: "6px" }}>
                  <Simbol e="💡" /> Contoh Cepat:
                </span>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => pasangTemplate("Gaji Bulanan", "pemasukan", "Pemasukan Gaji", 5000000, "bulanan", 25)}
                  >
                    <Simbol ikon={Banknote} /> Gaji (Tgl 25)
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => pasangTemplate("Uang Kos / Sewa", "pengeluaran", "Tagihan & Sewa", 1500000, "bulanan", 1)}
                  >
                    <Simbol ikon={House} /> Sewa Kos (Tgl 1)
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => pasangTemplate("WiFi & Internet", "pengeluaran", "Pulsa & Internet", 350000, "bulanan", 10)}
                  >
                    <Simbol ikon={Wifi} /> WiFi (Tgl 10)
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => pasangTemplate("Langganan Streaming", "pengeluaran", "Hiburan", 186000, "bulanan", 15)}
                  >
                    <Simbol ikon={Clapperboard} /> Streaming (Tgl 15)
                  </button>
                </div>
              </div>
            )}

            {/* Jenis Transaksi */}
            <div className="form-group" style={{ marginBottom: "12px" }}>
              <label>Jenis Transaksi</label>
              <div className="segmented-options">
                <label>
                  <input
                    type="radio"
                    name="modal-jenis"
                    checked={jenis === "pengeluaran"}
                    onChange={() => setJenis("pengeluaran")}
                  />
                  <span>Pengeluaran</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="modal-jenis"
                    checked={jenis === "pemasukan"}
                    onChange={() => setJenis("pemasukan")}
                  />
                  <span>Pemasukan</span>
                </label>
              </div>
            </div>

            {/* Nama / Deskripsi */}
            <div className="form-group" style={{ marginBottom: "12px" }}>
              <label htmlFor="modal-nama">Nama Transaksi Rutin</label>
              <IsianSaran
                kolom={`${jenis === "pengeluaran" ? "uraianKeluar" : "uraian"}|${dana}`}
                id="modal-nama"
                placeholder="Contoh: Sewa Rumah, Gaji Pokok, Listrik PLN"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
              />
            </div>

            {/* Tahap 24: jumlah yang berubah tiap bulan diisi saat dicatat */}
            <label className="rutin-saklar" htmlFor="modal-jumlah-bervariasi">
              <input
                type="checkbox"
                role="switch"
                id="modal-jumlah-bervariasi"
                checked={jumlahBervariasi}
                onChange={(e) => setJumlahBervariasi(e.target.checked)}
              />
              <span className="rutin-saklar__geser" aria-hidden="true" />
              <span>Jumlah berubah tiap bulan</span>
            </label>

            {/* Nominal */}
            {!jumlahBervariasi && (
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label htmlFor="modal-jumlah">Nominal (Rp)</label>
                <IsianDesimal
                  uang
                  id="modal-jumlah"
                  placeholder="0"
                  min={0.01}
                  required
                  value={jumlah}
                  onChange={setJumlah}
                />
              </div>
            )}

            {/* Frekuensi Pengulangan */}
            <div className="form-group" style={{ marginBottom: "12px" }}>
              <label htmlFor="modal-frekuensi">Frekuensi Pengulangan</label>
              <PilihanNeo
                id="modal-frekuensi"
                ariaLabel="Frekuensi Pengulangan"
                value={frekuensi}
                options={[
                  { value: "bulanan", label: "Bulanan (Setiap Bulan)" },
                  { value: "mingguan", label: "Mingguan (Setiap Minggu)" },
                  { value: "harian", label: "Harian (Setiap Hari)" },
                  { value: "tahunan", label: "Tahunan (Setiap Tahun)" },
                ]}
                onChange={(v) => setFrekuensi(v as FrekuensiBerulang)}
              />
            </div>

            {/* Hari dalam bulan bila bulanan */}
            {frekuensi === "bulanan" && (
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label htmlFor="modal-hari-bulan">Jatuh Tempo Tiap Tanggal (1 - 31)</label>
                <IsianBulat
                  id="modal-hari-bulan"
                  min={1}
                  max={31}
                  value={hariDalamBulan}
                  onChange={setHariDalamBulan}
                />
              </div>
            )}

            {/* Hari dalam minggu bila mingguan */}
            {frekuensi === "mingguan" && (
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label htmlFor="modal-hari-minggu">Jatuh Tempo Tiap Hari</label>
                <PilihanNeo
                  id="modal-hari-minggu"
                  ariaLabel="Jatuh Tempo Tiap Hari"
                  value={String(hariDalamMinggu)}
                  options={[
                    { value: "1", label: "Senin" },
                    { value: "2", label: "Selasa" },
                    { value: "3", label: "Rabu" },
                    { value: "4", label: "Kamis" },
                    { value: "5", label: "Jumat" },
                    { value: "6", label: "Sabtu" },
                    { value: "0", label: "Minggu" },
                  ]}
                  onChange={(v) => setHariDalamMinggu(Number(v))}
                />
              </div>
            )}

            {/* Kategori & Metode */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
              <div className="form-group">
                <label htmlFor="modal-kategori">Kategori</label>
                <PilihanNeo
                  id="modal-kategori"
                  ariaLabel="Kategori"
                  value={kategori}
                  options={daftarKategori.map((k) => ({ value: k, label: k }))}
                  onChange={setKategori}
                />
              </div>

              <div className="form-group">
                <label htmlFor="modal-metode">Metode Bayar</label>
                <PilihanNeo
                  id="modal-metode"
                  ariaLabel="Metode Bayar"
                  value={metode}
                  options={METODE_BAYAR.map((m) => ({ value: m, label: m }))}
                  onChange={setMetode}
                />
              </div>
            </div>

            {/* Catatan */}
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label htmlFor="modal-catatan">Catatan / Keterangan (Opsional)</label>
              <IsianSaran
                kolom={`catatan|${dana}`}
                id="modal-catatan"
                placeholder="Contoh: No. Pelanggan 0812..., Jatuh tempo tgl 20"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </div>

            {/* Tombol Simpan */}
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={onClose}
              >
                Batal
              </button>
              <button type="submit" className="btn-primary">
                {modeForm === "edit" ? "Simpan Perubahan" : "Simpan Jadwal"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
