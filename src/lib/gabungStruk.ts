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
  tempat: string;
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

function ringkas(struk: StrukTerpindai[]) {
  const dihitung = struk.filter((s) => s.dihitung);
  return {
    jumlah: dihitung.reduce((total, s) => total + s.jumlah, 0),
    tempat: gabungNama(dihitung.map((s) => s.tempat)).slice(0, MAKS_TEMPAT),
    uraian: gabungNama(dihitung.map((s) => s.uraian)).slice(0, MAKS_URAIAN),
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
          uraian: isian.uraian,
          keterangan: isian.keterangan,
          rincian: isian.rincian,
        }
      : s
  );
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
    const isianBaru: IsianStruk = {
      jumlah: baru.jumlahOcr > 0 ? String(baru.jumlahOcr) : isian.jumlah,
      tempat: isian.tempat.trim() ? isian.tempat : baru.tempat,
      uraian: baru.uraian || isian.uraian,
      keterangan: baru.keterangan || isian.keterangan,
      rincian: samaRincian(baru.rincian, RINCIAN_KOSONG) ? isian.rincian : baru.rincian,
    };
    const pertama: StrukTerpindai = { ...baru, jumlah: baru.jumlahOcr, dihitung: true };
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
