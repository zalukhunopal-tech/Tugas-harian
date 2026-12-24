import React, { useRef, useState } from "react";

interface IsianTanggalProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  value: string;
  onChange: (tanggal: string) => void;
}

/** Tanggal wajib: boleh dikosongkan saat mengisi; bila ditinggal kosong, kembali ke tanggal sebelumnya. */
export const IsianTanggal: React.FC<IsianTanggalProps> = ({ value, onChange, onBlur, ...sisa }) => {
  const [kosong, setKosong] = useState(false);
  const sebelumnya = useRef(value);
  // Tahun yang baru diketik sebagian (0002, 0020) tidak dianggap tanggal sebelumnya.
  if (value >= "1900") sebelumnya.current = value;

  return (
    <input
      {...sisa}
      type="date"
      value={kosong ? "" : value}
      onChange={(e) => {
        const baru = e.target.value;
        setKosong(baru === "");
        onChange(baru || sebelumnya.current);
      }}
      onBlur={(e) => {
        setKosong(false);
        onBlur?.(e);
      }}
    />
  );
};
