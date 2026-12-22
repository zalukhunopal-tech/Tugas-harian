import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  Header,
  Footer,
  PageNumber,
  ImageRun,
  convertMillimetersToTwip,
  HeightRule,
  VerticalAlign,
  ShadingType,
  PageOrientation,
} from "docx";
import { Transaksi, ProfilPelapor, DataKegiatan, DokumenPendukungItem } from "../types";
import { formatRupiahIdr, formatAngka } from "./constants";
import { RingkasanPenyelesaian } from "./penyelesaianDana";
import { DaftarPerdiemDokumen } from "./timesheet";
import { ambilByteBukti, buktiPdf, GambarDokumen, pasDalamKotak, siapkanGambarDokumen, SumberGambar } from "./gambarDokumen";
import { hitungUkuranCetakDokumenMm, SPEC_DOKUMEN_PENDUKUNG } from "./dokumenPendukung";
import {
  BarisKeterangan,
  BarisTabelLaporan,
  KALIMAT_PENUTUP_JUSTIFIKASI,
  PasanganBuktiLaporan,
  rincianPenyelesaian,
  rumusPenyelesaian,
  susunLaporanKegiatan,
  SusunanLaporan,
  susunNarasiSuratJustifikasi,
  warnaPenyelesaian,
} from "./susunanLaporan";

export interface MountStyleOptions {
  label?: boolean;
  border?: boolean;
  fill?: boolean;
}

export interface OpsiLaporanDocx {
  transaksi: Transaksi[];
  kegiatan: DataKegiatan;
  /** Semua kegiatan, untuk memastikan penerimaan dana yang sudah dikaitkan ke kegiatan lain tidak ikut terhitung. */
  daftarKegiatan?: DataKegiatan[];
  profilPelapor: ProfilPelapor;
  urutanTransaksiIds?: string[];
  sertakanDaftarPeriksa?: boolean;
  googleToken?: string;
  mountStyle?: MountStyleOptions;
  tampilkanTabelRingkasanKategori?: boolean;
}

/** Palet Pop-Art Neo-Brutalism untuk dokumen Word (.docx) agar serasi dengan pratinjau cetak/PDF. */
const NB_INK = "141414";
const NB_YELLOW = "FFD43B";
const NB_YELLOW_SOFT = "FFF3BF";
const NB_CREAM = "FAF5E8";
const NB_MUTED = "3F3F46";
const NB_BORDER_OUTER = { style: BorderStyle.SINGLE, size: 12, color: NB_INK };
const NB_BORDER_SHADOW = { style: BorderStyle.SINGLE, size: 20, color: NB_INK };
const NB_BORDER_INNER = { style: BorderStyle.SINGLE, size: 6, color: NB_INK };
const NB_BORDER_DASHED = { style: BorderStyle.DASHED, size: 10, color: NB_INK };
const NB_BORDER_NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

/** Foto bukti atau foto pendukung siap disisipkan (format dan ukuran asli dikenali), atau null bila tidak bisa dimuat. */
async function muatGambar(item: SumberGambar, token?: string): Promise<GambarDokumen | null> {
  const data = await ambilByteBukti(item, token);
  return data ? siapkanGambarDokumen(data) : null;
}

/** Paragraf berisi satu gambar yang muat di kotak maksLebar × maksTinggi piksel (96 dpi), rasio asli terjaga. */
function paragrafGambar(g: GambarDokumen, maksLebar: number, maksTinggi: number, rata: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER): Paragraph {
  const ukuran = pasDalamKotak(g.lebar, g.tinggi, maksLebar, maksTinggi);
  return new Paragraph({
    alignment: rata,
    children: [new ImageRun({ data: g.data, type: g.jenis, transformation: { width: ukuran.lebar, height: ukuran.tinggi } })],
  });
}

const teksKecilMiring = (teks: string) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 40, after: 60 },
    children: [new TextRun({ text: teks, italics: true, font: "Arial", size: 17, color: NB_MUTED })],
  });

/**
 * Foto bukti digital sebuah pengeluaran: satu foto di tengah (lebar maks. 12 cm), dua foto atau lebih ditata dua per baris
 * (mis. tiket pesawat atau speedboat tiap orang yang ikut klaim). Tiap foto diberi keterangan urutannya.
 */
function buatGridFoto(daftar: Array<{ gambar: GambarDokumen; keterangan: string }>, judul: string): (Paragraph | Table)[] {
  if (daftar.length === 0) return [];
  const kepala = new Paragraph({
    spacing: { before: 120, after: 60 },
    children: [new TextRun({ text: judul, bold: true, font: "Arial", size: 18, color: NB_INK })],
  });
  if (daftar.length === 1) return [kepala, paragrafGambar(daftar[0].gambar, 453, 340), teksKecilMiring(daftar[0].keterangan)];
  const baris: TableRow[] = [];
  for (let i = 0; i < daftar.length; i += 2) {
    const sel = (item?: { gambar: GambarDokumen; keterangan: string }) =>
      new TableCell({
        width: { size: 50, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.TOP,
        borders: item
          ? { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW }
          : { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE },
        margins: { top: 80, bottom: 40, left: 80, right: 80 },
        children: item ? [paragrafGambar(item.gambar, 290, 300), teksKecilMiring(item.keterangan)] : [new Paragraph({ children: [] })],
      });
    baris.push(new TableRow({ cantSplit: true, children: [sel(daftar[i]), sel(daftar[i + 1])] }));
  }
  return [kepala, new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: baris })];
}

/** Satu baris keterangan (segmen tebal/miring/berwarna) dari susunan laporan menjadi paragraf Word. */
function paragrafKeterangan(baris: BarisKeterangan, sebelum = 0): Paragraph {
  return new Paragraph({
    spacing: { before: sebelum, after: 30 },
    children: baris.map(
      (s) =>
        new TextRun({
          text: s.teks,
          bold: s.tebal,
          italics: s.miring,
          font: "Arial",
          size: s.kecil ? 19 : 20,
          color: s.warna === "merah" ? "B00020" : s.warna === "abu" ? NB_MUTED : NB_INK,
        })
    ),
  });
}

/**
 * Ringkasan penyelesaian dana sebagai kartu bertabel Neo-Brutalism: pita judul hitam-kuning, rincian dana awal, realisasi,
 * dan uang harian, baris total berlatar kuning lembut, lalu pita status berwarna dengan nominal besar dan rumusnya.
 */
function buatRingkasanPenyelesaian(p: RingkasanPenyelesaian): Table {
  const w = warnaPenyelesaian(p.status);
  const garisTebal = { style: BorderStyle.SINGLE, size: 16, color: NB_INK };
  const sel = (
    anak: Paragraph[],
    lebar: number,
    opsi: { isi?: string; span?: number; atas?: typeof NB_BORDER_INNER; bawah?: typeof NB_BORDER_INNER; kiri?: typeof NB_BORDER_INNER; kanan?: typeof NB_BORDER_INNER } = {}
  ) =>
    new TableCell({
      width: { size: lebar, type: WidthType.PERCENTAGE },
      columnSpan: opsi.span,
      verticalAlign: VerticalAlign.CENTER,
      shading: opsi.isi ? { type: ShadingType.CLEAR, fill: opsi.isi } : undefined,
      margins: { top: 90, bottom: 90, left: 160, right: 160 },
      borders: {
        top: opsi.atas ?? NB_BORDER_INNER,
        bottom: opsi.bawah ?? NB_BORDER_INNER,
        left: opsi.kiri ?? NB_BORDER_OUTER,
        right: opsi.kanan ?? NB_BORDER_SHADOW,
      },
      children: anak,
    });
  const teks = (isi: string, o: { tebal?: boolean; ukuran?: number; warna?: string; rata?: (typeof AlignmentType)[keyof typeof AlignmentType]; spasi?: number } = {}) =>
    new Paragraph({
      alignment: o.rata,
      children: [new TextRun({ text: isi, bold: o.tebal, font: "Arial", size: o.ukuran ?? 20, color: o.warna ?? NB_INK, characterSpacing: o.spasi })],
    });
  const rincian = rincianPenyelesaian(p);
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          sel([teks("RINGKASAN PENYELESAIAN DANA KEGIATAN", { tebal: true, warna: NB_YELLOW, ukuran: 21, spasi: 20 })], 100, {
            isi: NB_INK,
            span: 2,
            atas: NB_BORDER_OUTER,
            kiri: NB_BORDER_OUTER,
            kanan: NB_BORDER_SHADOW,
          }),
        ],
      }),
      ...rincian.map(
        ([label, nilai], i) =>
          new TableRow({
            cantSplit: true,
            children: [
              sel([teks(label, { tebal: true, warna: NB_INK })], 65, { isi: i % 2 ? NB_CREAM : "FFFFFF", kiri: NB_BORDER_OUTER, kanan: NB_BORDER_INNER }),
              sel([teks(formatRupiahIdr(nilai), { tebal: true, rata: AlignmentType.RIGHT, warna: NB_INK })], 35, {
                isi: i % 2 ? NB_CREAM : "FFFFFF",
                kiri: NB_BORDER_INNER,
                kanan: NB_BORDER_SHADOW,
              }),
            ],
          })
      ),
      new TableRow({
        cantSplit: true,
        children: [
          sel([teks("Total pengeluaran yang diakui", { tebal: true, ukuran: 21 })], 65, {
            isi: NB_YELLOW_SOFT,
            atas: garisTebal,
            kiri: NB_BORDER_OUTER,
            kanan: NB_BORDER_INNER,
          }),
          sel([teks(formatRupiahIdr(p.totalDiakui), { tebal: true, ukuran: 21, rata: AlignmentType.RIGHT })], 35, {
            isi: NB_YELLOW_SOFT,
            atas: garisTebal,
            kiri: NB_BORDER_INNER,
            kanan: NB_BORDER_SHADOW,
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          sel(
            [
              teks(p.labelStatus.toUpperCase(), { tebal: true, warna: w.teks, ukuran: 19, spasi: 10 }),
              teks(formatRupiahIdr(p.jumlahStatus), { tebal: true, warna: w.teks, ukuran: 34 }),
              teks(rumusPenyelesaian(p), { tebal: true, warna: NB_INK, ukuran: 17 }),
            ],
            100,
            {
              isi: w.latar,
              span: 2,
              atas: garisTebal,
              bawah: NB_BORDER_SHADOW,
              kiri: { style: BorderStyle.SINGLE, size: 40, color: w.garis },
              kanan: NB_BORDER_SHADOW,
            }
          ),
        ],
      }),
    ],
    borders: { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE, insideHorizontal: NB_BORDER_NONE, insideVertical: NB_BORDER_NONE },
  });
}

