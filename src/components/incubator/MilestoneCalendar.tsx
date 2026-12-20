import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANG_HTML } from "@/lib/i18n";

/** Tanda di kalender: tonggak (hijau), tenggat tugas (kuningan) atau tenggat sasaran Planning (umber) — dua terakhir mode admin. */
export type CalMark = { date: string; label: string; kind: "milestone" | "task" | "goal"; done?: boolean };

// Kalender bulanan kecil. Bulan awal = `start` (YYYY-MM) atau bulan tanda paling awal — tanpa Date.now,
// jadi render server = klien. Date.UTC hanya untuk menghitung hari-dalam-pekan.
export default function MilestoneCalendar({ marks, start }: { marks: CalMark[]; start?: string }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const sorted = [...marks].filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date)).sort((a, b) => a.date.localeCompare(b.date));
  const [cur, setCur] = useState(() => {
    const d = start ?? sorted[0]?.date;
    return d ? { y: +d.slice(0, 4), m: +d.slice(5, 7) } : { y: 2026, m: 1 };
  });
  const locale = LANG_HTML[lang];

  if (!sorted.length) return <p className="text-sm italic text-umber">{t["inc.noMilestones"]}</p>;

  const step = (d: number) =>
    setCur(({ y, m }) => {
      const i = y * 12 + (m - 1) + d;
      return { y: Math.floor(i / 12), m: (i % 12) + 1 };
    });
  const first = new Date(Date.UTC(cur.y, cur.m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(cur.y, cur.m, 0)).getUTCDate();
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(cur.y, cur.m - 1, 1)));
  const wd = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
  const heads = Array.from({ length: 7 }, (_, i) => wd.format(new Date(Date.UTC(2024, 0, 7 + i))));
  const prefix = `${cur.y}-${String(cur.m).padStart(2, "0")}-`;
  const byDay = new Map<number, CalMark[]>();
  for (const mk of sorted) {
    if (mk.date.startsWith(prefix)) {
      const d = +mk.date.slice(8, 10);
      byDay.set(d, [...(byDay.get(d) ?? []), mk]);
    }
  }
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const inMonth = sorted.filter((m) => m.date.startsWith(prefix));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-display font-bold capitalize">{title}</span>
        <span className="flex gap-1">
          <button type="button" className=" px-2 hover:bg-fog/50" onClick={() => step(-1)} aria-label="‹">‹</button>
          <button type="button" className=" px-2 hover:bg-fog/50" onClick={() => step(1)} aria-label="›">›</button>
        </span>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {heads.map((h, i) => (
          <span key={i} className="text-umber/70">{h}</span>
        ))}
        {cells.map((d, i) => {
          const hit = d ? byDay.get(d) : undefined;
          const ms = hit?.some((m) => m.kind === "milestone");
          return (
            <span key={i} className="flex h-7 items-center justify-center">
              {d && (
                <span
                  title={hit?.map((m) => m.label).join(", ")}
                  className={
                    hit
                      ? `inline-flex h-7 w-7 items-center justify-center font-bold ${ms ? "bg-moss text-paper" : hit.some((m) => m.kind === "goal") ? "bg-umber text-paper" : "bg-brass/80 text-paper"}`
                      : "text-ink/80"
                  }
                >
                  {d}
                </span>
              )}
            </span>
          );
        })}
      </div>
      <ul className="mt-3 space-y-1 text-xs text-umber">
        {(inMonth.length ? inMonth : sorted.slice(0, 5)).map((m, i) => (
          <li key={i} className={m.done ? "line-through opacity-70" : ""}>
            <span aria-hidden className={m.kind === "milestone" ? "text-moss" : m.kind === "goal" ? "text-umber" : "text-brass"}>●</span>{" "}
            <span className="font-bold tabular-nums">{m.date}</span> · {m.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
