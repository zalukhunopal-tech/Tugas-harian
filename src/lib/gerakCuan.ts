/**
 * Penggerak gambar Cuan: satu gambar tajam dilenturkan seperti boneka (kepala mengangguk, lengan melambai, badan
 * bernapas) langsung di layar dengan WebGL. Geraknya mengikuti kecepatan layar HP, jadi halus tanpa ratusan bingkai gambar.
 */

/** Bagian gambar yang bergerak bolak-balik. Semua ukuran dalam piksel gambar. */
export interface Sendi {
  /** Titik putar (mis. bahu atau leher), atau pusat bagian bila `ke` kosong. */
  di: [number, number];
  /** Ujung bagian (mis. telapak tangan). Makin dekat ke ujung, makin ikut bergerak. */
  ke?: [number, number];
  /** Jarak pengaruh di sekeliling garis `di` ke `ke`. */
  r: number;
  /** Besar putaran (derajat) dan geseran (piksel). */
  putar?: number;
  dx?: number;
  dy?: number;
  /** Putaran tetap (derajat) yang ditambahkan pada gambar asli. */
  dasar?: number;
  /** Lama satu ayunan (detik) dan pergeseran waktunya (0 sampai 1). */
  t: number;
  f?: number;
}

export interface GerakGambar {
  /** Ukuran satu bingkai; `n` bingkai berjajar mendatar dan diputar maju mundur, `msBingkai` lama tiap bingkai. */
  l: number;
  t: number;
  n?: number;
  msBingkai?: number;
  sendi?: Sendi[];
  /** Badan: mengembang (napas), condong ke samping (ayun), melompat (lompat), gemetar. `lama` satu putaran dalam detik. */
  napas?: number;
  ayun?: number;
  lompat?: number;
  gemetar?: number;
  lama?: number;
  /** Lidah api di luar elips badan [x, y, jari-jari x, jari-jari y] yang bergoyang ke atas. */
  api?: [number, number, number, number];
}

/** Ruang di sekeliling gambar supaya bagian yang bergerak keluar kotak tidak terpotong (bagian dari tinggi gambar). */
export const RUANG_GERAK = 0.12;

const KOLOM = 22;
const BARIS = 30;
const PUTAR = Math.PI * 2;

const halus = (a: number, b: number, x: number) => {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
};

function bobot(s: Sendi, x: number, y: number): number {
  const [ax, ay] = s.di;
  if (!s.ke) return 1 - halus(0.45, 1.15, Math.hypot(x - ax, y - ay) / s.r);
  const bx = s.ke[0] - ax;
  const by = s.ke[1] - ay;
  const maju = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by);
  const dekat = Math.max(0, Math.min(1, maju));
  const jarak = Math.hypot(x - ax - bx * dekat, y - ay - by * dekat);
  return halus(0, 0.45, maju) * (1 - halus(0.6, 1.25, jarak / s.r));
}