/**
 * Membuat tabel kotak tempel bukti fisik (nota, struk, kuitansi, dll.) dengan garis putus-putus tegas Neo-Brutalism.
 */
function buatKotakTempel(
  teksUtama: string,
  subTeks: string,
  tinggiMm: number = 65,
  mountStyle?: MountStyleOptions,
  opsiTambahan?: { catatan?: string; lebarMm?: number; lebarAreaMm?: number; dimensiLabel?: string }
): Table {
  const tinggiTwip = convertMillimetersToTwip(tinggiMm);
  const borders = mountStyle?.border
    ? {
        top: NB_BORDER_DASHED,
        bottom: NB_BORDER_DASHED,
        left: NB_BORDER_DASHED,
        right: NB_BORDER_DASHED,
      }
    : {
        top: NB_BORDER_NONE,
        bottom: NB_BORDER_NONE,
        left: NB_BORDER_NONE,
        right: NB_BORDER_NONE,
      };

  const judulLengkap = opsiTambahan?.dimensiLabel ? `${teksUtama} | ${opsiTambahan.dimensiLabel}` : teksUtama;
  const children: Paragraph[] = mountStyle?.label
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 40 },
          children: [
            new TextRun({
              text: judulLengkap,
              bold: true,
              font: "Arial",
              size: 20, // 10pt
              color: NB_INK,
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: opsiTambahan?.catatan ? 40 : 80 },
          children: [
            new TextRun({
              text: subTeks,
              font: "Arial",
              size: 18, // 9pt
              color: NB_MUTED,
            }),
          ],
        }),
        ...(opsiTambahan?.catatan
          ? [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: `(${opsiTambahan.catatan})`,
                    italics: true,
                    font: "Arial",
                    size: 16, // 8pt
                    color: NB_MUTED,
                  }),
                ],
              }),
            ]
          : []),
      ]
    : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })];

  const areaMm = opsiTambahan?.lebarAreaMm ?? 170;
  const lebarPersen =
    opsiTambahan?.lebarMm && opsiTambahan.lebarMm < areaMm
      ? Math.min(100, Math.max(45, Math.round((opsiTambahan.lebarMm / areaMm) * 100)))
      : 100;

  return new Table({
    width: { size: lebarPersen, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            verticalAlign: VerticalAlign.CENTER,
            borders,
            shading: mountStyle?.fill ? { type: ShadingType.CLEAR, fill: NB_CREAM } : undefined,
            children,
          }),
        ],
      }),
    ],
  });
}

/**
 * Dua ruang tempel bukti fisik berukuran sempit (mis. dua struk thermal) disusun berdampingan dalam satu baris tabel.
 */
function buatKotakTempelDuaKolom(
  p1: PasanganBuktiLaporan,
  p2: PasanganBuktiLaporan | undefined,
  mountStyle?: MountStyleOptions
): Table {
  const tinggiTwip = convertMillimetersToTwip(Math.max(p1.kotak.tinggiMm, p2?.kotak.tinggiMm ?? 0));
  const bordersKotak = mountStyle?.border
    ? { top: NB_BORDER_DASHED, bottom: NB_BORDER_DASHED, left: NB_BORDER_DASHED, right: NB_BORDER_DASHED }
    : { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE };
  const bordersKosong = { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE };

  const buatSel = (p?: PasanganBuktiLaporan) => {
    if (!p) {
      return new TableCell({
        width: { size: 48, type: WidthType.PERCENTAGE },
        borders: bordersKosong,
        children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
      });
    }
    const judulLengkap = p.kotak.dimensiLabel ? `${p.kotak.judul} | ${p.kotak.dimensiLabel}` : p.kotak.judul;
    const isi: Paragraph[] = mountStyle?.label
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 60, after: 30 },
            children: [new TextRun({ text: judulLengkap, bold: true, font: "Arial", size: 18, color: NB_INK })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: p.kotak.catatan ? 30 : 60 },
            children: [new TextRun({ text: p.kotak.keterangan, font: "Arial", size: 16, color: NB_MUTED })],
          }),
          ...(p.kotak.catatan
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 60 },
                  children: [new TextRun({ text: `(${p.kotak.catatan})`, italics: true, font: "Arial", size: 15, color: NB_MUTED })],
                }),
              ]
            : []),
        ]
      : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })];

    return new TableCell({
      width: { size: 48, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      borders: bordersKotak,
      shading: mountStyle?.fill ? { type: ShadingType.CLEAR, fill: NB_CREAM } : undefined,
      children: isi,
    });
  };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [
          buatSel(p1),
          new TableCell({
            width: { size: 4, type: WidthType.PERCENTAGE },
            borders: bordersKosong,
            children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
          }),
          buatSel(p2),
        ],
      }),
    ],
  });
}

/**
 * Ruang tempel bukti fisik (kiri) bersebelahan dengan dokumen pendukung berukuran kartu/ringkas
 * seperti KTP, STNK, SIM, NPWP (kanan) dalam satu lembar kertas.
 */
function buatTabelBuktiDanDokumenSamping(
  pasangan: PasanganBuktiLaporan[],
  dokumenSamping: Array<{ doc: DokumenPendukungItem; gambar: GambarDokumen | null }>,
  lebarAreaMm: number,
  lebarSampingMm: number,
  mountStyle?: MountStyleOptions
): Table {
  const bordersKotak = mountStyle?.border
    ? { top: NB_BORDER_DASHED, bottom: NB_BORDER_DASHED, left: NB_BORDER_DASHED, right: NB_BORDER_DASHED }
    : { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE };
  const bordersKosong = { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE };
  const bordersDok = { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW };

  const persenSamping = Math.min(52, Math.max(38, Math.round((lebarSampingMm / lebarAreaMm) * 100)));
  const persenSpacer = 3;
  const persenKiri = 100 - persenSamping - persenSpacer;

  // Isi kolom kiri (kotak tempel bukti fisik)
  const pUtama = pasangan[0];
  let anakKiri: (Paragraph | Table)[];
  if (pasangan.length === 1 && pUtama) {
    const judulLengkap = pUtama.kotak.dimensiLabel ? `${pUtama.kotak.judul} | ${pUtama.kotak.dimensiLabel}` : pUtama.kotak.judul;
    anakKiri = mountStyle?.label
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 40 },
            children: [new TextRun({ text: judulLengkap, bold: true, font: "Arial", size: 19, color: NB_INK })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: pUtama.kotak.catatan ? 40 : 80 },
            children: [new TextRun({ text: pUtama.kotak.keterangan, font: "Arial", size: 17, color: NB_MUTED })],
          }),
          ...(pUtama.kotak.catatan
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 80 },
                  children: [new TextRun({ text: `(${pUtama.kotak.catatan})`, italics: true, font: "Arial", size: 15, color: NB_MUTED })],
                }),
              ]
            : []),
        ]
      : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })];
  } else {
    anakKiri = [];
    for (const [idx, p] of pasangan.entries()) {
      if (idx > 0) anakKiri.push(new Paragraph({ spacing: { before: 60, after: 0 }, children: [] }));
      anakKiri.push(
        buatKotakTempel(p.kotak.judul, p.kotak.keterangan, p.kotak.tinggiMm, mountStyle, {
          catatan: p.kotak.catatan,
          dimensiLabel: p.kotak.dimensiLabel,
        })
      );
    }
  }

  // Isi kolom kanan (dokumen pendukung kartu seperti KTP, STNK, SIM, NPWP)
  const anakKanan: (Paragraph | Table)[] = [];
  let perkiraanTinggiKananMm = 0;
  for (const [idx, item] of dokumenSamping.entries()) {
    const spec = SPEC_DOKUMEN_PENDUKUNG[item.doc.jenis] ?? SPEC_DOKUMEN_PENDUKUNG.lainnya;
    const label = item.doc.label || spec.labelBaku;
    const uk = hitungUkuranCetakDokumenMm(item.doc, { lebarMaksMm: lebarSampingMm, tinggiMaksMm: 92 });
    perkiraanTinggiKananMm += uk.tinggiMm + 10;
    if (idx > 0) {
      anakKanan.push(new Paragraph({ spacing: { before: 80, after: 0 }, children: [] }));
    }
    if (item.gambar) {
      const maksLebarPx = Math.max(120, Math.round(uk.lebarMm * 3.78));
      const maksTinggiPx = Math.max(90, Math.round(uk.tinggiMm * 3.78));
      anakKanan.push(paragrafGambar(item.gambar, maksLebarPx, maksTinggiPx));
      anakKanan.push(teksKecilMiring(label));
    } else {
      anakKanan.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 60, after: 40 },
          children: [new TextRun({ text: label, bold: true, font: "Arial", size: 17, color: NB_INK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: `Lampiran: ${item.doc.driveLink || item.doc.nama}`,
              italics: true,
              font: "Arial",
              size: 16,
              color: NB_MUTED,
            }),
          ],
        })
      );
    }
  }

  const tinggiKiriMm = pasangan.reduce((s, p) => s + p.kotak.tinggiMm, 0);
  const tinggiTwip = convertMillimetersToTwip(Math.max(tinggiKiriMm, perkiraanTinggiKananMm, 58));

  const selKiri = new TableCell({
    width: { size: persenKiri, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: pasangan.length === 1 ? bordersKotak : bordersKosong,
    shading: pasangan.length === 1 && mountStyle?.fill ? { type: ShadingType.CLEAR, fill: NB_CREAM } : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: anakKiri,
  });

  const selSpacer = new TableCell({
    width: { size: persenSpacer, type: WidthType.PERCENTAGE },
    borders: bordersKosong,
    children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
  });

  const selKanan = new TableCell({
    width: { size: persenSamping, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: bordersDok,
    shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: anakKanan,
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE, insideHorizontal: NB_BORDER_NONE, insideVertical: NB_BORDER_NONE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [selKiri, selSpacer, selKanan],
      }),
    ],
  });
}

/**
 * Dokumen pendukung lebar (E-Ticket, Boarding Pass, Kontrak, Absensi, Notulensi, 3 Penawaran, dll.)
 * yang disisipkan satu lembar bersama bukti bayar.
 */
