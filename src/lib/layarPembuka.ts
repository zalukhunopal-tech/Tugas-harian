/** Lama banner pembuka terlihat, dihitung sejak gambarnya tampil. */
const LAMA_MS = 1500;
/** Batas tunggu bila gambarnya lambat atau gagal dimuat, supaya aplikasi tidak tertahan. */
const BATAS_MS = 2500;

/** Melepas banner pembuka di index.html setelah sempat terbaca. Ketukan melewatinya. */
export function tutupLayarPembuka(langsung = false): void {
  const layar = document.getElementById("layar-pembuka");
  if (!layar) return;
  if (langsung) {
    layar.remove();
    return;
  }
  let selesai = false;
  const tutup = () => {
    if (selesai) return;
    selesai = true;
    layar.classList.add("is-selesai");
    window.setTimeout(() => layar.remove(), 260);
  };
  layar.addEventListener("click", tutup);
  window.setTimeout(tutup, BATAS_MS);
  const gambar = layar.querySelector("img");
  // Bilah loading di index.html berjalan selama LAMA_MS, jadi penuh tepat saat aplikasi terbuka.
  const mulai = () => {
    layar.classList.add("is-mulai");
    window.setTimeout(tutup, LAMA_MS);
  };
  if (!gambar || (gambar.complete && gambar.naturalWidth === 0)) tutup();
  else if (gambar.complete) mulai();
  else {
    gambar.addEventListener("load", mulai, { once: true });
    gambar.addEventListener("error", tutup, { once: true });
  }
}
