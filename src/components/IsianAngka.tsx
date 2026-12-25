import React, { useEffect, useRef, useState } from "react";
import { bakukanDesimal, batasiPecahan, DESIMAL_UANG, tampilkanDesimal } from "../lib/angkaIndonesia";

type SifatInput = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max" | "step">;

interface IsianDesimalProps extends SifatInput {
  /** Nilai baku (pecahan memakai titik), sama seperti nilai <input type="number">. */
  value: string;
  onChange: (baku: string) => void;
  min?: number;
  max?: number;
  /** Isian harga: titik dibaca sebagai pemisah ribuan. */
  uang?: boolean;
  /** Batas angka di belakang koma; bawaan 2 (sen) untuk uang, tanpa batas untuk ukuran lain. */
  maksPecahan?: number;
}

/** Isian angka yang menerima koma ("2,5"). <input type="number"> menolak koma di sebagian papan ketik Android. */
export const IsianDesimal: React.FC<IsianDesimalProps> = ({ value, onChange, min, max, uang = false, maksPecahan = uang ? DESIMAL_UANG : undefined, onFocus, onBlur, ...sisa }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [ketikan, setKetikan] = useState(() => tampilkanDesimal(value, uang));
  const [fokus, setFokus] = useState(false);

  // Nilai dari luar (membuka aset lain, reset) menggantikan ketikan; saat mengetik, "2," dan kolom kosong dibiarkan.
  useEffect(() => {
    setKetikan((lama) => {
      const baku = bakukanDesimal(lama, uang);
      return fokus && Number(baku) === Number(value) ? lama : tampilkanDesimal(value, uang);
    });
  }, [value, fokus, uang]);

  useEffect(() => {
    const n = Number(value);
    let pesan = "";
    if (value !== "" && min !== undefined && n < min) pesan = `Isi angka paling kecil ${tampilkanDesimal(String(min), uang)}.`;
    if (value !== "" && max !== undefined && n > max) pesan = `Isi angka paling besar ${tampilkanDesimal(String(max), uang)}.`;
    ref.current?.setCustomValidity(pesan);
  }, [value, min, max, uang]);

  return (
    <input
      {...sisa}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={ketikan}
      onFocus={(e) => {
        setFokus(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFokus(false);
        onBlur?.(e);
      }}
      onChange={(e) => {
        const bersih = e.target.value.replace(/[^\d.,]/g, "");
        const teks = maksPecahan === undefined ? bersih : batasiPecahan(bersih, maksPecahan);
        setKetikan(teks);
        const baku = bakukanDesimal(teks, uang);
        // Pecahan yang diketik dengan titik ("12.5055") tidak terpotong di atas karena titik bisa berarti ribuan.
        onChange(maksPecahan === undefined ? baku : batasiPecahan(baku, maksPecahan, "."));
      }}
    />
  );
};

interface IsianBulatProps extends SifatInput {
  value: number;
  onChange: (n: number) => void;
  min: number;
  max?: number;
}

/** Isian angka bulat wajib (mis. tanggal 1-31): boleh dikosongkan saat mengetik; bila ditinggal kosong, kembali ke angka sebelumnya. */
export const IsianBulat: React.FC<IsianBulatProps> = ({ value, onChange, min, max, onFocus, onBlur, ...sisa }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [ketikan, setKetikan] = useState<string | null>(null);
  const sebelumnya = useRef(value);
  const sah = (teks: string) => teks !== "" && Number(teks) >= min && (max === undefined || Number(teks) <= max);

  useEffect(() => {
    const salah = ketikan !== null && ketikan !== "" && !sah(ketikan);
    ref.current?.setCustomValidity(salah ? (max === undefined ? `Isi angka mulai dari ${min}.` : `Isi angka ${min} sampai ${max}.`) : "");
  });

  return (
    <input
      {...sisa}
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={ketikan ?? String(value)}
      onFocus={(e) => {
        if (ketikan === null) sebelumnya.current = value;
        onFocus?.(e);
      }}
      onChange={(e) => {
        const teks = e.target.value.replace(/\D/g, "");
        setKetikan(teks);
        onChange(sah(teks) ? Number(teks) : sebelumnya.current);
      }}
      onBlur={(e) => {
        // Angka di luar batas dibiarkan terlihat supaya penyimpanan ditahan dengan pesan, bukan diganti diam-diam.
        if (ketikan === "" || (ketikan !== null && sah(ketikan))) setKetikan(null);
        onBlur?.(e);
      }}
    />
  );
};