function buatBagianDokumenBawah(
  dokumenBawah: Array<{ doc: DokumenPendukungItem; gambar: GambarDokumen | null }>,
  lanskapAkomodasi: boolean
): (Paragraph | Table)[] {
  if (dokumenBawah.length === 0) return [];
  const hasil: (Paragraph | Table)[] = [];
  const bordersKartu = { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW };
  const tinggiMaksMm = dokumenBawah.length >= 2 ? (lanskapAkomodasi ? 66 : 64) : lanskapAkomodasi ? 82 : 95;
  const lebarMaksMm = lanskapAkomodasi ? (dokumenBawah.length >= 2 ? 124 : 255) : 168;

  const buatIsiDok = (item: { doc: DokumenPendukungItem; gambar: GambarDokumen | null }, lMm: number): Paragraph[] => {
    const spec = SPEC_DOKUMEN_PENDUKUNG[item.doc.jenis] ?? SPEC_DOKUMEN_PENDUKUNG.lainnya;
    const label = item.doc.label || spec.labelBaku;
    const uk = hitungUkuranCetakDokumenMm(item.doc, { lebarMaksMm: lMm, tinggiMaksMm });
    if (item.gambar) {
      const wPx = Math.max(160, Math.round(uk.lebarMm * 3.78));
      const hPx = Math.max(90, Math.round(uk.tinggiMm * 3.78));
      return [paragrafGambar(item.gambar, wPx, hPx), teksKecilMiring(label)];
    }
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 20 },
        children: [new TextRun({ text: label, bold: true, font: "Arial", size: 18, color: NB_INK })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [new TextRun({ text: `Berkas PDF / Lampiran: ${item.doc.driveLink || item.doc.nama}`, italics: true, font: "Arial", size: 17, color: NB_MUTED })],
      }),
    ];
  };

  if (lanskapAkomodasi && dokumenBawah.length >= 2) {
    const baris: TableRow[] = [];
    for (let i = 0; i < dokumenBawah.length; i += 2) {
      const d1 = dokumenBawah[i];
      const d2 = dokumenBawah[i + 1];
      baris.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 49, type: WidthType.PERCENTAGE },
              borders: bordersKartu,
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 60, bottom: 40, left: 60, right: 60 },
              children: buatIsiDok(d1, lebarMaksMm),
            }),
            new TableCell({
              width: { size: 2, type: WidthType.PERCENTAGE },
              borders: { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE },
              children: [new Paragraph({ children: [] })],
            }),
            new TableCell({
              width: { size: 49, type: WidthType.PERCENTAGE },
              borders: d2 ? bordersKartu : { top: NB_BORDER_NONE, bottom: NB_BORDER_NONE, left: NB_BORDER_NONE, right: NB_BORDER_NONE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 60, bottom: 40, left: 60, right: 60 },
              children: d2 ? buatIsiDok(d2, lebarMaksMm) : [new Paragraph({ children: [] })],
            }),
          ],
        })
      );
    }
    hasil.push(
      new Paragraph({ spacing: { before: 80, after: 0 }, children: [] }),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: baris })
    );
  } else {
    for (const item of dokumenBawah) {
      hasil.push(
        new Paragraph({ spacing: { before: 80, after: 0 }, children: [] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: bordersKartu,
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 60, bottom: 40, left: 80, right: 80 },
                  children: buatIsiDok(item, lebarMaksMm),
                }),
              ],
            }),
          ],
        })
      );
    }
  }
  return hasil;
}

/**
 * Membuat kotak khusus untuk struk thermal:
 * Kiri: Kotak tempel struk asli 8x12 cm
 * Kanan: Foto struk sebagai arsip fotokopi
 */
function buatKotakStrukThermal(
  teksUtama: string,
  subTeks: string,
  foto?: GambarDokumen | null,
  judulFoto = "FOTOKOPI / ARSIP STRUK"
): Table {
  const tinggiTwip = convertMillimetersToTwip(120);
  const dashedBorder = {
    style: BorderStyle.DASHED,
    size: 6,
    color: "888888",
  };
  const solidBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: "CCCCCC",
  };

  const selKiri = new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: {
      top: dashedBorder,
      bottom: dashedBorder,
      left: dashedBorder,
      right: dashedBorder,
    },
    shading: { type: ShadingType.CLEAR, fill: "FAFAFA" },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 100, after: 60 },
        children: [
          new TextRun({
            text: teksUtama,
            bold: true,
            font: "Arial",
            size: 20,
            color: "777777",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 },
        children: [
          new TextRun({
            text: subTeks,
            font: "Arial",
            size: 18,
            color: "999999",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: "(Struk Thermal Mudah Pudar)",
            italics: true,
            font: "Arial",
            size: 16,
            color: "AAAAAA",
          }),
        ],
      }),
    ],
  });

  const selKananChildren: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 60 },
      children: [
        new TextRun({
          text: judulFoto,
          bold: true,
          font: "Arial",
          size: 18,
          color: "666666",
        }),
      ],
    }),
  ];

  if (foto) {
    try {
      selKananChildren.push(paragrafGambar(foto, 290, 380));
    } catch {
      selKananChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "[Lampiran foto struk terlampir pada file arsip]",
              italics: true,
              font: "Arial",
              size: 18,
              color: "888888",
            }),
          ],
        })
      );
    }
  } else {
    selKananChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 200 },
        children: [
          new TextRun({
            text: "Belum ada foto bukti digital. Tempel fotokopi bukti di sini (wajib untuk struk thermal yang cepat pudar).",
            italics: true,
            font: "Arial",
            size: 18,
            color: "888888",
          }),
        ],
      })
    );
  }

  const selKanan = new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: {
      top: solidBorder,
      bottom: solidBorder,
      left: solidBorder,
      right: solidBorder,
    },
    shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
    children: selKananChildren,
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [selKiri, selKanan],
      }),
    ],
  });
}

/**
 * Pasangan bukti potret (samping):
 * Dua kolom: Kotak tempel di kiri, Foto bukti digital di kanan.
 */
function buatTabelPasanganSamping(
  p: PasanganBuktiLaporan,
  foto?: GambarDokumen | null,
  mountStyle?: MountStyleOptions
): Table {
  const tinggiTwip = convertMillimetersToTwip(p.kotak.tinggiMm);
  const dashedBorder = {
    style: BorderStyle.DASHED,
    size: 6,
    color: "888888",
  };
  const tanpaBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };
  const solidBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: "CCCCCC",
  };

  const lebarKotakPersen = Math.round((p.kotak.lebarMm / 170) * 100);
  const lebarFotoPersen = 100 - lebarKotakPersen;

  const anakKotak: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40 },
      children: [
        new TextRun({
          text: p.kotak.judul,
          bold: true,
          font: "Arial",
          size: 20,
          color: "666666",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: p.kotak.catatan ? 40 : 80 },
      children: [
        new TextRun({
          text: p.kotak.keterangan,
          font: "Arial",
          size: 18,
          color: "888888",
        }),
      ],
    }),
  ];

  if (p.kotak.catatan) {
    anakKotak.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `(${p.kotak.catatan})`,
            italics: true,
            font: "Arial",
            size: 16,
            color: "999999",
          }),
        ],
      })
    );
  }

  const bordersKotak = mountStyle?.border
    ? {
        top: dashedBorder,
        bottom: dashedBorder,
        left: dashedBorder,
        right: dashedBorder,
      }
    : {
        top: tanpaBorder,
        bottom: tanpaBorder,
        left: tanpaBorder,
        right: tanpaBorder,
      };

  const selKotak = new TableCell({
    width: { size: lebarKotakPersen, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: bordersKotak,
    shading: mountStyle?.fill ? { type: ShadingType.CLEAR, fill: "FAFAFA" } : undefined,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    children: mountStyle?.label
      ? anakKotak
      : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
  });

  const judulFoto = p.label ? `FOTO BUKTI DIGITAL (${p.label})` : "FOTO BUKTI DIGITAL";
  const anakFoto: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 },
      children: [
        new TextRun({
          text: judulFoto,
          bold: true,
          font: "Arial",
          size: 17,
          color: "666666",
        }),
      ],
    }),
  ];

  if (foto) {
    const sisaLebarMm = 170 - p.kotak.lebarMm;
    const maksLebarPx = Math.max(160, Math.round(sisaLebarMm * 3.78) - 24);
    const maksTinggiPx = Math.max(160, Math.round(p.kotak.tinggiMm * 3.78) - 30);
    try {
      anakFoto.push(paragrafGambar(foto, maksLebarPx, maksTinggiPx));
    } catch {
      anakFoto.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "[Lampiran foto tidak dapat ditampilkan]",
              italics: true,
              font: "Arial",
              size: 18,
              color: "888888",
            }),
          ],
        })
      );
    }
  } else {
    anakFoto.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 100, after: 100 },
        children: [
          new TextRun({
            text: "Belum ada foto bukti digital. Tempel fotokopi bukti di sini (wajib untuk struk thermal yang cepat pudar).",
            italics: true,
            font: "Arial",
            size: 18,
            color: "888888",
          }),
        ],
      })
    );
  }

  const selFoto = new TableCell({
    width: { size: lebarFotoPersen, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    borders: {
      top: solidBorder,
      bottom: solidBorder,
      left: solidBorder,
      right: solidBorder,
    },
    shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
    margins: { top: 60, bottom: 60, left: 60, right: 60 },
    children: anakFoto,
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [selKotak, selFoto],
      }),
    ],
  });
}

/**
 * Pasangan bukti lanskap (bawah):
 * Foto bukti digital di atas (bila ada), kotak tempel di bawahnya.
 */
