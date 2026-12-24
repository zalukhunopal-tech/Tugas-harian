/**
 * Menggabungkan hasil scan beberapa foto struk ke satu transaksi.
 *
 * Total formulir diubah sebesar selisih struk yang dihitung, bukan ditulis ulang, supaya angka yang sudah
 * dikoreksi pengguna tidak hilang saat foto ditambah, dihapus, atau batal dihitung.
 */

export interface StrukTerpindai {
  id: string;
  buktiId: string;
  /** Mesin OCR mengenali foto ini sebagai bukti transaksi. */
  terbaca: boolean;
  /** Nilai yang disumbangkan ke total (bisa hasil koreksi pengguna). */
  jumlah: number;
  /** Nilai asli dari OCR; 0 bila tidak terbaca. */
  jumlahOcr: number;
  /** Nama tempat dengan alamat atau kota, untuk Sumber / Tujuan. */
  tempat: string;
  /** Nama tempat saja, untuk Uraian dan Catatan. */
  toko: string;
  item: string[];
  /** Keterangan umum, dipakai bila nama itemnya tidak terbaca. */
  uraian: string;
  keterangan: string;
  rincian: RincianStruk;
  /** Hanya diisi bila tanggalnya benar-benar tertera di struk. */
  tanggal?: string;
  dihitung: boolean;
  /** Id struk lain yang jumlahnya sama, alasan struk ini tidak langsung dihitung. */
  miripDengan?: string;
}

export interface RincianStruk {
  banyaknya: string;
  satuan: string;
  hargaSatuan: string;
}

/** Isian formulir yang dipengaruhi struk. */
export interface IsianStruk {
  jumlah: string;
  tempat: string;
  uraian: string;
  catatan: string;
  keterangan: string;
  rincian: RincianStruk;
}

export interface HasilGabung {
  struk: StrukTerpindai[];
  isian: IsianStruk;
}

/** Sama dengan batas panjang kolom di formulir. */
const MAKS_TEMPAT = 500;
const MAKS_URAIAN = 150;
export const MAKS_CATATAN = 1000;
/** Lebih dari ini, Uraian memakai nama tempat dan itemnya pindah ke Catatan. */
const MAKS_ITEM_DI_URAIAN = 2;

export const RINCIAN_KOSONG: RincianStruk = { banyaknya: "", satuan: "", hargaSatuan: "" };

const kunciTeks = (teks: string) => teks.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function unik(daftar: string[]): string[] {
  const terlihat = new Set<string>();
  return daftar
    .map((teks) => teks.trim())
    .filter((teks) => {
      const kunci = kunciTeks(teks);
      if (!kunci || terlihat.has(kunci)) return false;
      terlihat.add(kunci);
      return true;
    });
}

/** Dua nama disambung "dan"; tiga nama atau lebih dipisah koma. Nama yang sama ditulis sekali. */
export function gabungNama(daftar: string[]): string {
  const nama = unik(daftar);
  return nama.length === 2 ? nama.join(" dan ") : nama.join(", ");
}

/** Uraian tanpa nama tempat di depannya, karena nama tempat punya kolom sendiri. */
export function uraianTanpaTempat(deskripsi: string, tempat?: string): string {
  const awalan = `${tempat || "Penyedia"} - `;
  return deskripsi.startsWith(awalan) ? deskripsi.slice(awalan.length).trim() || deskripsi : deskripsi;
}

const samaRincian = (a: RincianStruk, b: RincianStruk) =>
  a.banyaknya === b.banyaknya && a.satuan === b.satuan && a.hargaSatuan === b.hargaSatuan;

/** Potong di batas nama item, supaya tidak ada nama yang terpenggal. */
function batasi(teks: string, maks: number): string {
  if (teks.length <= maks) return teks;
  const potong = teks.slice(0, maks - 5);
  return `${potong.slice(0, Math.max(potong.lastIndexOf(", "), potong.lastIndexOf("; "), 1))}, dll.`;
}

