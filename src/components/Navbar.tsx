import React from "react";
import { ViewTab } from "../types";
import { FileText, Gem, Plus, Settings, UserRound } from "lucide-react";
import { muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

interface NavbarProps {
  currentView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onBukaMenuTambah?: () => void;
  /** Jumlah barang yang sisa nilai atau umurnya ≤ 30% (Depresiasi Aset); tampil sebagai lencana di tab Saya. */
  lencanaSaya?: number;
  preferensi?: PreferensiAplikasi;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onSelectView,
  onBukaMenuTambah,
  lencanaSaya = 0,
  preferensi,
}) => {
  const bahasa = (preferensi ?? muatPreferensiAplikasi()).bahasa;

  const pilih = (v: ViewTab) => {
    mainkanUmpanBalik("ketuk");
    onSelectView(v);
  };

  return (
    <nav className="navbar" aria-label="Navigasi utama">
      <button
        type="button"
        className="nav-item"
        data-view="riwayat"
        aria-current={currentView === "riwayat" ? "page" : undefined}
        onClick={() => pilih("riwayat")}
      >
        <span className="nav-ikon" aria-hidden="true">
          <FileText size={18} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
        </span>
        <span className="nav-label">{teks("nav_riwayat", bahasa)}</span>
      </button>

      <button
        type="button"
        className="nav-item"
        data-view="aset"
        aria-current={currentView === "aset" ? "page" : undefined}
        onClick={() => pilih("aset")}
      >
        <span className="nav-ikon" aria-hidden="true">
          <Gem size={18} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
        </span>
        <span className="nav-label">{teks("nav_aset", bahasa)}</span>
      </button>

      <button
        type="button"
        className="nav-item nav-tambah"
        data-view="tambah"
        aria-label={teks("nav_tambah", bahasa)}
        onClick={() => {
          mainkanUmpanBalik("ketuk");
          if (onBukaMenuTambah) {
            onBukaMenuTambah();
          } else {
            onSelectView("tambah");
          }
        }}
      >
        <span className="nav-plus" aria-hidden="true">
          <Plus size={22} strokeWidth={3.1} strokeLinecap="square" strokeLinejoin="miter" />
        </span>
      </button>

      <button
        type="button"
        className="nav-item nav-item--pengaturan"
        data-view="pengaturan"
        aria-current={currentView === "pengaturan" ? "page" : undefined}
        onClick={() => pilih("pengaturan")}
      >
        <span className="nav-ikon" aria-hidden="true">
          <Settings size={18} strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter" />
        </span>
        <span className="nav-label">{teks("nav_pengaturan", bahasa)}</span>
      </button>

      <button
        type="button"
        className="nav-item"
        data-view="saya"
        aria-current={currentView === "saya" || currentView === "grafik" ? "page" : undefined}
        onClick={() => pilih("saya")}
      >
        <span className="nav-ikon" aria-hidden="true">
          <UserRound size={18} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
          {lencanaSaya > 0 && (
            <span className="nav-lencana" data-testid="lencana-saya" role="status" aria-label={`${lencanaSaya} barang perlu diganti`}>
              {lencanaSaya}
            </span>
          )}
        </span>
        <span className="nav-label">{teks("nav_saya", bahasa)}</span>
      </button>
    </nav>
  );
};
