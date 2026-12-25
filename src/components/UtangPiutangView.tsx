import React, { useState, useMemo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { bulatkanSen } from "../lib/angkaIndonesia";
import { IsianBulat, IsianDesimal } from "./IsianAngka";
import { IsianTanggal } from "./IsianTanggal";
import { ItemHutangPiutang, CicilanItem, JenisHutang, Transaksi, TransaksiBerulang } from "../types";
import { formatRupiah, hariIni } from "../lib/constants";
import {
  buatTransaksiPembayaran,
  hitungUtangPiutang,
  namaSebelumnyaSetelahUbah,
  tambahBulan,
  tersambungRiwayat,
} from "../lib/utangPiutang";
import { buatId } from "../lib/storage";
import { mainkanUmpanBalik } from "../lib/umpanBalik";
import { CuanKosong } from "./Cuan";
import { IsianSaran, IsianSaranArea } from "./IsianSaran";

interface UtangPiutangViewProps {
  daftar: ItemHutangPiutang[];
  onSimpan: (item: ItemHutangPiutang) => void;
  onHapus: (id: string) => void;
  /** Sumber pembayaran kartu kredit dan paylater. */
  transaksi?: Transaksi[];
  daftarBerulang?: TransaksiBerulang[];
  onCatatPembayaran?: (t: Transaksi) => void;
}

/** Dua pilihan sama besar selebar kotak, label di tengah. */
function PilihanDua<T extends string>({
  label,
  nilai,
  pilihan,
  onPilih,
}: {
  label: string;
  nilai: T;
  pilihan: [{ nilai: T; label: string }, { nilai: T; label: string }];
  onPilih: (nilai: T) => void;
}) {
  return (
    <div className="kotak-pilihan utang-pilihan" role="radiogroup" aria-label={label}>
      {pilihan.map((p) => (
        <button
          key={p.nilai}
          type="button"
          role="radio"
          className="chip"
          aria-checked={nilai === p.nilai}
          onClick={() => {
            mainkanUmpanBalik("ketuk");
            onPilih(p.nilai);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Sub-tab Utang & Piutang di dalam Tab Riwayat:
 * Bebas simbol/ikon sepenuhnya, 100% solid bergaya Neo-Brutalism, dengan stempel LUNAS.
 */
export const UtangPiutangView: React.FC<UtangPiutangViewProps> = ({
  daftar,
  onSimpan,
  onHapus,
  transaksi = [],
  daftarBerulang = [],
  onCatatPembayaran,
}) => {
  const [cariTeks, setCariTeks] = useState<string>("");

  const [modalFormBuka, setModalFormBuka] = useState<boolean>(false);
  const [editItem, setEditItem] = useState<ItemHutangPiutang | null>(null);

  const [formJenis, setFormJenis] = useState<JenisHutang>("utang");
  const [formNamaOrang, setFormNamaOrang] = useState<string>("");
  const [formJumlah, setFormJumlah] = useState<string>("");
  const [formJatuhTempo, setFormJatuhTempo] = useState<string>(hariIni());
  const [formCatatan, setFormCatatan] = useState<string>("");
  const [formKartu, setFormKartu] = useState<boolean>(false);
  const [formSifat, setFormSifat] = useState<"tetap" | "berubah">("tetap");
  const [formNominal, setFormNominal] = useState<string>("");
  const [formKali, setFormKali] = useState<number>(12);
  const [formSejak, setFormSejak] = useState<string>(hariIni());

  const [modalTagihanItem, setModalTagihanItem] = useState<ItemHutangPiutang | null>(null);
  const [tagihanJumlah, setTagihanJumlah] = useState<string>("");
  const [tagihanTempo, setTagihanTempo] = useState<string>(hariIni());
  const [tagihanSejak, setTagihanSejak] = useState<string>(hariIni());

  const [modalCicilanItem, setModalCicilanItem] = useState<ItemHutangPiutang | null>(null);
  const [inputCicilanJumlah, setInputCicilanJumlah] = useState<string>("");
  const [inputCicilanTanggal, setInputCicilanTanggal] = useState<string>(hariIni());
  const [inputCicilanCatatan, setInputCicilanCatatan] = useState<string>("");

  const today = hariIni();

  const hitungan = useMemo(() => hitungUtangPiutang(daftar, transaksi, today), [daftar, transaksi, today]);
  const hitungItem = (item: ItemHutangPiutang) => hitungan.get(item.id)!;

  const kartuForm = formJenis === "utang" && formKartu;
  const angsuranTetap = kartuForm && formSifat === "tetap";
  const totalAngsuran = bulatkanSen((Number(formNominal) || 0) * formKali);
  // Jenis tidak bisa diganti selama ada pembayaran dari Riwayat, supaya pembayaran itu tidak lepas dari catatannya.
  const jenisTerkunci = Boolean(editItem && hitungan.get(editItem.id)?.pembayaran.some((c) => c.dariRiwayat));

  const ringkasan = useMemo(() => {
    let totalUtangSisa = 0;
    let totalPiutangSisa = 0;
    let jumlahJatuhTempo = 0;

    for (const item of daftar) {
      const { sisa, lunas: isLunas, lewatTempo: isJatuhTempo } = hitungItem(item);
      if (!isLunas) {
        if (item.jenis === "utang") totalUtangSisa += sisa;
        else totalPiutangSisa += sisa;
        if (isJatuhTempo) jumlahJatuhTempo += 1;
      }
    }

    return { totalUtangSisa, totalPiutangSisa, jumlahJatuhTempo };
  }, [daftar, hitungan]);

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
    setFormKartu(false);
    setFormSifat("tetap");
    setFormNominal("");
    setFormKali(12);
    setFormSejak(hariIni());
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
    setFormKartu(tersambungRiwayat(item));
    setFormSifat(item.sifatAngsuran ?? "tetap");
    setFormNominal(item.nominalAngsuran ? String(item.nominalAngsuran) : "");
    setFormKali(item.kaliAngsuran ?? 12);
    // Catatan lama yang dijadikan kartu/paylater: cicilan yang sudah dicatat tetap terhitung.
    setFormSejak(
      item.hitungSejak ?? [item.dibuat.slice(0, 10), ...(item.cicilan || []).map((c) => c.tanggal)].sort()[0] ?? hariIni()
    );
    setModalFormBuka(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const jml = angsuranTetap ? totalAngsuran : Number(formJumlah) || 0;
    const nama = formNamaOrang.trim();
    if (!nama || jml <= 0) return;

    const isi = {
      jenis: formJenis,
      namaOrang: nama,
      jumlah: jml,
      jatuhTempo: formJatuhTempo || hariIni(),
      catatan: formCatatan.trim(),
      kartuPaylater: kartuForm || undefined,
      sifatAngsuran: kartuForm ? formSifat : undefined,
      nominalAngsuran: angsuranTetap ? Number(formNominal) : undefined,
      kaliAngsuran: angsuranTetap ? formKali : undefined,
      hitungSejak: kartuForm ? formSejak || hariIni() : undefined,
      diubah: new Date().toISOString(),
    };
    if (editItem) {
      onSimpan({ ...editItem, ...isi, namaSebelumnya: kartuForm ? namaSebelumnyaSetelahUbah(editItem, nama) : undefined });
    } else {
      onSimpan({ ...isi, id: buatId(), cicilan: [], dibuat: new Date().toISOString() });
    }

    mainkanUmpanBalik("simpan");
    setModalFormBuka(false);
  };

  const handleBukaModalCicilan = (item: ItemHutangPiutang) => {
    mainkanUmpanBalik("ketuk");
    setModalCicilanItem(item);
    setInputCicilanJumlah(String(hitungItem(item).bayarBerikutnya));
    setInputCicilanTanggal(hariIni());
    setInputCicilanCatatan("");
  };

  const handleSubmitCicilan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCicilanItem) return;
    const jml = Number(inputCicilanJumlah) || 0;
    if (jml <= 0) return;

    if (tersambungRiwayat(modalCicilanItem) && onCatatPembayaran) {
      onCatatPembayaran(
        buatTransaksiPembayaran(
          modalCicilanItem,
          { jumlah: jml, tanggal: inputCicilanTanggal || hariIni(), catatan: inputCicilanCatatan.trim() },
          daftarBerulang
        )
      );
      setModalCicilanItem(null);
      return;
    }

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

  const handleBukaTagihan = (item: ItemHutangPiutang) => {
    mainkanUmpanBalik("ketuk");
    // Pembayaran hari ini masih milik tagihan lama, jadi tagihan baru dihitung mulai besok.
    const sudahBayarHariIni = hitungItem(item).pembayaran.some((c) => c.tanggal >= today);
    const besok = new Date(`${today}T00:00:00Z`);
    besok.setUTCDate(besok.getUTCDate() + 1);
    setTagihanJumlah("");
    setTagihanTempo(tambahBulan(item.jatuhTempo, 1));
    setTagihanSejak(sudahBayarHariIni ? besok.toISOString().slice(0, 10) : today);
    setModalTagihanItem(item);
  };

  const handleSubmitTagihan = (e: React.FormEvent) => {
    e.preventDefault();
    const jml = Number(tagihanJumlah) || 0;
    if (!modalTagihanItem || jml <= 0) return;
    onSimpan({
      ...modalTagihanItem,
      jumlah: jml,
      jatuhTempo: tagihanTempo || hariIni(),
      hitungSejak: tagihanSejak || hariIni(),
      diubah: new Date().toISOString(),
    });
    mainkanUmpanBalik("simpan");
    setModalTagihanItem(null);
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
    if (tersambungRiwayat(item) && onCatatPembayaran) {
      if (!window.confirm(`Lunasi ${item.namaOrang}? Sisa ${formatRupiah(sisa)} dicatat sebagai pengeluaran hari ini.`)) return;
      onCatatPembayaran(buatTransaksiPembayaran(item, { jumlah: sisa, tanggal: hariIni(), catatan: "Pelunasan penuh" }, daftarBerulang));
      return;
    }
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

  const bayarBulanIni = modalCicilanItem
    ? [...(hitungan.get(modalCicilanItem.id)?.pembayaran ?? [])].reverse().find((c) => c.tanggal.startsWith(today.slice(0, 7)))
    : undefined;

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
          <IsianSaran
            kolom="cariUtang"
            type="search"
            value={cariTeks}
            onChange={(e) => setCariTeks(e.target.value)}
            placeholder="Cari nama atau catatan…"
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
          <CuanKosong />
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
            const { pembayaran, dibayar, sisa, lunas: isLunas, lewatTempo: isJatuhTempo, persen, jatuhTempo, angsuran } = hitungItem(item);
            const kartu = tersambungRiwayat(item);
            const tagihanBerubah = kartu && !angsuran;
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
                        {kartu ? "Kartu / Paylater" : isUtang ? "PAY · Utang Saya" : "Piutang (Tagihan)"}
                      </span>
                      {isLunas ? (
                        <span className="stempel-pop stempel-pop--hijau">LUNAS</span>
                      ) : isJatuhTempo ? (
                        <span className="dana-tag dana-tag--kuning">Lewat Tempo ({jatuhTempo})</span>
                      ) : (
                        <span className="trx-kat-pill">Tempo: {jatuhTempo}</span>
                      )}
                    </div>
                  </div>

                  <div className="utang-item-nominal">
                    <span className="utang-item-nominal-label">Sisa</span>
                    <strong className={isLunas ? "is-masuk" : isUtang ? "is-keluar" : ""}>
                      {formatRupiah(sisa)}
                    </strong>
                    <span className="utang-item-pokok">{angsuran ? "Total" : tagihanBerubah ? "Tagihan" : "Pokok"}: {formatRupiah(item.jumlah)}</span>
                  </div>
                </div>

                <div>
                  <div className="utang-judul">
                    <h3 className="utang-item-nama">{item.namaOrang}</h3>
                    <button
                      type="button"
                      className="utang-simbol"
                      onClick={() => handleBukaEdit(item)}
                      aria-label={`Ubah ${item.namaOrang}`}
                      title="Ubah"
                    >
                      <Pencil size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="utang-simbol utang-simbol--hapus"
                      aria-label={`Hapus ${item.namaOrang}`}
                      title="Hapus"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Hapus catatan utang/piutang untuk ${item.namaOrang}?${kartu ? " Pengeluaran di Riwayat tidak ikut terhapus." : ""}`
                          )
                        ) {
                          mainkanUmpanBalik("hapus");
                          onHapus(item.id);
                        }
                      }}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                  {item.catatan && <p className="help utang-item-catatan">{item.catatan}</p>}
                </div>

                {angsuran && (
                  <div className="utang-angsuran">
                    <span>
                      Angsuran <strong>{formatRupiah(angsuran.nominal)}</strong> per bulan
                    </span>
                    <strong>
                      {angsuran.terbayar} dari {angsuran.kali} terbayar
                    </strong>
                  </div>
                )}
                {tagihanBerubah && (
                  <div className="utang-angsuran">
                    <span>Angsuran berubah tiap bulan</span>
                    <strong>{pembayaran.length} kali dibayar</strong>
                  </div>
                )}

                <div className="utang-progres">
                  <div className="utang-progres-meta">
                    <span>{kartu ? "Dibayar" : "Dicicil"}: {formatRupiah(dibayar)}</span>
                    <strong>{persen}%</strong>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${isLunas ? "is-lunas" : isUtang ? "is-utang" : "is-piutang"}`}
                      style={{ width: `${persen}%` }}
                    />
                  </div>
                </div>

                {pembayaran.length > 0 && (
                  <details className="utang-cicilan-details">
                    <summary>Lihat {pembayaran.length} riwayat {kartu ? "pembayaran" : "cicilan"}</summary>
                    <div className="utang-cicilan-list">
                      {pembayaran.map((c) => (
                        <div key={c.id} className="utang-cicilan-row">
                          <div>
                            <strong>{formatRupiah(c.jumlah)}</strong>
                            <span>
                              {" "}· {c.tanggal} {c.catatan ? `(${c.catatan})` : ""}
                            </span>
                          </div>
                          {c.dariRiwayat ? (
                            <span className="utang-dari-riwayat">Dari Riwayat</span>
                          ) : (
                            <button
                              type="button"
                              className="btn-small btn-delete"
                              onClick={() => handleHapusSatuCicilan(item, c.id)}
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {(!isLunas || tagihanBerubah) && (
                  <div className="utang-item-footer-kiri utang-item-footer-kiri--rata">
                    {!isLunas && (
                      <button type="button" className="btn-primary" onClick={() => handleBukaModalCicilan(item)}>
                        {angsuran ? "Bayar Angsuran" : tagihanBerubah ? "Bayar Tagihan" : "Bayar Cicilan"}
                      </button>
                    )}
                    {tagihanBerubah ? (
                      <button type="button" className={isLunas ? "btn-primary" : "btn-secondary"} onClick={() => handleBukaTagihan(item)}>
                        Tagihan Baru
                      </button>
                    ) : (
                      !isLunas && (
                        <button type="button" className="btn-secondary" onClick={() => handleTandaiLunas(item)}>
                          Tandai LUNAS
                        </button>
                      )
                    )}
                  </div>
                )}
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
              {!jenisTerkunci && (
                <PilihanDua<JenisHutang>
                  label="Jenis catatan"
                  nilai={formJenis}
                  pilihan={[
                    { nilai: "utang", label: "Utang Saya" },
                    { nilai: "piutang", label: "Piutang Saya" },
                  ]}
                  onPilih={setFormJenis}
                />
              )}
              {!jenisTerkunci && formJenis === "utang" && (
                <PilihanDua
                  label="Jenis utang"
                  nilai={formKartu ? "kartu" : "biasa"}
                  pilihan={[
                    { nilai: "biasa", label: "Pinjaman Biasa" },
                    { nilai: "kartu", label: "Kartu / Paylater" },
                  ]}
                  onPilih={(v) => setFormKartu(v === "kartu")}
                />
              )}

              <div className="form-group">
                <label htmlFor="input-nama-orang">{kartuForm ? "Nama Kartu / Paylater" : "Nama Orang / Lembaga"}</label>
                <IsianSaran
                  kolom="namaUtang"
                  id="input-nama-orang"
                  value={formNamaOrang}
                  onChange={(e) => setFormNamaOrang(e.target.value)}
                  placeholder={kartuForm ? "Contoh: Paylater HP" : "Contoh: Pak Budi / Bank / Teman Kantor"}
                  required
                  autoFocus
                />
                {kartuForm && (
                  <p className="help">
                    Pengeluaran yang uraiannya sama persis dengan nama ini otomatis tercatat sebagai pembayaran.
                  </p>
                )}
              </div>

              {kartuForm && (
                <div className="form-group">
                  <span className="utang-label">Jumlah Angsuran</span>
                  <PilihanDua<"tetap" | "berubah">
                    label="Jumlah angsuran"
                    nilai={formSifat}
                    pilihan={[
                      { nilai: "tetap", label: "Tetap" },
                      { nilai: "berubah", label: "Berubah" },
                    ]}
                    onPilih={setFormSifat}
                  />
                </div>
              )}

              {angsuranTetap ? (
                <>
                  <div className="form-group">
                    <label htmlFor="input-nominal-angsuran">Angsuran per Bulan (Rp)</label>
                    <IsianDesimal
                      id="input-nominal-angsuran"
                      uang
                      min={0.01}
                      value={formNominal}
                      onChange={setFormNominal}
                      placeholder="0"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="input-kali-angsuran">Berapa Kali Angsuran</label>
                    <IsianBulat id="input-kali-angsuran" min={1} max={360} value={formKali} onChange={setFormKali} />
                    <p className="help">
                      Total {formatRupiah(totalAngsuran)}. Bila sudah berjalan, isi sisa angsurannya saja.
                    </p>
                  </div>
                </>
              ) : (
                <div className="form-group">
                  <label htmlFor="input-jumlah-pokok">{kartuForm ? "Tagihan Saat Ini (Rp)" : "Jumlah Pokok (Rp)"}</label>
                  <IsianDesimal
                    id="input-jumlah-pokok"
                    uang
                    min={0.01}
                    value={formJumlah}
                    onChange={setFormJumlah}
                    placeholder="0"
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label htmlFor="input-jatuh-tempo">{angsuranTetap ? "Jatuh Tempo Angsuran Pertama" : "Tanggal Jatuh Tempo"}</label>
                <IsianTanggal
                  id="input-jatuh-tempo"
                  value={formJatuhTempo}
                  onChange={setFormJatuhTempo}
                  required
                />
              </div>

              {kartuForm && (
                <div className="form-group">
                  <label htmlFor="input-hitung-sejak">Hitung Pembayaran Sejak</label>
                  <IsianTanggal id="input-hitung-sejak" value={formSejak} onChange={setFormSejak} required />
                </div>
              )}

              <div className="form-group">
                <label htmlFor="input-catatan-utang">Catatan / Keterangan (Opsional)</label>
                <IsianSaranArea
                  kolom="catatanUtang"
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
              <h3>{tersambungRiwayat(modalCicilanItem) ? "Bayar" : "Bayar Cicilan"} · {modalCicilanItem.namaOrang}</h3>
              <button type="button" className="btn-small" onClick={() => setModalCicilanItem(null)}>
                Tutup
              </button>
            </div>
            <form onSubmit={handleSubmitCicilan} className="neo-modal-form">
              {tersambungRiwayat(modalCicilanItem) && (
                <p className="help">
                  Disimpan sebagai pengeluaran di Riwayat.
                  {bayarBulanIni
                    ? ` Bulan ini sudah ada pembayaran ${formatRupiah(bayarBulanIni.jumlah)} pada ${bayarBulanIni.tanggal}. Lanjutkan hanya bila ini pembayaran lain.`
                    : ""}
                </p>
              )}
              <div className="form-group">
                <label htmlFor="input-cicilan-jumlah">{tersambungRiwayat(modalCicilanItem) ? "Jumlah Dibayar (Rp)" : "Nominal Cicilan (Rp)"}</label>
                <IsianDesimal
                  id="input-cicilan-jumlah"
                  uang
                  min={0.01}
                  value={inputCicilanJumlah}
                  onChange={setInputCicilanJumlah}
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
                <IsianSaran
                  kolom="catatanCicilan"
                  id="input-cicilan-catatan"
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
                  {tersambungRiwayat(modalCicilanItem) ? "Simpan" : "Simpan Cicilan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tagihan baru kartu kredit: total tagihan terakhir menggantikan tagihan sebelumnya */}
      {modalTagihanItem && (
        <div className="modal-backdrop neo-modal-backdrop" onClick={() => setModalTagihanItem(null)}>
          <div className="card neo-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="neo-modal-head">
              <h3>Tagihan Baru · {modalTagihanItem.namaOrang}</h3>
              <button type="button" className="btn-small" onClick={() => setModalTagihanItem(null)}>
                Tutup
              </button>
            </div>
            <form onSubmit={handleSubmitTagihan} className="neo-modal-form">
              <p className="help">
                Isi total di lembar tagihan terbaru. Sisa tagihan lama biasanya sudah termasuk di dalamnya, jadi angka lama diganti.
              </p>
              <div className="form-group">
                <label htmlFor="input-tagihan-jumlah">Total Tagihan (Rp)</label>
                <IsianDesimal
                  id="input-tagihan-jumlah"
                  uang
                  min={0.01}
                  value={tagihanJumlah}
                  onChange={setTagihanJumlah}
                  placeholder="0"
                  required
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label htmlFor="input-tagihan-tempo">Tanggal Jatuh Tempo</label>
                <IsianTanggal id="input-tagihan-tempo" value={tagihanTempo} onChange={setTagihanTempo} required />
              </div>
              <div className="form-group">
                <label htmlFor="input-tagihan-sejak">Hitung Pembayaran Sejak</label>
                <IsianTanggal id="input-tagihan-sejak" value={tagihanSejak} onChange={setTagihanSejak} required />
              </div>
              <div className="neo-modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setModalTagihanItem(null)}>
                  Batal
                </button>
                <button type="submit" className="btn-primary">
                  Simpan Tagihan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
