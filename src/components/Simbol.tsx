import React from "react";
import {
  AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, Armchair, BatteryFull, Bell, Bike, BookOpen, Briefcase,
  CalendarDays, Camera, Car, ChartColumn, Check, ChevronDown, ChevronUp, CircleCheck, CircleDot, ClipboardList, Cog,
  CreditCard, Droplet, Droplets, Eraser, FileText, FlaskConical, Fuel, Hammer, Handshake, Hourglass, IdCard, Image,
  Laptop, Lightbulb, Link, Lock, LockKeyhole, NotebookPen, OctagonX, Paperclip, PenLine, Pin, Plane, Plus, Printer,
  Receipt, RefreshCw, Route, Save, ScrollText, Search, Settings2, Smartphone, Sparkles, Star, Tag, Target, Thermometer,
  Ticket, TrendingDown, User, Wind, Wrench, X, Zap, Snowflake, BatteryLow, StickyNote, Package, Plug, Toolbox,
  LucideIcon,
} from "lucide-react";

/**
 * Peta emoji lama -> ikon garis (lucide), supaya semua simbol di aplikasi satu gaya: garis 2 px,
 * ukuran mengikuti huruf (1.1em). Dipakai untuk simbol yang tersimpan sebagai teks di data
 * (mis. `ikon` di basisDataUmur.ts dan dokumenPendukung.ts) dan bisa dipakai langsung di JSX.
 * Emoji yang belum ada di peta tetap ditampilkan apa adanya.
 */
export const PETA_SIMBOL: Record<string, LucideIcon> = {
  "📝": NotebookPen, "💳": CreditCard, "🎯": Target, "🔍": Search, "⚙": Settings2, "➕": Plus, "📄": FileText,
  "📅": CalendarDays, "⚡": Zap, "📎": Paperclip, "📷": Camera, "📸": Camera, "🔄": RefreshCw, "🔒": Lock,
  "🔐": LockKeyhole, "💼": Briefcase, "📊": ChartColumn, "💡": Lightbulb, "📋": ClipboardList, "📌": Pin,
  "✅": CircleCheck, "👤": User, "🏷": Tag, "✨": Sparkles, "🪪": IdCard, "📖": BookOpen, "🚗": Car, "🚙": Car,
  "🛢": Droplet, "🖼": Image, "📉": TrendingDown, "🔔": Bell, "🤝": Handshake, "⚠": AlertTriangle, "✍": PenLine,
  "🖨": Printer, "⏳": Hourglass, "💾": Save, "★": Star, "🛑": OctagonX, "🔧": Wrench, "⛓": Link, "🛞": CircleDot,
  "💧": Droplets, "🔋": BatteryFull, "🌬": Wind, "🧽": Eraser, "🌡": Thermometer, "🔩": Cog, "📱": Smartphone,
  "💻": Laptop, "🏍": Bike, "🛵": Bike, "🪑": Armchair, "🧾": Receipt, "🧪": FlaskConical, "✈": Plane, "🎫": Ticket,
  "📜": ScrollText, "🛣": Route, "⛽": Fuel, "🔨": Hammer, "🛠": Wrench, "✕": X, "✓": Check, "▼": ChevronDown,
  "▲": ChevronUp, "→": ArrowRight, "←": ArrowLeft, "↗": ArrowUpRight, "❄": Snowflake, "🪫": BatteryLow,
  "🗒": StickyNote, "📦": Package, "🔌": Plug, "🧰": Toolbox,
};

/** Membuang penanda varian emoji (U+FE0F) dan spasi supaya "⚙️" dan "⚙" sama. */
function kunciSimbol(teks: string): string {
  return teks.replace(/\uFE0F/g, "").trim();
}

export function ikonUntukSimbol(teks: string | undefined | null): LucideIcon | null {
  if (!teks) return null;
  return PETA_SIMBOL[kunciSimbol(teks)] ?? null;
}

interface PropsSimbol {
  /** Emoji lama (mis. "🛢️") yang diganti ikon garis. */
  e?: string | null;
  /** Atau ikon lucide langsung. */
  ikon?: LucideIcon;
  className?: string;
  /** Ukuran dalam px; bawaan 1.1em mengikuti teks di sekitarnya. */
  ukuran?: number;
  label?: string;
}

/** Ikon garis Neo-Brutalism seragam (tebal 2.4px). Dekoratif (aria-hidden) kecuali diberi `label`. */
export function Simbol({ e, ikon, className, ukuran, label }: PropsSimbol): React.ReactElement | null {
  const Ikon = ikon ?? ikonUntukSimbol(e);
  if (!Ikon) {
    return e ? <span className={className} aria-hidden={label ? undefined : true}>{e}</span> : null;
  }
  return (
    <Ikon
      className={`ikon-simbol${className ? ` ${className}` : ""}`}
      size={ukuran ?? "1.1em"}
      strokeWidth={2.4}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}

export default Simbol;
