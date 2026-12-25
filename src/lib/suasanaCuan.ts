/** Suasana hati dan kalimat Cuan di Riwayat, dihitung dari catatan pengguna sendiri. */
import type { BahasaId } from "./preferensiAplikasi";

export type SuasanaCuan = "senang" | "cemas" | "tidur";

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

export function bacaSuasanaCuan(k: KeadaanKeuangan): { suasana: SuasanaCuan; kalimat: string[] } {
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

  return { suasana: lebih || tekor ? "cemas" : malam ? "tidur" : "senang", kalimat };
}
