import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cariSaran, KolomSaran, SumberSaran } from "../lib/saranIsian";

const KonteksSaran = createContext<SumberSaran>(() => []);
export const PenyediaSaran = KonteksSaran.Provider;

type Kotak = HTMLInputElement | HTMLTextAreaElement;

interface SifatSaran {
  /** Riwayat yang dipakai untuk saran. */
  kolom?: KolomSaran;
  /** Daftar saran sendiri, menggantikan riwayat `kolom`. */
  saran?: readonly string[];
  /** Menggantikan pengisian kotak saat saran dipilih (mis. langsung menjadi tag). */
  onPilihSaran?: (teks: string) => void;
}

const DI_ANDROID = typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);

/** Mengisi kotak seperti ketikan biasa, sehingga onChange milik formulir tetap berjalan apa adanya. */
function isiKotak(el: Kotak, teks: string): void {
  const induk = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(induk, "value")!.set!.call(el, teks);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.setSelectionRange(el.value.length, el.value.length);
}

/** Isian berikutnya di formulir yang sama, seperti tombol "Berikutnya" bawaan papan ketik Android. */
function isianBerikutnya(el: Kotak): HTMLElement | null {
  const semua = Array.from(el.form?.elements ?? []);
  for (const x of semua.slice(semua.indexOf(el) + 1)) {
    const teks =
      x instanceof HTMLTextAreaElement ||
      x instanceof HTMLSelectElement ||
      (x instanceof HTMLInputElement && !/^(checkbox|radio|file|button|submit|reset|hidden|range|color|image)$/.test(x.type));
    if (!teks || x.disabled || ("readOnly" in x && x.readOnly) || x.tabIndex < 0 || x.getClientRects().length === 0) continue;
    return x;
  }
  return null;
}

const GAYA_DISALIN = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontKerning", "fontFeatureSettings", "fontVariationSettings",
  "letterSpacing", "wordSpacing", "textAlign", "textIndent", "textTransform",
] as const;

/** Menumpangkan tulisan samar tepat di atas kotak isian. Kotaknya sendiri tidak dibungkus, jadi tata letak formulir tetap. */
function letakkan(samar: HTMLElement, el: Kotak): void {
  const g = getComputedStyle(el);
  const s = samar.style;
  for (const k of GAYA_DISALIN) s[k] = g[k];
  s.width = `${el.offsetWidth}px`;
  s.height = `${el.offsetHeight}px`;
  if (el instanceof HTMLTextAreaElement) s.lineHeight = g.lineHeight;
  else {
    const tepi = [g.paddingTop, g.paddingBottom, g.borderTopWidth, g.borderBottomWidth].reduce((n, x) => n + parseFloat(x), 0);
    s.lineHeight = `${el.offsetHeight - tepi}px`;
  }
  s.left = "0px";
  s.top = "0px";
  const a = el.getBoundingClientRect();
  const b = samar.getBoundingClientRect();
  s.left = `${a.left - b.left}px`;
  s.top = `${a.top - b.top}px`;
}

function useSaran(sifat: SifatSaran, nilai: unknown, maksPanjang: number | undefined) {
  const sumber = useContext(KonteksSaran);
  const ref = useRef<Kotak | null>(null);
  const samarRef = useRef<HTMLSpanElement>(null);
  // Hanya setelah pengguna mengetik di kotak ini: membuka catatan lama lalu menekan Enter tidak boleh mengubah isinya.
  const [mengetik, setMengetik] = useState(false);
  const [diUjung, setDiUjung] = useState(true);
  const [muat, setMuat] = useState(true);

  const teks = typeof nilai === "string" ? nilai : "";
  const calon = mengetik && diUjung ? cariSaran(teks, sifat.saran ?? (sifat.kolom ? sumber(sifat.kolom) : []), maksPanjang) : null;
  const saran = muat ? calon : null;

  // Ketikan yang sudah memenuhi kotak tidak menyisakan tempat untuk saran; yang tidak terlihat tidak boleh terpilih.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !calon) return;
    setMuat(el instanceof HTMLTextAreaElement ? el.scrollHeight <= el.clientHeight + 2 : el.scrollWidth <= el.clientWidth + 1);
  }, [calon, teks]);

  useLayoutEffect(() => {
    const el = ref.current;
    const samar = samarRef.current;
    if (!saran || !el || !samar) return;
    const atur = () => letakkan(samar, el);
    atur();
    const pengamat = new ResizeObserver(atur);
    pengamat.observe(el);
    window.addEventListener("scroll", atur, true);
    window.addEventListener("resize", atur);
    el.addEventListener("transitionend", atur);
    return () => {
      pengamat.disconnect();
      window.removeEventListener("scroll", atur, true);
      window.removeEventListener("resize", atur);
      el.removeEventListener("transitionend", atur);
    };
  }, [saran, teks]);

  const { onPilihSaran } = sifat;
  const pilih = useCallback(
    (s: string) => {
      const el = ref.current;
      if (!el) return;
      if (onPilihSaran) onPilihSaran(s);
      else isiKotak(el, s);
      setMengetik(false);
    },
    [onPilihSaran]
  );

  // Sebagian papan ketik Android mengirim baris baru tanpa tombol Enter yang dikenali.
  useEffect(() => {
    const el = ref.current;
    if (!el || !saran) return;
    const cegat = (e: Event) => {
      if (!/^insert(LineBreak|Paragraph)$/.test((e as InputEvent).inputType) || !e.cancelable) return;
      e.preventDefault();
      pilih(saran);
    };
    el.addEventListener("beforeinput", cegat);
    return () => el.removeEventListener("beforeinput", cegat);
  }, [saran, pilih]);

  return {
    ref,
    teks,
    saran,
    pilih,
    setMengetik,
    periksaUjung: (el: Kotak) => setDiUjung(el.selectionStart === el.value.length && el.selectionEnd === el.value.length),
    samar: saran && (
      <span ref={samarRef} className="isian-samar" aria-hidden="true" data-tanpa-rata="" data-testid="isian-samar">
        <span className="isian-samar__ketikan">{teks}</span>
        <wbr />
        <span className="isian-samar__sisa" onMouseDown={(e) => e.preventDefault()} onClick={() => pilih(saran)}>
          {saran.slice(teks.length)}
        </span>
      </span>
    ),
  };
}

