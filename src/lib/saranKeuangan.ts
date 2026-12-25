import type { ItemHutangPiutang, TargetTabunganItem, Transaksi } from "../types";
import { bulatkanSen } from "./angkaIndonesia";
import { formatRupiah, labelKategori } from "./constants";
import { hitungUtangPiutang } from "./utangPiutang";

/**
 * SARAN KEUANGAN (Tahap 10, Des 2026)
 * Saran dan masukan atas kondisi keuangan, dihitung di perangkat dari transaksi, anggaran harian, utang piutang, dan
 * target tabungan. Tampil di dialog dari ikon profil di atas; ikon itu memberi angka saran yang belum dilihat.
 * Setiap saran punya id stabil (aturan + bulan + angka penentu), jadi angka hanya muncul lagi bila keadaannya berubah.
 */

export type TingkatSaran = "perhatian" | "saran" | "baik";

export interface SaranKeuangan {
  id: string;
  tingkat: TingkatSaran;
  judul: string;
  isi: string;
}

export interface MasukanSaran {
  transaksi: Transaksi[];
  /** Hari ini, YYYY-MM-DD. */
  hariIni: string;
  anggaranHarian?: number;
  utangPiutang?: ItemHutangPiutang[];
  targetTabungan?: TargetTabunganItem[];
  /** Hitung terkumpul satu target (memakai aturan yang sama dengan layar Target Tabungan). */
  terkumpulTarget?: (target: TargetTabunganItem) => number;
}

const URUT_TINGKAT: Record<TingkatSaran, number> = { perhatian: 0, saran: 1, baik: 2 };

function dihitung(t: Transaksi): boolean {
  return t.kategori !== "Pindah Dana" && !t.tersensor;
}

function jumlahkan(daftar: Transaksi[], jenis: Transaksi["jenis"], dana?: Transaksi["dana"]): number {
  return daftar
    .filter((t) => t.jenis === jenis && dihitung(t) && (!dana || t.dana === dana))
    .reduce((s, t) => bulatkanSen(s + (Number(t.jumlah) || 0)), 0);
}

