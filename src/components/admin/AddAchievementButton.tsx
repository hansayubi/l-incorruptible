import { useState } from "react";
import { T } from "@/components/i18n/LangProvider";
import AchievementScroll from "./AchievementScroll";
import ImportCsvScroll from "./ImportCsvScroll";

// Tombol "+ Tambah pencapaian" di pojok kanan catatan tahun terpilih (/timeline) — HANYA mode admin (dev).
// Dipasang lewat lazy import yang dijaga import.meta.env.DEV di TimelinePage → terbuang dari bundle online.
// Di sebelahnya tombol "Import CSV" → ImportCsvScroll (banyak catatan sekaligus).
// Membuka pop-up gulungan (AchievementScroll) → content/timeline.json (publik; naik online lewat Publish di masthead).
export default function AddAchievementButton({ year }: { year: number }) {
  const [open, setOpen] = useState<"add" | "csv" | null>(null);
  const [done, setDone] = useState("");
  const close = (msg?: string) => {
    setOpen(null);
    if (msg) setDone(msg);
  };
  return (
    <div className="flex items-center justify-end gap-3">
      {done && <span className="text-xs text-olive italic">{done}</span>}
      <button
        type="button"
        className="text-btn text-btn-muted"
        onClick={() => {
          setDone("");
          setOpen("csv");
        }}
      >
        <T k="tl.import" />
      </button>
      <button
        type="button"
        className="text-btn"
        onClick={() => {
          setDone("");
          setOpen("add");
        }}
      >
        <T k="tl.add" />
      </button>
      {open === "add" && <AchievementScroll year={year} onClose={close} />}
      {open === "csv" && <ImportCsvScroll year={year} onClose={close} />}
    </div>
  );
}