function buatTabelPasanganBawah(
  p: PasanganBuktiLaporan,
  foto?: GambarDokumen | null,
  mountStyle?: MountStyleOptions
): Table {
  const tinggiTwip = convertMillimetersToTwip(p.kotak.tinggiMm);
  const dashedBorder = {
    style: BorderStyle.DASHED,
    size: 6,
    color: "888888",
  };
  const tanpaBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };
  const solidBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: "CCCCCC",
  };

  const anakKotak: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40 },
      children: [
        new TextRun({
          text: p.kotak.judul,
          bold: true,
          font: "Arial",
          size: 20,
          color: "666666",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: p.kotak.catatan ? 40 : 80 },
      children: [
        new TextRun({
          text: p.kotak.keterangan,
          font: "Arial",
          size: 18,
          color: "888888",
        }),
      ],
    }),
  ];

  if (p.kotak.catatan) {
    anakKotak.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `(${p.kotak.catatan})`,
            italics: true,
            font: "Arial",
            size: 16,
            color: "999999",
          }),
        ],
      })
    );
  }

  const baris: TableRow[] = [];

  // Jika ada foto, tampilkan di atas kotak (lanskap: maks lebar 170 mm ~ 580 px, maks tinggi ~70 mm ~ 260 px)
  if (foto) {
    const judulFoto = p.label ? `FOTO BUKTI DIGITAL (${p.label})` : "FOTO BUKTI DIGITAL";
    const anakFoto: Paragraph[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [
          new TextRun({
            text: judulFoto,
            bold: true,
            font: "Arial",
            size: 17,
            color: "666666",
          }),
        ],
      }),
    ];
    try {
      anakFoto.push(paragrafGambar(foto, 580, 260));
    } catch {
      anakFoto.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "[Lampiran foto tidak dapat ditampilkan]",
              italics: true,
              font: "Arial",
              size: 18,
              color: "888888",
            }),
          ],
        })
      );
    }

    baris.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: {
              top: solidBorder,
              bottom: solidBorder,
              left: solidBorder,
              right: solidBorder,
            },
            shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
            margins: { top: 40, bottom: 40, left: 60, right: 60 },
            children: anakFoto,
          }),
        ],
      })
    );
  }

  const bordersKotak = mountStyle?.border
    ? {
        top: dashedBorder,
        bottom: dashedBorder,
        left: dashedBorder,
        right: dashedBorder,
      }
    : {
        top: tanpaBorder,
        bottom: tanpaBorder,
        left: tanpaBorder,
        right: tanpaBorder,
      };

  // Baris kotak tempel
  baris.push(
    new TableRow({
      cantSplit: true,
      height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
      children: [
        new TableCell({
          width: { size: 100, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          borders: bordersKotak,
          shading: mountStyle?.fill ? { type: ShadingType.CLEAR, fill: "FAFAFA" } : undefined,
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: mountStyle?.label
            ? anakKotak
            : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
        }),
      ],
    })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: tanpaBorder,
      bottom: tanpaBorder,
      left: tanpaBorder,
      right: tanpaBorder,
      insideHorizontal: tanpaBorder,
      insideVertical: tanpaBorder,
    },
    rows: baris,
  });
}

/**
 * Dua struk potret (tata letak bawah) dalam dua kolom pada satu halaman (contoh: dua struk snack No. 8).
 */
function buatTabelPasanganDuaKolom(
  p1: PasanganBuktiLaporan,
  foto1: GambarDokumen | null,
  p2: PasanganBuktiLaporan,
  foto2: GambarDokumen | null,
  mountStyle?: MountStyleOptions
): Table {
  const tinggiTwip1 = convertMillimetersToTwip(p1.kotak.tinggiMm);
  const tinggiTwip2 = convertMillimetersToTwip(p2.kotak.tinggiMm);
  const tinggiTwip = Math.max(tinggiTwip1, tinggiTwip2);
  const dashedBorder = { style: BorderStyle.DASHED, size: 6, color: "888888" };
  const tanpaBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const solidBorder = { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" };

  const bikinSelFoto = (p: PasanganBuktiLaporan, f: GambarDokumen | null) => {
    const judul = p.label ? `FOTO BUKTI DIGITAL (${p.label})` : "FOTO BUKTI DIGITAL";
    const anak: Paragraph[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [new TextRun({ text: judul, bold: true, font: "Arial", size: 17, color: "666666" })],
      }),
    ];
    if (f) {
      try {
        anak.push(paragrafGambar(f, 260, 260));
      } catch {
        anak.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "[Foto tidak dapat ditampilkan]", italics: true, font: "Arial", size: 17, color: "888888" })] }));
      }
    } else {
      anak.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "[Belum ada foto digital]", italics: true, font: "Arial", size: 17, color: "888888" })] }));
    }
    return new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      borders: { top: solidBorder, bottom: solidBorder, left: solidBorder, right: solidBorder },
      shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      children: anak,
    });
  };

  const bikinSelKotak = (p: PasanganBuktiLaporan) => {
    return new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      borders: mountStyle?.border
        ? { top: dashedBorder, bottom: dashedBorder, left: dashedBorder, right: dashedBorder }
        : { top: tanpaBorder, bottom: tanpaBorder, left: tanpaBorder, right: tanpaBorder },
      shading: mountStyle?.fill ? { type: ShadingType.CLEAR, fill: "FAFAFA" } : undefined,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      children: mountStyle?.label
        ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: p.kotak.judul, font: "Arial", size: 18, color: "888888" })] })]
        : [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
    });
  };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: tanpaBorder,
      bottom: tanpaBorder,
      left: tanpaBorder,
      right: tanpaBorder,
      insideHorizontal: tanpaBorder,
      insideVertical: tanpaBorder,
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [bikinSelFoto(p1, foto1), bikinSelFoto(p2, foto2)],
      }),
      new TableRow({
        cantSplit: true,
        height: { value: tinggiTwip, rule: HeightRule.ATLEAST },
        children: [bikinSelKotak(p1), bikinSelKotak(p2)],
      }),
    ],
  });
}

/** Proporsi kolom timesheet (persen): No, Tanggal, Keterangan, Lokasi, Jumlah. Sama dengan tabel di dokumen siap cetak (style.css). */
export const LEBAR_KOLOM_TIMESHEET = [4.08, 11.43, 48.98, 23.27, 12.24];
export const LEBAR_KOLOM_TIMESHEET_MM = [10, 28, 120, 57, 30];
/** Tinggi baris timesheet (twip): ruang tabel pada halaman lanskap A4 (170 mm dikurangi kop, data, total, tanda tangan) dibagi jumlah hari. */
const RUANG_BARIS_TIMESHEET = 3900;
const TINGGI_BARIS_MIN_TIMESHEET = 340;
const TINGGI_BARIS_MAKS_TIMESHEET = 700;

/**
 * Daftar perdiem berformat file timesheet: "Detail Keuangan / Uang Harian (Per Diem) Kegiatan Lapangan", data Proyek, Judul Kegiatan,
 * Nama, Bulan, tabel No | Tanggal | Keterangan | Lokasi | Jumlah (Rp.), baris Total, lalu Dilaporkan Oleh / Disetujui Oleh.
 * Menggantikan kotak tempel per hari untuk kelompok Perdiem (perdiem tidak punya bukti fisik per hari).
 */
function buatBagianPerdiemTimesheet(daftar: DaftarPerdiemDokumen): (Paragraph | Table)[] {
  const bordersTabel = {
    top: NB_BORDER_OUTER,
    bottom: NB_BORDER_SHADOW,
    left: NB_BORDER_OUTER,
    right: NB_BORDER_SHADOW,
    insideHorizontal: NB_BORDER_INNER,
    insideVertical: NB_BORDER_INNER,
  };
  const bordersKosong = {
    top: NB_BORDER_NONE,
    bottom: NB_BORDER_NONE,
    left: NB_BORDER_NONE,
    right: NB_BORDER_NONE,
    insideHorizontal: NB_BORDER_NONE,
    insideVertical: NB_BORDER_NONE,
  };

  const teks = (isi: string, opsi: { tebal?: boolean; ukuran?: number } = {}) =>
    new TextRun({ text: isi, bold: opsi.tebal, font: "Arial", size: opsi.ukuran ?? 20, color: NB_INK });

  const sel = (isi: string, lebar: number, opsi: { tebal?: boolean; rata?: (typeof AlignmentType)[keyof typeof AlignmentType]; isi?: string } = {}) =>
    new TableCell({
      width: { size: lebar, type: WidthType.PERCENTAGE },
      borders: bordersTabel,
      shading: opsi.isi ? { type: ShadingType.CLEAR, fill: opsi.isi } : undefined,
      margins: { top: 55, bottom: 55, left: 85, right: 85 },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ alignment: opsi.rata, children: [teks(isi, { tebal: opsi.tebal, ukuran: 20 })] })],
    });

  const LEBAR = LEBAR_KOLOM_TIMESHEET;
  // Tabel mengisi halaman lanskap: dengan sedikit hari, tinggi baris minimal dibesarkan sampai tabel dan tanda tangan memenuhi
  // halaman; dengan banyak hari baris setinggi isinya dan tabel mengalir ke halaman berikutnya (kepala tabel berulang).
  const tinggiBarisTwip = Math.max(
    TINGGI_BARIS_MIN_TIMESHEET,
    Math.min(TINGGI_BARIS_MAKS_TIMESHEET, Math.floor(RUANG_BARIS_TIMESHEET / Math.max(daftar.baris.length, 1)))
  );
  const kepala = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: ["No", "Tanggal", "Keterangan", "Lokasi", "Jumlah (Rp.)"].map((h, i) =>
      sel(h.toUpperCase(), LEBAR[i], { tebal: true, isi: NB_YELLOW, rata: i === 4 ? AlignmentType.RIGHT : i < 2 ? AlignmentType.CENTER : undefined })
    ),
  });
  const barisData = daftar.baris.map(
    (b, idx) =>
      new TableRow({
        cantSplit: true,
        height: { value: tinggiBarisTwip, rule: HeightRule.ATLEAST },
        children: [
          sel(String(b.no), LEBAR[0], { rata: AlignmentType.CENTER, isi: idx % 2 ? NB_CREAM : undefined }),
          sel(b.tanggal, LEBAR[1], { rata: AlignmentType.CENTER, isi: idx % 2 ? NB_CREAM : undefined }),
          sel(b.keterangan, LEBAR[2], { isi: idx % 2 ? NB_CREAM : undefined }),
          sel(b.lokasi, LEBAR[3], { isi: idx % 2 ? NB_CREAM : undefined }),
          sel(formatAngka(b.jumlah), LEBAR[4], { rata: AlignmentType.RIGHT, isi: idx % 2 ? NB_CREAM : undefined }),
        ],
      })
  );
  const barisTotal = new TableRow({
    cantSplit: true,
    children: [
      sel("", LEBAR[0], { isi: NB_YELLOW_SOFT }),
      sel("", LEBAR[1], { isi: NB_YELLOW_SOFT }),
      sel("Total", LEBAR[2], { tebal: true, isi: NB_YELLOW_SOFT }),
      sel("", LEBAR[3], { isi: NB_YELLOW_SOFT }),
      sel(formatAngka(daftar.total), LEBAR[4], { tebal: true, rata: AlignmentType.RIGHT, isi: NB_YELLOW_SOFT }),
    ],
  });

  const kopTimesheet = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW, insideHorizontal: NB_BORDER_NONE, insideVertical: NB_BORDER_NONE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            margins: { top: 90, bottom: 90, left: 140, right: 140 },
            borders: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [new TextRun({ text: "DETAIL KEUANGAN", bold: true, font: "Arial", size: 28, color: NB_INK })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: "Uang Harian (Per Diem) Kegiatan Lapangan", bold: true, font: "Arial", size: 23, color: NB_INK })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const barisInfo = [
    ["Proyek", daftar.proyek],
    ["Judul Kegiatan", daftar.judulKegiatan],
    ["Nama", daftar.nama],
    ["Bulan", daftar.bulan],
  ];
  const tabelInfo = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW, insideHorizontal: NB_BORDER_INNER, insideVertical: NB_BORDER_INNER },
    rows: barisInfo.map(
      ([label, nilai]) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 22, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
              margins: { top: 45, bottom: 45, left: 100, right: 100 },
              children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teks(label, { tebal: true })] })],
            }),
            new TableCell({
              width: { size: 78, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
              margins: { top: 45, bottom: 45, left: 100, right: 100 },
              children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teks(`: ${nilai}`)] })],
            }),
          ],
        })
    ),
  });

  const selTtd = (judul: string, nama: string) =>
    new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      borders: bordersKosong,
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [teks(judul, { tebal: true })] }),
        new Paragraph({ spacing: { before: 700 }, alignment: AlignmentType.CENTER, children: [] }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: nama, bold: true, underline: nama ? {} : undefined, font: "Arial", size: 20, color: NB_INK })],
        }),
      ],
    });
  const tabelTtd = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: bordersKosong,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [selTtd("Dilaporkan Oleh :", daftar.dilaporkanOleh), selTtd("Disetujui Oleh :", daftar.disetujuiOleh)],
      }),
    ],
  });

  return [
    kopTimesheet,
    new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }),
    tabelInfo,
    new Paragraph({ spacing: { before: 120, after: 40 }, children: [] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: bordersTabel,
      rows: [kepala, ...barisData, barisTotal],
    }),
    new Paragraph({ spacing: { before: 160 }, children: [] }),
    tabelTtd,
  ];
}

