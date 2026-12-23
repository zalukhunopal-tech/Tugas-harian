/**
 * OLAH CITRA UNTUK OCR (Tahap 12, Des 2026)
 *
 * Fungsi murni pada larik abu-abu 8-bit (tanpa Canvas/DOM), supaya alur yang sama dipakai di aplikasi
 * (lihat ocrPraPemrosesan.ts) dan di uji Node (scripts/uji_ocr_foto_hp.ts). Urutannya untuk foto bukti dari HP:
 * 1. ubah ke abu-abu, 2. ratakan cahaya (bayangan, sudut gelap), 3. potong ke kertas, 4. luruskan kemiringan,
 * 5. sesuaikan ukuran supaya tinggi huruf cocok untuk Tesseract, 6. rentangkan kontras (persentil, tahan bintik),
 * dan bila perlu 7. ubah ke hitam-putih adaptif (Sauvola) untuk bacaan kedua.
 */

export interface CitraAbu {
  data: Uint8ClampedArray;
  lebar: number;
  tinggi: number;
}

export function buatCitra(lebar: number, tinggi: number, isi = 255): CitraAbu {
  const data = new Uint8ClampedArray(lebar * tinggi);
  if (isi !== 0) data.fill(isi);
  return { data, lebar, tinggi };
}

/** RGBA (ImageData, sharp raw 4 kanal) ke abu-abu. Piksel transparan dianggap putih. */
export function rgbaKeAbu(rgba: Uint8ClampedArray | Uint8Array, lebar: number, tinggi: number, kanal = 4): CitraAbu {
  const out = buatCitra(lebar, tinggi, 0);
  const n = lebar * tinggi;
  for (let i = 0, j = 0; i < n; i++, j += kanal) {
    if (kanal === 1) {
      out.data[i] = rgba[j];
      continue;
    }
    const lum = 0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.0722 * rgba[j + 2];
    const a = kanal === 4 ? rgba[j + 3] / 255 : 1;
    out.data[i] = lum * a + 255 * (1 - a);
  }
  return out;
}

/** Abu-abu ke RGBA (untuk dikembalikan ke Canvas). */
export function abuKeRgba(c: CitraAbu, tujuan?: Uint8ClampedArray): Uint8ClampedArray {
  const out = tujuan ?? new Uint8ClampedArray(c.lebar * c.tinggi * 4);
  for (let i = 0, j = 0; i < c.data.length; i++, j += 4) {
    const v = c.data[i];
    out[j] = v;
    out[j + 1] = v;
    out[j + 2] = v;
    out[j + 3] = 255;
  }
  return out;
}

