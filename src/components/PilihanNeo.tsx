import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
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
  const listId = useId();

  const terpilih = options.find((o) => o.value === value);

  useEffect(() => {
    if (!buka) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (akarRef.current && !akarRef.current.contains(e.target as Node)) {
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

      {buka && (
        <div
          id={listId}
          role="listbox"
          className="pilihan-neo__menu"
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
        </div>
      )}
    </div>
  );
};

export default PilihanNeo;