/** Letak tiap titik jala pada detik `d`, ditulis ke `hasil` (x, y berselang-seling, piksel gambar). */
function lenturkan(g: GerakGambar, jala: Float32Array, berat: Float32Array[], d: number, hasil: Float32Array) {
  const fase = (d / (g.lama ?? 2.4)) * PUTAR;
  const lentur = 1 - (g.napas ?? 0) * (0.5 - 0.5 * Math.cos(fase));
  const condong = (g.ayun ?? 0) * Math.sin(fase);
  // Lompatan: di udara lebih lama daripada di tanah.
  const naik = (g.lompat ?? 0) * Math.pow(Math.abs(Math.sin(fase / 2)), 0.8);
  const getar = (g.gemetar ?? 0) * Math.sin(d * 58);
  const sendi = g.sendi ?? [];
  const gerak = sendi.map((s) => {
    const v = Math.sin((d / s.t + (s.f ?? 0)) * PUTAR);
    const sudut = (((s.putar ?? 0) * v + (s.dasar ?? 0)) * Math.PI) / 180;
    return { c: Math.cos(sudut) - 1, s: Math.sin(sudut), x: (s.dx ?? 0) * v, y: (s.dy ?? 0) * v };
  });
  for (let i = 0; i < jala.length; i += 2) {
    const x = jala[i];
    const y = jala[i + 1];
    let hx = x;
    let hy = y;
    for (let j = 0; j < sendi.length; j++) {
      const w = berat[j][i / 2];
      if (w === 0) continue;
      const m = gerak[j];
      const px = x - sendi[j].di[0];
      const py = y - sendi[j].di[1];
      hx += w * (m.c * px - m.s * py + m.x);
      hy += w * (m.s * px + m.c * py + m.y);
    }
    if (g.api) {
      const [ax, ay, rx, ry] = g.api;
      const w = halus(1, 1.45, Math.hypot((x - ax) / rx, (y - ay) / ry));
      hx += w * 7 * Math.sin((y / 150 + d / 0.75) * PUTAR);
      hy += w * 4 * Math.sin((x / 190 + d / 0.55) * PUTAR);
    }
    const tinggi = 1 - hy / g.t;
    hasil[i] = hx + condong * tinggi * tinggi + getar;
    hasil[i + 1] = g.t - (g.t - hy) * lentur - naik;
  }
}

const VERTEKS = `attribute vec2 letak;attribute vec2 uv;uniform vec4 bidang;uniform vec2 bingkai;varying vec2 v;
void main(){v=vec2((uv.x+bingkai.x)*bingkai.y,uv.y);gl_Position=vec4((letak-bidang.xy)/bidang.zw*2.0-1.0,0,1);gl_Position.y*=-1.0;}`;
const FRAGMEN = `precision mediump float;uniform sampler2D gambar;varying vec2 v;void main(){gl_FragColor=texture2D(gambar,v);}`;

export class PelukisCuan {
  private gl: WebGLRenderingContext | null;
  private program: WebGLProgram | null = null;
  private letak: WebGLBuffer | null = null;
  private jumlahIndeks = 0;
  private g: GerakGambar | null = null;
  private jala = new Float32Array(0);
  private hasil = new Float32Array(0);
  private berat: Float32Array[] = [];
  private mulai = 0;
  private terakhir = 0;
  private rangka = 0;
  private terlihat = true;
  private pengamat: IntersectionObserver | null = null;