type SifatInput = React.InputHTMLAttributes<HTMLInputElement> & SifatSaran;

/** Kotak isian teks dengan saran samar dari isian sebelumnya; Enter (atau ketukan pada tulisan samar) memilihnya. */
export const IsianSaran: React.FC<SifatInput> = ({ kolom, saran, onPilihSaran, ...sisa }) => {
  const s = useSaran({ kolom, saran, onPilihSaran }, sisa.value, sisa.maxLength);
  // Tanpa petunjuk ini Chrome Android memindahkan fokus sendiri saat "Berikutnya" ditekan, tanpa mengirim Enter ke halaman.
  const [petunjuk, setPetunjuk] = useState<"next" | "go" | undefined>(undefined);
  return (
    <>
      <input
        type="text"
        autoComplete="off"
        aria-autocomplete="inline"
        enterKeyHint={petunjuk}
        {...sisa}
        ref={s.ref as React.RefObject<HTMLInputElement>}
        onFocus={(e) => {
          if (DI_ANDROID && e.currentTarget.form) setPetunjuk(isianBerikutnya(e.currentTarget) ? "next" : "go");
          sisa.onFocus?.(e);
        }}
        onChange={(e) => {
          s.setMengetik(true);
          s.periksaUjung(e.currentTarget);
          sisa.onChange?.(e);
        }}
        onSelect={(e) => {
          s.periksaUjung(e.currentTarget);
          sisa.onSelect?.(e);
        }}
        onBlur={(e) => {
          s.setMengetik(false);
          sisa.onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (s.saran) {
              // Dialog tertentu menyimpan saat Enter; memilih saran belum berarti menyimpan.
              e.preventDefault();
              e.stopPropagation();
              s.pilih(s.saran);
              return;
            }
            const lanjut = petunjuk === "next" && !sisa.enterKeyHint ? isianBerikutnya(e.currentTarget) : null;
            if (lanjut) {
              e.preventDefault();
              e.stopPropagation();
              lanjut.focus();
              return;
            }
          }
          sisa.onKeyDown?.(e);
        }}
      />
      {s.samar}
    </>
  );
};

type SifatArea = React.TextareaHTMLAttributes<HTMLTextAreaElement> & SifatSaran;

/** Sama seperti IsianSaran, untuk isian beberapa baris. Tanpa saran, Enter tetap membuat baris baru. */
export const IsianSaranArea: React.FC<SifatArea> = ({ kolom, saran, onPilihSaran, ...sisa }) => {
  const s = useSaran({ kolom, saran, onPilihSaran }, sisa.value, sisa.maxLength);
  return (
    <>
      <textarea
        autoComplete="off"
        aria-autocomplete="inline"
        {...sisa}
        ref={s.ref as React.RefObject<HTMLTextAreaElement>}
        onChange={(e) => {
          if (s.saran && e.currentTarget.value === `${s.teks}\n`) {
            s.pilih(s.saran);
            return;
          }
          s.setMengetik(true);
          s.periksaUjung(e.currentTarget);
          sisa.onChange?.(e);
        }}
        onSelect={(e) => {
          s.periksaUjung(e.currentTarget);
          sisa.onSelect?.(e);
        }}
        onBlur={(e) => {
          s.setMengetik(false);
          sisa.onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && s.saran) {
            e.preventDefault();
            e.stopPropagation();
            s.pilih(s.saran);
            return;
          }
          sisa.onKeyDown?.(e);
        }}
      />
      {s.samar}
    </>
  );
};
