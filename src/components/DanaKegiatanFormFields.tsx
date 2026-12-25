import React, { useState, useEffect, useMemo } from "react";
import { bulatkanSen, bulatkanUang } from "../lib/angkaIndonesia";
import { IsianBulat, IsianDesimal } from "./IsianAngka";
import { IsianTanggal } from "./IsianTanggal";
import { Simbol } from "./Simbol";
import { PilihanNeo } from "./PilihanNeo";
import { Car, CornerDownRight, Folder, Hotel, House, MapPin, Package, Users, Utensils } from "lucide-react";
import {
  DataKegiatan,
  JenisBukti,
  UkuranKotakTempel,
  FotoPendukung,
  DokumenPendukungItem,
  JenisDokumenPendukung,
  DetailTransportasi,
  DetailRentalKendaraan,
  DetailBBM,
  DetailAkomodasi,
  DetailKonsumsi,
  DetailHonorarium,
  DetailPerdiem,
  TimesheetRentalItem,
  DataKhususKegiatan,
  Transaksi,
} from "../types";
import { DAFTAR_JENIS_BUKTI, formatRentangTanggal, formatRupiah, hariIni, labelKategori } from "../lib/constants";
import { buatId, muatIndeksTimesheet } from "../lib/storage";
import { kompresBukti } from "../lib/buktiStorage";
import { PerdiemRentang, hitungRentangPerdiem } from "../lib/perdiemOtomatis";
import { PerdiemSekaligus, kontrolPilihan } from "./PerdiemSekaligus";
import { PenerimaManfaatField, PilihKotakTempel } from "./PenerimaManfaatField";
import { kategoriBolehPenerima, PLAFON_KUDAPAN_PER_ORANG, plafonKudapan } from "../lib/penerimaManfaat";
import { pilihUkuranKotak } from "../lib/lembarTempel";
import { PILIHAN_MODA, modaPerluDataSopir, saranJenisBukti } from "../lib/prasyaratDokumen";
import { batchDariNama, namaFileTimesheet, sarankanBatch, tahunDariNama } from "../lib/timesheet";
import {
  adalahRentalLebih7Hari,
  daftarSlotDokumenUntukTransaksi,
  SPEC_DOKUMEN_PENDUKUNG,
} from "../lib/dokumenPendukung";

/**
 * Bagian form yang ditampilkan. "semua" = form lengkap (PC dan mode lengkap). Bagian lain dipakai pengisian
 * bertahap di HP: tiap langkah hanya menampilkan isian yang relevan.
 */
export type BagianFormKegiatan = "semua" | "kegiatan" | "rincian" | "keterangan" | "bukti" | "foto";

const KETERANGAN_BUKTI: Record<string, string> = {
  Kuitansi: "Bertanda tangan, stempel, dan rincian",
  Nota: "Dari toko/warung, berisi rincian",
  "Struk thermal (minimarket/SPBU)": "Minimarket/SPBU, segera difotokopi",
  Tiket: "Kapal, speedboat, bus, travel",
  "Tiket pesawat/e-ticket": "Lampirkan juga boarding pass",
  "Invoice + kuitansi": "Tagihan resmi dan tanda terima",
  "Bukti tidak lengkap": "Wajib surat justifikasi",
};
import {
  CATATAN_SPJ_FISIK,
  cekKetentuanTransaksi,
  KetentuanPeringatan,
  KETENTUAN_DANA_KEGIATAN,
} from "../lib/ketentuanKegiatan";
import { cariKegiatanSama, satukanKegiatanKembar } from "../lib/kegiatanSama";
import { IsianSaran, IsianSaranArea } from "./IsianSaran";

interface DanaKegiatanFormFieldsProps {
  kategori: string;
  jumlah: string;
  onUpdateJumlah: (jml: string) => void;
  kaitan: string;
  onUpdateKaitan: (kaitan: string) => void;
  kegiatanId: string;
  onUpdateKegiatanId: (id: string) => void;
  daftarKegiatan: DataKegiatan[];
  onTambahKegiatan: (kegiatan: DataKegiatan) => void;

  // Data Khusus
  jenisBukti: JenisBukti;
  onUpdateJenisBukti: (jb: JenisBukti) => void;
  namaPenjualPenyedia: string;
  onUpdateNamaPenjualPenyedia: (nama: string) => void;

  rincianBanyaknya: string;
  onUpdateRincianBanyaknya: (b: string) => void;
  rincianSatuan: string;
  onUpdateRincianSatuan: (s: string) => void;
  rincianHargaSatuan: string;
  onUpdateRincianHargaSatuan: (h: string) => void;

  keteranganLaporan: string;
  onUpdateKeteranganLaporan: (ket: string) => void;
  perluSuratJustifikasi: boolean;
  onUpdatePerluSuratJustifikasi: (val: boolean) => void;
  alasanJustifikasi: string;
  onUpdateAlasanJustifikasi: (alasan: string) => void;

  fotoPendukung: FotoPendukung[];
  onUpdateFotoPendukung: (foto: FotoPendukung[]) => void;

  /** Dokumen pendukung klaim SPJ (KTP, STNK, SIM, NPWP, E-Ticket, Boarding Pass, dll.) */
  dokumenPendukung: DokumenPendukungItem[];
  onUpdateDokumenPendukung: (dok: DokumenPendukungItem[]) => void;
  /** Catatan penjelasan bila transaksi melebihi anggaran / over budget (aturan #16) */
  catatanOverBudget: string;
  onUpdateCatatanOverBudget: (val: string) => void;

  // Sub-kelompok
  transportasi: DetailTransportasi;
  onUpdateTransportasi: (t: DetailTransportasi) => void;
  rentalKendaraan: DetailRentalKendaraan;
  onUpdateRentalKendaraan: (r: DetailRentalKendaraan) => void;
  bbm: DetailBBM;
  onUpdateBBM: (b: DetailBBM) => void;
  akomodasi: DetailAkomodasi;
  onUpdateAkomodasi: (a: DetailAkomodasi) => void;
  konsumsi: DetailKonsumsi;
  onUpdateKonsumsi: (k: DetailKonsumsi) => void;
  honorarium: DetailHonorarium;
  onUpdateHonorarium: (h: DetailHonorarium) => void;
  perdiem: DetailPerdiem;
  onUpdatePerdiem: (p: DetailPerdiem) => void;

  /** Staf penerima manfaat pengeluaran ini (numpang klaim) dan ukuran kotak tempel buktinya. */
  penerimaManfaat: string[];
  onUpdatePenerimaManfaat: (daftar: string[]) => void;
  kotakTempel: UkuranKotakTempel | undefined;
  onUpdateKotakTempel: (u: UkuranKotakTempel | undefined) => void;

  // Uang harian otomatis: isi sekaligus per rentang tanggal dan pemasukan pribadi yang menyertainya
  rentangPerdiem: PerdiemRentang;
  onUpdateRentangPerdiem: (r: PerdiemRentang) => void;
  catatPerdiemPribadi: boolean;
  onUpdateCatatPerdiemPribadi: (v: boolean) => void;
  /** False saat mengubah transaksi yang sudah ada: pengisian sekaligus hanya untuk transaksi baru. */
  bolehIsiSekaligus: boolean;
  tanggalForm: string;
  daftarTransaksi: Transaksi[];
  /** True bila perdiem yang sedang diubah sudah punya pemasukan pribadi otomatis. */
  sudahTerhubungPribadi: boolean;

  /** Bagian yang ditampilkan; bawaan "semua" (form lengkap). */
  bagian?: BagianFormKegiatan;
  /** Pengisian bertahap: dipanggil setelah pilihan yang langsung menuntaskan langkah (mis. memilih kegiatan). */
  onLanjut?: () => void;
}

const KUNCI_TARIF_PERDIEM = "keuangan-tarif-perdiem";

