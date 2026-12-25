/** Tokoh Cuan pilihan pengguna, dipakai bersama oleh semua tempat Cuan muncul. */
import { useSyncExternalStore } from "react";
import { langganPreferensiAplikasi, muatPreferensiAplikasi, type TokohCuan } from "./preferensiAplikasi";

export function useTokohCuan(): TokohCuan {
  return useSyncExternalStore(langganPreferensiAplikasi, () => muatPreferensiAplikasi().tokohCuan);
}
