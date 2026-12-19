import { useCallback, useState } from "react";
import type { JournalStatus } from "./journal-utils";

// Filter daftar jurnal yang dipakai BERSAMA oleh navigasi kiri (JournalNav) dan daftar kanan (JournalList). Disimpan di sessionStorage.
export type JournalFilter = {
  /** "trash" = tampilan Terhapus */
  status: "all" | JournalStatus | "trash";
  tag: string;
  /** judul seri (EN) tempat tulisan terbit; "" = semua */
  series: string;
};

const KEYS = { status: "jr-f-status", tag: "jr-f-tag", series: "jr-f-series" } as const;
const STATUSES = ["all", "draft", "done", "published", "trash"];

function read(): JournalFilter {
  try {
    const s = sessionStorage.getItem(KEYS.status) ?? "all";
    return { status: (STATUSES.includes(s) ? s : "all") as JournalFilter["status"], tag: sessionStorage.getItem(KEYS.tag) ?? "", series: sessionStorage.getItem(KEYS.series) ?? "" };
  } catch {
    return { status: "all", tag: "", series: "" };
  }
}

export function useJournalFilter(): [JournalFilter, (patch: Partial<JournalFilter>) => void, () => void] {
  const [f, setF] = useState<JournalFilter>(read);
  const patch = useCallback((p: Partial<JournalFilter>) => {
    setF((cur) => {
      const next = { ...cur, ...p };
      try {
        for (const k of Object.keys(KEYS) as (keyof typeof KEYS)[]) sessionStorage.setItem(KEYS[k], next[k]);
      } catch {
        /* abaikan */
      }
      return next;
    });
  }, []);
  const clear = useCallback(() => patch({ status: "all", tag: "", series: "" }), [patch]);
  return [f, patch, clear];
}