function susunItem(dihitung: StrukTerpindai[]): { uraian: string; catatan: string } {
  const isi = (s: StrukTerpindai) => (s.item.length > 0 ? s.item : [s.uraian]);
  const semua = unik(dihitung.flatMap(isi));
  const toko = unik(dihitung.map((s) => s.toko));
  if (semua.length <= MAKS_ITEM_DI_URAIAN || toko.length === 0) {
    return { uraian: gabungNama(semua), catatan: "" };
  }
  const perToko = toko.map((nama) => ({
    nama,
    item: unik(dihitung.filter((s) => kunciTeks(s.toko) === kunciTeks(nama)).flatMap(isi)),
  }));
  const tanpaToko = unik(dihitung.filter((s) => !kunciTeks(s.toko)).flatMap(isi));
  if (tanpaToko.length > 0) perToko.push({ nama: "Lainnya", item: tanpaToko });
  const bagian = perToko.filter((t) => t.item.length > 0);
  const catatan =
    bagian.length === 1 ? bagian[0].item.join(", ") : bagian.map((t) => `${t.nama}: ${t.item.join(", ")}`).join("; ");
  return { uraian: gabungNama(toko), catatan };
}

function ringkas(struk: StrukTerpindai[]) {
  const dihitung = struk.filter((s) => s.dihitung);
  const { uraian, catatan } = susunItem(dihitung);
  return {
    jumlah: dihitung.reduce((total, s) => total + s.jumlah, 0),
    tempat: gabungNama(dihitung.map((s) => s.tempat)).slice(0, MAKS_TEMPAT),
    uraian: batasi(uraian, MAKS_URAIAN),
    catatan: batasi(catatan, MAKS_CATATAN),
    keterangan: unik(dihitung.map((s) => s.keterangan)).join(" "),
    // Banyaknya x harga satuan hanya berlaku untuk satu struk.
    rincian: dihitung.length === 1 ? dihitung[0].rincian : RINCIAN_KOSONG,
  };
}

/** Selama baru satu struk yang dihitung, koreksi pengguna di formulir adalah koreksi atas struk itu. */
function serapKoreksi(struk: StrukTerpindai[], isian: IsianStruk): StrukTerpindai[] {
  if (struk.filter((s) => s.dihitung).length !== 1) return struk;
  return struk.map((s) =>
    s.dihitung
      ? {
          ...s,
          jumlah: Number(isian.jumlah) || 0,
          tempat: isian.tempat,
          toko: isian.tempat === s.tempat ? s.toko : isian.tempat,
          keterangan: isian.keterangan,
          rincian: isian.rincian,
        }
      : s
  );
}

/** Ganti daftar item di Catatan tanpa menghapus catatan yang ditulis pengguna. */
function gantiCatatan(kini: string, dulu: string, nanti: string): string {
  if (dulu && kini.includes(dulu)) return kini.replace(dulu, () => nanti).replace(/^[\s;]+|[\s;]+$/g, "");
  // Daftar lama sudah diubah pengguna: jangan ditimpa atau ditulis dua kali.
  if (dulu && kini.trim()) return kini;
  return [kini.trim(), nanti].filter(Boolean).join("; ").slice(0, MAKS_CATATAN);
}

function terapkan(struk: StrukTerpindai[], isian: IsianStruk, ubah: (s: StrukTerpindai[]) => StrukTerpindai[]): HasilGabung {
  const lama = serapKoreksi(struk, isian);
  const baru = ubah(lama);
  const a = ringkas(lama);
  const b = ringkas(baru);
  const total = Math.max(0, (Number(isian.jumlah) || 0) + b.jumlah - a.jumlah);
  // Teks yang sudah diubah pengguna tidak ditimpa.
  const teks = (kini: string, dulu: string, nanti: string) => (!kini.trim() || kini === dulu ? nanti : kini);

  let tempat = teks(isian.tempat, a.tempat, b.tempat);
  if (tempat === isian.tempat && isian.tempat !== a.tempat) {
    const sudahAda = new Set(lama.filter((s) => s.dihitung).map((s) => kunciTeks(s.tempat)));
    const tambahan = unik(baru.filter((s) => s.dihitung).map((s) => s.tempat)).filter(
      (nama) => !sudahAda.has(kunciTeks(nama)) && !kunciTeks(isian.tempat).includes(kunciTeks(nama))
    );
    tempat = [isian.tempat, ...tambahan].join(", ").slice(0, MAKS_TEMPAT);
  }

  return {
    struk: baru,
    isian: {
      jumlah: total > 0 ? String(total) : "",
      tempat,
      uraian: teks(isian.uraian, a.uraian, b.uraian),
      catatan: gantiCatatan(isian.catatan, a.catatan, b.catatan),
      keterangan: teks(isian.keterangan, a.keterangan, b.keterangan),
      rincian:
        samaRincian(isian.rincian, a.rincian) || samaRincian(isian.rincian, RINCIAN_KOSONG) ? b.rincian : isian.rincian,
    },
  };
}