/**
 * Fungsi utama pembuat dokumen Word (.docx) laporan dana kegiatan
 */
export async function buatDokumenLaporanKegiatanDocx(
  opsi: OpsiLaporanDocx
): Promise<Blob> {
  const {
    transaksi,
    kegiatan,
    daftarKegiatan = [kegiatan],
    profilPelapor: profilAsli,
    urutanTransaksiIds = [],
    sertakanDaftarPeriksa = true,
    googleToken,
  } = opsi;

  // 0. Ukur gambar bukti sebelum menyusun laporan agar susunan memiliki rasio foto yang akurat
  const ukuranFoto = new Map<string, { lebar: number; tinggi: number }>();
  const gambarCache = new Map<string, GambarDokumen | null>();

  for (const t of transaksi) {
    for (const b of t.bukti || []) {
      if (b.lebarPx && b.tinggiPx) {
        ukuranFoto.set(b.id, { lebar: b.lebarPx, tinggi: b.tinggiPx });
      } else {
        const g = await muatGambar(b, googleToken);
        gambarCache.set(b.id, g);
        if (g) {
          ukuranFoto.set(b.id, { lebar: g.lebar, tinggi: g.tinggi });
        }
      }
    }
  }

  // 1. Isi dan urutan dokumen dari susunan laporan, sama dengan dokumen siap cetak di aplikasi (lib/susunanLaporan.ts).
  const susunan: SusunanLaporan = susunLaporanKegiatan({
    transaksi,
    kegiatan,
    daftarKegiatan,
    profilPelapor: profilAsli,
    urutanTransaksiIds,
    sertakanDaftarPeriksa,
    ukuranFoto,
  });
  // Profil untuk dokumen: isian kosong dilengkapi dari kop file timesheet (Profil Pelapor sendiri tidak diubah).
  const profilPelapor = susunan.profil;
  const penyelesaian = susunan.penyelesaian;

  // Border standar tabel Neo-Brutalism
  const tableBordersStandard = {
    top: NB_BORDER_OUTER,
    bottom: NB_BORDER_SHADOW,
    left: NB_BORDER_OUTER,
    right: NB_BORDER_SHADOW,
    insideHorizontal: NB_BORDER_INNER,
    insideVertical: NB_BORDER_INNER,
  };
  const tableBordersNone = {
    top: NB_BORDER_NONE,
    bottom: NB_BORDER_NONE,
    left: NB_BORDER_NONE,
    right: NB_BORDER_NONE,
    insideHorizontal: NB_BORDER_NONE,
    insideVertical: NB_BORDER_NONE,
  };

  // Dokumen Word dibagi menjadi beberapa bagian (section): daftar perdiem berformat timesheet dicetak lanskap supaya kolomnya
  // tidak berhimpit, bagian lain tetap potret. `childrenSections` selalu menunjuk isi bagian yang sedang diisi.
  // Urutan dokumen: timesheet uang harian (lanskap) paling depan, lalu identitas, penerimaan dana, dan tiap kategori (tabel lalu
  // bukti dan kotak tempelnya, potret), ditutup rekapitulasi penyelesaian dana.
  const mountStyle: MountStyleOptions = opsi.mountStyle ?? { label: true, border: true, fill: true };
  const daftarPerdiemUtama = susunan.daftarPerdiem;
  const bagianWord: { lanskap: boolean; marginKhususMm?: number; isi: (Paragraph | Table)[] }[] = daftarPerdiemUtama
    ? [
        { lanskap: true, marginKhususMm: 25, isi: buatBagianPerdiemTimesheet(daftarPerdiemUtama) },
        { lanskap: false, isi: [] },
      ]
    : [{ lanskap: false, isi: [] }];
  let childrenSections = bagianWord[bagianWord.length - 1].isi;
  /** Pindah ke bagian baru (mulai di halaman baru) bila orientasinya berbeda; true bila bagian baru dibuat. */
  const pindahOrientasi = (lanskap: boolean, marginKhususMm?: number): boolean => {
    if (bagianWord[bagianWord.length - 1].lanskap === lanskap) return false;
    const baru = { lanskap, marginKhususMm, isi: [] as (Paragraph | Table)[] };
    bagianWord.push(baru);
    childrenSections = baru.isi;
    return true;
  };

  // ==========================================
  // BAGIAN 3A: JUDUL & IDENTITAS (POP-ART NEO-BRUTALISM)
  // ==========================================
  const kopLaporanNeo = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW, insideHorizontal: NB_BORDER_NONE, insideVertical: NB_BORDER_NONE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            margins: { top: 110, bottom: 110, left: 160, right: 160 },
            borders: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 40 },
                children: [
                  new TextRun({
                    text: "LAPORAN KEUANGAN KEGIATAN",
                    bold: true,
                    font: "Arial",
                    size: 28, // 14pt
                    color: NB_INK,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: kegiatan.nama.toUpperCase(),
                    bold: true,
                    font: "Arial",
                    size: 24, // 12pt
                    color: NB_INK,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
  childrenSections.push(kopLaporanNeo, new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }));

  // Tabel Identitas Neo-Brutalism (latar krem + label kuning lembut + garis tegas)
  const barisIdentitasData = susunan.identitas;

  const tabelIdentitas = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBordersStandard,
    rows: barisIdentitasData.map(
      (item) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 34, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
              margins: { top: 50, bottom: 50, left: 100, right: 80 },
              children: [
                new Paragraph({
                  spacing: { before: 10, after: 10 },
                  children: [
                    new TextRun({
                      text: item.label,
                      bold: true,
                      font: "Arial",
                      size: 21,
                      color: NB_INK,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 4, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
              margins: { top: 50, bottom: 50, left: 40, right: 40 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 10, after: 10 },
                  children: [new TextRun({ text: ":", bold: true, font: "Arial", size: 21, color: NB_INK })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 62, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
              margins: { top: 50, bottom: 50, left: 80, right: 100 },
              children: [
                new Paragraph({
                  spacing: { before: 10, after: 10 },
                  children: [
                    new TextRun({
                      text: item.nilai,
                      font: "Arial",
                      size: 21,
                      color: NB_INK,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
    ),
  });

  childrenSections.push(tabelIdentitas);

  // ==========================================
  // BAGIAN 3B: "Rekapitulasi Penggunaan Dana" dan ringkasan penyelesaian (dipasang di akhir dokumen, sesudah semua kategori
  // dan lampirannya)
  // ==========================================
  const selRekap = (
    isi: string,
    lebar: number,
    o: { tebal?: boolean; kepala?: boolean; rata?: (typeof AlignmentType)[keyof typeof AlignmentType]; span?: number; total?: boolean; latar?: string } = {}
  ) =>
    new TableCell({
      width: { size: lebar, type: WidthType.PERCENTAGE },
      columnSpan: o.span,
      shading: o.kepala
        ? { type: ShadingType.CLEAR, fill: NB_YELLOW }
        : o.total
          ? { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT }
          : o.latar
            ? { type: ShadingType.CLEAR, fill: o.latar }
            : undefined,
      borders: tableBordersStandard,
      margins: { top: 55, bottom: 55, left: 90, right: 90 },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ alignment: o.rata, children: [new TextRun({ text: isi, bold: o.tebal || o.kepala || o.total, font: "Arial", size: 20, color: NB_INK })] })],
    });
  const isiRekap: (Paragraph | Table)[] = [
    new Paragraph({
      pageBreakBefore: true,
      spacing: { before: 80, after: 120 },
      shading: { type: ShadingType.CLEAR, fill: NB_INK },
      border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
      children: [new TextRun({ text: "  Rekapitulasi Penggunaan Dana", bold: true, font: "Arial", size: 23, color: NB_YELLOW })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tableBordersStandard,
      rows: [
        new TableRow({
          cantSplit: true,
          tableHeader: true,
          children: [
            selRekap("NO", 8, { kepala: true, rata: AlignmentType.CENTER }),
            selRekap("KELOMPOK PENGGUNAAN ANGGARAN", 52, { kepala: true }),
            selRekap("JUMLAH BUKTI", 16, { kepala: true, rata: AlignmentType.CENTER }),
            selRekap("JUMLAH (RP)", 24, { kepala: true, rata: AlignmentType.RIGHT }),
          ],
        }),
        ...susunan.rekap.map(
          (r, idx) =>
            new TableRow({
              cantSplit: true,
              children: [
                selRekap(String(r.nomor), 8, { rata: AlignmentType.CENTER, latar: idx % 2 ? NB_CREAM : undefined }),
                selRekap(r.label, 52, { latar: idx % 2 ? NB_CREAM : undefined }),
                selRekap(`${r.jumlahBukti} bukti`, 16, { rata: AlignmentType.CENTER, latar: idx % 2 ? NB_CREAM : undefined }),
                selRekap(formatAngka(r.jumlah), 24, { rata: AlignmentType.RIGHT, latar: idx % 2 ? NB_CREAM : undefined }),
              ],
            })
        ),
        new TableRow({
          cantSplit: true,
          children: [
            selRekap("Total Pengeluaran", 60, { total: true, span: 2, rata: AlignmentType.RIGHT }),
            selRekap(`${susunan.totalBukti} bukti`, 16, { total: true, rata: AlignmentType.CENTER }),
            selRekap(formatAngka(susunan.totalPengeluaran), 24, { total: true, rata: AlignmentType.RIGHT }),
          ],
        }),
      ],
    }),
    new Paragraph({ spacing: { before: 240, after: 0 }, children: [] }),
    buatRingkasanPenyelesaian(penyelesaian),
  ];

  // ==========================================
  // TABEL PER KELOMPOK: No | Tanggal | Uraian | Jumlah. Uraian memuat "Diklaim untuk", kelengkapan menurut ketentuan
  // kategori, dan metode pembayaran. Judul kegiatan tidak diulang (sudah ada di judul dokumen).
  // ==========================================
  const selTabel = (anak: Paragraph[], lebar: number, opsi: { isi?: string; span?: number } = {}) =>
    new TableCell({
      width: { size: lebar, type: WidthType.PERCENTAGE },
      shading: opsi.isi ? { type: ShadingType.CLEAR, fill: opsi.isi } : undefined,
      borders: tableBordersStandard,
      margins: { top: 50, bottom: 50, left: 80, right: 80 },
      columnSpan: opsi.span,
      verticalAlign: VerticalAlign.CENTER,
      children: anak,
    });
  const teksTabel = (isi: string, opsi: { tebal?: boolean; ukuran?: number; rata?: (typeof AlignmentType)[keyof typeof AlignmentType]; warna?: string } = {}) =>
    new Paragraph({
      alignment: opsi.rata,
      children: [new TextRun({ text: isi, bold: opsi.tebal, font: "Arial", size: opsi.ukuran ?? 19, color: opsi.warna ?? NB_INK })],
    });
  const buatTabelKelompok = (daftar: BarisTabelLaporan[], labelTotal: string): Table => {
    const kepalaTabel = new TableRow({
      cantSplit: true,
      tableHeader: true,
      children: [
        selTabel([teksTabel("NO", { tebal: true, rata: AlignmentType.CENTER })], 7, { isi: NB_YELLOW }),
        selTabel([teksTabel("TANGGAL", { tebal: true, rata: AlignmentType.CENTER })], 15, { isi: NB_YELLOW }),
        selTabel([teksTabel("URAIAN", { tebal: true })], 58, { isi: NB_YELLOW }),
        selTabel([teksTabel("JUMLAH (RP)", { tebal: true, rata: AlignmentType.RIGHT })], 20, { isi: NB_YELLOW }),
      ],
    });
    const barisTabel = daftar.map(
      (b, idx) =>
        new TableRow({
          cantSplit: true,
          children: [
            selTabel([teksTabel(b.nomor, { rata: AlignmentType.CENTER })], 7, { isi: idx % 2 ? NB_CREAM : undefined }),
            selTabel([teksTabel(b.tanggal, { rata: AlignmentType.CENTER })], 15, { isi: idx % 2 ? NB_CREAM : undefined }),
            selTabel(
              [
                teksTabel(b.uraian, { tebal: true }),
                ...b.rincian.map((r) => teksTabel(r, { ukuran: 17, tebal: r.startsWith("Diklaim untuk:"), warna: NB_MUTED })),
                teksTabel(b.metode, { ukuran: 17, warna: NB_MUTED }),
              ],
              58,
              { isi: idx % 2 ? NB_CREAM : undefined }
            ),
            selTabel([teksTabel(formatAngka(b.jumlah), { tebal: true, rata: AlignmentType.RIGHT })], 20, { isi: idx % 2 ? NB_CREAM : undefined }),
          ],
        })
    );
    const jumlah = daftar.reduce((x, b) => x + b.jumlah, 0);
    const barisJumlah = new TableRow({
      cantSplit: true,
      children: [
        selTabel([teksTabel(labelTotal, { tebal: true, ukuran: 20, rata: AlignmentType.RIGHT })], 80, { isi: NB_YELLOW_SOFT, span: 3 }),
        selTabel([teksTabel(formatAngka(jumlah), { tebal: true, ukuran: 20, rata: AlignmentType.RIGHT })], 20, { isi: NB_YELLOW_SOFT }),
      ],
    });
    return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: tableBordersStandard, rows: [kepalaTabel, ...barisTabel, barisJumlah] });
  };

  // Penerimaan Dana (dana awal): tabel pertama sesudah identitas, tanpa mengulang judul kegiatan.
  if (susunan.penerimaan.length > 0) {
    childrenSections.push(
      new Paragraph({
        spacing: { before: 240, after: 100 },
        shading: { type: ShadingType.CLEAR, fill: NB_INK },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [new TextRun({ text: "  Penerimaan Dana (Dana Awal Kegiatan)", bold: true, font: "Arial", size: 22, color: NB_YELLOW })],
      }),
      buatTabelKelompok(susunan.penerimaan, "Jumlah Penerimaan Dana")
    );
  }

  // =========================================================
  // BAGIAN 3D: SATU BAGIAN PER KELOMPOK (HALAMAN BARU): judul, tabel, lalu blok tiap pengeluaran: kotak tempel bukti asli,
  // foto bukti digital (semua foto, dua per baris), keterangan, kotak tambahan, dan foto pendukung
  // =========================================================
  for (const kel of susunan.kelompok) {
    const lanskapAkomodasi = kel.kategori === "Akomodasi";
    const bagianBaruKelompok = pindahOrientasi(lanskapAkomodasi, lanskapAkomodasi ? 15 : undefined);
    childrenSections.push(
      new Paragraph({
        pageBreakBefore: !bagianBaruKelompok,
        spacing: { before: 80, after: 40 },
        shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [new TextRun({ text: `  ${kel.nomor}. ${kel.judul.toUpperCase()}`, bold: true, font: "Arial", size: 26, color: NB_INK })],
      }),
      new Paragraph({
        spacing: { before: 40, after: 120 },
        shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
        border: { top: NB_BORDER_INNER, bottom: NB_BORDER_INNER, left: NB_BORDER_SHADOW, right: NB_BORDER_INNER },
        children: [
          new TextRun({
            text: `  ${kel.transaksi.length} bukti pengeluaran · Subtotal ${formatRupiahIdr(kel.subtotal)}`,
            bold: true,
            font: "Arial",
            size: 19,
            color: NB_INK,
          }),
        ],
      })
    );
    if (kel.tabel) {
      childrenSections.push(buatTabelKelompok(kel.tabel, `Jumlah ${kel.judul}`), new Paragraph({ spacing: { after: 60 }, children: [] }));
    }

    for (const blok of kel.blok) {
      const trx = blok.transaksi;

      // 1. Judul Subkategori (atau penanda lanjutan antarhalaman)
      if (blok.mulaiSubkategori) {
        childrenSections.push(
          new Paragraph({
            spacing: { before: 200, after: 60 },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
            border: { top: NB_BORDER_INNER, bottom: NB_BORDER_OUTER, left: NB_BORDER_SHADOW, right: NB_BORDER_INNER },
            children: [
              new TextRun({
                text: `  ${blok.subkategoriNomor}. ${blok.subkategoriNama.toUpperCase()}`,
                bold: true,
                font: "Arial",
                size: 22,
                color: NB_INK,
              }),
            ],
          })
        );
      } else if (blok.lanjutanSubkategori) {
        childrenSections.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({
                text: `(Lanjutan ${blok.subkategoriNomor}. ${blok.subkategoriNama})`,
                italics: true,
                font: "Arial",
                size: 19,
                color: NB_MUTED,
              }),
            ],
          })
        );
      }

      // 2. Kepala transaksi Neo-Brutalism
      childrenSections.push(
        new Paragraph({
          pageBreakBefore: blok.halamanBaru,
          keepNext: true,
          spacing: { before: blok.halamanBaru ? 80 : 180, after: 60 },
          shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
          border: { top: NB_BORDER_INNER, bottom: NB_BORDER_OUTER, left: NB_BORDER_SHADOW, right: NB_BORDER_OUTER },
          tabStops: [{ type: AlignmentType.RIGHT, position: convertMillimetersToTwip(lanskapAkomodasi ? 240 : 170) }],
          children: [
            new TextRun({ text: `  No. ${blok.nomor}   ${trx.deskripsi}`, bold: true, font: "Arial", size: 22, color: NB_INK }),
            new TextRun({ text: `\t${formatRupiahIdr(trx.jumlah)}  `, bold: true, font: "Arial", size: 22, color: NB_INK }),
          ],
        })
      );

      // 3. KETERANGAN TRANSAKSI WAJIB SEBELUM BUKTI DIGITAL
      blok.keterangan.forEach((b, i) => childrenSections.push(paragrafKeterangan(b, i === 0 ? 80 : 0)));

      // 4. Lampiran PDF (ditulis sebagai tautan berkas asli)
      for (const tautan of blok.lampiranPdf.map((b) => b.driveLink || b.nama)) {
        childrenSections.push(
          new Paragraph({
            spacing: { before: 40, after: 30 },
            children: [new TextRun({ text: `Lampiran bukti (lihat berkas asli): ${tautan}`, italics: true, font: "Arial", size: 17, color: "555555" })],
          })
        );
      }

      // 5. Ruang tempel bukti fisik asli (+ dokumen pendukung kartu seperti KTP/STNK/SIM/NPWP bersebelahan)
      const lebarAreaMm = lanskapAkomodasi ? 257 : 170;
      const lebarSampingMm = lanskapAkomodasi ? 115 : 86;

      const muatDokumen = async (daftar: DokumenPendukungItem[]) =>
        Promise.all(
          daftar.map(async (doc) => {
            const sumber: SumberGambar = {
              id: doc.id,
              dataUrl: doc.dataUrl,
              driveId: doc.driveId,
              driveLink: doc.driveLink,
            };
            const gambar = buktiPdf(doc) ? null : await muatGambar(sumber, googleToken);
            return { doc, gambar };
          })
        );

      const dokSampingTermuat = await muatDokumen(blok.dokumenSamping ?? []);
      const dokBawahTermuat = await muatDokumen(blok.dokumenBawah ?? []);

      if (dokSampingTermuat.length > 0) {
        childrenSections.push(
          buatTabelBuktiDanDokumenSamping(blok.pasangan, dokSampingTermuat, lebarAreaMm, lebarSampingMm, mountStyle)
        );
      } else {
        const duaKolom =
          blok.pasangan.length >= 2 &&
          blok.pasangan.every((p) => p.kotak.lebarMm <= 90);

        if (duaKolom) {
          for (let idxBaris = 0; idxBaris < blok.pasangan.length; idxBaris += 2) {
            if (idxBaris > 0) {
              childrenSections.push(new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }));
            }
            childrenSections.push(buatKotakTempelDuaKolom(blok.pasangan[idxBaris], blok.pasangan[idxBaris + 1], mountStyle));
          }
        } else {
          for (const [idxPasangan, p] of blok.pasangan.entries()) {
            if (idxPasangan > 0) {
              childrenSections.push(new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }));
            }
            childrenSections.push(
              buatKotakTempel(p.kotak.judul, p.kotak.keterangan, p.kotak.tinggiMm, mountStyle, {
                catatan: p.kotak.catatan,
                lebarMm: p.kotak.lebarMm,
                lebarAreaMm,
                dimensiLabel: p.kotak.dimensiLabel,
              })
            );
          }
        }
      }

      // 5b. Dokumen pendukung lebar satu lembar bersama bukti bayar (E-Ticket, Boarding Pass, Kontrak, Absensi, 3 Penawaran, dll.)
      if (dokBawahTermuat.length > 0) {
        childrenSections.push(...buatBagianDokumenBawah(dokBawahTermuat, lanskapAkomodasi));
      }

      // 6. Kotak tempel tambahan sesuai kelompok (boarding pass, STNK, KTP, NPWP)
      for (const tambahan of blok.kotakTambahan) {
        childrenSections.push(new Paragraph({ spacing: { before: 80, after: 40 }, children: [] }), buatKotakTempel(tambahan.judul, tambahan.keterangan, tambahan.tinggiMm, mountStyle));
      }

      // 7. Foto pendukung transaksi (lebar maks. 12 cm, keterangan miring)
      for (const foto of blok.fotoPendukung) {
        const gambar = await muatGambar(foto, googleToken);
        if (!gambar) continue;
        childrenSections.push(
          new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }),
          paragrafGambar(gambar, 453, 340),
          teksKecilMiring(`Foto Pendukung: ${foto.nama || foto.keterangan || "Dokumentasi kegiatan lapangan"}`)
        );
      }

      // Garis pemisah antarpengeluaran
      childrenSections.push(
        new Paragraph({ spacing: { before: 120, after: 120 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "E0E0E0" } }, children: [] })
      );
    }
  }

  // =========================================================
  // BAGIAN 3E: "DOKUMEN PENDUKUNG" (HALAMAN BARU): kontrak sewa motor (>7 hari), timesheet rental, dan surat justifikasi
  // =========================================================
  if (susunan.kontrakRental.length > 0 || susunan.rental.length > 0 || susunan.justifikasi.length > 0) {
    pindahOrientasi(false);
  }
  const teksArial = (isi: string, o: { tebal?: boolean; ukuran?: number; warna?: string; garisBawah?: boolean } = {}) =>
    new TextRun({ text: isi, bold: o.tebal, underline: o.garisBawah ? {} : undefined, font: "Arial", size: o.ukuran ?? 21, color: o.warna ?? NB_INK });
  const selTs = (
    isi: string,
    lebar: number | undefined,
    o: { kepala?: boolean; total?: boolean; rata?: (typeof AlignmentType)[keyof typeof AlignmentType]; span?: number; latar?: string } = {}
  ) =>
    new TableCell({
      width: lebar ? { size: lebar, type: WidthType.PERCENTAGE } : undefined,
      columnSpan: o.span,
      shading: o.kepala
        ? { type: ShadingType.CLEAR, fill: NB_YELLOW }
        : o.total
          ? { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT }
          : o.latar
            ? { type: ShadingType.CLEAR, fill: o.latar }
            : undefined,
      borders: tableBordersStandard,
      margins: { top: 50, bottom: 50, left: 80, right: 80 },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ alignment: o.rata, children: [teksArial(isi, { tebal: o.kepala || o.total, ukuran: o.total ? 20 : 19 })] })],
    });

  const buatTabelIdentitasKontrak = (baris: Array<[string, string]>) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tableBordersStandard,
      rows: baris.map(
        ([label, nilai]) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 24, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
                margins: { top: 40, bottom: 40, left: 80, right: 60 },
                children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teksArial(label, { tebal: true, ukuran: 20 })] })],
              }),
              new TableCell({
                width: { size: 4, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
                margins: { top: 40, bottom: 40, left: 30, right: 30 },
                children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 10, after: 10 }, children: [teksArial(":", { tebal: true, ukuran: 20 })] })],
              }),
              new TableCell({
                width: { size: 72, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
                margins: { top: 40, bottom: 40, left: 80, right: 80 },
                children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teksArial(nilai || "-", { ukuran: 20 })] })],
              }),
            ],
          })
      ),
    });

  for (const k of susunan.kontrakRental) {
    childrenSections.push(
      new Paragraph({
        pageBreakBefore: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: 60, after: 160 },
        shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [teksArial("SURAT PERJANJIAN SEWA KENDARAAN BERMOTOR", { tebal: true, ukuran: 24 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [teksArial(`Pada hari ${k.hariTanggal}, kami yang bertanda tangan di bawah ini:`, { ukuran: 20 })],
      }),
      new Paragraph({
        spacing: { before: 60, after: 40 },
        children: [teksArial("Pihak Pertama (Pemilik Kendaraan):", { tebal: true, ukuran: 20 })],
      }),
      buatTabelIdentitasKontrak([
        ["Nama", k.pihakPertama.nama],
        ["Pekerjaan", k.pihakPertama.pekerjaan],
        ["Alamat KTP", k.pihakPertama.alamatKtp],
      ]),
      new Paragraph({
        spacing: { before: 100, after: 40 },
        children: [teksArial("Pihak Kedua (Penyewa):", { tebal: true, ukuran: 20 })],
      }),
      buatTabelIdentitasKontrak([
        ["Nama", k.pihakKedua.nama],
        ["Pekerjaan", k.pihakKedua.pekerjaan],
        ["Alamat", k.pihakKedua.alamat],
      ]),
      new Paragraph({
        spacing: { before: 120, after: 40 },
        children: [teksArial("Dengan ini Pihak Pertama menyewakan kendaraan bermotor kepada Pihak Kedua dengan spesifikasi:", { ukuran: 20 })],
      }),
      buatTabelIdentitasKontrak([
        ["Merk / Jenis", k.kendaraan.merkJenis],
        ["Tahun", k.kendaraan.tahun],
        ["No. Polisi", k.kendaraan.noPolisi],
      ]),
      new Paragraph({
        spacing: { before: 120, after: 60 },
        children: [teksArial("Adapun syarat dan ketentuan dalam perjanjian sewa menyewa ini sebagai berikut:", { ukuran: 20 })],
      }),
      ...k.klausul.map(
        (isi, idx) =>
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 30, after: 40 },
            indent: { left: 360, hanging: 360 },
            children: [teksArial(`${idx + 1}.\t${isi}`, { ukuran: 19 })],
          })
      ),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 100, after: 200 },
        children: [
          teksArial(
            "Demikian surat perjanjian sewa menyewa dibuat agar dapat dipergunakan sebagaimana mestinya dan dibuat rangkap dua dengan dilampirkan materai serta mempunyai kekuatan hukum yang sama.",
            { ukuran: 20 }
          ),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersNone,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: tableBordersNone,
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [teksArial("Pihak Pertama", { tebal: true, ukuran: 20 })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 140 }, children: [teksArial("(Materai Rp10.000)", { ukuran: 17, warna: NB_MUTED })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [teksArial(`( ${k.pihakPertama.nama} )`, { tebal: true, ukuran: 20 })] }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: tableBordersNone,
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 380 }, children: [teksArial("Pihak Kedua", { tebal: true, ukuran: 20 })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [teksArial(`( ${k.pihakKedua.nama} )`, { tebal: true, ukuran: 20 })] }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  for (const r of susunan.rental) {
    childrenSections.push(
      new Paragraph({
        pageBreakBefore: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 60 },
        shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [teksArial(r.judul, { tebal: true, ukuran: 26 })],
      }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [teksArial(r.info, { tebal: true, ukuran: 20, warna: NB_INK })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersStandard,
        rows: [
          new TableRow({
            cantSplit: true,
            tableHeader: true,
            children: [
              selTs("NO", 6, { kepala: true, rata: AlignmentType.CENTER }),
              selTs("TANGGAL", 18, { kepala: true, rata: AlignmentType.CENTER }),
              selTs("LOKASI BASECAMP / RUTE", 30, { kepala: true }),
              selTs("CAKUPAN AKTIVITAS", 32, { kepala: true }),
              selTs("JARAK (KM)", 14, { kepala: true, rata: AlignmentType.RIGHT }),
            ],
          }),
          ...r.baris.map(
            (b, idx) =>
              new TableRow({
                cantSplit: true,
                children: [
                  selTs(String(b.no), undefined, { rata: AlignmentType.CENTER, latar: idx % 2 ? NB_CREAM : undefined }),
                  selTs(b.tanggal, undefined, { rata: AlignmentType.CENTER, latar: idx % 2 ? NB_CREAM : undefined }),
                  selTs(b.lokasi, undefined, { latar: idx % 2 ? NB_CREAM : undefined }),
                  selTs(b.aktivitas, undefined, { latar: idx % 2 ? NB_CREAM : undefined }),
                  selTs(`${formatAngka(b.jarakKm)} km`, undefined, { rata: AlignmentType.RIGHT, latar: idx % 2 ? NB_CREAM : undefined }),
                ],
              })
          ),
          new TableRow({
            cantSplit: true,
            children: [
              selTs(`Total Hari & Jarak Tempuh (${r.baris.length} hari):`, undefined, { total: true, span: 4, rata: AlignmentType.RIGHT }),
              selTs(`${formatAngka(r.totalKm)} km`, undefined, { total: true, rata: AlignmentType.RIGHT }),
            ],
          }),
        ],
      }),
      // Tanda tangan timesheet: pengemudi dan pelapor (tanpa blok Mengetahui)
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersNone,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: tableBordersNone,
                children: [
                  new Paragraph({ spacing: { before: 200, after: 30 }, children: [teksArial("Pengemudi / Pemilik Kendaraan,", { ukuran: 20 })] }),
                  new Paragraph({ spacing: { before: 400, after: 20 }, children: [teksArial(`( ${r.namaPemilik} )`, { tebal: true, ukuran: 20 })] }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: tableBordersNone,
                children: [
                  new Paragraph({ spacing: { before: 200, after: 30 }, alignment: AlignmentType.RIGHT, children: [teksArial(r.tanggalTtd, { ukuran: 20 })] }),
                  new Paragraph({ spacing: { after: 30 }, alignment: AlignmentType.RIGHT, children: [teksArial("Surveyor / Pelapor,", { ukuran: 20 })] }),
                  new Paragraph({ spacing: { before: 400, after: 20 }, alignment: AlignmentType.RIGHT, children: [teksArial(`( ${profilPelapor.nama} )`, { tebal: true, ukuran: 20 })] }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  for (const j of susunan.justifikasi) {
    const paragrafNarasi = await susunNarasiSuratJustifikasi(j.paramNarasi);
    childrenSections.push(
      new Paragraph({
        pageBreakBefore: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [teksArial("SURAT JUSTIFIKASI", { tebal: true, ukuran: 26 })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        children: [teksArial(`KETIDAKLENGKAPAN DOKUMEN ${j.jenisBukti}`, { tebal: true, ukuran: 22, warna: NB_INK })],
      }),
      new Paragraph({ spacing: { after: 80 }, children: [teksArial("Yang bertanda tangan di bawah ini:")] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersStandard,
        rows: j.identitas.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 32, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: NB_YELLOW_SOFT },
                  margins: { top: 40, bottom: 40, left: 80, right: 60 },
                  children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teksArial(row.label, { tebal: true })] })],
                }),
                new TableCell({
                  width: { size: 4, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
                  margins: { top: 40, bottom: 40, left: 30, right: 30 },
                  children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 10, after: 10 }, children: [teksArial(":", { tebal: true })] })],
                }),
                new TableCell({
                  width: { size: 64, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: NB_CREAM },
                  margins: { top: 40, bottom: 40, left: 80, right: 80 },
                  children: [new Paragraph({ spacing: { before: 10, after: 10 }, children: [teksArial(row.nilai || "-")] })],
                }),
              ],
            })
        ),
      }),
      new Paragraph({ spacing: { before: 140, after: 80 }, children: [teksArial("Dengan ini saya menerangkan sebagai berikut:")] }),
      ...paragrafNarasi.map((p) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 40, after: 80 }, children: [teksArial(p)] })),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 60, after: 180 },
        children: [teksArial(KALIMAT_PENUTUP_JUSTIFIKASI)],
      }),
      // Tanda tangan pelapor saja (tanpa blok persetujuan / Mengetahui)
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersNone,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: 45, type: WidthType.PERCENTAGE }, borders: tableBordersNone, children: [] }),
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                borders: tableBordersNone,
                children: [
                  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 30 }, children: [teksArial(j.tempatTanggal)] }),
                  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 400 }, children: [teksArial("Yang membuat pernyataan,")] }),
                  new Paragraph({ alignment: AlignmentType.RIGHT, children: [teksArial(profilPelapor.nama, { tebal: true, garisBawah: true })] }),
                  new Paragraph({ alignment: AlignmentType.RIGHT, children: [teksArial(profilPelapor.jabatan, { ukuran: 19, warna: NB_MUTED })] }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  // Penutup dokumen (potret): rekapitulasi penggunaan dan penyelesaian dana, lalu daftar periksa.
  pindahOrientasi(false);
  childrenSections.push(...isiRekap);

  // =========================================================
  // BAGIAN 3F: "DAFTAR PERIKSA KELENGKAPAN" (HALAMAN TERAKHIR)
  // BISA DIMATIKAN
  // =========================================================
  if (susunan.daftarPeriksa) {
    childrenSections.push(
      new Paragraph({
        pageBreakBefore: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
        border: { top: NB_BORDER_OUTER, bottom: NB_BORDER_SHADOW, left: NB_BORDER_OUTER, right: NB_BORDER_SHADOW },
        children: [
          new TextRun({
            text: "DAFTAR PERIKSA KELENGKAPAN LAPORAN KEGIATAN",
            bold: true,
            font: "Arial",
            size: 24,
            color: NB_INK,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: "(Halaman ini sebagai panduan internal kelengkapan dokumen dan boleh tidak dicetak)",
            italics: true,
            font: "Arial",
            size: 19,
            color: NB_MUTED,
          }),
        ],
      })
    );

    const barisChecklist: TableRow[] = [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 6, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            borders: tableBordersStandard,
            margins: { top: 50, bottom: 50, left: 60, right: 60 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: "NO", bold: true, font: "Arial", size: 19, color: NB_INK })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 24, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            borders: tableBordersStandard,
            margins: { top: 50, bottom: 50, left: 80, right: 80 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                children: [new TextRun({ text: "JENIS", bold: true, font: "Arial", size: 19, color: NB_INK })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 64, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            borders: tableBordersStandard,
            margins: { top: 50, bottom: 50, left: 80, right: 80 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                children: [new TextRun({ text: "DOKUMEN PENDUKUNG", bold: true, font: "Arial", size: 19, color: NB_INK })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 6, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: NB_YELLOW },
            borders: tableBordersStandard,
            margins: { top: 50, bottom: 50, left: 40, right: 40 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: "CEK", bold: true, font: "Arial", size: 19, color: NB_INK })],
              }),
            ],
          }),
        ],
      }),
    ];

    (susunan.daftarPeriksa ?? []).forEach((item, idx) => {
      const latarBaris = idx % 2 ? { type: ShadingType.CLEAR, fill: NB_CREAM } : undefined;
      barisChecklist.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 6, type: WidthType.PERCENTAGE },
              shading: latarBaris,
              borders: tableBordersStandard,
              margins: { top: 40, bottom: 40, left: 60, right: 60 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 20 },
                  children: [new TextRun({ text: String(item.nomor ?? idx + 1), bold: true, font: "Arial", size: 19, color: NB_INK })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 24, type: WidthType.PERCENTAGE },
              shading: latarBaris,
              borders: tableBordersStandard,
              margins: { top: 40, bottom: 40, left: 80, right: 80 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  spacing: { before: 20, after: 20 },
                  children: [new TextRun({ text: item.jenis || item.judul, bold: true, font: "Arial", size: 19, color: NB_INK })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 64, type: WidthType.PERCENTAGE },
              shading: latarBaris,
              borders: tableBordersStandard,
              margins: { top: 40, bottom: 40, left: 80, right: 80 },
              verticalAlign: VerticalAlign.TOP,
              children: item.butir.map((b, bi) =>
                new Paragraph({
                  spacing: { before: 20, after: 20 },
                  children: [
                    new TextRun({
                      text: item.butir.length > 1 ? `${bi + 1}. ${b}` : b,
                      font: "Arial",
                      size: 19,
                      color: NB_INK,
                    }),
                  ],
                })
              ),
            }),
            new TableCell({
              width: { size: 6, type: WidthType.PERCENTAGE },
              shading: latarBaris,
              borders: tableBordersStandard,
              margins: { top: 40, bottom: 40, left: 40, right: 40 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 20 },
                  children: [
                    new TextRun({
                      text: "☐",
                      bold: true,
                      font: "Arial",
                      size: 22,
                      color: NB_INK,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    });

    childrenSections.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tableBordersStandard,
        rows: barisChecklist,
      })
    );
  }

  // ==========================================
  // BANGUN DOKUMEN DOCX
  // Margin 2cm, A4, Arial 11, Header & Footer Neo-Brutalism
  // ==========================================
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Arial",
            size: 22, // 11pt (22 half-points)
            color: NB_INK,
          },
        },
      },
    },
    sections: bagianWord
      .filter((b) => b.isi.length > 0)
      .map((b) => ({
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210), // A4: 210mm
              height: convertMillimetersToTwip(297), // A4: 297mm
              // Lanskap: docx menukar lebar dan tinggi sendiri (297 x 210 mm).
              orientation: b.lanskap ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: b.lanskap
              ? {
                  top: convertMillimetersToTwip(18),
                  bottom: convertMillimetersToTwip(18),
                  left: convertMillimetersToTwip(b.marginKhususMm ?? 25),
                  right: convertMillimetersToTwip(b.marginKhususMm ?? 25),
                }
              : {
                  top: convertMillimetersToTwip(18),
                  bottom: convertMillimetersToTwip(18),
                  left: convertMillimetersToTwip(15),
                  right: convertMillimetersToTwip(15),
                },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 120 },
                border: { bottom: NB_BORDER_DASHED },
                children: [
                  new TextRun({
                    text: susunan.kepalaHalaman,
                    bold: true,
                    font: "Arial",
                    size: 18, // 9pt
                    color: NB_INK,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 120 },
                border: { top: NB_BORDER_INNER },
                children: [
                  new TextRun({
                    text: "Halaman ",
                    bold: true,
                    font: "Arial",
                    size: 18,
                    color: NB_INK,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    bold: true,
                    font: "Arial",
                    size: 18,
                    color: NB_INK,
                  }),
                  new TextRun({
                    text: " dari ",
                    bold: true,
                    font: "Arial",
                    size: 18,
                    color: NB_INK,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    bold: true,
                    font: "Arial",
                    size: 18,
                    color: NB_INK,
                  }),
                ],
              }),
            ],
          }),
        },
        children: b.isi,
      })),
  });

  return await Packer.toBlob(doc);
}

/**
 * Helper untuk men-download blob di browser dengan nama file yang ditentukan
 */
export function unduhFileBlob(blob: Blob, namaFile: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
