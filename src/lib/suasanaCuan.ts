/** Suasana hati dan kalimat Cuan di Riwayat, dihitung dari catatan pengguna sendiri. */
import type { BahasaId } from "./preferensiAplikasi";

export type SuasanaCuan = "senang" | "cemas" | "tidur";

/**
 * Fase wajah Cuan: 1 paling muda dan bersih, 4 paling brewokan (cewek: berkerut dan beruban).
 * Fase 1 dan 2 selalu berpasangan dengan gerak gembira, fase 3 dan 4 dengan gerak cemas.
 */
export type FaseCuan = 1 | 2 | 3 | 4;

/** Sisa uang bulan ini yang membuat wajah Cuan kembali muda, dibanding uang masuk. */
const SISA_SEHAT = 0.3;
/** Uang keluar sebesar ini dibanding uang masuk membuat Cuan brewokan penuh. */
const TEKOR_BERAT = 1.25;

export function faseKeuangan(k: Pick<KeadaanKeuangan, "keluarHariIni" | "anggaran" | "masukBulanIni" | "keluarBulanIni">): FaseCuan {
  const lebih = k.anggaran > 0 && k.keluarHariIni > k.anggaran;
  const tekor = k.keluarBulanIni > k.masukBulanIni;
  // Sebelum ada uang masuk bulan ini, besarnya tekor belum bisa dinilai.
  if (tekor && (lebih || (k.masukBulanIni > 0 && k.keluarBulanIni >= k.masukBulanIni * TEKOR_BERAT))) return 4;
  if (tekor || lebih) return 3;
  return k.masukBulanIni > 0 && k.masukBulanIni - k.keluarBulanIni >= k.masukBulanIni * SISA_SEHAT ? 1 : 2;
}

export interface KeadaanKeuangan {
  jam: number;
  jumlahCatatanHariIni: number;
  keluarHariIni: number;
  /** 0 bila anggaran harian belum diatur. */
  anggaran: number;
  masukBulanIni: number;
  keluarBulanIni: number;
  formatUang: (nominal: number) => string;
  bahasa: BahasaId;
}

export function bacaSuasanaCuan(k: KeadaanKeuangan): { suasana: SuasanaCuan; fase: FaseCuan; kalimat: string[] } {
  const en = k.bahasa === "en";
  const lebih = k.anggaran > 0 && k.keluarHariIni > k.anggaran;
  const tekor = k.keluarBulanIni > k.masukBulanIni && k.keluarBulanIni > 0;
  const malam = k.jam >= 22 || k.jam < 5;
  const kalimat: string[] = [];

  if (lebih) {
    const selisih = k.formatUang(k.keluarHariIni - k.anggaran);
    kalimat.push(en ? `Oops, today is ${selisih} over budget.` : `Waduh, hari ini lewat anggaran ${selisih}.`);
  }
  // Kabar yang membuat Cuan cemas disebut dulu, supaya raut dan kalimatnya cocok.
  if (tekor) {
    kalimat.push(en ? "This month's spending is above income." : "Bulan ini uang keluar lebih besar dari uang masuk.");
  }
  if (malam) {
    kalimat.push(en ? "Zzz… log today's spending before bed." : "Zzz… catat dulu belanja hari ini sebelum tidur.");
  }
  if (k.jumlahCatatanHariIni === 0) {
    if (!malam) kalimat.push(en ? "No records today yet. Bought anything?" : "Hari ini belum ada catatan. Tadi beli apa?");
  } else if (!lebih && k.anggaran > 0) {
    const persen = Math.round((k.keluarHariIni / k.anggaran) * 100);
    kalimat.push(en ? `Only ${persen}% of today's budget used. Nice!` : `Anggaran hari ini baru terpakai ${persen}%. Mantap!`);
  } else if (!lebih) {
    kalimat.push(en ? `${k.jumlahCatatanHariIni} records today. Well done!` : `Sudah ada ${k.jumlahCatatanHariIni} catatan hari ini. Rajin!`);
  }
  if (!tekor && k.masukBulanIni > 0) {
    const sisa = k.formatUang(k.masukBulanIni - k.keluarBulanIni);
    kalimat.push(en ? `This month still has ${sisa} left.` : `Bulan ini masih tersisa ${sisa}.`);
  }
  if (lebih || tekor) {
    kalimat.push(en ? "It's okay. Let's save more tomorrow!" : "Tidak apa-apa. Yuk, besok kita lebih hemat!");
  } else if (!malam && k.masukBulanIni > 0) {
    kalimat.push(en ? "Your money looks healthy. Keep it up!" : "Keuanganmu sehat. Pertahankan, ya!");
  }
  kalimat.push(en ? "Small savings grow. Keep going!" : "Sedikit demi sedikit, lama-lama jadi bukit!");

  return { suasana: lebih || tekor ? "cemas" : malam ? "tidur" : "senang", fase: faseKeuangan(k), kalimat };
}
