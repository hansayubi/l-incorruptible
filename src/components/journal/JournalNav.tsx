import { useEffect, useMemo, useState, type ReactNode } from "react";
import { adminApi } from "@/lib/admin-api";
import type { JournalEntry } from "@/lib/types";
import type { JournalFilter } from "./journal-filter";
import { isBlank, statusOf } from "./journal-utils";

// Panel navigasi KIRI jurnal (gaya Medium; permintaan user 19 Des 2026): Beranda · Draf · Selesai · Diterbitkan · Timeline · Seri · Terhapus,
// lalu daftar SERI dan TAG. Item status/seri/tag = filter untuk daftar tulisan di kanan (filter dipakai bersama lewat `journal-filter`).

const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const ICONS = {
  home: ic(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />),
  draft: ic(<path d="M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3" />),
  done: ic(<path d="M5 12l4.5 4.5L19 7" />),
  published: ic(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3" fill="currentColor" /></>),
  timeline: ic(<path d="M6 21V4M6 5h11l-2 4 2 4H6" />),
  series: ic(<path d="M4 6h16M4 12h16M4 18h10" />),
  trash: ic(<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6" />),
};

export default function JournalNav({
  entries,
  filter,
  onFilter,
  onClear,
  onGo,
}: {
  entries: JournalEntry[];
  filter: JournalFilter;
  onFilter: (patch: Partial<JournalFilter>) => void;
  onClear: () => void;
  /** pindah halaman (menyimpan dulu) */
  onGo: (path: string) => void;
}) {
  const live = useMemo(() => entries.filter((e) => !e.deletedAt && !isBlank(e)), [entries]);
  const trashed = entries.filter((e) => e.deletedAt).length;
  const counts = useMemo(() => {
    const c = { draft: 0, done: 0, published: 0 };
    for (const e of live) c[statusOf(e)]++;
    return c;
  }, [live]);
  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of live) for (const t of e.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [live]);
  const [series, setSeries] = useState<{ heading: string; label: string }[]>([]);
  useEffect(() => {
    let alive = true;
    adminApi.journalSeries().then(
      (l) => alive && setSeries(l),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [counts.published]);
  const inSeries = (h: string) => live.filter((e) => e.published?.series === h).length;
  const noFilter = filter.status === "all" && !filter.tag && !filter.series;

  const item = (key: string, label: string, icon: ReactNode, on: boolean, click: () => void, n?: number) => (
    <button key={key} type="button" className="jr-nav-item" aria-current={on ? "true" : undefined} onClick={click}>
      <span className="jr-nav-ic">{icon}</span>
      <span className="jr-nav-label">{label}</span>
      {n !== undefined && <span className="jr-nav-n">{n}</span>}
    </button>
  );

  return (
    <nav className="jr-nav" aria-label="Navigasi jurnal">
      {item("home", "Beranda", ICONS.home, noFilter, onClear)}
      {item("draft", "Draf", ICONS.draft, filter.status === "draft", () => onFilter({ status: "draft" }), counts.draft)}
      {item("done", "Selesai", ICONS.done, filter.status === "done", () => onFilter({ status: "done" }), counts.done)}
      {item("published", "Diterbitkan", ICONS.published, filter.status === "published", () => onFilter({ status: "published" }), counts.published)}
      {item("timeline", "Timeline", ICONS.timeline, false, () => onGo("/timeline/write"))}
      {item("series", "Seri", ICONS.series, false, () => onGo("/hobbies/journal"))}
      {item("trash", "Terhapus", ICONS.trash, filter.status === "trash", () => onFilter({ status: "trash" }), trashed)}

      {series.length > 0 && (
        <>
          <hr className="jr-nav-hr" />
          <h3 className="jr-nav-h">Seri</h3>
          {series.map((s) => (
            <button
              key={s.heading}
              type="button"
              className="jr-nav-item jr-nav-sub"
              aria-current={filter.series === s.heading ? "true" : undefined}
              onClick={() => onFilter({ series: filter.series === s.heading ? "" : s.heading })}
            >
              <span className="jr-nav-ic">·</span>
              <span className="jr-nav-label">{s.label}</span>
              <span className="jr-nav-n">{inSeries(s.heading)}</span>
            </button>
          ))}
        </>
      )}

      {tags.length > 0 && (
        <>
          <hr className="jr-nav-hr" />
          <h3 className="jr-nav-h">Tag</h3>
          {tags.map(([t, n]) => (
            <button
              key={t}
              type="button"
              className="jr-nav-item jr-nav-sub"
              aria-current={filter.tag === t ? "true" : undefined}
              onClick={() => onFilter({ tag: filter.tag === t ? "" : t })}
            >
              <span className="jr-nav-ic">#</span>
              <span className="jr-nav-label">{t}</span>
              <span className="jr-nav-n">{n}</span>
            </button>
          ))}
        </>
      )}
    </nav>
  );
}
