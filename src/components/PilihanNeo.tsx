import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { batasBawahTerlihat } from "../lib/areaAman";
import { mainkanUmpanBalik } from "../lib/umpanBalik";

export interface OpsiPilihanNeo {
  value: string;
  label: string;
  badge?: string;
  disabled?: boolean;
}

interface PilihanNeoProps {
  id?: string;
  value: string;
  options: OpsiPilihanNeo[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  /** Khusus area tanpa simbol (mis. Tab Riwayat): ganti panah bawah dengan teks ringkas. */
  tanpaSimbol?: boolean;
}

/**
 * Dropdown kustom bergaya Neo-Brutalism 100% solid untuk menggantikan popup <select> bawaan sistem OS.
 * Mendukung navigasi keyboard (Enter, Escape, ArrowUp/ArrowDown), klik di luar, dan umpan balik getar/suara.
 */
export const PilihanNeo: React.FC<PilihanNeoProps> = ({
  id,
  value,
  options,
  onChange,
  placeholder = "Pilih…",
  ariaLabel,
  disabled = false,
  className = "",
  tanpaSimbol = false,
}) => {
  const [buka, setBuka] = useState(false);
  const akarRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // Daftar pilihan digambar di <body> dengan posisi tetap, supaya tidak terpotong kotak atau bagian lipat yang
  // memakai overflow tersembunyi (Des 2026: Bahasa, Kurs, Profil suara, Intensitas getar tidak terlihat).
  const [posisi, setPosisi] = useState<React.CSSProperties | null>(null);
  const listId = useId();

  const terpilih = options.find((o) => o.value === value);

  useEffect(() => {
    if (!buka) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const sasaran = e.target as Node;
      if (akarRef.current && !akarRef.current.contains(sasaran) && !(menuRef.current && menuRef.current.contains(sasaran))) {
        setBuka(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBuka(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [buka]);

  const hitungPosisi = useCallback(() => {
    const tombol = akarRef.current?.querySelector(".pilihan-neo__btn") as HTMLElement | null;
    if (!tombol) return;
    const r = tombol.getBoundingClientRect();
    const tinggiLayar = window.innerHeight;
    // Daftar berhenti di atas bilah navigasi HP; tanpa ini pilihan terakhir ("Lain-lain") tertutup tombolnya.
    const ruangBawah = batasBawahTerlihat() - r.bottom - 12;
    const ruangAtas = r.top - 12;
    const keAtas = ruangBawah < 180 && ruangAtas > ruangBawah;
    const maks = Math.max(120, Math.min(240, keAtas ? ruangAtas - 5 : ruangBawah - 5));
    setPosisi({
      position: "fixed",
      left: Math.max(8, r.left),
      width: r.width,
      maxHeight: maks,
      zIndex: 100000,
      ...(keAtas ? { bottom: tinggiLayar - r.top + 5, top: "auto" } : { top: r.bottom + 5, bottom: "auto" }),
      right: "auto",
    });
  }, []);

  useLayoutEffect(() => {
    if (!buka) {
      setPosisi(null);
      return;
    }
    hitungPosisi();
    const ulang = () => hitungPosisi();
    window.addEventListener("resize", ulang);
    window.addEventListener("scroll", ulang, true);
    return () => {
      window.removeEventListener("resize", ulang);
      window.removeEventListener("scroll", ulang, true);
    };
  }, [buka, hitungPosisi]);

  const pilihOpsi = (val: string) => {
    mainkanUmpanBalik("ketuk");
    setBuka(false);
    if (val !== value) onChange(val);
  };

  const handleKeyDownTombol = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!buka) {
        setBuka(true);
        return;
      }
      const aktifList = options.filter((o) => !o.disabled);
      if (aktifList.length === 0) return;
      const idx = aktifList.findIndex((o) => o.value === value);
      const nextIdx =
        e.key === "ArrowDown"
          ? (idx + 1 + aktifList.length) % aktifList.length
          : (idx - 1 + aktifList.length) % aktifList.length;
      pilihOpsi(aktifList[nextIdx].value);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      mainkanUmpanBalik("ketuk");
      setBuka((v) => !v);
    }
  };

  return (
    <div ref={akarRef} className={`pilihan-neo${buka ? " is-open" : ""}${className ? ` ${className}` : ""}`}>
      <button
        type="button"
        id={id}
        className="pilihan-neo__btn"
        aria-haspopup="listbox"
        aria-expanded={buka}
        aria-controls={listId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          mainkanUmpanBalik("ketuk");
          setBuka((v) => !v);
        }}
        onKeyDown={handleKeyDownTombol}
      >
        <span className="pilihan-neo__teks">{terpilih ? terpilih.label : placeholder}</span>
        {tanpaSimbol ? (
          <span className="pilihan-neo__tanda-teks" aria-hidden="true">
            {buka ? "Tutup" : "Pilih"}
          </span>
        ) : (
          <span className="pilihan-neo__panah" aria-hidden="true">
            <ChevronDown size={14} strokeWidth={2.8} />
          </span>
        )}
      </button>

      {buka && posisi && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          className="pilihan-neo__menu pilihan-neo__menu--lepas"
          style={posisi}
          aria-label={ariaLabel || placeholder}
        >
          {options.map((opt) => {
            const aktif = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={aktif}
                disabled={opt.disabled}
                className={`pilihan-neo__opsi${aktif ? " is-active" : ""}`}
                onClick={() => !opt.disabled && pilihOpsi(opt.value)}
              >
                <span className="pilihan-neo__opsi-label">{opt.label}</span>
                {opt.badge && <span className="pilihan-neo__opsi-badge">{opt.badge}</span>}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
};

export default PilihanNeo;