/** Ubah ukuran bilinear. */
export function ubahUkuran(c: CitraAbu, lebarBaru: number, tinggiBaru: number): CitraAbu {
  lebarBaru = Math.max(1, Math.round(lebarBaru));
  tinggiBaru = Math.max(1, Math.round(tinggiBaru));
  if (lebarBaru === c.lebar && tinggiBaru === c.tinggi) return { data: c.data.slice(), lebar: c.lebar, tinggi: c.tinggi };
  const out = buatCitra(lebarBaru, tinggiBaru, 0);
  const sx = c.lebar / lebarBaru;
  const sy = c.tinggi / tinggiBaru;
  // Perkecilan besar: rata-rata kotak supaya garis tipis tidak hilang.
  if (sx >= 2 || sy >= 2) {
    for (let y = 0; y < tinggiBaru; y++) {
      const y0 = Math.floor(y * sy);
      const y1 = Math.min(c.tinggi, Math.max(y0 + 1, Math.floor((y + 1) * sy)));
      for (let x = 0; x < lebarBaru; x++) {
        const x0 = Math.floor(x * sx);
        const x1 = Math.min(c.lebar, Math.max(x0 + 1, Math.floor((x + 1) * sx)));
        let s = 0;
        for (let yy = y0; yy < y1; yy++) {
          const b = yy * c.lebar;
          for (let xx = x0; xx < x1; xx++) s += c.data[b + xx];
        }
        out.data[y * lebarBaru + x] = s / ((y1 - y0) * (x1 - x0));
      }
    }
    return out;
  }
  for (let y = 0; y < tinggiBaru; y++) {
    const fy = Math.min(c.tinggi - 1, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(c.tinggi - 1, y0 + 1);
    const dy = fy - y0;
    for (let x = 0; x < lebarBaru; x++) {
      const fx = Math.min(c.lebar - 1, Math.max(0, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(c.lebar - 1, x0 + 1);
      const dx = fx - x0;
      const a = c.data[y0 * c.lebar + x0];
      const b = c.data[y0 * c.lebar + x1];
      const d = c.data[y1 * c.lebar + x0];
      const e = c.data[y1 * c.lebar + x1];
      out.data[y * lebarBaru + x] = (a * (1 - dx) + b * dx) * (1 - dy) + (d * (1 - dx) + e * dx) * dy;
    }
  }
  return out;
}

function kaburKotak(data: Float32Array, lebar: number, tinggi: number, r: number): Float32Array {
  if (r < 1) return data;
  const tmp = new Float32Array(data.length);
  const out = new Float32Array(data.length);
  for (let y = 0; y < tinggi; y++) {
    let s = 0;
    const b = y * lebar;
    for (let x = -r; x <= r; x++) s += data[b + Math.min(lebar - 1, Math.max(0, x))];
    for (let x = 0; x < lebar; x++) {
      tmp[b + x] = s / (2 * r + 1);
      s += data[b + Math.min(lebar - 1, x + r + 1)] - data[b + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < lebar; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(tinggi - 1, Math.max(0, y)) * lebar + x];
    for (let y = 0; y < tinggi; y++) {
      out[y * lebar + x] = s / (2 * r + 1);
      s += tmp[Math.min(tinggi - 1, y + r + 1) * lebar + x] - tmp[Math.max(0, y - r) * lebar + x];
    }
  }
  return out;
}

function maksLokal(data: Float32Array, lebar: number, tinggi: number, r: number): Float32Array {
  const tmp = new Float32Array(data.length);
  const out = new Float32Array(data.length);
  for (let y = 0; y < tinggi; y++) {
    const b = y * lebar;
    for (let x = 0; x < lebar; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(lebar - 1, x + r); k++) if (data[b + k] > m) m = data[b + k];
      tmp[b + x] = m;
    }
  }
  for (let x = 0; x < lebar; x++) {
    for (let y = 0; y < tinggi; y++) {
      let m = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(tinggi - 1, y + r); k++) if (tmp[k * lebar + x] > m) m = tmp[k * lebar + x];
      out[y * lebar + x] = m;
    }
  }
  return out;
}

/**
 * Ratakan cahaya: perkirakan latar kertas (maksimum lokal lalu dikaburkan, pada salinan kecil) dan bagi setiap
 * piksel dengannya. Bayangan tangan, sudut gelap, dan kertas kekuningan jadi putih rata, huruf tetap gelap.
 */
export function ratakanCahaya(c: CitraAbu, topeng?: CitraAbu): CitraAbu {
  const skala = Math.max(1, Math.round(Math.max(c.lebar, c.tinggi) / 160));
  // Area di luar kertas (topeng) tidak ikut menentukan warna latar, lalu dibuat putih.
  let sumber = c;
  if (topeng) {
    sumber = buatCitra(c.lebar, c.tinggi, 0);
    for (let i = 0; i < c.data.length; i++) sumber.data[i] = topeng.data[i] > 127 ? 0 : c.data[i];
  }
  const kecil = ubahUkuran(sumber, Math.ceil(c.lebar / skala), Math.ceil(c.tinggi / skala));
  let f: Float32Array = Float32Array.from(kecil.data);
  f = maksLokal(f, kecil.lebar, kecil.tinggi, 3);
  f = kaburKotak(f, kecil.lebar, kecil.tinggi, 4);
  const latarKecil: CitraAbu = { data: Uint8ClampedArray.from(f), lebar: kecil.lebar, tinggi: kecil.tinggi };
  const latar = ubahUkuran(latarKecil, c.lebar, c.tinggi);
  const out = buatCitra(c.lebar, c.tinggi, 0);
  for (let i = 0; i < c.data.length; i++) {
    if (topeng && topeng.data[i] > 127) {
      out.data[i] = 255;
      continue;
    }
    const l = Math.max(24, latar.data[i]);
    out.data[i] = Math.min(255, (c.data[i] / l) * 255);
  }
  return out;
}

/** Ambang Otsu dari histogram. */
export function ambangOtsu(c: CitraAbu): number {
  const h = new Float64Array(256);
  for (let i = 0; i < c.data.length; i++) h[c.data[i]]++;
  const total = c.data.length;
  let jumlah = 0;
  for (let i = 0; i < 256; i++) jumlah += i * h[i];
  let sB = 0;
  let wB = 0;
  let terbaik = 0;
  let ambang = 128;
  for (let t = 0; t < 256; t++) {
    wB += h[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sB += t * h[t];
    const mB = sB / wB;
    const mF = (jumlah - sB) / wF;
    const antar = wB * wF * (mB - mF) * (mB - mF);
    if (antar > terbaik) {
      terbaik = antar;
      ambang = t;
    }
  }
  return ambang;
}

/**
 * Pisahkan kertas dari meja: area gelap yang tersambung ke tepi foto (meja, lantai, jari di pinggir) diganti warna
 * kertas, lalu foto dipotong ke kotak kertas. Huruf tidak tersentuh karena dikelilingi tepi kertas yang terang.
 * Bila tidak ada latar gelap yang jelas (mis. hasil pindai), gambar dikembalikan apa adanya.
 */
export function pisahkanKertas(c: CitraAbu): { citra: CitraAbu; dipotong: boolean; topeng?: CitraAbu } {
  const skala = Math.max(1, Math.max(c.lebar, c.tinggi) / 400);
  const k = ubahUkuran(c, c.lebar / skala, c.tinggi / skala);
  const ambang = ambangOtsu(k);
  // Latar harus jelas lebih gelap dari kertas.
  let jumlahTerang = 0;
  let totalTerang = 0;
  let totalGelap = 0;
  for (let i = 0; i < k.data.length; i++) {
    if (k.data[i] > ambang) {
      jumlahTerang++;
      totalTerang += k.data[i];
    } else totalGelap += k.data[i];
  }
  const rataTerang = jumlahTerang ? totalTerang / jumlahTerang : 255;
  const rataGelap = k.data.length - jumlahTerang ? totalGelap / (k.data.length - jumlahTerang) : 0;
  if (rataTerang - rataGelap < 50) return { citra: c, dipotong: false };

  const latar = new Uint8Array(k.data.length);
  const antre: number[] = [];
  const dorong = (x: number, y: number) => {
    const i = y * k.lebar + x;
    if (!latar[i] && k.data[i] <= ambang) {
      latar[i] = 1;
      antre.push(i);
    }
  };
  for (let x = 0; x < k.lebar; x++) {
    dorong(x, 0);
    dorong(x, k.tinggi - 1);
  }
  for (let y = 0; y < k.tinggi; y++) {
    dorong(0, y);
    dorong(k.lebar - 1, y);
  }
  while (antre.length) {
    const i = antre.pop()!;
    const x = i % k.lebar;
    const y = (i - x) / k.lebar;
    if (x > 0) dorong(x - 1, y);
    if (x < k.lebar - 1) dorong(x + 1, y);
    if (y > 0) dorong(x, y - 1);
    if (y < k.tinggi - 1) dorong(x, y + 1);
  }
  let porsiLatar = 0;
  let x0 = k.lebar;
  let y0 = k.tinggi;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < k.tinggi; y++) {
    for (let x = 0; x < k.lebar; x++) {
      if (latar[y * k.lebar + x]) porsiLatar++;
      else {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  porsiLatar /= k.data.length;
  if (porsiLatar < 0.03 || porsiLatar > 0.85 || x1 < 0) return { citra: c, dipotong: false };

  // Pelebaran dua piksel kecil supaya tepi kertas yang berbayang ikut tertutup.
  let latarLebar = new Uint8Array(latar);
  for (let ulang = 0; ulang < 2; ulang++) {
    const dasar = latarLebar;
    latarLebar = new Uint8Array(dasar);
    for (let y = 1; y < k.tinggi - 1; y++)
      for (let x = 1; x < k.lebar - 1; x++) {
        const i = y * k.lebar + x;
        if (!dasar[i] && (dasar[i - 1] || dasar[i + 1] || dasar[i - k.lebar] || dasar[i + k.lebar])) latarLebar[i] = 1;
      }
  }

  const ax = Math.max(0, Math.floor(x0 * skala));
  const ay = Math.max(0, Math.floor(y0 * skala));
  const bx = Math.min(c.lebar, Math.ceil((x1 + 1) * skala));
  const by = Math.min(c.tinggi, Math.ceil((y1 + 1) * skala));
  const warnaKertas = Math.round(rataTerang);
  const out = buatCitra(bx - ax, by - ay, 0);
  const topeng = buatCitra(bx - ax, by - ay, 0);
  for (let y = ay; y < by; y++) {
    const ky = Math.min(k.tinggi - 1, Math.floor(y / skala));
    for (let x = ax; x < bx; x++) {
      const kx = Math.min(k.lebar - 1, Math.floor(x / skala));
      const i = (y - ay) * out.lebar + (x - ax);
      if (latarLebar[ky * k.lebar + kx]) {
        out.data[i] = warnaKertas;
        topeng.data[i] = 255;
      } else out.data[i] = c.data[y * c.lebar + x];
    }
  }
  return { citra: out, dipotong: true, topeng };
}

/**
 * Perkirakan kemiringan teks (derajat, -12..12; positif = teks turun ke kanan, sama dengan arah putar sharp)
 * dengan profil proyeksi: pada sudut yang benar, baris teks
 * jatuh di baris piksel yang sama sehingga ragam jumlah piksel gelap per baris paling besar.
 */
export function perkirakanKemiringan(c: CitraAbu): number {
  const skala = Math.max(1, Math.max(c.lebar, c.tinggi) / 700);
  const k = ubahUkuran(c, c.lebar / skala, c.tinggi / skala);
  const ambang = Math.min(200, ambangOtsu(k));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < k.tinggi; y++) {
    for (let x = 0; x < k.lebar; x++) {
      if (k.data[y * k.lebar + x] < ambang) {
        xs.push(x - k.lebar / 2);
        ys.push(y - k.tinggi / 2);
      }
    }
  }
  if (xs.length < 200 || xs.length > k.lebar * k.tinggi * 0.5) return 0;
  const tinggiBin = Math.ceil(Math.hypot(k.lebar, k.tinggi)) + 4;
  const nilai = (deg: number): number => {
    const r = (deg * Math.PI) / 180;
    const sin = Math.sin(r);
    const cos = Math.cos(r);
    const bin = new Float64Array(tinggiBin);
    for (let i = 0; i < xs.length; i++) {
      const yy = Math.round(-xs[i] * sin + ys[i] * cos + tinggiBin / 2);
      if (yy >= 0 && yy < tinggiBin) bin[yy]++;
    }
    let s = 0;
    for (let i = 1; i < tinggiBin; i++) {
      const d = bin[i] - bin[i - 1];
      s += d * d;
    }
    return s;
  };
  let terbaik = 0;
  let nilaiTerbaik = nilai(0);
  for (let d = -12; d <= 12; d += 0.5) {
    const v = nilai(d);
    if (v > nilaiTerbaik) {
      nilaiTerbaik = v;
      terbaik = d;
    }
  }
  const kasar = terbaik;
  for (let d = kasar - 0.5; d <= kasar + 0.5; d += 0.1) {
    const v = nilai(d);
    if (v > nilaiTerbaik) {
      nilaiTerbaik = v;
      terbaik = d;
    }
  }
  return Math.round(terbaik * 10) / 10;
}

/** Putar gambar (derajat, searah jarum jam positif) dengan sudut terisi putih. */
export function putar(c: CitraAbu, deg: number, isi?: number): CitraAbu {
  if (Math.abs(deg) < 0.15) return c;
  if (isi === undefined) {
    // Warna kertas: persentil 90 kecerahan, supaya sudut hasil putaran tidak tampak sebagai tepi tajam.
    const h = new Uint32Array(256);
    for (let i = 0; i < c.data.length; i++) h[c.data[i]]++;
    let acc = 0;
    isi = 255;
    for (let v = 255; v >= 0; v--) {
      acc += h[v];
      if (acc >= c.data.length * 0.1) {
        isi = v;
        break;
      }
    }
  }
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const lb = Math.ceil(Math.abs(c.lebar * cos) + Math.abs(c.tinggi * sin));
  const tb = Math.ceil(Math.abs(c.lebar * sin) + Math.abs(c.tinggi * cos));
  const out = buatCitra(lb, tb, isi);
  const cx = c.lebar / 2;
  const cy = c.tinggi / 2;
  const ox = lb / 2;
  const oy = tb / 2;
  for (let y = 0; y < tb; y++) {
    for (let x = 0; x < lb; x++) {
      const dx = x - ox;
      const dy = y - oy;
      const sx = dx * cos + dy * sin + cx;
      const sy = -dx * sin + dy * cos + cy;
      if (sx < 0 || sy < 0 || sx > c.lebar - 1 || sy > c.tinggi - 1) continue;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(c.lebar - 1, x0 + 1);
      const y1 = Math.min(c.tinggi - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const a = c.data[y0 * c.lebar + x0];
      const b = c.data[y0 * c.lebar + x1];
      const d = c.data[y1 * c.lebar + x0];
      const e = c.data[y1 * c.lebar + x1];
      out.data[y * lb + x] = (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
    }
  }
  return out;
}

/** Rentang kontras dengan persentil 1% dan 99% (tahan terhadap bintik dan pantulan). */
export function rentangkanKontras(c: CitraAbu): CitraAbu {
  const h = new Uint32Array(256);
  for (let i = 0; i < c.data.length; i++) h[c.data[i]]++;
  const n = c.data.length;
  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let i = 0; i < 256; i++) {
    acc += h[i];
    if (acc >= n * 0.01) {
      lo = i;
      break;
    }
  }
  acc = 0;
  for (let i = 255; i >= 0; i--) {
    acc += h[i];
    if (acc >= n * 0.01) {
      hi = i;
      break;
    }
  }
  if (hi - lo < 30) return c;
  const out = buatCitra(c.lebar, c.tinggi, 0);
  for (let i = 0; i < n; i++) out.data[i] = ((c.data[i] - lo) / (hi - lo)) * 255;
  return out;
}

/** Penajaman ringan (unsharp mask) untuk foto yang sedikit buram. */
export function tajamkan(c: CitraAbu, jumlah = 0.8, r = 1): CitraAbu {
  const kabur = kaburKotak(Float32Array.from(c.data), c.lebar, c.tinggi, r);
  const out = buatCitra(c.lebar, c.tinggi, 0);
  for (let i = 0; i < c.data.length; i++) out.data[i] = c.data[i] + jumlah * (c.data[i] - kabur[i]);
  return out;
}

/**
 * Hitam-putih adaptif Sauvola (citra integral). Kuat untuk kertas termal pudar dan cahaya tidak rata.
 * jendela kira-kira 2 sampai 3 kali tinggi huruf.
 */
export function binerSauvola(c: CitraAbu, jendela = 31, k = 0.2): CitraAbu {
  const w = c.lebar;
  const h = c.tinggi;
  const r = Math.max(3, Math.floor(jendela / 2));
  const out = buatCitra(w, h, 0);
  // Dikerjakan per pita 256 baris supaya memori kecil di HP (citra integral hanya untuk pita + jendela).
  const PITA = 256;
  for (let p0 = 0; p0 < h; p0 += PITA) {
    const p1 = Math.min(h, p0 + PITA);
    const a0 = Math.max(0, p0 - r);
    const a1 = Math.min(h, p1 + r + 1);
    const tinggiA = a1 - a0;
    const s1 = new Float64Array((w + 1) * (tinggiA + 1));
    const s2 = new Float64Array((w + 1) * (tinggiA + 1));
    for (let yy = 0; yy < tinggiA; yy++) {
      let a = 0;
      let b = 0;
      const baris = (a0 + yy) * w;
      for (let x = 0; x < w; x++) {
        const v = c.data[baris + x];
        a += v;
        b += v * v;
        s1[(yy + 1) * (w + 1) + x + 1] = s1[yy * (w + 1) + x + 1] + a;
        s2[(yy + 1) * (w + 1) + x + 1] = s2[yy * (w + 1) + x + 1] + b;
      }
    }
    for (let y = p0; y < p1; y++) {
      const ya = Math.max(0, y - r) - a0;
      const yb = Math.min(h, y + r + 1) - a0;
      for (let x = 0; x < w; x++) {
        const xa = Math.max(0, x - r);
        const xb = Math.min(w, x + r + 1);
        const n = (yb - ya) * (xb - xa);
        const i1 = yb * (w + 1) + xb;
        const i2 = ya * (w + 1) + xb;
        const i3 = yb * (w + 1) + xa;
        const i4 = ya * (w + 1) + xa;
        const m = (s1[i1] - s1[i2] - s1[i3] + s1[i4]) / n;
        const v = (s2[i1] - s2[i2] - s2[i3] + s2[i4]) / n - m * m;
        const sd = Math.sqrt(Math.max(0, v));
        const t = m * (1 + k * (sd / 128 - 1));
        out.data[y * w + x] = c.data[y * w + x] > t ? 255 : 0;
      }
    }
  }
  return out;
}

/**
 * Perkirakan tinggi huruf (piksel) dari jarak antarbaris teks pada profil proyeksi. 0 bila tidak terbaca.
 */
export function perkirakanTinggiHuruf(c: CitraAbu): number {
  const ambang = Math.min(200, ambangOtsu(c));
  const baris = new Float32Array(c.tinggi);
  for (let y = 0; y < c.tinggi; y++) {
    let s = 0;
    for (let x = 0; x < c.lebar; x++) if (c.data[y * c.lebar + x] < ambang) s++;
    baris[y] = s;
  }
  const maks = baris.reduce((a, b) => Math.max(a, b), 0);
  if (maks === 0) return 0;
  const tinggiBaris: number[] = [];
  let mulai = -1;
  for (let y = 0; y <= c.tinggi; y++) {
    const ada = y < c.tinggi && baris[y] > maks * 0.05;
    if (ada && mulai < 0) mulai = y;
    if (!ada && mulai >= 0) {
      if (y - mulai >= 3) tinggiBaris.push(y - mulai);
      mulai = -1;
    }
  }
  if (tinggiBaris.length < 2) return 0;
  tinggiBaris.sort((a, b) => a - b);
  return tinggiBaris[Math.floor(tinggiBaris.length / 2)];
}

export interface HasilOlahOcr {
  /** Abu-abu bersih (bacaan pertama). */
  abu: CitraAbu;
  /** Hitam-putih adaptif dari citra yang sama (bacaan kedua bila bacaan pertama meragukan). */
  biner: () => CitraAbu;
  kemiringan: number;
  dipotong: boolean;
  skala: number;
}

/**
 * Alur lengkap untuk foto bukti transaksi. maksDimensi membatasi ukuran akhir (memori HP).
 * Tinggi huruf disasar sekitar 32 piksel (rentang terbaik model LSTM Tesseract).
 */
export function olahCitraOcr(masukan: CitraAbu, maksDimensi = 2200, tinggiSasaran = 32): HasilOlahOcr {
  // Kerjakan pada salinan paling besar 2400 px supaya cepat di HP.
  let c = masukan;
  const awal = Math.max(c.lebar, c.tinggi);
  if (awal > 2400) c = ubahUkuran(c, (c.lebar * 2400) / awal, (c.tinggi * 2400) / awal);

  const potong = pisahkanKertas(c);
  c = potong.citra;
  // Kemiringan dihitung sebelum cahaya diratakan; tepi kertas sudah diganti warna kertas.
  const kemiringan = perkirakanKemiringan(c);

  // Tahap 13: tinggi huruf diperkirakan dari salinan kecil yang sudah diluruskan, lalu gambar diubah ukurannya
  // SEKALI di awal. Foto HP biasanya diperkecil di sini, jadi langkah berikutnya (dan Tesseract) bekerja lebih ringan.
  const skalaKecil = Math.max(1, Math.max(c.lebar, c.tinggi) / 1200);
  const kecil = putar(ubahUkuran(c, c.lebar / skalaKecil, c.tinggi / skalaKecil), -kemiringan, potong.dipotong ? undefined : 255);
  const tinggiKecil = perkirakanTinggiHuruf(kecil);
  const tinggiHuruf = tinggiKecil * skalaKecil;
  let skala = 1;
  if (tinggiKecil > 0) {
    skala = Math.min(3, Math.max(0.4, tinggiSasaran / tinggiHuruf));
  } else if (Math.max(c.lebar, c.tinggi) < 1200) {
    skala = 1200 / Math.max(c.lebar, c.tinggi);
  }
  const rad = (Math.abs(kemiringan) * Math.PI) / 180;
  const lebarPutar = c.lebar * Math.cos(rad) + c.tinggi * Math.sin(rad);
  const tinggiPutar = c.lebar * Math.sin(rad) + c.tinggi * Math.cos(rad);
  const terbesar = Math.max(lebarPutar, tinggiPutar) * skala;
  if (terbesar > maksDimensi) skala *= maksDimensi / terbesar;
  if (Math.abs(skala - 1) > 0.05) c = ubahUkuran(c, c.lebar * skala, c.tinggi * skala);
  c = putar(c, -kemiringan, potong.dipotong ? undefined : 255);

  // Topeng latar diputar pada ukuran kecil lalu diperbesar ke ukuran akhir (lebih hemat daripada memutar penuh).
  let topeng: CitraAbu | undefined;
  if (potong.topeng) {
    const t = potong.topeng;
    const sk = Math.max(1, Math.max(t.lebar, t.tinggi) / 600);
    topeng = ubahUkuran(putar(ubahUkuran(t, t.lebar / sk, t.tinggi / sk), -kemiringan, 255), c.lebar, c.tinggi);
  }
  c = ratakanCahaya(c, topeng);

  c = rentangkanKontras(c);
  if (skala > 1.3) c = tajamkan(c, 0.6, 1);
  const abu = c;
  let simpanBiner: CitraAbu | null = null;
  const tinggiAkhir = Math.max(12, Math.round((tinggiHuruf || 20) * skala));
  return {
    abu,
    biner: () => (simpanBiner ??= binerSauvola(abu, Math.max(15, tinggiAkhir * 2 + 1), 0.25)),
    kemiringan,
    dipotong: potong.dipotong,
    skala,
  };
}