/** Struk yang sudah dihitung dengan jumlah sama dan tanggal yang tidak bertentangan: mungkin pembelian yang sama. */
function cariMirip(struk: StrukTerpindai[], baru: StrukTerpindai): StrukTerpindai | undefined {
  if (baru.jumlahOcr <= 0) return undefined;
  return struk.find(
    (s) =>
      s.dihitung &&
      (s.jumlahOcr === baru.jumlahOcr || s.jumlah === baru.jumlahOcr) &&
      (!s.tanggal || !baru.tanggal || s.tanggal === baru.tanggal)
  );
}

export function tambahStruk(
  struk: StrukTerpindai[],
  isian: IsianStruk,
  baru: Omit<StrukTerpindai, "jumlah" | "dihitung" | "miripDengan">
): HasilGabung {
  if (struk.length === 0) {
    // Foto pertama mengisi formulir; nama tempat yang sudah diketik pengguna dipertahankan.
    const tempat = isian.tempat.trim() ? isian.tempat : baru.tempat;
    const pertama: StrukTerpindai = {
      ...baru,
      tempat,
      toko: tempat === baru.tempat ? baru.toko : tempat,
      jumlah: baru.jumlahOcr,
      dihitung: true,
    };
    const ringkasan = ringkas([pertama]);
    const isianBaru: IsianStruk = {
      jumlah: baru.jumlahOcr > 0 ? String(baru.jumlahOcr) : isian.jumlah,
      tempat,
      uraian: ringkasan.uraian || isian.uraian,
      catatan: gantiCatatan(isian.catatan, "", ringkasan.catatan),
      keterangan: baru.keterangan || isian.keterangan,
      rincian: samaRincian(baru.rincian, RINCIAN_KOSONG) ? isian.rincian : baru.rincian,
    };
    return { struk: serapKoreksi([pertama], isianBaru), isian: isianBaru };
  }
  return terapkan(struk, isian, (lama) => {
    const mirip = cariMirip(lama, { ...baru, jumlah: baru.jumlahOcr, dihitung: false });
    return [
      ...lama,
      { ...baru, jumlah: baru.jumlahOcr, dihitung: baru.jumlahOcr > 0 && !mirip, miripDengan: mirip?.id },
    ];
  });
}

export function hapusStruk(struk: StrukTerpindai[], isian: IsianStruk, buktiId: string): HasilGabung {
  if (!struk.some((s) => s.buktiId === buktiId)) return { struk, isian };
  return terapkan(struk, isian, (lama) => {
    const dihapus = lama.find((s) => s.buktiId === buktiId)!;
    const sisa = lama.filter((s) => s !== dihapus);
    // Foto lain dari struk yang sama menggantikan foto yang dihapus, supaya belanjanya tetap terhitung sekali.
    const kembar = sisa.filter((s) => s.miripDengan === dihapus.id);
    const pengganti = dihapus.dihitung && !kembar.some((s) => s.dihitung) ? kembar[0] : undefined;
    if (!pengganti) return sisa;
    return sisa.map((s) => {
      if (s === pengganti) return { ...s, dihitung: true, miripDengan: undefined };
      return s.miripDengan === dihapus.id ? { ...s, miripDengan: pengganti.id } : s;
    });
  });
}

export function aturDihitung(struk: StrukTerpindai[], isian: IsianStruk, id: string, dihitung: boolean): HasilGabung {
  return terapkan(struk, isian, (lama) => lama.map((s) => (s.id === id ? { ...s, dihitung } : s)));
}
