/**
 * Google Drive dan Sheets tiruan di memori untuk BEBERAPA akun, dengan izin per berkas (diwarisi dari folder) seperti
 * Drive sungguhan. Token = email akun. Dipakai scripts/uji_data_bersama.ts; tidak menyentuh jaringan.
 */
export const FOLDER = "application/vnd.google-apps.folder";
export const SHEET = "application/vnd.google-apps.spreadsheet";

interface Izin {
  id: string;
  type: string;
  role: string;
  emailAddress: string;
  displayName: string;
}
export interface Berkas {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  trashed: boolean;
  pemilik: string;
  izin: Izin[];
  modifiedTime: string;
  isi: string;
  sel: unknown[][];
}
export interface Jawaban {
  status: number;
  tubuh: string;
}

export class DrivePalsu {
  berkas = new Map<string, Berkas>();
  private urut = 0;
  private jam = Date.now();
  /** Dipanggil sebelum setiap permintaan; dipakai uji untuk menyelipkan kejadian di tengah pengiriman. */
  sebelum: ((metode: string, url: URL, email: string) => Promise<void> | void) | null = null;

  buat(f: Partial<Berkas> & { name: string; mimeType: string; pemilik: string }): Berkas {
    const id = f.id ?? `b${String(++this.urut).padStart(4, "0")}`;
    const b: Berkas = { parents: ["root"], trashed: false, izin: [], isi: "", sel: [], ...f, id, modifiedTime: this.waktu() };
    b.izin = [{ id: `p${++this.urut}`, type: "user", role: "owner", emailAddress: f.pemilik, displayName: f.pemilik.split("@")[0] }];
    this.berkas.set(id, b);
    return b;
  }
  private waktu(): string {
    this.jam += 5;
    return new Date(this.jam).toISOString();
  }
  peran(b: Berkas | undefined, email: string): "owner" | "writer" | "reader" | null {
    if (!b) return null;
    const langsung = b.izin.find((i) => i.emailAddress === email)?.role as any;
    if (langsung) return langsung;
    for (const p of b.parents) {
      const r = this.peran(this.berkas.get(p), email);
      if (r) return r === "owner" ? "writer" : r;
    }
    return null;
  }
  private info(b: Berkas, email: string) {
    const peran = this.peran(b, email);
    return {
      id: b.id,
      name: b.name,
      mimeType: b.mimeType,
      trashed: b.trashed,
      modifiedTime: b.modifiedTime,
      webViewLink: `https://drive.google.com/${b.id}`,
      ownedByMe: b.pemilik === email,
      shared: b.izin.length > 1,
      capabilities: { canAddChildren: peran === "owner" || peran === "writer" },
      owners: [{ emailAddress: b.pemilik, displayName: b.pemilik.split("@")[0] }],
    };
  }
  private cocok(b: Berkas, klausa: string, email: string): boolean {
    let m: RegExpExecArray | null;
    if ((m = /^name\s*=\s*'(.*)'$/.exec(klausa))) return b.name === m[1];
    if ((m = /^name contains '(.*)'$/.exec(klausa))) return b.name.toLowerCase().includes(m[1].toLowerCase());
    if ((m = /^'me' in owners$/.exec(klausa))) return b.pemilik === email;
    if ((m = /^'(.*)' in parents$/.exec(klausa))) return b.parents.includes(m[1]);
    if ((m = /^mimeType\s*=\s*'(.*)'$/.exec(klausa))) return b.mimeType === m[1];
    if (/^trashed\s*=\s*false$/.test(klausa)) return !b.trashed;
    if (/^sharedWithMe\s*=\s*true$/.test(klausa)) return b.pemilik !== email && b.izin.some((i) => i.emailAddress === email);
    if (/^appProperties/.test(klausa)) return false;
    throw new Error(`Klausa tidak dikenal: ${klausa}`);
  }