function bulanSebelumnya(bulan: string): string {
  const [th, bl] = bulan.split("-").map(Number);
  const d = new Date(th, bl - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function selisihHari(dari: string, ke: string): number {
  return Math.round((new Date(ke).getTime() - new Date(dari).getTime()) / 86_400_000);
}

/** Pembulatan untuk id: perubahan kecil tidak memunculkan saran "baru". */
function bulatkanPersen(p: number): number {
  return Math.round(p / 5) * 5;
}

export function susunSaranKeuangan(m: MasukanSaran): SaranKeuangan[] {
  const hasil: SaranKeuangan[] = [];
  const bulan = m.hariIni.slice(0, 7);
  const tanggalKe = Number(m.hariIni.slice(8, 10)) || 1;
  const trxBulan = m.transaksi.filter((t) => t.tanggal.startsWith(bulan));

  // 1. Pengeluaran pribadi melebihi pemasukan pribadi bulan ini
  const masukPribadi = jumlahkan(trxBulan, "pemasukan", "Dana Pribadi");
  const keluarPribadi = jumlahkan(trxBulan, "pengeluaran", "Dana Pribadi");
  if (keluarPribadi > 0 && keluarPribadi > masukPribadi) {
    hasil.push({
      id: `keluar-lebih-masuk:${bulan}`,
      tingkat: "perhatian",
      judul: "Pengeluaran pribadi melebihi pemasukan",
      isi: `Bulan ini pengeluaran pribadi ${formatRupiah(keluarPribadi)}, sedangkan pemasukan pribadi ${formatRupiah(masukPribadi)}. Kurangi belanja yang bisa ditunda sampai pemasukan berikutnya masuk.`,
    });
  } else if (masukPribadi > 0) {
    // 2. Porsi yang tersisih dari pemasukan pribadi
    const sisaPersen = ((masukPribadi - keluarPribadi) / masukPribadi) * 100;
    if (sisaPersen >= 20) {
      hasil.push({
        id: `sisih-baik:${bulan}`,
        tingkat: "baik",
        judul: "Pemasukan masih tersisa banyak",
        isi: `Sekitar ${Math.round(sisaPersen)}% pemasukan pribadi bulan ini belum terpakai. Pertimbangkan memindahkan sebagian ke tabungan atau target tabungan.`,
      });
    }
  }

  // 3. Pengeluaran pribadi naik dibanding bulan lalu pada tanggal yang sama
  const bulanLalu = bulanSebelumnya(bulan);
  const batasTanggalLalu = `${bulanLalu}-${String(tanggalKe).padStart(2, "0")}`;
  const keluarLaluSampaiTanggal = jumlahkan(
    m.transaksi.filter((t) => t.tanggal.startsWith(bulanLalu) && t.tanggal <= batasTanggalLalu),
    "pengeluaran",
    "Dana Pribadi"
  );
  if (keluarLaluSampaiTanggal > 0 && keluarPribadi > keluarLaluSampaiTanggal * 1.2) {
    const naik = ((keluarPribadi - keluarLaluSampaiTanggal) / keluarLaluSampaiTanggal) * 100;
    hasil.push({
      id: `naik-dari-lalu:${bulan}:${bulatkanPersen(naik)}`,
      tingkat: "saran",
      judul: "Pengeluaran lebih cepat dari bulan lalu",
      isi: `Sampai tanggal ${tanggalKe}, pengeluaran pribadi ${Math.round(naik)}% lebih besar daripada bulan lalu pada tanggal yang sama (${formatRupiah(keluarLaluSampaiTanggal)}).`,
    });
  }

  // 4. Satu kategori menyerap porsi besar pengeluaran pribadi
  if (keluarPribadi > 0) {
    const perKategori = new Map<string, number>();
    for (const t of trxBulan) {
      if (t.jenis !== "pengeluaran" || t.dana !== "Dana Pribadi" || !dihitung(t)) continue;
      const k = t.kategori || "Lainnya";
      perKategori.set(k, (perKategori.get(k) ?? 0) + (Number(t.jumlah) || 0));
    }
    const [kategoriBesar, nilaiBesar] = [...perKategori.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    const porsi = (nilaiBesar / keluarPribadi) * 100;
    if (kategoriBesar && porsi >= 40 && perKategori.size > 1 && kategoriBesar !== "Tabungan") {
      hasil.push({
        id: `kategori-besar:${bulan}:${kategoriBesar}`,
        tingkat: "saran",
        judul: `${labelKategori(kategoriBesar)} paling banyak menyerap uang`,
        isi: `${labelKategori(kategoriBesar)} memakai ${Math.round(porsi)}% pengeluaran pribadi bulan ini (${formatRupiah(nilaiBesar)}). Periksa apakah ada yang bisa dikurangi di kategori ini.`,
      });
    }
  }

  // 5. Anggaran harian terlampaui
  const anggaran = m.anggaranHarian ?? 0;
  if (anggaran > 0) {
    const perHari = new Map<string, number>();
    for (const t of trxBulan) {
      if (t.jenis !== "pengeluaran" || !dihitung(t)) continue;
      perHari.set(t.tanggal, (perHari.get(t.tanggal) ?? 0) + (Number(t.jumlah) || 0));
    }
    const hariLewat = [...perHari.values()].filter((v) => bulatkanSen(v) > anggaran).length;
    if (hariLewat >= 3) {
      hasil.push({
        id: `anggaran-lewat:${bulan}:${hariLewat}`,
        tingkat: "perhatian",
        judul: "Anggaran harian sering terlampaui",
        isi: `Bulan ini pengeluaran melewati anggaran harian ${formatRupiah(anggaran)} pada ${hariLewat} hari. Sesuaikan anggarannya di Grafik bila memang sudah tidak cocok.`,
      });
    }
  }

  // 6. Utang yang lewat jatuh tempo
  const hitunganUtang = hitungUtangPiutang(m.utangPiutang ?? [], m.transaksi, m.hariIni);
  const lewatTempo = (m.utangPiutang ?? []).filter((u) => hitunganUtang.get(u.id)?.lewatTempo);
  const utangLewat = lewatTempo.filter((u) => u.jenis === "utang");
  const piutangLewat = lewatTempo.filter((u) => u.jenis === "piutang");
  if (utangLewat.length > 0) {
    const sisa = bulatkanSen(utangLewat.reduce((s, u) => s + (hitunganUtang.get(u.id)?.sisa ?? 0), 0));
    hasil.push({
      id: `utang-lewat:${utangLewat.map((u) => u.id).sort().join(",")}`,
      tingkat: "perhatian",
      judul: "Ada utang yang lewat jatuh tempo",
      isi: `${utangLewat.length} utang sudah lewat jatuh tempo dengan sisa ${formatRupiah(sisa)}. Catat cicilan atau ubah jatuh temponya di Utang Piutang.`,
    });
  }
  if (piutangLewat.length > 0) {
    hasil.push({
      id: `piutang-lewat:${piutangLewat.map((u) => u.id).sort().join(",")}`,
      tingkat: "saran",
      judul: "Ada piutang yang belum kembali",
      isi: `${piutangLewat.length} piutang sudah lewat jatuh tempo. Bila perlu, hubungi orang yang meminjam.`,
    });
  }

  // 7. Target tabungan yang tenggatnya dekat
  for (const target of m.targetTabungan ?? []) {
    if (!m.terkumpulTarget || target.targetJumlah <= 0) continue;
    const terkumpul = m.terkumpulTarget(target);
    const persen = (terkumpul / target.targetJumlah) * 100;
    const sisaHari = selisihHari(m.hariIni, target.tenggat);
    if (persen >= 100) continue;
    if (sisaHari >= 0 && sisaHari <= 30 && persen < 80) {
      const kurang = target.targetJumlah - terkumpul;
      const perHari = sisaHari > 0 ? kurang / sisaHari : kurang;
      hasil.push({
        id: `target-dekat:${target.id}:${bulatkanPersen(persen)}`,
        tingkat: "saran",
        judul: `Target "${target.nama}" tinggal ${sisaHari} hari`,
        isi: `Baru terkumpul ${Math.round(persen)}%. Supaya tercapai, sisihkan sekitar ${formatRupiah(Math.ceil(perHari))} per hari.`,
      });
    } else if (sisaHari > 30 && persen >= 50) {
      hasil.push({
        id: `target-baik:${target.id}:${bulatkanPersen(persen)}`,
        tingkat: "baik",
        judul: `Target "${target.nama}" berjalan baik`,
        isi: `Sudah terkumpul ${Math.round(persen)}% dengan ${sisaHari} hari tersisa.`,
      });
    }
  }

  return hasil.sort((a, b) => URUT_TINGKAT[a.tingkat] - URUT_TINGKAT[b.tingkat]);
}
