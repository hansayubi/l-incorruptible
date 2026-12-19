import { useMemo, useState } from "react";
import type { JournalEntry } from "@/lib/types";
import type { JournalFilter } from "./journal-filter";
import { entryName, groupByMonth, isBlank, plainText, shortDate, snippet, statusOf, type JournalStatus } from "./journal-utils";

// Panel daftar jurnal (kiri, tertutup secara default): pencarian + entri per bulan (tanggal, judul, cuplikan satu baris).
export default function JournalList({
  entries,
  currentId,
  onOpen,
  onRestore,
  onClose,
  open,
  filter,
  onFilter,
  onClear,
}: {
  entries: JournalEntry[];
  currentId: string;
  onOpen: (id: string) => void;
  onRestore: (id: string) => void;
  onClose: () => void;
  /** laci terbuka (layar sempit); di layar lebar daftar selalu tampil sebagai sidebar */
  open: boolean;
  filter: JournalFilter;
  onFilter: (patch: Partial<JournalFilter>) => void;
  onClear: () => void;
}) {
  const [q, setQ] = useState("");
  const { status, series } = filter;
  const setStatus = (v: JournalFilter["status"]) => onFilter({ status: v });
  const setTag = (v: string) => onFilter({ tag: v });
  const live = useMemo(() => entries.filter((e) => !e.deletedAt && !isBlank(e)), [entries]);
  const trashed = useMemo(() => entries.filter((e) => e.deletedAt), [entries]);
  const counts = useMemo(() => {
    const c: Record<"all" | JournalStatus, number> = { all: live.length, draft: 0, done: 0, published: 0 };
    for (const e of live) c[statusOf(e)]++;
    return c;
  }, [live]);
  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of live) for (const t of e.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [live]);
  // tag terpilih yang tak lagi dipakai tulisan mana pun → filter diabaikan
  const effTag = filter.tag && tags.some(([t]) => t === filter.tag) ? filter.tag : "";
  const filtering = status !== "all" || !!effTag || !!series;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return live.filter(
      (e) =>
        (status === "all" || status === "trash" || statusOf(e) === status) &&
        (!series || e.published?.series === series) &&
        (!effTag || (e.tags ?? []).includes(effTag)) &&
        (!n || `${e.title} ${plainText(e.body)} ${(e.tags ?? []).join(" ")} ${e.mood ?? ""}`.toLowerCase().includes(n)),
    );
  }, [live, q, status, effTag, series]);
  const groups = useMemo(() => groupByMonth(shown), [shown]);

  return (
    <aside className={`jr-drawer jr-drawer-right ${open ? "jr-drawer-open" : ""}`} aria-label="Daftar jurnal">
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

      <div className="jr-filter">
        <div role="group" aria-label="Filter status" className="jr-pills">
          {(
            [
              ["all", "Semua"],
              ["draft", "Draf"],
              ["done", "Selesai"],
              ["published", "Terbit"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" className="jr-pill" aria-pressed={status === k} onClick={() => setStatus(k)}>
              {label}
              <span className="jr-pill-n">{counts[k]}</span>
            </button>
          ))}
        </div>
        {tags.length > 0 && (
          <div role="group" aria-label="Filter tag" className="jr-tagrow">
            {tags.map(([t, n]) => (
              <button key={t} type="button" className="jr-chip jr-chip-sm" aria-pressed={effTag === t} onClick={() => setTag(effTag === t ? "" : t)}>
                #{t} <span className="jr-pill-n">{n}</span>
              </button>
            ))}
          </div>
        )}
        {series && (
          <p className="jr-muted jr-filter-series">
            Seri: <b>{series}</b>
          </p>
        )}
        {filtering && (
          <button type="button" className="jr-ghost jr-filter-clear" onClick={onClear}>
            Hapus filter
          </button>
        )}
      </div>

      <div className="jr-drawer-body">
        {status === "trash" && (
          <section className="mb-5">
            <h2 className="jr-month">Terhapus</h2>
            {trashed.length === 0 && <p className="jr-muted px-1">Tidak ada tulisan terhapus.</p>}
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
          </section>
        )}
        {status !== "trash" && groups.length === 0 && (
          <p className="jr-muted px-1">
            {q.trim() || filtering ? "Nggak ada yang cocok dengan filter ini." : "Belum ada tulisan. Mulai aja dari halaman kosong."}
          </p>
        )}
        {status !== "trash" && groups.map((g) => (
          <section key={g.label} className="mb-5">
            <h2 className="jr-month">{g.label}</h2>
            <ul>
              {g.items.map((e) => (
                <li key={e.id}>
                  <button type="button" className="jr-item" aria-current={e.id === currentId ? "true" : undefined} onClick={() => onOpen(e.id)}>
                    <span className="jr-item-date">
                      {shortDate(e.date)}
                      <i className={`jr-dot jr-dot-${statusOf(e)}`} title={{ draft: "Draf", done: "Selesai", published: "Terbit" }[statusOf(e)]} aria-label={{ draft: "Draf", done: "Selesai", published: "Terbit" }[statusOf(e)]} />
                    </span>
                    <span className="jr-item-title">{entryName(e)}</span>
                    <span className="jr-item-snip">{snippet(e.body) || "Belum ada isi"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {status !== "trash" && trashed.length > 0 && (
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