function bacaTarifPerdiemTerakhir(): number {
  try {
    const n = Number(localStorage.getItem(KUNCI_TARIF_PERDIEM));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function simpanTarifPerdiemTerakhir(tarif: number): void {
  try {
    if (tarif > 0) localStorage.setItem(KUNCI_TARIF_PERDIEM, String(tarif));
  } catch {
    // penyimpanan tidak tersedia: tarif hanya tidak diingat
  }
}

export const DanaKegiatanFormFields: React.FC<DanaKegiatanFormFieldsProps> = ({
  kategori,
  jumlah,
  onUpdateJumlah,
  kaitan,
  onUpdateKaitan,
  kegiatanId,
  onUpdateKegiatanId,
  daftarKegiatan,
  onTambahKegiatan,

  jenisBukti,
  onUpdateJenisBukti,
  namaPenjualPenyedia,
  onUpdateNamaPenjualPenyedia,

  rincianBanyaknya,
  onUpdateRincianBanyaknya,
  rincianSatuan,
  onUpdateRincianSatuan,
  rincianHargaSatuan,
  onUpdateRincianHargaSatuan,

  keteranganLaporan,
  onUpdateKeteranganLaporan,
  perluSuratJustifikasi,
  onUpdatePerluSuratJustifikasi,
  alasanJustifikasi,
  onUpdateAlasanJustifikasi,

  fotoPendukung,
  onUpdateFotoPendukung,
  dokumenPendukung,
  onUpdateDokumenPendukung,
  catatanOverBudget,
  onUpdateCatatanOverBudget,

  transportasi,
  onUpdateTransportasi,
  rentalKendaraan,
  onUpdateRentalKendaraan,
  bbm,
  onUpdateBBM,
  akomodasi,
  onUpdateAkomodasi,
  konsumsi,
  onUpdateKonsumsi,
  honorarium,
  onUpdateHonorarium,
  perdiem,
  onUpdatePerdiem,
  penerimaManfaat,
  onUpdatePenerimaManfaat,
  kotakTempel,
  onUpdateKotakTempel,
  rentangPerdiem,
  onUpdateRentangPerdiem,
  catatPerdiemPribadi,
  onUpdateCatatPerdiemPribadi,
  bolehIsiSekaligus,
  tanggalForm,
  daftarTransaksi,
  sudahTerhubungPribadi,
  bagian = "semua",
  onLanjut,
}) => {
  const semua = bagian === "semua";
  const tampil = (b: BagianFormKegiatan) => semua || bagian === b;
  // Modal Buat Kegiatan Baru
  const [modalKegiatanBaru, setModalKegiatanBaru] = useState(false);
  const [namaBaru, setNamaBaru] = useState("");
  const [lokasiBaru, setLokasiBaru] = useState("");
  const [tglMulaiBaru, setTglMulaiBaru] = useState(hariIni());
  const [tglSelesaiBaru, setTglSelesaiBaru] = useState(hariIni());
  // Batch kegiatan: terisi otomatis dengan batch berikutnya pada tahun mulai kegiatan (batch 5 tahun ini, batch 1 untuk
  // tahun depan) sampai pengguna mengetiknya sendiri. Menentukan file timesheet perdiem yang dipakai.
  const [batchManual, setBatchManual] = useState<string | null>(null);
  const tahunMulaiBaru = Number(tglMulaiBaru.slice(0, 4));
  const indeksTimesheet = modalKegiatanBaru ? muatIndeksTimesheet() : [];
  const batchSaran =
    tahunMulaiBaru > 0
      ? sarankanBatch(tahunMulaiBaru, daftarKegiatan, indeksTimesheet, tglSelesaiBaru >= tglMulaiBaru ? { mulai: tglMulaiBaru, selesai: tglSelesaiBaru } : undefined)
      : 1;
  const batchBaru = Math.floor(Number(batchManual ?? batchSaran));
  const fileBatchAda = indeksTimesheet.find((f) => batchDariNama(f.nama) === batchBaru && tahunDariNama(f.nama) === tahunMulaiBaru);

  // Timesheet Modal / Input
  const [bukaTimesheet, setBukaTimesheet] = useState(false);
  // Pengisian bertahap Transportasi: "Lainnya" dipilih dan moda diketik sendiri
  const [modaLainnya, setModaLainnya] = useState(() => Boolean(transportasi.moda) && !PILIHAN_MODA.includes(transportasi.moda || ""));
  const [bukaKetentuanModal, setBukaKetentuanModal] = useState(false);
  const [memuatDokumenSlot, setMemuatDokumenSlot] = useState<string | null>(null);
  const [labelDokumenLainnya, setLabelDokumenLainnya] = useState<string>("");

  // Kegiatan Terpilih
  const kegiatanTerpilih = daftarKegiatan.find((k) => k.id === kegiatanId);
  // Kegiatan kembar (Penerimaan Dana dan Timesheet) tampil sebagai satu pilihan.
  const daftarPilihan = useMemo(() => satukanKegiatanKembar(daftarKegiatan).daftar, [daftarKegiatan]);

  // Wajib surat justifikasi bila jenisBukti === "Bukti tidak lengkap"
  useEffect(() => {
    if (jenisBukti === "Bukti tidak lengkap" && !perluSuratJustifikasi) {
      onUpdatePerluSuratJustifikasi(true);
    }
  }, [jenisBukti]);

  // Hitung subtotal rincian otomatis
  const subtotalRincian =
    Number(rincianBanyaknya) > 0 && Number(rincianHargaSatuan) > 0
      ? bulatkanUang(Number(rincianBanyaknya) * Number(rincianHargaSatuan), Number(rincianHargaSatuan))
      : 0;

  // Auto-update jumlah bila user mengisi rincian
  const handleTerapkanSubtotalRincian = () => {
    if (subtotalRincian > 0) {
      onUpdateJumlah(String(subtotalRincian));
    }
  };

  // Kudapan perjalanan: plafon per orang = sepertiga uang harian Kalimantan. Jumlah mengikuti plafon selama masih kosong atau
  // sama dengan plafon sebelumnya; bila pengguna sudah menyesuaikannya dengan struk, nilainya tidak ditimpa.
  const kudapan = kategori === "Konsumsi" && Boolean(konsumsi.kudapanPerjalanan);
  const plafon = plafonKudapan(penerimaManfaat.length);
  const jumlahSekarang = Number(jumlah) || 0;
  const plafonTerakhirRef = React.useRef<number>(0);
  useEffect(() => {
    if (!kudapan) {
      plafonTerakhirRef.current = 0;
      return;
    }
    if (plafon > 0 && (jumlahSekarang === 0 || jumlahSekarang === plafonTerakhirRef.current)) onUpdateJumlah(String(plafon));
    plafonTerakhirRef.current = plafon;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kudapan, plafon]);
  const ukuranKotakOtomatis = pilihUkuranKotak({ kategori, detailKegiatan: { jenisBukti, transportasi } });
  const bolehPenerima = kategoriBolehPenerima(kategori) && !kudapan;

  // Perdiem: hak uang harian = jumlah hari x tarif per hari. Jumlah transaksi diisi otomatis saat pengguna
  // mengubah hari atau tarif; mengubah jumlah langsung tidak menimpa apa pun.
  const rentangAktif = bolehIsiSekaligus && rentangPerdiem.aktif && kategori === "Perdiem";
  const ubahPerdiem = (berubah: Partial<DetailPerdiem>) => {
    const baru = { ...perdiem, ...berubah };
    onUpdatePerdiem(baru);
    const hari = Number(baru.jumlahHari) || 0;
    const tarif = Number(baru.tarifPerHari) || 0;
    if (tarif > 0 && berubah.tarifPerHari !== undefined) simpanTarifPerdiemTerakhir(tarif);
    // Pada pengisian sekaligus, kolom Jumlah diatur oleh efek di bawah, bukan oleh jumlah hari manual.
    if (!rentangAktif && hari > 0 && tarif > 0) onUpdateJumlah(String(bulatkanUang(hari * tarif, tarif)));
  };

  // Pengisian sekaligus: kolom Jumlah mengikuti hitungan rentang (per hari = tarif sehari, gabungan = total),
  // supaya validasi form dan tampilan tetap konsisten. Yang disimpan dihitung ulang dari rentang saat simpan.
  useEffect(() => {
    if (!rentangAktif) return;
    const tarif = Number(perdiem.tarifPerHari) || 0;
    const hitung = hitungRentangPerdiem(rentangPerdiem, tarif);
    const nilai = rentangPerdiem.satuPerHari ? bulatkanSen(tarif) : hitung.total;
    onUpdateJumlah(nilai > 0 && !hitung.galat ? String(nilai) : "");
  }, [rentangAktif, rentangPerdiem, perdiem.tarifPerHari]);

  // Perdiem baru: isi tarif dengan tarif terakhir yang dipakai (bukan saat mengubah perdiem yang sudah ada).
  useEffect(() => {
    if (kategori === "Perdiem" && !perdiem.tarifPerHari) {
      const terakhir = bacaTarifPerdiemTerakhir();
      if (terakhir > 0) onUpdatePerdiem({ ...perdiem, tarifPerHari: terakhir });
    }
  }, [kategori]);

  // Simpan Kegiatan Baru. Isian modal ini berada di dalam form transaksi, jadi sengaja bukan <form> sendiri:
  // form bersarang tidak menjalankan onSubmit React dan malah memuat ulang halaman.
  const [galatKegiatanBaru, setGalatKegiatanBaru] = useState("");
  const tutupModalKegiatan = () => {
    setModalKegiatanBaru(false);
    setGalatKegiatanBaru("");
  };
  const handleSimpanKegiatanBaru = () => {
    if (!namaBaru.trim() || !lokasiBaru.trim()) {
      setGalatKegiatanBaru("Isi nama dan lokasi kegiatan.");
      return;
    }
    if (tglSelesaiBaru < tglMulaiBaru) {
      setGalatKegiatanBaru("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    setGalatKegiatanBaru("");

    // Kegiatan yang sama sudah tercatat (mis. dari Timesheet atau Penerimaan Dana): pakai yang ada, jangan buat kembarannya.
    const sudahAda = cariKegiatanSama(daftarKegiatan, {
      nama: namaBaru.trim(),
      batch: batchBaru > 0 ? batchBaru : undefined,
      tanggalMulai: tglMulaiBaru,
      tanggalSelesai: tglSelesaiBaru,
      lokasi: lokasiBaru.trim(),
    });
    if (sudahAda) {
      onUpdateKegiatanId(sudahAda.id);
      onUpdateKaitan(sudahAda.nama);
      setModalKegiatanBaru(false);
      setNamaBaru("");
      setLokasiBaru("");
      setBatchManual(null);
      if (bagian === "kegiatan") onLanjut?.();
      return;
    }

    const baru: DataKegiatan = {
      id: "kg_" + buatId(),
      nama: namaBaru.trim(),
      lokasi: lokasiBaru.trim(),
      tanggalMulai: tglMulaiBaru,
      tanggalSelesai: tglSelesaiBaru,
      ...(batchBaru > 0 ? { batch: batchBaru } : {}),
      dibuat: new Date().toISOString(),
    };

    onTambahKegiatan(baru);
    onUpdateKegiatanId(baru.id);
    onUpdateKaitan(baru.nama);
    setModalKegiatanBaru(false);
    setNamaBaru("");
    setLokasiBaru("");
    setBatchManual(null);
    if (bagian === "kegiatan") onLanjut?.();
  };

  // Hitung durasi hari rental otomatis
  useEffect(() => {
    if (kategori === "Rental Kendaraan" && rentalKendaraan.tanggalMulai && rentalKendaraan.tanggalSelesai) {
      const d1 = new Date(rentalKendaraan.tanggalMulai);
      const d2 = new Date(rentalKendaraan.tanggalSelesai);
      const diffMs = d2.getTime() - d1.getTime();
      const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);
      if (rentalKendaraan.jumlahHari !== diffDays) {
        onUpdateRentalKendaraan({
          ...rentalKendaraan,
          jumlahHari: diffDays,
        });
      }
    }
  }, [kategori, rentalKendaraan.tanggalMulai, rentalKendaraan.tanggalSelesai]);

  // Hitung durasi malam akomodasi otomatis
  useEffect(() => {
    if (kategori === "Akomodasi" && akomodasi.tanggalMasuk && akomodasi.tanggalKeluar) {
      const d1 = new Date(akomodasi.tanggalMasuk);
      const d2 = new Date(akomodasi.tanggalKeluar);
      const diffMs = d2.getTime() - d1.getTime();
      const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      if (akomodasi.jumlahMalam !== diffDays) {
        onUpdateAkomodasi({
          ...akomodasi,
          jumlahMalam: diffDays,
        });
      }
    }
  }, [kategori, akomodasi.tanggalMasuk, akomodasi.tanggalKeluar]);

  // Hitung pajak honorarium otomatis
  // Ketentuan:
  // - Bukan PNS dan di atas Rp450.000: (total ÷ 2) × 5% (NPWP) atau 6% (tanpa NPWP)
  // - PNS: seluruh honor × 5% (NPWP) atau 6% (tanpa NPWP)
  const hitungPajakHonor = () => {
    const bruto = Number(jumlah) || 0;
    const isPNS = Boolean(honorarium.isPNS);
    const hasNPWP = Boolean(honorarium.hasNPWP);
    const tarif = hasNPWP ? 0.05 : 0.06;

    let potongan = 0;
    if (isPNS) {
      potongan = Math.round(bruto * tarif);
    } else {
      if (bruto > 450000) {
        potongan = Math.round((bruto / 2) * tarif);
      }
    }

    const netto = bulatkanSen(Math.max(0, bruto - potongan));
    return { bruto, potongan, netto, tarifPersen: tarif * 100 };
  };

  const pajakHonor = hitungPajakHonor();

  // Foto Pendukung upload handler
  const handleTambahFotoPendukung = async (e: React.ChangeEvent<HTMLInputElement>, katFoto: FotoPendukung["kategoriFoto"]) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const kompres = await kompresBukti(f, f.name);
        const item: FotoPendukung = {
          id: buatId(),
          nama: kompres.namaFile,
          tipe: kompres.tipe,
          dataUrl: kompres.dataUrl,
          kategoriFoto: katFoto || "kegiatan",
          waktu: new Date().toISOString(),
        };
        onUpdateFotoPendukung([...fotoPendukung, item]);
      } catch (err: any) {
        console.warn("Gagal kompres foto pendukung:", err.message);
      }
    }
    e.target.value = "";
  };

  const handleHapusFotoPendukung = (id: string) => {
    onUpdateFotoPendukung(fotoPendukung.filter((f) => f.id !== id));
  };

  // Unggah Dokumen Pendukung SPJ (KTP, STNK, SIM, NPWP, E-Ticket, Boarding Pass, dll.)
  const handleUnggahDokumenPendukung = async (
    e: React.ChangeEvent<HTMLInputElement>,
    jenis: JenisDokumenPendukung,
    labelDefault: string
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setMemuatDokumenSlot(jenis);
    try {
      const spec = SPEC_DOKUMEN_PENDUKUNG[jenis] ?? SPEC_DOKUMEN_PENDUKUNG.lainnya;
      const tambahan: DokumenPendukungItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const kompres = await kompresBukti(f, f.name);
        tambahan.push({
          id: buatId(),
          jenis,
          label: labelDefault.trim() || spec.labelBaku,
          nama: kompres.namaFile,
          tipe: kompres.tipe,
          dataUrl: kompres.dataUrl,
          lebarPx: kompres.lebarPx,
          tinggiPx: kompres.tinggiPx,
          lebarCetakMm: spec.lebarMm,
          tinggiCetakMm: spec.tinggiMm,
          waktu: new Date().toISOString(),
        });
      }
      if (tambahan.length > 0) {
        onUpdateDokumenPendukung([...dokumenPendukung, ...tambahan]);
        if (jenis === "lainnya") setLabelDokumenLainnya("");
      }
    } catch (err: any) {
      console.warn("Gagal mengunggah dokumen pendukung:", err?.message);
    } finally {
      setMemuatDokumenSlot(null);
      e.target.value = "";
    }
  };

  const handleHapusDokumenPendukung = (id: string) => {
    onUpdateDokumenPendukung(dokumenPendukung.filter((d) => d.id !== id));
  };

  // Cek Ketentuan untuk menampilkan Peringatan Ramah (Bukan Larangan)
  const detailSekarang: DataKhususKegiatan = {
    jenisBukti,
    namaPenjualPenyedia,
    rincian: subtotalRincian > 0 ? {
      banyaknya: Number(rincianBanyaknya),
      satuan: rincianSatuan,
      hargaSatuan: Number(rincianHargaSatuan),
    } : undefined,
    perluSuratJustifikasi,
    alasanJustifikasi,
    dokumenPendukung,
    catatanOverBudget: catatanOverBudget.trim() || undefined,
    transportasi,
    rentalKendaraan,
    bbm,
    akomodasi,
    konsumsi,
    honorarium,
    perdiem: kategori === "Perdiem" ? perdiem : undefined,
    penerimaManfaat,
  };

  const dataTransaksiDummy: Partial<Transaksi> = {
    dana: "Dana Kegiatan",
    jumlah: Number(jumlah) || 0,
    kategori,
    kaitan,
    detailKegiatan: detailSekarang,
  };

  const daftarPeringatan = cekKetentuanTransaksi(dataTransaksiDummy, kegiatanTerpilih);
  const slotDokumen = useMemo(
    () => daftarSlotDokumenUntukTransaksi(kategori, detailSekarang, Number(jumlah) || 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      kategori,
      jumlah,
      jenisBukti,
      transportasi.moda,
      transportasi.namaSopir,
      akomodasi.lokasi,
      akomodasi.diRumahWarga,
      rentalKendaraan.jenisMerk,
      rentalKendaraan.jumlahHari,
      rentalKendaraan.perluKontrakSewa,
      konsumsi.kudapanPerjalanan,
      honorarium.hasNPWP,
    ]
  );
  const sewaLebih7Hari = adalahRentalLebih7Hari(kategori, detailSekarang);
  const jenisDiSlot = useMemo(() => new Set(slotDokumen.map((s) => s.jenis)), [slotDokumen]);
  const dokumenTambahanLuarSlot = useMemo(
    () => dokumenPendukung.filter((d) => !jenisDiSlot.has(d.jenis)),
    [dokumenPendukung, jenisDiSlot]
  );
  const wajibSlot = slotDokumen.filter((s) => s.wajib);
  const wajibTerpenuhi = wajibSlot.filter((s) => dokumenPendukung.some((d) => d.jenis === s.jenis)).length;

  const seksiDokumenPendukung = kategori !== "Perdiem" && (
    <div className="dkf-section dkf-dok-panel" data-testid="dokumen-pendukung-upload">
      <div className="dkf-section__head">
        <div>
          <span className="dkf-section__title"><Simbol e="🪪" /> Dokumen Pendukung Klaim SPJ</span>
          <p className="dkf-section__sub">
            KTP/STNK/SIM/NPWP dicetak bersebelahan space bukti bayar; tiket/boarding pass/dokumen lainnya disusun satu lembar bersama bukti bayar.
          </p>
        </div>
        {wajibSlot.length > 0 && (
          <span
            className={`dkf-pill ${wajibTerpenuhi === wajibSlot.length ? "dkf-pill--ok" : "dkf-pill--warn"}`}
          >
            {wajibTerpenuhi === wajibSlot.length
              ? <><Simbol e="✓" /> {wajibTerpenuhi}/{wajibSlot.length} lengkap</>
              : `${wajibTerpenuhi}/${wajibSlot.length} wajib`}
          </span>
        )}
      </div>

      <div className="dkf-dok-list">
        {slotDokumen.map((slot) => {
          const terunggah = dokumenPendukung.filter((d) => d.jenis === slot.jenis);
          const sedangMuat = memuatDokumenSlot === slot.jenis;
          return (
            <div
              key={slot.jenis}
              className={`dkf-dok-slot${terunggah.length > 0 ? " dkf-dok-slot--ada" : ""}`}
              data-testid={`slot-dokumen-${slot.jenis}`}
            >
              <div className="dkf-dok-slot__top">
                <div className="dkf-dok-slot__info">
                  <div className="dkf-dok-slot__title-row">
                    <span className="dkf-dok-slot__icon" aria-hidden="true"><Simbol e={slot.ikon} /></span>
                    <strong className="dkf-dok-slot__label">{slot.label}</strong>
                    {terunggah.length > 0 ? (
                      <span className="dkf-badge dkf-badge--ok"><Simbol e="✓" /> {terunggah.length}</span>
                    ) : slot.wajib ? (
                      <span className="dkf-badge dkf-badge--req">Wajib</span>
                    ) : (
                      <span className="dkf-badge dkf-badge--opt">Opsional</span>
                    )}
                  </div>
                  <span className="dkf-dok-slot__desc">{slot.keterangan}</span>
                </div>

                <div className="dkf-dok-slot__actions">
                  <label className="dkf-upload-btn" title={`Ambil foto ${slot.label} dari kamera`}>
                    <span><Simbol e="📷" /></span>
                    <span>Kamera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      style={{ display: "none" }}
                      disabled={sedangMuat}
                      onChange={(e) => void handleUnggahDokumenPendukung(e, slot.jenis, slot.label)}
                    />
                  </label>
                  <label className="dkf-upload-btn dkf-upload-btn--primary" title={`Unggah file ${slot.label}`}>
                    <span><Simbol ikon={Folder} /></span>
                    <span>{sedangMuat ? "Memproses…" : "Unggah"}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      multiple
                      style={{ display: "none" }}
                      disabled={sedangMuat}
                      onChange={(e) => void handleUnggahDokumenPendukung(e, slot.jenis, slot.label)}
                    />
                  </label>
                </div>
              </div>

              {terunggah.length > 0 && (
                <div className="dkf-dok-thumbs">
                  {terunggah.map((doc) => {
                    const isPdf = doc.tipe === "application/pdf" || doc.nama.toLowerCase().endsWith(".pdf");
                    return (
                      <div key={doc.id} className="dkf-dok-thumb">
                        {isPdf ? (
                          <div className="dkf-dok-thumb__pdf"><Simbol e="📄" /> PDF</div>
                        ) : (
                          <img src={doc.dataUrl || doc.driveLink} alt={doc.label} />
                        )}
                        <span className="dkf-dok-thumb__name" title={doc.nama}>{doc.nama}</span>
                        <button
                          type="button"
                          className="dkf-dok-thumb__del"
                          aria-label={`Hapus ${doc.label}`}
                          onClick={() => handleHapusDokumenPendukung(doc.id)}
                        >
                          <Simbol e="✕" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Dokumen pendukung lainnya yang diunggah secara manual di luar slot standar */}
        {dokumenTambahanLuarSlot.length > 0 && (
          <div className="dkf-dok-slot dkf-dok-slot--ada">
            <div className="dkf-dok-slot__title-row">
              <span><Simbol e="📎" /></span>
              <strong className="dkf-dok-slot__label">Dokumen Pendukung Tambahan</strong>
              <span className="dkf-badge dkf-badge--ok"><Simbol e="✓" /> {dokumenTambahanLuarSlot.length}</span>
            </div>
            <div className="dkf-dok-thumbs">
              {dokumenTambahanLuarSlot.map((doc) => {
                const isPdf = doc.tipe === "application/pdf" || doc.nama.toLowerCase().endsWith(".pdf");
                return (
                  <div key={doc.id} className="dkf-dok-thumb">
                    {isPdf ? (
                      <div className="dkf-dok-thumb__pdf"><Simbol e="📄" /> PDF</div>
                    ) : (
                      <img src={doc.dataUrl || doc.driveLink} alt={doc.label} />
                    )}
                    <span className="dkf-dok-thumb__name" title={`${doc.label} — ${doc.nama}`}>
                      {doc.label}
                    </span>
                    <button
                      type="button"
                      className="dkf-dok-thumb__del"
                      aria-label={`Hapus ${doc.label}`}
                      onClick={() => handleHapusDokumenPendukung(doc.id)}
                    >
                      <Simbol e="✕" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Unggah dokumen pendukung tambahan bebas */}
        <div className="dkf-dok-extra">
          <IsianSaran
            kolom="labelDokumen"
            className="dkf-dok-extra__input"
            placeholder="Label dokumen lain (mis. Surat Tugas, Kuitansi Tambahan, Resi)…"
            value={labelDokumenLainnya}
            onChange={(e) => setLabelDokumenLainnya(e.target.value)}
            maxLength={80}
          />
          <label className="dkf-upload-btn" title="Unggah dokumen pendukung lainnya">
            <span>+ Dokumen Lain</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              multiple
              style={{ display: "none" }}
              disabled={memuatDokumenSlot === "lainnya"}
              onChange={(e) =>
                void handleUnggahDokumenPendukung(
                  e,
                  "lainnya",
                  labelDokumenLainnya.trim() || "Dokumen Pendukung Lainnya"
                )
              }
            />
          </label>
        </div>
      </div>
    </div>
  );

  // Rincian banyaknya × satuan × harga. Di pengisian bertahap tampil setelah isian khusus kategori, dan tidak
  // untuk Perdiem dan Honorarium yang punya hitungannya sendiri.
  const seksiRincian = (
  <div
    className="kartu-rincian"
    style={{
      background: "var(--surface)",
      padding: "10px 12px",
      borderRadius: "10px",
      border: "1px solid var(--border)",
      marginBottom: "12px",
    }}
  >
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
      <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>
        Rincian Pembelian (Banyaknya × Satuan × Harga Satuan):
      </label>
      {subtotalRincian > 0 && (
        <span style={{ fontSize: "0.78rem", color: "var(--accent)", fontWeight: 700 }}>
          = {formatRupiah(subtotalRincian)}
        </span>
      )}
    </div>

    <div className="grid-rincian" style={{ display: "grid", gridTemplateColumns: "100px 1fr 140px", gap: "8px", alignItems: "center" }}>
      <div>
        <IsianDesimal
          min={0}
          placeholder="Jml (111)"
          value={rincianBanyaknya}
          onChange={onUpdateRincianBanyaknya}
          style={{ width: "100%", padding: "7px 8px", fontSize: "0.82rem" }}
        />
      </div>
      <div>
        <IsianSaran
          kolom="satuan"
          placeholder="Satuan (kg, hari, liter, porsi)"
          value={rincianSatuan}
          onChange={(e) => onUpdateRincianSatuan(e.target.value)}
          style={{ width: "100%", padding: "7px 8px", fontSize: "0.82rem" }}
        />
      </div>
      <div>
        <IsianDesimal
          uang
          min={0}
          placeholder="Harga (17.000)"
          value={rincianHargaSatuan}
          onChange={onUpdateRincianHargaSatuan}
          style={{ width: "100%", padding: "7px 8px", fontSize: "0.82rem" }}
        />
      </div>
    </div>

    {/* Quick Satuan Chips */}
    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "6px", alignItems: "center" }}>
      <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>Pilih satuan:</span>
      {["kg", "hari", "liter", "porsi", "orang", "unit", "lembar", "malam", "paket"].map((sat) => (
        <button
          key={sat}
          type="button"
          className="btn-small"
          style={{
            fontSize: "0.7rem",
            padding: "2px 7px",
            borderRadius: "10px",
            border: "1px solid var(--border)",
            background: rincianSatuan === sat ? "var(--accent)" : "transparent",
            color: rincianSatuan === sat ? "#fff" : "var(--text)",
            cursor: "pointer",
          }}
          onClick={() => onUpdateRincianSatuan(sat)}
        >
          {sat}
        </button>
      ))}
      {subtotalRincian > 0 && String(subtotalRincian) !== jumlah && (
        <button
          type="button"
          className="btn-small"
          style={{
            fontSize: "0.72rem",
            padding: "2px 8px",
            marginLeft: "auto",
            background: "#10b981",
            color: "#fff",
            fontWeight: 700,
            cursor: "pointer",
          }}
          onClick={handleTerapkanSubtotalRincian}
          title="Salin hasil perkalian ke kolom Jumlah Utama"
        >
          <Simbol e="✓" /> Pakai Rp{formatRupiah(subtotalRincian).replace("Rp", "")}
        </button>
      )}
    </div>
  </div>
  );
  const tampilRincianBertahap = bagian === "rincian" && kategori !== "Perdiem" && kategori !== "Honorarium & Ganti Hari";

  const infoKegiatan = kegiatanTerpilih && (
    <div
      style={{
        marginTop: "8px",
        padding: "8px 12px",
        borderRadius: "8px",
        background: "var(--bg)",
        border: "1px solid var(--border)",
        fontSize: "0.8rem",
      }}
    >
      <div>
        <span><Simbol ikon={MapPin} /> {kegiatanTerpilih.lokasi || "Lokasi Lapangan"}</span>
        <span style={{ margin: "0 6px" }}>•</span>
        <span><Simbol e="📅" /> {kegiatanTerpilih.tanggalMulai} s.d {kegiatanTerpilih.tanggalSelesai}</span>
      </div>
      <p className="catatan-spj-fisik" style={{ margin: "4px 0 0", fontSize: "0.72rem", color: "var(--muted)" }}>
        {CATATAN_SPJ_FISIK}
      </p>
    </div>
  );

  return (
    <div className={semua ? "dkf-shell" : "dkf-shell dkf-shell--bertahap"}>
      {semua && (
        <div className="dkf-shell__header">
          <div className="dkf-shell__title-wrap">
            <span className="dkf-shell__dot" aria-hidden="true" />
            <div>
              <strong className="dkf-shell__title">Detail SPJ Dana Kegiatan</strong>
              <span className="dkf-shell__meta">{labelKategori(kategori) || "Umum"}</span>
            </div>
          </div>
          <button
            type="button"
            className="dkf-ketentuan-btn"
            onClick={() => setBukaKetentuanModal(true)}
          >
            <Simbol e="📖" /> Ketentuan SPJ
          </button>
        </div>
      )}
      {(bagian === "rincian" || bagian === "bukti") && (
        <button type="button" className="btn-link bertahap-ketentuan" onClick={() => setBukaKetentuanModal(true)}>
          <Simbol e="📖" /> Baca ketentuan SPJ {labelKategori(kategori)}
        </button>
      )}

      {/* 1. Kaitan Kegiatan (Pilih dari daftar atau buat baru) */}
      {bagian === "kegiatan" && (
        <div className="bertahap-kegiatan">
          {daftarPilihan.length === 0 && (
            <p className="help">Belum ada kegiatan lapangan. Buat dulu kegiatannya, lalu pengeluaran dicatat di bawahnya.</p>
          )}
          {daftarPilihan.map((k) => (
            <button
              key={k.id}
              type="button"
              className="bertahap-kegiatan__item"
              aria-pressed={k.id === kegiatanId}
              onClick={() => {
                onUpdateKegiatanId(k.id);
                onUpdateKaitan(k.nama);
                onLanjut?.();
              }}
            >
              <strong><Simbol e="📌" /> {k.nama}</strong>
              <span>
                {k.lokasi || "Lokasi tidak dicatat"} · {formatRentangTanggal(k.tanggalMulai, k.tanggalSelesai)}
              </span>
            </button>
          ))}
          <button type="button" className="btn-secondary bertahap-kegiatan__baru" onClick={() => setModalKegiatanBaru(true)}>
            + Buat kegiatan baru
          </button>
          {infoKegiatan}
        </div>
      )}
      {semua && (
        <div className="field wide" style={{ marginBottom: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" }}>
            <label htmlFor="pilih-kegiatan-id" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
              Kaitan Kegiatan Lapangan:
            </label>
            <button
              type="button"
              className="btn-link"
              style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--accent)" }}
              onClick={() => setModalKegiatanBaru(true)}
            >
              + Buat Kegiatan Baru
            </button>
          </div>

          <PilihanNeo
            id="pilih-kegiatan-id"
            ariaLabel="Kaitan Kegiatan Lapangan"
            value={kegiatanId}
            placeholder="-- Pilih Kegiatan dari Daftar --"
            options={[
              { value: "", label: "-- Pilih Kegiatan dari Daftar --" },
              ...daftarPilihan.map((k) => ({
                value: k.id,
                label: `${k.nama} (${k.lokasi || "Lokasi tidak dicatat"} • ${k.tanggalMulai} s.d ${k.tanggalSelesai})`,
              })),
              { value: "__buat_baru__", label: "+ Tambah / Buat Kegiatan Baru..." },
            ]}
            onChange={(val) => {
              if (val === "__buat_baru__") {
                setModalKegiatanBaru(true);
              } else {
                onUpdateKegiatanId(val);
                const terpilih = daftarKegiatan.find((k) => k.id === val);
                if (terpilih) {
                  onUpdateKaitan(terpilih.nama);
                }
              }
            }}
          />

          {infoKegiatan}
        </div>
      )}

      {/* 2. Jenis Bukti & Nama Toko/Penyedia */}
      {bagian === "bukti" && (
        <div className="bertahap-bukti">
          <span className="bertahap-subjudul">Bukti apa yang Anda pegang?</span>
          <div className="bertahap-pilihan bertahap-pilihan--bukti">
            {DAFTAR_JENIS_BUKTI.map((jb) => (
              <button
                key={jb}
                type="button"
                aria-pressed={jenisBukti === jb}
                data-bukti={jb}
                onClick={() => onUpdateJenisBukti(jb as JenisBukti)}
              >
                <strong>{jb}</strong>
                <span>{KETERANGAN_BUKTI[jb]}</span>
                {saranJenisBukti(kategori, { transportasi }) === jb && <em>Disarankan</em>}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="nama-penjual" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              Nama penjual / penyedia / rekanan di bukti:
            </label>
            <IsianSaran
              kolom="penyedia"
              id="nama-penjual"
              placeholder="Contoh: Toko Berkah, RM Padang, Pak Joko"
              value={namaPenjualPenyedia}
              onChange={(e) => onUpdateNamaPenjualPenyedia(e.target.value)}
              style={{ width: "100%", padding: "8px", fontSize: "0.84rem" }}
            />
          </div>
          {kategori !== "Perdiem" && (
            <PilihKotakTempel nilai={kotakTempel} otomatis={ukuranKotakOtomatis} onUbah={onUpdateKotakTempel} />
          )}
        </div>
      )}
      {semua && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "12px" }}>
          <div className="field">
            <label htmlFor="jenis-bukti-select" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              Jenis Bukti Transaksi:
            </label>
            <PilihanNeo
              id="jenis-bukti-select"
              ariaLabel="Jenis Bukti Transaksi"
              value={jenisBukti}
              options={DAFTAR_JENIS_BUKTI.map((jb) => ({ value: jb, label: jb }))}
              onChange={(v) => onUpdateJenisBukti(v as JenisBukti)}
            />
          </div>

          <div className="field">
            <label htmlFor="nama-penjual" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              Nama Penjual / Penyedia / Rekanan:
            </label>
            <IsianSaran
              kolom="penyedia"
              id="nama-penjual"
              placeholder="Contoh: Toko Berkah, RM Padang, Pak Joko"
              value={namaPenjualPenyedia}
              onChange={(e) => onUpdateNamaPenjualPenyedia(e.target.value)}
              style={{ width: "100%", padding: "8px", fontSize: "0.84rem" }}
            />
          </div>
          {kategori !== "Perdiem" && (
            <div className="isi-penuh-kisi">
              <PilihKotakTempel nilai={kotakTempel} otomatis={ukuranKotakOtomatis} onUbah={onUpdateKotakTempel} />
            </div>
          )}
        </div>
      )}

      {/* 3. Rincian: Banyaknya × Satuan × Harga Satuan */}
      {semua && seksiRincian}

      {/* 4. Keterangan untuk Laporan (1–2 Kalimat Baku) + Catatan Over Budget (opsional) */}
      {tampil("keterangan") && (
        <div className="field wide dkf-field-group">
          <div className="dkf-label-row">
            <label htmlFor="ket-laporan">Keterangan untuk Laporan SPJ</label>
            <span className="dkf-hint">1–2 kalimat baku</span>
          </div>
          <IsianSaranArea
            kolom="keteranganLaporan"
            id="ket-laporan"
            rows={2}
            placeholder="Contoh: Perjalanan dari Kota A ke Kota B dengan speedboat reguler."
            value={keteranganLaporan}
            onChange={(e) => onUpdateKeteranganLaporan(e.target.value)}
          />
          <details className="dkf-disclosure" open={Boolean(catatanOverBudget.trim())}>
            <summary>Catatan Over Budget / Variansi Biaya (opsional)</summary>
            <div className="dkf-disclosure__body">
              <IsianSaran
                kolom="overBudget"
                id="catatan-over-budget"
                placeholder="Isi bila nominal melebihi pagu/anggaran kegiatan, mis. kenaikan tarif speedboat di musim hujan"
                value={catatanOverBudget}
                onChange={(e) => onUpdateCatatanOverBudget(e.target.value)}
                maxLength={250}
              />
            </div>
          </details>
        </div>
      )}

      {/* 5. Dokumen Pendukung Klaim SPJ (KTP, STNK, SIM, NPWP, E-Ticket, Boarding Pass, dll.) */}
      {tampil("bukti") && seksiDokumenPendukung}

      {/* 5b. Surat Justifikasi (Wajib bila jenis bukti = Bukti tidak lengkap) */}
      {tampil("bukti") && (
        <div
          style={{
            background: jenisBukti === "Bukti tidak lengkap" ? "rgba(239, 68, 68, 0.08)" : "var(--surface)",
            padding: "10px 12px",
            borderRadius: "10px",
            border: jenisBukti === "Bukti tidak lengkap" ? "1px solid var(--keluar)" : "1px solid var(--border)",
            marginBottom: "12px",
          }}
        >
          <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontWeight: 700, fontSize: "0.84rem" }}>
            <input
              type="checkbox"
              checked={perluSuratJustifikasi}
              onChange={(e) => onUpdatePerluSuratJustifikasi(e.target.checked)}
              style={{ width: "18px", height: "18px", accentColor: "var(--accent)" }}
            />
            <span>
              <Simbol e="📄" /> Perlu Surat Justifikasi{" "}
              {jenisBukti === "Bukti tidak lengkap" && (
                <span style={{ color: "var(--keluar)", fontSize: "0.76rem" }}>(Wajib untuk bukti tidak lengkap)</span>
              )}
            </span>
          </label>

          {perluSuratJustifikasi && (
            <div style={{ marginTop: "8px" }}>
              <label htmlFor="alasan-justifikasi" style={{ fontSize: "0.78rem", fontWeight: 600, display: "block", marginBottom: "3px" }}>
                Alasan Singkat Justifikasi:
              </label>
              <IsianSaran
                kolom="alasanJustifikasi"
                id="alasan-justifikasi"
                placeholder="Contoh: Pembelian di pedalaman tidak ada toko formal/nota resmi, kuitansi ditandatangani kepala desa."
                value={alasanJustifikasi}
                onChange={(e) => onUpdateAlasanJustifikasi(e.target.value)}
                style={{ width: "100%", padding: "7px 10px", fontSize: "0.82rem" }}
                required={jenisBukti === "Bukti tidak lengkap"}
              />
            </div>
          )}
        </div>
      )}

      {/* 6. Isian Khusus per Kelompok Kategori */}
      {bagian === "rincian" && kategori === "Transportasi" && (
        <div className="bertahap-transportasi">
          <span className="bertahap-subjudul">Naik apa?</span>
          <div className="bertahap-pilihan">
            {PILIHAN_MODA.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={!modaLainnya && transportasi.moda === m}
                onClick={() => {
                  setModaLainnya(false);
                  onUpdateTransportasi({ ...transportasi, moda: m });
                }}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={modaLainnya}
              onClick={() => {
                setModaLainnya(true);
                if (PILIHAN_MODA.includes(transportasi.moda || "")) onUpdateTransportasi({ ...transportasi, moda: "" });
              }}
            >
              Lainnya
            </button>
          </div>
          {modaLainnya && (
            <div className="field">
              <label htmlFor="moda-lain" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                Moda transportasi
              </label>
              <IsianSaran
                kolom="moda"
                id="moda-lain"
                placeholder="Contoh: Longboat, ketinting"
                value={transportasi.moda || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, moda: e.target.value })}
              />
            </div>
          )}
          {(transportasi.moda || modaLainnya) && (
            <div className="bertahap-dua-kolom">
              <div className="field">
                <label htmlFor="trans-dari">Dari (asal)</label>
                <IsianSaran
                  kolom="kota"
                  id="trans-dari"
                  placeholder="Kota asal"
                  value={transportasi.dari || ""}
                  onChange={(e) => onUpdateTransportasi({ ...transportasi, dari: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="trans-ke">Ke (tujuan)</label>
                <IsianSaran
                  kolom="kota"
                  id="trans-ke"
                  placeholder="Tarakan"
                  value={transportasi.ke || ""}
                  onChange={(e) => onUpdateTransportasi({ ...transportasi, ke: e.target.value })}
                />
              </div>
            </div>
          )}
          {modaPerluDataSopir(transportasi.moda) && (
            <div className="bertahap-sopir">
              <p className="help">Kendaraan sewaan: ketentuan SPJ mewajibkan data sopir dan nomor polisi.</p>
              <div className="field">
                <label htmlFor="trans-sopir">Nama sopir</label>
                <IsianSaran
                  kolom="orang"
                  id="trans-sopir"
                  placeholder="Nama pengemudi"
                  value={transportasi.namaSopir || ""}
                  onChange={(e) => onUpdateTransportasi({ ...transportasi, namaSopir: e.target.value })}
                />
              </div>
              <div className="bertahap-dua-kolom">
                <div className="field">
                  <label htmlFor="trans-telp">No. telp sopir</label>
                  <input
                    id="trans-telp"
                    type="tel"
                    placeholder="0812xxxx"
                    value={transportasi.noTelpSopir || ""}
                    onChange={(e) => onUpdateTransportasi({ ...transportasi, noTelpSopir: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="trans-nopol">No. polisi</label>
                  <IsianSaran
                    kolom="noPolisi"
                    id="trans-nopol"
                    placeholder="KU 1234 XX"
                    value={transportasi.noPolisi || ""}
                    onChange={(e) => onUpdateTransportasi({ ...transportasi, noPolisi: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {semua && kategori === "Transportasi" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol e="🚗" /> Detail Khusus Transportasi
          </strong>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 120px", gap: "8px", marginBottom: "8px" }}>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Dari (Asal)</label>
              <IsianSaran
                kolom="kota"
                placeholder="Kota asal"
                value={transportasi.dari || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, dari: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Ke (Tujuan)</label>
              <IsianSaran
                kolom="kota"
                placeholder="Tarakan"
                value={transportasi.ke || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, ke: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Moda</label>
              <IsianSaran
                kolom="moda"
                placeholder="Speedboat/Ojek"
                value={transportasi.moda || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, moda: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nama Sopir (Travel/Ojek)</label>
              <IsianSaran
                kolom="orang"
                placeholder="Nama Pengemudi"
                value={transportasi.namaSopir || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, namaSopir: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>No. Telp Sopir</label>
              <input
                type="tel"
                placeholder="0812xxxx"
                value={transportasi.noTelpSopir || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, noTelpSopir: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>No. Polisi / Plat</label>
              <IsianSaran
                kolom="noPolisi"
                placeholder="KU 1234 XX"
                value={transportasi.noPolisi || ""}
                onChange={(e) => onUpdateTransportasi({ ...transportasi, noPolisi: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>
        </div>
      )}

      {tampil("rincian") && kategori === "Rental Kendaraan" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol e="🚙" /> Detail Khusus Rental Kendaraan
          </strong>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", marginBottom: "8px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jenis &amp; Merk</label>
              <IsianSaran
                kolom="kendaraan"
                placeholder="Toyota Hilux 4x4"
                value={rentalKendaraan.jenisMerk || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, jenisMerk: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tahun Kendaraan</label>
              <input
                type="text"
                placeholder="2022"
                value={rentalKendaraan.tahun || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, tahun: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>No. Polisi / Plat</label>
              <IsianSaran
                kolom="noPolisi"
                placeholder="KU 8899 AB"
                value={rentalKendaraan.noPolisi || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, noPolisi: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nama Pemilik</label>
              <IsianSaran
                kolom="orang"
                placeholder="Nama Rental/Pemilik"
                value={rentalKendaraan.namaPemilik || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, namaPemilik: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          <div className="grid-sewa-rental kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "8px", marginBottom: "8px" }}>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tanggal Mulai Sewa</label>
              <input
                type="date"
                value={rentalKendaraan.tanggalMulai || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, tanggalMulai: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tanggal Selesai Sewa</label>
              <input
                type="date"
                value={rentalKendaraan.tanggalSelesai || ""}
                onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, tanggalSelesai: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jml Hari</label>
              <input
                type="number"
                readOnly
                value={rentalKendaraan.jumlahHari || 1}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem", background: "rgba(0,0,0,0.06)" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tarif / Hari (Rp)</label>
              <IsianDesimal
                uang
                min={0}
                placeholder="150.000"
                value={rentalKendaraan.tarifPerHari ? String(rentalKendaraan.tarifPerHari) : ""}
                onChange={(v) => onUpdateRentalKendaraan({ ...rentalKendaraan, tarifPerHari: Number(v) })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Gross-Up Pajak (%)</label>
              <IsianDesimal
                min={0}
                value={String(rentalKendaraan.persenGrossUpPajak ?? 2)}
                onChange={(v) => onUpdateRentalKendaraan({ ...rentalKendaraan, persenGrossUpPajak: Number(v) })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          {/* Kontrak Sewa Kendaraan (> 7 hari otomatis aktif, atau opsional centang manual) */}
          <div className={`dkf-kontrak-box${sewaLebih7Hari ? " dkf-kontrak-box--aktif" : ""}`}>
            <div className="dkf-kontrak-box__head">
              <label className="dkf-check-inline">
                <input
                  type="checkbox"
                  checked={sewaLebih7Hari}
                  disabled={(rentalKendaraan.jumlahHari ?? 0) > 7}
                  onChange={(e) =>
                    onUpdateRentalKendaraan({ ...rentalKendaraan, perluKontrakSewa: e.target.checked })
                  }
                />
                <span>
                  <Simbol e="📜" /> Surat Perjanjian Sewa Kendaraan (Kontrak)
                  {(rentalKendaraan.jumlahHari ?? 0) > 7 && (
                    <span className="dkf-badge dkf-badge--req" style={{ marginLeft: "6px" }}>
                      Wajib (&gt; 7 hari)
                    </span>
                  )}
                </span>
              </label>
            </div>
            {sewaLebih7Hari && (
              <>
                <p className="dkf-kontrak-box__note">
                  Durasi sewa {rentalKendaraan.jumlahHari || 1} hari — Surat Perjanjian Sewa Kendaraan Bermotor otomatis dibuatkan pada laporan kegiatan, dan Timesheet penggunaan kendaraan wajib dilengkapi.
                </p>
                <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "8px" }}>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Pekerjaan Pemilik (Pihak I)</label>
                    <IsianSaran
                      kolom="pekerjaan"
                      placeholder="Contoh: Wiraswasta / Petani"
                      value={rentalKendaraan.pekerjaanPemilik || ""}
                      onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, pekerjaanPemilik: e.target.value })}
                      style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Alamat KTP Pemilik (Pihak I)</label>
                    <IsianSaran
                      kolom="alamat"
                      placeholder="Alamat sesuai KTP pemilik"
                      value={rentalKendaraan.alamatKtpPemilik || ""}
                      onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, alamatKtpPemilik: e.target.value })}
                      style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
                    />
                  </div>
                  <div className="isi-penuh">
                    <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Alamat Penyewa / Basecamp (Pihak II)</label>
                    <IsianSaran
                      kolom="alamat"
                      placeholder={kegiatanTerpilih?.lokasi || "Alamat penyewa di lokasi kegiatan"}
                      value={rentalKendaraan.alamatPenyewa || ""}
                      onChange={(e) => onUpdateRentalKendaraan({ ...rentalKendaraan, alamatPenyewa: e.target.value })}
                      style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Timesheet Harian Toggle */}
          <div style={{ marginTop: "8px", paddingTop: "8px", borderTop: "1px dashed var(--border)" }}>
            <div className="kepala-timesheet-rental" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.8rem", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span><Simbol e="📅" /> Timesheet Penggunaan Kendaraan ({(rentalKendaraan.timesheet || []).length} rute)</span>
                {sewaLebih7Hari && (rentalKendaraan.timesheet || []).length === 0 && (
                  <span className="dkf-badge dkf-badge--req">Wajib diisi</span>
                )}
              </span>
              <button
                type="button"
                className="btn-small"
                onClick={() => setBukaTimesheet((prev) => !prev)}
                style={{ fontSize: "0.75rem", padding: "2px 8px" }}
              >
                {bukaTimesheet ? <>Tutup Timesheet <Simbol e="▲" /></> : <>Buka / Kelola Timesheet <Simbol e="▼" /></>}
              </button>
            </div>

            {bukaTimesheet && (
              <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                {(rentalKendaraan.timesheet || []).map((item, idx) => (
                  <div
                    key={item.id}
                    className="baris-timesheet"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "110px 1fr 1fr 70px 30px",
                      gap: "6px",
                      alignItems: "center",
                      background: "rgba(0,0,0,0.05)",
                      padding: "6px 8px",
                      borderRadius: "6px",
                    }}
                  >
                    <input
                      type="date"
                      value={item.tanggal}
                      onChange={(e) => {
                        const copy = [...(rentalKendaraan.timesheet || [])];
                        copy[idx].tanggal = e.target.value;
                        onUpdateRentalKendaraan({ ...rentalKendaraan, timesheet: copy });
                      }}
                      style={{ fontSize: "0.75rem", padding: "4px" }}
                    />
                    <IsianSaran
                      kolom="ruteRental"
                      placeholder="Basecamp / Rute"
                      value={item.lokasiBasecampRute}
                      onChange={(e) => {
                        const copy = [...(rentalKendaraan.timesheet || [])];
                        copy[idx].lokasiBasecampRute = e.target.value;
                        onUpdateRentalKendaraan({ ...rentalKendaraan, timesheet: copy });
                      }}
                      style={{ fontSize: "0.75rem", padding: "4px" }}
                    />
                    <IsianSaran
                      kolom="aktivitasRental"
                      placeholder="Cakupan Aktivitas"
                      value={item.cakupanAktivitas}
                      onChange={(e) => {
                        const copy = [...(rentalKendaraan.timesheet || [])];
                        copy[idx].cakupanAktivitas = e.target.value;
                        onUpdateRentalKendaraan({ ...rentalKendaraan, timesheet: copy });
                      }}
                      style={{ fontSize: "0.75rem", padding: "4px" }}
                    />
                    <IsianDesimal
                      placeholder="Km"
                      value={item.jarakKm ? String(item.jarakKm) : ""}
                      onChange={(v) => {
                        const copy = [...(rentalKendaraan.timesheet || [])];
                        copy[idx].jarakKm = Number(v);
                        onUpdateRentalKendaraan({ ...rentalKendaraan, timesheet: copy });
                      }}
                      style={{ fontSize: "0.75rem", padding: "4px" }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const copy = (rentalKendaraan.timesheet || []).filter((_, i) => i !== idx);
                        onUpdateRentalKendaraan({ ...rentalKendaraan, timesheet: copy });
                      }}
                      aria-label="Hapus rute"
                      style={{ background: "none", border: "none", color: "var(--keluar)", cursor: "pointer", fontSize: "0.9rem" }}
                    >
                      <Simbol e="✕" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const newItem: TimesheetRentalItem = {
                      id: buatId(),
                      tanggal: rentalKendaraan.tanggalMulai || hariIni(),
                      lokasiBasecampRute: "",
                      cakupanAktivitas: "",
                      jarakKm: 0,
                    };
                    onUpdateRentalKendaraan({
                      ...rentalKendaraan,
                      timesheet: [...(rentalKendaraan.timesheet || []), newItem],
                    });
                  }}
                  style={{ alignSelf: "flex-start", fontSize: "0.76rem", padding: "4px 10px", marginTop: "4px" }}
                >
                  + Tambah Baris Timesheet
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {tampil("rincian") && kategori === "BBM" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol e="⛽" /> Detail Khusus Pengisian BBM
          </strong>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "8px", marginBottom: "8px" }}>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>KM Saat Isi</label>
              <IsianDesimal
                placeholder="45210"
                value={bbm.kmSaatIsi ? String(bbm.kmSaatIsi) : ""}
                onChange={(v) => onUpdateBBM({ ...bbm, kmSaatIsi: Number(v) })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jarak Tempuh (KM)</label>
              <IsianDesimal
                placeholder="150"
                value={bbm.jarakTempuh ? String(bbm.jarakTempuh) : ""}
                onChange={(v) => onUpdateBBM({ ...bbm, jarakTempuh: Number(v) })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Dari - Ke (Rute)</label>
              <input
                type="text"
                placeholder="Kota A - Kota B"
                value={bbm.dari && bbm.ke ? `${bbm.dari} - ${bbm.ke}` : bbm.dari || ""}
                onChange={(e) => {
                  const parts = e.target.value.split("-");
                  onUpdateBBM({
                    ...bbm,
                    dari: parts[0]?.trim() || "",
                    ke: parts[1]?.trim() || "",
                  });
                }}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>No. Polisi Kendaraan</label>
              <IsianSaran
                kolom="noPolisi"
                placeholder="KU 1234 XX"
                value={bbm.noPolisi || ""}
                onChange={(e) => onUpdateBBM({ ...bbm, noPolisi: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>
        </div>
      )}

      {tampil("rincian") && kategori === "Akomodasi" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol ikon={Hotel} /> Detail Khusus Akomodasi &amp; Penginapan
          </strong>
          <label className="dkf-check-inline" style={{ marginBottom: "10px" }}>
            <input
              type="checkbox"
              checked={Boolean(akomodasi.diRumahWarga)}
              onChange={(e) => onUpdateAkomodasi({ ...akomodasi, diRumahWarga: e.target.checked })}
            />
            <span><Simbol ikon={House} /> Menginap di rumah warga (KTP pemilik rumah wajib &amp; dicetak bersebelahan kuitansi)</span>
          </label>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", marginBottom: "8px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nama Penginapan / Rumah Singgah</label>
              <IsianSaran
                kolom="lokasi"
                placeholder="Hotel Harmoni / Rumah Pak Kades"
                value={akomodasi.lokasi || ""}
                onChange={(e) => onUpdateAkomodasi({ ...akomodasi, lokasi: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tanggal Masuk</label>
              <input
                type="date"
                value={akomodasi.tanggalMasuk || ""}
                onChange={(e) => onUpdateAkomodasi({ ...akomodasi, tanggalMasuk: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tanggal Keluar</label>
              <input
                type="date"
                value={akomodasi.tanggalKeluar || ""}
                onChange={(e) => onUpdateAkomodasi({ ...akomodasi, tanggalKeluar: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jml Malam</label>
              <input
                type="number"
                readOnly
                value={akomodasi.jumlahMalam || 1}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem", background: "rgba(0,0,0,0.1)" }}
              />
            </div>
          </div>

          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nama Pemilik / Resepsionis</label>
              <IsianSaran
                kolom="orang"
                placeholder="Nama Pemilik"
                value={akomodasi.namaPemilik || ""}
                onChange={(e) => onUpdateAkomodasi({ ...akomodasi, namaPemilik: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>No. Telp Pemilik</label>
              <input
                type="tel"
                placeholder="0812xxxx"
                value={akomodasi.noTelp || ""}
                onChange={(e) => onUpdateAkomodasi({ ...akomodasi, noTelp: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>
        </div>
      )}

      {tampil("rincian") && kategori === "Konsumsi" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol ikon={Utensils} /> Detail Khusus Konsumsi Kegiatan
          </strong>
          <div className="konsumsi-jenis" role="group" aria-label="Jenis konsumsi">
            <button type="button" aria-pressed={!kudapan} onClick={() => onUpdateKonsumsi({ ...konsumsi, kudapanPerjalanan: false })}>
              Konsumsi kegiatan
            </button>
            <button type="button" aria-pressed={kudapan} data-testid="pilih-kudapan" onClick={() => onUpdateKonsumsi({ ...konsumsi, kudapanPerjalanan: true })}>
              Kudapan perjalanan
            </button>
          </div>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>{kudapan ? "Toko / Warung Pembelian" : "Penyedia / Rumah Makan"}</label>
              <IsianSaran
                kolom="penyedia"
                placeholder={kudapan ? "Alfamart, Toko Sinar" : "Catering Berkah / RM Selera"}
                value={konsumsi.penyedia || ""}
                onChange={(e) => onUpdateKonsumsi({ ...konsumsi, penyedia: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>{kudapan ? "No. Telp Toko / Warung" : "No. Telp Penyedia"}</label>
              <input
                type="tel"
                placeholder="0813xxxx"
                value={konsumsi.noTelp || ""}
                onChange={(e) => onUpdateKonsumsi({ ...konsumsi, noTelp: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>{kudapan ? "Rute / Lokasi Perjalanan" : "Lokasi Pertemuan/Makan"}</label>
              <IsianSaran
                kolom="lokasi"
                placeholder={kudapan ? "Pelabuhan - Desa Tujuan" : "Balai Desa / Kantor Desa"}
                value={konsumsi.lokasi || ""}
                onChange={(e) => onUpdateKonsumsi({ ...konsumsi, lokasi: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            {!kudapan && (
              <div className="isi-penuh">
                <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jumlah Peserta (Orang)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="15"
                  value={konsumsi.jumlahPeserta || ""}
                  onChange={(e) => onUpdateKonsumsi({ ...konsumsi, jumlahPeserta: Number(e.target.value) })}
                  style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
                />
              </div>
            )}
          </div>

          {kudapan && (
            <div className="kudapan-blok">
              <PenerimaManfaatField
                id="penerima-kudapan"
                judul="Penerima Manfaat (staf yang menikmati kudapan)"
                petunjuk="Ketik nama staf lalu Enter. Jumlah mengikuti plafon per orang."
                nilai={penerimaManfaat}
                onUbah={onUpdatePenerimaManfaat}
              />
              <div className="kudapan-plafon" data-testid="kudapan-plafon">
                <span>
                  Plafon: <strong>{formatRupiah(PLAFON_KUDAPAN_PER_ORANG)}</strong> per orang (⅓ uang harian Kalimantan Rp200.000)
                </span>
                {plafon > 0 && (
                  <span>
                    {penerimaManfaat.length} orang = <strong>{formatRupiah(plafon)}</strong>
                  </span>
                )}
                {plafon > 0 && jumlahSekarang !== plafon && (
                  <button type="button" className="btn-link" onClick={() => onUpdateJumlah(String(plafon))}>
                    Pakai plafon {formatRupiah(plafon)}
                  </button>
                )}
              </div>
              {(() => {
                const plafonHitung = plafon > 0 ? plafon : PLAFON_KUDAPAN_PER_ORANG;
                if (jumlahSekarang > plafonHitung) {
                  const selisih = jumlahSekarang - plafonHitung;
                  return (
                    <div
                      className="kudapan-peringatan"
                      role="status"
                      style={{
                        color: "var(--keluar, #dc2626)",
                        background: "rgba(220, 38, 38, 0.08)",
                        border: "1px solid rgba(220, 38, 38, 0.25)",
                        borderRadius: "8px",
                        padding: "8px 10px",
                        marginTop: "6px",
                      }}
                    >
                      <p style={{ margin: "0 0 3px", fontWeight: 700 }}>
                        <Simbol e="⚠" /> Nominal ({formatRupiah(jumlahSekarang)}) melebihi plafon ({formatRupiah(plafonHitung)}).
                      </p>
                      <p style={{ margin: 0, fontSize: "0.82rem" }}>
                        Yang dapat diklaim sesuai plafon (200.000/3 per orang): <strong>{formatRupiah(plafonHitung)}</strong>. Kelebihannya sebesar <strong>{formatRupiah(selisih)}</strong> tidak dapat diklaim.
                      </p>
                    </div>
                  );
                }
                if (plafonHitung > 0 && jumlahSekarang > 0 && jumlahSekarang < plafonHitung) {
                  return (
                    <p className="kudapan-info" role="status" style={{ marginTop: "4px" }}>
                      Jumlah lebih kecil dari plafon: dicatat sesuai struk riil ({formatRupiah(jumlahSekarang)}).
                    </p>
                  );
                }
                return null;
              })()}
            </div>
          )}
        </div>
      )}

      {tampil("rincian") && kategori === "Perdiem" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol e="📅" /> Uang Harian (hak harian di lapangan)
          </strong>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", marginBottom: "8px" }}>
            {!rentangAktif && (
              <div>
                <label htmlFor="perdiem-hari" style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jumlah Hari</label>
                <input
                  id="perdiem-hari"
                  type="number"
                  min="1"
                  inputMode="numeric"
                  placeholder="5"
                  value={perdiem.jumlahHari || ""}
                  onChange={(e) => ubahPerdiem({ jumlahHari: Number(e.target.value) })}
                  style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
                />
              </div>
            )}
            {/* Di HP tarif selebar kartu bila Jumlah Hari disembunyikan (isi sekaligus). */}
            <div className={rentangAktif ? "isi-penuh" : undefined}>
              <label htmlFor="perdiem-tarif" style={{ fontSize: "0.75rem", fontWeight: 600 }}>Tarif per Hari (Rp)</label>
              <IsianDesimal
                id="perdiem-tarif"
                uang
                min={0}
                placeholder="200.000"
                value={perdiem.tarifPerHari ? String(perdiem.tarifPerHari) : ""}
                onChange={(v) => ubahPerdiem({ tarifPerHari: Number(v) })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="perdiem-ket" style={{ fontSize: "0.75rem", fontWeight: 600 }}>Keterangan (wilayah / rentang tanggal)</label>
              <IsianSaran
                kolom="ketPerdiem"
                id="perdiem-ket"
                placeholder="Contoh: Kalimantan, 20-24 Sep 2026"
                value={perdiem.keterangan || ""}
                onChange={(e) => ubahPerdiem({ keterangan: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>
          {bolehIsiSekaligus && (
            <PerdiemSekaligus
              rentang={rentangPerdiem}
              onUpdateRentang={onUpdateRentangPerdiem}
              tarifPerHari={Number(perdiem.tarifPerHari) || 0}
              tanggalForm={tanggalForm}
              daftarTransaksi={daftarTransaksi}
              kegiatanId={kegiatanId}
              catatPribadi={catatPerdiemPribadi}
            />
          )}
          {!rentangAktif && Number(perdiem.jumlahHari) > 0 && Number(perdiem.tarifPerHari) > 0 && (
            <div style={{ fontSize: "0.82rem", marginBottom: "10px" }}>
              {perdiem.jumlahHari} hari × {formatRupiah(Number(perdiem.tarifPerHari))} ={" "}
              <strong>{formatRupiah(Number(perdiem.jumlahHari) * Number(perdiem.tarifPerHari))}</strong>{" "}
              <span style={{ color: "var(--muted)" }}>(mengisi kolom Jumlah)</span>
            </div>
          )}
          <label
            htmlFor="perdiem-pribadi"
            style={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}
          >
            <input
              id="perdiem-pribadi"
              type="checkbox"
              checked={catatPerdiemPribadi}
              onChange={(e) => onUpdateCatatPerdiemPribadi(e.target.checked)}
              style={kontrolPilihan}
            />
            <span>
              Catat juga sebagai pemasukan di Dana Pribadi
              <span style={{ display: "block", fontWeight: 400, fontSize: "0.75rem", color: "var(--muted)" }}>
                {sudahTerhubungPribadi
                  ? "Uang harian ini sudah terhubung dengan pemasukan pribadi. Mengubah atau menghapusnya ikut mengubah atau menghapus pemasukan itu."
                  : "Uang harian adalah hak harian Anda: keluar dari Dana Kegiatan dan masuk sebagai pendapatan pribadi dengan jumlah dan tanggal yang sama."}
              </span>
            </span>
          </label>
          <p style={{ margin: "8px 0 0", fontSize: "0.75rem", color: "var(--muted)" }}>
            Uang harian ikut dihitung sebagai pengeluaran yang diakui pada penyelesaian akhir dana kegiatan.
          </p>
        </div>
      )}

      {tampil("rincian") && kategori === "Honorarium & Ganti Hari" && (
        <div className="kartu-detail" style={{ background: "var(--surface)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "12px" }}>
          <strong style={{ fontSize: "0.85rem", color: "var(--accent)", display: "block", marginBottom: "8px" }}>
            <Simbol e="💼" /> Detail Khusus Honorarium &amp; Perhitungan Pajak
          </strong>
          <div className="kartu-detail__grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", marginBottom: "10px" }}>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nama Lengkap Penerima</label>
              <IsianSaran
                kolom="orang"
                placeholder="Nama Penerima"
                value={honorarium.namaPenerima || ""}
                onChange={(e) => onUpdateHonorarium({ ...honorarium, namaPenerima: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div className="isi-penuh">
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Nomor Urut Absen</label>
              <input
                type="text"
                placeholder="No. 01 / Absen 12"
                value={honorarium.nomorAbsen || ""}
                onChange={(e) => onUpdateHonorarium({ ...honorarium, nomorAbsen: e.target.value })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jumlah Orang</label>
              <IsianBulat
                min={1}
                value={honorarium.jumlahOrang || 1}
                onChange={(v) => onUpdateHonorarium({ ...honorarium, jumlahOrang: v })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 600 }}>Jumlah Hari</label>
              <IsianBulat
                min={1}
                value={honorarium.jumlahHari || 1}
                onChange={(v) => onUpdateHonorarium({ ...honorarium, jumlahHari: v })}
                style={{ width: "100%", padding: "6px 8px", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          <div className="baris-centang" style={{ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", marginBottom: "10px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", cursor: "pointer", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={Boolean(honorarium.isPNS)}
                onChange={(e) => onUpdateHonorarium({ ...honorarium, isPNS: e.target.checked })}
                style={{ accentColor: "var(--accent)" }}
              />
              <span>PNS / ASN</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", cursor: "pointer", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={Boolean(honorarium.hasNPWP)}
                onChange={(e) => onUpdateHonorarium({ ...honorarium, hasNPWP: e.target.checked })}
                style={{ accentColor: "var(--accent)" }}
              />
              <span>Memiliki NPWP</span>
            </label>
          </div>

          {/* Kotak Penghitungan Pajak Otomatis */}
          <div
            className="ringkasan-honor"
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              background: "rgba(0,0,0,0.06)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: "8px",
              fontSize: "0.82rem",
            }}
          >
            <div>
              <span style={{ color: "var(--muted)", display: "block" }}>Honor Bruto:</span>
              <strong>{formatRupiah(pajakHonor.bruto)}</strong>
            </div>
            <div>
              <span style={{ color: "var(--muted)", display: "block" }}>
                Potongan Pajak ({pajakHonor.tarifPersen}%):
              </span>
              <strong style={{ color: "var(--keluar)" }}>- {formatRupiah(pajakHonor.potongan)}</strong>
            </div>
            <div>
              <span style={{ color: "var(--muted)", display: "block" }}>Netto Diterima:</span>
              <strong style={{ color: "var(--masuk)" }}>{formatRupiah(pajakHonor.netto)}</strong>
            </div>
          </div>
        </div>
      )}

      {tampil("rincian") && bolehPenerima && (
        <div className="kartu-detail penerima-kartu">
          <PenerimaManfaatField
            id="penerima-manfaat"
            judul="Penerima Manfaat (opsional)"
            petunjuk="Isi bila staf lain ikut memakai fasilitas ini dan biayanya ditalangi satu orang (numpang klaim), mis. satu kamar atau satu sewa speedboat."
            nilai={penerimaManfaat}
            onUbah={onUpdatePenerimaManfaat}
          />
        </div>
      )}

      {tampilRincianBertahap && seksiRincian}

      {/* 7. Foto Pendukung Opsional (Barang, Kendaraan, Kegiatan) */}
      {tampil("foto") && (
        <div className="foto-pendukung" data-testid="foto-pendukung">
          <div className="foto-pendukung__kepala">
            <span className="foto-pendukung__judul"><Simbol e="📸" /> Foto Pendukung Opsional (Barang, Kendaraan, Kegiatan)</span>
            <span className="foto-pendukung__jumlah">{fotoPendukung.length} foto terlampir</span>
          </div>

          <div className="foto-pendukung__tombol">
            {(
              [
                ["barang", Package, "Barang"],
                ["kendaraan", Car, "Kendaraan"],
                ["kegiatan", Users, "Kegiatan"],
              ] as const
            ).map(([jenis, ikon, nama]) => (
              <label className="btn-secondary foto-pendukung__pilih" key={jenis} data-foto={jenis}>
                <span aria-hidden="true"><Simbol ikon={ikon} /></span>
                <span>+ Foto {nama}</span>
                <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => void handleTambahFotoPendukung(e, jenis)} />
              </label>
            ))}
          </div>

          {fotoPendukung.length > 0 && (
            <div className="foto-pendukung__daftar">
              {fotoPendukung.map((foto) => (
                <div
                  key={foto.id}
                  style={{
                    position: "relative",
                    width: "80px",
                    height: "80px",
                    borderRadius: "8px",
                    overflow: "hidden",
                    border: "1px solid var(--border)",
                    background: "#000",
                  }}
                >
                  {foto.dataUrl ? (
                    <img src={foto.dataUrl} alt={foto.nama} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", fontSize: "0.7rem", color: "#fff" }}>
                      <Simbol e="📷" /> Foto
                    </div>
                  )}
                  <span
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: "rgba(0,0,0,0.6)",
                      color: "#fff",
                      fontSize: "0.6rem",
                      padding: "1px 2px",
                      textAlign: "center",
                      textTransform: "capitalize",
                    }}
                  >
                    {foto.kategoriFoto || "foto"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleHapusFotoPendukung(foto.id)}
                    aria-label="Hapus foto"
                    style={{
                      position: "absolute",
                      top: "2px",
                      right: "2px",
                      background: "rgba(239,68,68,0.9)",
                      color: "#fff",
                      border: "none",
                      borderRadius: "50%",
                      width: "18px",
                      height: "18px",
                      fontSize: "0.65rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Simbol e="✕" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 8. Peringatan Ketentuan SPJ (Checklist Ramah & Minimalis) */}
      {semua && (
        daftarPeringatan.length > 0 ? (
          <details className="dkf-compliance dkf-compliance--warn" open={daftarPeringatan.length <= 3}>
            <summary className="dkf-compliance__head">
              <span><Simbol e="⚠" /> Catatan Kepatuhan SPJ ({daftarPeringatan.length} hal perlu dicek)</span>
            </summary>
            <ul className="dkf-compliance__list">
              {daftarPeringatan.map((p, idx) => (
                <li key={idx}>
                  <span>{p.pesan}</span>
                  {p.rekomendasi && <span className="dkf-compliance__rec"><Simbol ikon={CornerDownRight} /> {p.rekomendasi}</span>}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <div className="dkf-compliance dkf-compliance--ok">
            <Simbol e="✓" /> Kelengkapan SPJ untuk {labelKategori(kategori) || "transaksi ini"} sudah memenuhi ketentuan.
          </div>
        )
      )}

      {/* Modal Buat Kegiatan Baru */}
      {modalKegiatanBaru && (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={tutupModalKegiatan}
        >
          <div
            className="card"
            style={{
              maxWidth: "460px",
              width: "100%",
              background: "var(--surface)",
              border: "1.5px solid var(--accent)",
              borderRadius: "16px",
              padding: "20px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--accent)", display: "flex", alignItems: "center", gap: "6px" }}>
                <span><Simbol e="📌" /></span> Buat Data Kegiatan Baru
              </h3>
              <button
                type="button"
                onClick={tutupModalKegiatan}
                aria-label="Tutup"
                style={{ background: "none", border: "none", fontSize: "1.1rem", cursor: "pointer", color: "var(--muted)" }}
              >
                <Simbol e="✕" />
              </button>
            </div>

            <div
              role="group"
              aria-label="Kegiatan baru"
              onKeyDown={(e) => {
                // Enter di isian modal menyimpan kegiatan, bukan mengirim form transaksi di belakangnya.
                const tag = (e.target as HTMLElement).tagName;
                if (e.key === "Enter" && (tag === "INPUT" || tag === "TEXTAREA")) {
                  e.preventDefault();
                  handleSimpanKegiatanBaru();
                }
              }}
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <div className="input-field">
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Nama Kegiatan</label>
                <IsianSaranArea
                  kolom="namaKegiatan"
                  rows={2}
                  maxLength={500}
                  placeholder="Contoh: Survei Batas Hutan Desa Long Belaka"
                  value={namaBaru}
                  onChange={(e) => setNamaBaru(e.target.value.replace(/\s*\n+\s*/g, " "))}
                  style={{ width: "100%", boxSizing: "border-box", resize: "vertical", font: "inherit", lineHeight: 1.4 }}
                />
              </div>

              <div className="input-field">
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Lokasi Kegiatan</label>
                <IsianSaran
                  kolom="lokasiKegiatan"
                  placeholder="Contoh: Desa X, Kec. Y"
                  value={lokasiBaru}
                  onChange={(e) => setLokasiBaru(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div className="input-field">
                  <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Tanggal Mulai</label>
                  <IsianTanggal
                    value={tglMulaiBaru}
                    onChange={setTglMulaiBaru}
                  />
                </div>
                <div className="input-field">
                  <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Tanggal Selesai</label>
                  <IsianTanggal
                    value={tglSelesaiBaru}
                    onChange={setTglSelesaiBaru}
                  />
                </div>
              </div>

              <div className="input-field">
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Batch Kegiatan ({tahunMulaiBaru || "tahun"})</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  placeholder={`Saran: ${batchSaran}`}
                  value={batchManual ?? String(batchSaran)}
                  onChange={(e) => setBatchManual(e.target.value)}
                />
                {batchBaru > 0 && tglSelesaiBaru >= tglMulaiBaru && (
                  <span style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                    {fileBatchAda
                      ? `File timesheet uang harian sudah ada dan akan dipakai: ${fileBatchAda.nama}.`
                      : `File timesheet uang harian: ${namaFileTimesheet(batchBaru, tglMulaiBaru, tglSelesaiBaru)}. Bila belum ada di folder Keuangan, dibuat otomatis.`}
                  </span>
                )}
              </div>

              <p className="catatan-spj-fisik" style={{ margin: 0, fontSize: "0.74rem", color: "var(--muted)" }}>
                {CATATAN_SPJ_FISIK}
              </p>

              {galatKegiatanBaru && (
                <p role="alert" style={{ margin: 0, fontSize: "0.82rem", color: "var(--keluar)" }}>
                  {galatKegiatanBaru}
                </p>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={tutupModalKegiatan}
                >
                  Batal
                </button>
                <button type="button" className="btn-primary" onClick={handleSimpanKegiatanBaru}>
                  Simpan &amp; Pilih Kegiatan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Ketentuan SPJ */}
      {bukaKetentuanModal && (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setBukaKetentuanModal(false)}
        >
          <div
            className="card"
            style={{
              maxWidth: "560px",
              width: "100%",
              maxHeight: "85vh",
              overflowY: "auto",
              background: "var(--surface)",
              border: "1.5px solid var(--accent)",
              borderRadius: "16px",
              padding: "20px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--accent)" }}>
                <Simbol e="📖" /> Ketentuan Pertanggungjawaban SPJ ({labelKategori(kategori)})
              </h3>
              <button
                type="button"
                onClick={() => setBukaKetentuanModal(false)}
                aria-label="Tutup"
                style={{ background: "none", border: "none", fontSize: "1.1rem", cursor: "pointer", color: "var(--muted)" }}
              >
                <Simbol e="✕" />
              </button>
            </div>

            {/* Ketentuan Spesifik Kategori */}
            {KETENTUAN_DANA_KEGIATAN[kategori] && (
              <div style={{ marginBottom: "14px" }}>
                <h4 style={{ margin: "0 0 6px", fontSize: "0.9rem", color: "var(--text)" }}>
                  {KETENTUAN_DANA_KEGIATAN[kategori].judul}
                </h4>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: "4px" }}>
                  {KETENTUAN_DANA_KEGIATAN[kategori].butir.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Ketentuan Umum */}
            <div style={{ borderTop: "1px dashed var(--border)", paddingTop: "10px" }}>
              <h4 style={{ margin: "0 0 6px", fontSize: "0.9rem", color: "var(--text)" }}>
                {KETENTUAN_DANA_KEGIATAN.Umum.judul}
              </h4>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: "4px" }}>
                {KETENTUAN_DANA_KEGIATAN.Umum.butir.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>

            <div style={{ textAlign: "right", marginTop: "14px" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setBukaKetentuanModal(false)}
                style={{ padding: "6px 16px", fontSize: "0.82rem" }}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