  constructor(private kanvas: HTMLCanvasElement, private saatHilang: () => void) {
    this.gl = kanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!this.gl || this.gl.isContextLost() || !this.siapkan(this.gl)) {
      this.gl = null;
      return;
    }
    kanvas.addEventListener("webglcontextlost", this.hilang);
    if ("IntersectionObserver" in window) {
      this.pengamat = new IntersectionObserver(([e]) => {
        this.terlihat = e.isIntersecting;
        this.jalan();
      });
      this.pengamat.observe(kanvas);
    }
  }

  private siapkan(gl: WebGLRenderingContext): boolean {
    const p = gl.createProgram();
    if (!p) return false;
    for (const [jenis, isi] of [[gl.VERTEX_SHADER, VERTEKS], [gl.FRAGMENT_SHADER, FRAGMEN]] as const) {
      const s = gl.createShader(jenis);
      if (!s) return false;
      gl.shaderSource(s, isi);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.useProgram(p);
    const uv: number[] = [];
    const indeks: number[] = [];
    for (let b = 0; b <= BARIS; b++)
      for (let k = 0; k <= KOLOM; k++) {
        uv.push(k / KOLOM, b / BARIS);
        if (b < BARIS && k < KOLOM) {
          const a = b * (KOLOM + 1) + k;
          indeks.push(a, a + 1, a + KOLOM + 1, a + 1, a + KOLOM + 2, a + KOLOM + 1);
        }
      }
    this.jumlahIndeks = indeks.length;
    this.jala = new Float32Array(uv);
    this.hasil = new Float32Array(uv.length);
    const ikat = (nama: string, buffer: WebGLBuffer | null) => {
      const di = gl.getAttribLocation(p, nama);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(di);
      gl.vertexAttribPointer(di, 2, gl.FLOAT, false, 0, 0);
    };
    const bufferUv = gl.createBuffer();
    ikat("uv", bufferUv);
    gl.bufferData(gl.ARRAY_BUFFER, this.jala, gl.STATIC_DRAW);
    this.letak = gl.createBuffer();
    ikat("letak", this.letak);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indeks), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const sumbu of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, sumbu, gl.CLAMP_TO_EDGE);
    for (const saring of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, saring, gl.LINEAR);
    this.program = p;
    return true;
  }

  /** Pasang pose baru dan langsung gambar. Hasil false berarti HP tidak mendukung, jadi gambar diam yang dipakai. */
  pasang(gambar: HTMLImageElement, g: GerakGambar): boolean {
    const gl = this.gl;
    if (!gl) return false;
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gambar);
    } catch {
      return false;
    }
    if (gl.getError() !== gl.NO_ERROR) return false;
    this.g = g;
    for (let i = 0, b = 0; b <= BARIS; b++)
      for (let k = 0; k <= KOLOM; k++) {
        this.jala[i++] = (k / KOLOM) * g.l;
        this.jala[i++] = (b / BARIS) * g.t;
      }
    this.berat = (g.sendi ?? []).map((s) => {
      const w = new Float32Array(this.jala.length / 2);
      for (let i = 0; i < w.length; i++) w[i] = bobot(s, this.jala[i * 2], this.jala[i * 2 + 1]);
      return w;
    });
    this.mulai = performance.now();
    this.lukis(this.mulai);
    this.jalan();
    return true;
  }

  private jalan() {
    cancelAnimationFrame(this.rangka);
    if (this.g && this.terlihat) this.rangka = requestAnimationFrame(this.putaran);
  }

  private putaran = (kini: number) => {
    // Layar 120 Hz cukup digambar 60 kali per detik, supaya hemat baterai.
    if (kini - this.terakhir > 12) this.lukis(kini);
    this.rangka = requestAnimationFrame(this.putaran);
  };

  private lukis(kini: number) {
    const { gl, g, kanvas } = this;
    if (!gl || !g || !this.program) return;
    this.terakhir = kini;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const l = Math.round(kanvas.offsetWidth * dpr);
    const t = Math.round(kanvas.offsetHeight * dpr);
    if (l === 0 || t === 0) return;
    if (kanvas.width !== l || kanvas.height !== t) {
      kanvas.width = l;
      kanvas.height = t;
    }
    gl.viewport(0, 0, l, t);
    const d = Math.max(0, kini - this.mulai) / 1000;
    lenturkan(g, this.jala, this.berat, d, this.hasil);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.letak);
    gl.bufferData(gl.ARRAY_BUFFER, this.hasil, gl.DYNAMIC_DRAW);
    const ruang = g.t * RUANG_GERAK;
    gl.uniform4f(gl.getUniformLocation(this.program, "bidang"), -ruang, -ruang, g.l + 2 * ruang, g.t + 2 * ruang);
    const n = g.n ?? 1;
    const putaran = Math.max(1, 2 * n - 2);
    const ke = n > 1 ? Math.floor((d * 1000) / (g.msBingkai ?? 42)) % putaran : 0;
    gl.uniform2f(gl.getUniformLocation(this.program, "bingkai"), ke < n ? ke : putaran - ke, 1 / n);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, this.jumlahIndeks, gl.UNSIGNED_SHORT, 0);
  }

  private hilang = () => {
    this.lepas();
    this.saatHilang();
  };

  private lepas() {
    cancelAnimationFrame(this.rangka);
    this.pengamat?.disconnect();
    this.kanvas.removeEventListener("webglcontextlost", this.hilang);
    this.g = null;
  }

  hapus() {
    this.lepas();
    const { gl, kanvas } = this;
    // Hanya bila kanvasnya sungguh dibuang: browser membatasi jumlah kanvas WebGL yang hidup.
    window.setTimeout(() => {
      if (!kanvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext();
    });
  }
}