  async jawab(metode: string, alamat: string, token: string, tubuh?: string): Promise<Jawaban> {
    const url = new URL(alamat);
    const email = token;
    await this.sebelum?.(metode, url, email);
    const json = (d: unknown, status = 200): Jawaban => ({ status, tubuh: JSON.stringify(d) });
    const tidakAda = json({ error: { message: "File not found" } }, 404);
    const tolak = json({ error: { message: "insufficientFilePermissions" } }, 403);
    const p = decodeURIComponent(url.pathname);
    let m: RegExpExecArray | null;

    if (url.hostname === "sheets.googleapis.com") {
      if (p === "/v4/spreadsheets" && metode === "POST") {
        const b = JSON.parse(tubuh!);
        const f = this.buat({ name: b.properties.title, mimeType: SHEET, pemilik: email });
        return json({ spreadsheetId: f.id, sheets: b.sheets ?? [{ properties: { title: "Sheet1", sheetId: 0 } }] });
      }
      m = /^\/v4\/spreadsheets\/([^/:]+)/.exec(p);
      const f = m ? this.berkas.get(m[1]) : undefined;
      const peran = this.peran(f, email);
      if (!f || !peran) return tidakAda;
      if (metode !== "GET" && peran === "reader") return tolak;
      const rentang = /\/values\/'?[^!]*'?!([A-Z]+)(\d+)(?::[A-Z]+\d*)?/.exec(p);
      if (!rentang) return json(metode === "GET" ? { sheets: [{ properties: { title: "Keuangan", sheetId: 0 } }] } : {});
      const mulai = Number(rentang[2]) - 6; // sel[0] = baris 6 (judul), mulai kolom B
      if (metode === "GET") return json({ values: rentang[1] === "K" ? [["Metode Bayar", "Bukti"]] : f.sel.slice(mulai) });
      f.modifiedTime = this.waktu();
      if (p.endsWith(":clear")) f.sel = f.sel.slice(0, mulai);
      else if (rentang[1] === "A") f.sel[0] = JSON.parse(tubuh!).values[0].slice(1);
      else if (rentang[1] === "B") JSON.parse(tubuh!).values.forEach((r: unknown[], i: number) => (f.sel[mulai + i] = r));
      return json({});
    }

    if (p === "/upload/drive/v3/files" && metode === "POST") {
      const bagian = tubuh!.split(/\r\n--/).map((x) => x.slice(x.indexOf("\r\n\r\n") + 4));
      const meta = JSON.parse(bagian[0]);
      const induk = this.berkas.get(meta.parents[0]);
      if (!["owner", "writer"].includes(this.peran(induk, email) ?? "")) return tidakAda;
      const f = this.buat({ name: meta.name, mimeType: meta.mimeType, parents: meta.parents, pemilik: email, isi: bagian[1] });
      return json(this.info(f, email));
    }
    if ((m = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(p))) {
      const f = this.berkas.get(m[1]);
      const peran = this.peran(f, email);
      if (!f || !peran) return tidakAda;
      if (peran === "reader") return tolak;
      f.isi = tubuh!;
      f.modifiedTime = this.waktu();
      return json(this.info(f, email));
    }
    if (p === "/drive/v3/files" && metode === "GET") {
      const klausa = (url.searchParams.get("q") || "").split(/ and (?=(?:[^{}]*\{[^{}]*\})*[^{}]*$)/).map((k) => k.trim());
      const hasil = [...this.berkas.values()].filter((b) => this.peran(b, email) && klausa.every((k) => this.cocok(b, k, email)));
      return json({ files: hasil.map((b) => this.info(b, email)) });
    }
    if (p === "/drive/v3/files" && metode === "POST") {
      const b = JSON.parse(tubuh!);
      return json(this.info(this.buat({ name: b.name, mimeType: b.mimeType, parents: b.parents ?? ["root"], pemilik: email }), email));
    }
    if (p === "/drive/v3/about") return json({ user: { emailAddress: email } });
    if ((m = /^\/drive\/v3\/files\/([^/]+)(\/.*)?$/.exec(p))) {
      const f = this.berkas.get(m[1]);
      const peran = this.peran(f, email);
      if (!f || !peran) return tidakAda;
      const sisa = m[2] ?? "";
      if (sisa === "/copy") {
        const b = JSON.parse(tubuh!);
        const s = this.buat({ name: b.name, mimeType: f.mimeType, parents: b.parents ?? f.parents, pemilik: email, isi: f.isi, sel: f.sel.map((r) => [...r]) });
        return json(this.info(s, email));
      }
      if (sisa.startsWith("/permissions")) {
        if (metode === "GET") return json({ permissions: f.izin });
        if (peran !== "owner") return tolak;
        if (metode === "POST") {
          const b = JSON.parse(tubuh!);
          f.izin.push({ id: `p${++this.urut}`, ...b, displayName: b.emailAddress.split("@")[0] });
          return json(f.izin[f.izin.length - 1]);
        }
        f.izin = f.izin.filter((i) => i.id !== sisa.split("/")[2]);
        return { status: 204, tubuh: "" };
      }
      if (metode === "GET") return url.searchParams.get("alt") === "media" ? { status: 200, tubuh: f.isi } : json(this.info(f, email));
      if (metode === "DELETE") {
        if (peran !== "owner") return tolak;
        this.berkas.delete(f.id);
        return { status: 204, tubuh: "" };
      }
      if (metode === "PATCH") {
        const buang = url.searchParams.get("removeParents");
        const tambah = url.searchParams.get("addParents");
        if (buang) f.parents = f.parents.filter((x) => x !== buang);
        if (tambah) f.parents.push(tambah);
        return json(this.info(f, email));
      }
    }
    return json({ error: { message: `Tidak didukung: ${metode} ${p}` } }, 501);
  }

  /** Pengganti fetch() untuk uji tanpa peramban. */
  fetch = async (input: any, init: any = {}): Promise<Response> => {
    const h = new Headers(init.headers || {});
    let tubuh: string | undefined = typeof init.body === "string" ? init.body : undefined;
    if (init.body instanceof FormData) tubuh = await new Response(init.body).text();
    const r = await this.jawab(String(init.method || "GET").toUpperCase(), String(input), (h.get("Authorization") || "").replace("Bearer ", ""), tubuh);
    return new Response(r.status === 204 ? null : r.tubuh, { status: r.status });
  };
}
