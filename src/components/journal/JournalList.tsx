import { useMemo, useState } from "react";
import type { JournalEntry } from "@/lib/types";
import { entryName, groupByMonth, isBlank, plainText, shortDate, snippet } from "./journal-utils";

// Panel daftar jurnal (kiri, tertutup secara default): pencarian + entri per bulan (tanggal, judul, cuplikan satu baris).
export default function JournalList({
  entries,
  currentId,
  onOpen,
  onRestore,
  onClose,
  open,
}: {
  entries: JournalEntry[];
  currentId: string;
  onOpen: (id: string) => void;
  onRestore: (id: string) => void;
  onClose: () => void;
  /** laci terbuka (layar sempit); di layar lebar daftar selalu tampil sebagai sidebar */
  open: boolean;
}) {
  const [q, setQ] = useState("");
  const live = useMemo(() => entries.filter((e) => !e.deletedAt && !isBlank(e)), [entries]);
  const trashed = useMemo(() => entries.filter((e) => e.deletedAt), [entries]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return live;
    return live.filter((e) => `${e.title} ${plainText(e.body)} ${(e.tags ?? []).join(" ")} ${e.mood ?? ""}`.toLowerCase().includes(n));
  }, [live, q]);
  const groups = useMemo(() => groupByMonth(shown), [shown]);

  return (
    <aside className={`jr-drawer ${open ? "jr-drawer-open" : ""}`} aria-label="Daftar jurnal">
      <div className="jr-drawer-head">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari di jurnal"
          aria-label="Cari di jurnal"
          className="jr-search"
        />
        <button type="button" className="jr-ghost" onClick={onClose} aria-label="Tutup daftar">
          Tutup
        </button>
      </div>

      <div className="jr-drawer-body">
        {groups.length === 0 && (
          <p className="jr-muted px-1">{q.trim() ? "Nggak ada yang cocok." : "Belum ada tulisan. Mulai aja dari halaman kosong."}</p>
        )}
        {groups.map((g) => (
          <section key={g.label} className="mb-5">
            <h2 className="jr-month">{g.label}</h2>
            <ul>
              {g.items.map((e) => (
                <li key={e.id}>
                  <button type="button" className="jr-item" aria-current={e.id === currentId ? "true" : undefined} onClick={() => onOpen(e.id)}>
                    <span className="jr-item-date">{shortDate(e.date)}</span>
                    <span className="jr-item-title">{entryName(e)}</span>
                    <span className="jr-item-snip">{snippet(e.body) || "Belum ada isi"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {trashed.length > 0 && (
          <details className="jr-trash">
            <summary>Terhapus ({trashed.length})</summary>
            <ul>
              {trashed.map((e) => (
                <li key={e.id} className="jr-trash-row">
                  <span className="truncate">
                    {shortDate(e.date)} · {entryName(e)}
                  </span>
                  <button type="button" className="jr-ghost" onClick={() => onRestore(e.id)}>
                    Pulihkan
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </aside>
  );
}
