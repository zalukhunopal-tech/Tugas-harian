import React from "react";
import { ViewTab, KarakterId } from "../types";
import { BarChart3, FileText, Gem, Plus, Settings, UserRound, Wallet } from "lucide-react";
import { muatPreferensiAplikasi, teks, type PreferensiAplikasi } from "../lib/preferensiAplikasi";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

interface SidebarProps {
  currentView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onBukaMenuTambah: () => void;
  karakter: KarakterId;
  /** Jumlah barang yang sisa nilai atau umurnya ≤ 30% (Depresiasi Aset); tampil sebagai lencana di menu Saya. */
  lencanaSaya?: number;
  preferensi?: PreferensiAplikasi;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  onBukaMenuTambah,
  karakter: _karakter,
  lencanaSaya = 0,
  preferensi,
}) => {
  const bahasa = (preferensi ?? muatPreferensiAplikasi()).bahasa;

  const pilih = (v: ViewTab) => {
    mainkanUmpanBalik("ketuk");
    onSelectView(v);
  };

  return (
    <div className="sidebar-inner">
      <div className="sidebar-brand">
        <div className="sidebar-avatar sidebar-avatar--neo" aria-hidden="true">
          <Wallet size={22} strokeWidth={2.6} strokeLinecap="square" strokeLinejoin="miter" />
        </div>
        <div className="sidebar-brand-info">
          <h1 className="sidebar-title">Catatan Keuangan</h1>
          <p className="sidebar-tagline">
            {bahasa === "en" ? "Personal & Activity Ledger" : "Dana Pribadi & Kegiatan"}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="sidebar-btn-tambah"
        onClick={() => {
          mainkanUmpanBalik("ketuk");
          onBukaMenuTambah();
        }}
        aria-label={teks("nav_tambah", bahasa)}
      >
        <Plus size={19} strokeWidth={3} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
        <span>{teks("nav_tambah", bahasa)}</span>
      </button>

      <nav className="sidebar-nav" aria-label="Menu navigasi samping">
        <button
          type="button"
          className={`sidebar-nav-item ${currentView === "riwayat" ? "active" : ""}`}
          data-view="riwayat"
          aria-current={currentView === "riwayat" ? "page" : undefined}
          onClick={() => pilih("riwayat")}
        >
          <span className="sidebar-nav-icon" aria-hidden="true">
            <FileText size={20} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
          </span>
          <span className="sidebar-nav-label">{teks("nav_riwayat", bahasa)}</span>
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${currentView === "aset" ? "active" : ""}`}
          data-view="aset"
          aria-current={currentView === "aset" ? "page" : undefined}
          onClick={() => pilih("aset")}
        >
          <span className="sidebar-nav-icon" aria-hidden="true">
            <Gem size={20} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
          </span>
          <span className="sidebar-nav-label">{teks("nav_aset", bahasa)}</span>
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${currentView === "pengaturan" ? "active" : ""}`}
          data-view="pengaturan"
          aria-current={currentView === "pengaturan" ? "page" : undefined}
          onClick={() => pilih("pengaturan")}
        >
          <span className="sidebar-nav-icon" aria-hidden="true">
            <Settings size={20} strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter" />
          </span>
          <span className="sidebar-nav-label">{teks("nav_pengaturan", bahasa)}</span>
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${currentView === "grafik" ? "active" : ""}`}
          data-view="grafik"
          aria-current={currentView === "grafik" ? "page" : undefined}
          onClick={() => pilih("grafik")}
        >
          <span className="sidebar-nav-icon" aria-hidden="true">
            <BarChart3 size={20} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
          </span>
          <span className="sidebar-nav-label">{teks("nav_grafik", bahasa)}</span>
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${currentView === "saya" ? "active" : ""}`}
          data-view="saya"
          aria-current={currentView === "saya" ? "page" : undefined}
          onClick={() => pilih("saya")}
        >
          <span className="sidebar-nav-icon" aria-hidden="true">
            <UserRound size={20} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" />
            {lencanaSaya > 0 && (
              <span className="nav-lencana" data-testid="lencana-saya" role="status" aria-label={`${lencanaSaya} barang perlu diganti`}>
                {lencanaSaya}
              </span>
            )}
          </span>
          <span className="sidebar-nav-label">{teks("nav_saya", bahasa)}</span>
        </button>
      </nav>
    </div>
  );
};
