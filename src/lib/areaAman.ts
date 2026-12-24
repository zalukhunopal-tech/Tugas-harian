/** Tinggi bilah navigasi HP (tombol kembali, beranda, aplikasi terbaru) yang menutupi bagian bawah halaman, dalam piksel CSS. */
export function insetBawahLayar(): number {
  const ukur = document.createElement("div");
  ukur.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding-bottom:env(safe-area-inset-bottom,0px)";
  document.body.appendChild(ukur);
  const tinggi = parseFloat(getComputedStyle(ukur).paddingBottom) || 0;
  ukur.remove();
  return tinggi;
}

/** Batas bawah area yang benar-benar terlihat: di atas bilah navigasi HP dan papan ketik. */
export function batasBawahTerlihat(): number {
  const vv = window.visualViewport;
  const batasLayar = window.innerHeight - insetBawahLayar();
  return vv ? Math.min(batasLayar, vv.offsetTop + vv.height) : batasLayar;
}
