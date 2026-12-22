/**
 * Nilai IHSG untuk Pusat update harga aset. Workflow .github/workflows/harga-ihsg.yml menyimpan ihsg.json di cabang
 * data-harga tiap 30 menit pada jam bursa; berkas dibaca lewat raw.githubusercontent.com (CORS terbuka) sehingga
 * sama untuk PWA dan APK. Nilai terakhir disimpan di perangkat supaya tetap tampil saat offline.
 */
export const URL_IHSG = "https://raw.githubusercontent.com/zalukhunopal-tech/Tugas-harian/data-harga/ihsg.json";
const KUNCI_SIMPAN = "keuangan-ihsg-terakhir";

export interface DataIhsg {
  nilai: number;
  sebelumnya: number | null;
  /** Waktu harga terakhir di bursa (ISO). */
  waktuPasar: string | null;
  sumber: string;
}

export function bacaDataIhsg(mentah: unknown): DataIhsg | null {
  if (!mentah || typeof mentah !== "object") return null;
  const o = mentah as Record<string, unknown>;
  const nilai = Number(o.nilai);
  if (!Number.isFinite(nilai) || nilai <= 0) return null;
  const sebelumnya = Number(o.sebelumnya);
  return {
    nilai,
    sebelumnya: Number.isFinite(sebelumnya) && sebelumnya > 0 ? sebelumnya : null,
    waktuPasar: typeof o.waktuPasar === "string" ? o.waktuPasar : null,
    sumber: typeof o.sumber === "string" ? o.sumber : "Bursa Efek Indonesia",
  };
}

/** Perubahan dalam persen terhadap penutupan sebelumnya, atau null bila tidak diketahui. */
export function perubahanIhsgPersen(d: DataIhsg): number | null {
  if (!d.sebelumnya) return null;
  return ((d.nilai - d.sebelumnya) / d.sebelumnya) * 100;
}

export function muatIhsgTersimpan(): DataIhsg | null {
  try {
    const t = localStorage.getItem(KUNCI_SIMPAN);
    return t ? bacaDataIhsg(JSON.parse(t)) : null;
  } catch {
    return null;
  }
}

export async function ambilIhsg(): Promise<DataIhsg | null> {
  const res = await fetch(`${URL_IHSG}?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`IHSG belum tersedia (HTTP ${res.status})`);
  const data = bacaDataIhsg(await res.json());
  if (data) {
    try {
      localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(data));
    } catch {
      /* penyimpanan penuh: abaikan */
    }
  }
  return data;
}
