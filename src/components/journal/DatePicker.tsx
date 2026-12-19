import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

// Pemilih tanggal kustom (pengganti <input type="date"> bawaan browser; permintaan user 19 Des 2026).
// Tiga tampilan: hari → bulan (klik judul) → tahun (klik judul lagi). Panah ‹ › pindah bulan/tahun/dasawarsa, kolom ketik cepat,
// "Hari ini", penanda titik untuk tanggal yang sudah punya entri, navigasi keyboard (panah, Home/End, PageUp/PageDown, Enter, Esc).
// Nilai = "YYYY-MM-DD" ("" = kosong). Dipakai /timeline/write dan /journal (max = hari ini).

type View = "days" | "months" | "years";

const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (s: string): [number, number, number] | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
};
const addDays = (s: string, n: number): string => {
  const p = parse(s);
  if (!p) return s;
  const d = new Date(Date.UTC(p[0], p[1], p[2] + n));
  return key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
const addMonths = (s: string, n: number): string => {
  const p = parse(s);
  if (!p) return s;
  const last = new Date(Date.UTC(p[0], p[1] + n + 1, 0));
  return key(last.getUTCFullYear(), last.getUTCMonth(), Math.min(p[2], last.getUTCDate()));
};
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const today = () => new Date().toLocaleDateString("sv-SE");

/** Ketikan "14/09/2026", "14-9-2026", atau "2026-09-14" → "2026-09-14"; tak sah → null. */
function typed(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else return null;
  if (m < 1 || m > 12 || d < 1 || d > daysIn(y, m - 1)) return null;
  return key(y, m - 1, d);
}

export interface DatePickerLabels {
  today: string;
  clear?: string;
  typeHint: string;
  prev: string;
  next: string;
}

export default function DatePicker({
  value,
  onChange,
  max,
  locale,
  labels,
  loadMarks,
  allowClear,
  children,
  triggerLabel,
  triggerTitle,
}: {
  value: string;
  onChange: (v: string) => void;
  /** tanggal terakhir yang boleh dipilih (YYYY-MM-DD) */
  max?: string;
  /** BCP-47 untuk nama bulan/hari */
  locale: string;
  labels: DatePickerLabels;
  /** dipanggil tiap panel dibuka → tanggal yang diberi titik penanda */
  loadMarks?: () => Promise<string[]>;
  allowClear?: boolean;
  /** isi tombol pemicu (teks tanggal) */
  children: ReactNode;
  triggerLabel: string;
  triggerTitle?: string;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("days");
  const [focus, setFocus] = useState(value || today()); // tanggal yang disorot keyboard; bulan tampil mengikutinya
  const [marks, setMarks] = useState<Set<string>>(new Set());
  const [err, setErr] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback(() => setOpen(false), []);

  const show = () => {
    setFocus(value || (max && today() > max ? max : today()));
    setView("days");
    setErr(false);
    setOpen(true);
    if (loadMarks) loadMarks().then((l) => setMarks(new Set(l)), () => {});
  };

  // tutup saat klik di luar / Esc
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open, close]);

  // fokus ke tanggal yang disorot setelah render
  useEffect(() => {
    if (open && view === "days") panel.current?.querySelector<HTMLButtonElement>('button[data-focus="1"]')?.focus({ preventScroll: true });
  }, [open, view, focus]);

  const [fy, fm, fd] = parse(focus) ?? [2000, 0, 1];
  const fmtM = useMemo(() => new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }), [locale]);
  const fmtMs = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }), [locale]);
  const fmtW = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }), [locale]);
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => fmtW.format(new Date(Date.UTC(2024, 0, 7 + i)))), [fmtW]); // 7 Jan 2024 = Minggu
  const monthName = (m: number) => fmtM.format(new Date(Date.UTC(2024, m, 1)));
  const monthShort = (m: number) => fmtMs.format(new Date(Date.UTC(2024, m, 1)));

  const blocked = (k: string) => !!max && k > max;
  const pick = (k: string) => {
    if (blocked(k)) return;
    onChange(k);
    close();
  };

  const cells = useMemo(() => {
    const lead = new Date(Date.UTC(fy, fm, 1)).getUTCDay();
    const total = daysIn(fy, fm);
    const out: { k: string; d: number; other: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dayNum = i - lead + 1;
      const dt = new Date(Date.UTC(fy, fm, dayNum));
      out.push({ k: key(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()), d: dt.getUTCDate(), other: dayNum < 1 || dayNum > total });
    }
    return out;
  }, [fy, fm]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (view !== "days" || (e.target as HTMLElement).tagName === "INPUT") return;
    const step: Record<string, string> = {
      ArrowLeft: addDays(focus, -1),
      ArrowRight: addDays(focus, 1),
      ArrowUp: addDays(focus, -7),
      ArrowDown: addDays(focus, 7),
      PageUp: addMonths(focus, -1),
      PageDown: addMonths(focus, 1),
      Home: key(fy, fm, 1),
      End: key(fy, fm, daysIn(fy, fm)),
    };
    if (step[e.key]) {
      e.preventDefault();
      setFocus(step[e.key]);
    }
  };

  const decadeStart = Math.floor(fy / 12) * 12;
  const title = view === "days" ? `${monthName(fm)} ${fy}` : view === "months" ? String(fy) : `${decadeStart} – ${decadeStart + 11}`;
  const shift = (dir: -1 | 1) => {
    if (view === "days") setFocus(addMonths(focus, dir));
    else if (view === "months") setFocus(key(fy + dir, fm, Math.min(fd, daysIn(fy + dir, fm))));
    else setFocus(key(fy + dir * 12, fm, Math.min(fd, daysIn(fy + dir * 12, fm))));
  };

  const t = today();
  return (
    <div ref={root} className="jr-dp">
      <button
        type="button"
        className="jr-dp-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerLabel}
        title={triggerTitle}
        onClick={() => (open ? close() : show())}
      >
        {children}
      </button>
      {open && (
        <div ref={panel} id={id} role="dialog" aria-label={triggerLabel} className="jr-dp-panel" onKeyDown={onKey}>
          <div className="jr-dp-head">
            <button type="button" className="jr-dp-title" onClick={() => setView(view === "days" ? "months" : "years")} disabled={view === "years"}>
              {title}
              {view !== "years" && <span aria-hidden> ▾</span>}
            </button>
            <button type="button" className="jr-dp-nav" onClick={() => shift(-1)} aria-label={labels.prev}>
              ‹
            </button>
            <button type="button" className="jr-dp-nav" onClick={() => shift(1)} aria-label={labels.next}>
              ›
            </button>
          </div>

          {view === "days" && (
            <>
              <div className="jr-dp-grid jr-dp-wk" aria-hidden>
                {weekdays.map((w, i) => (
                  <span key={i}>{w}</span>
                ))}
              </div>
              <div className="jr-dp-grid" role="grid">
                {cells.map((c) => (
                  <button
                    key={c.k}
                    type="button"
                    role="gridcell"
                    data-focus={c.k === focus ? "1" : undefined}
                    tabIndex={c.k === focus ? 0 : -1}
                    disabled={blocked(c.k)}
                    aria-selected={c.k === value}
                    aria-current={c.k === t ? "date" : undefined}
                    className={`jr-dp-day${c.other ? " jr-dp-other" : ""}${c.k === value ? " jr-dp-sel" : ""}${c.k === t ? " jr-dp-today" : ""}`}
                    onClick={() => pick(c.k)}
                    onFocus={() => c.k !== focus && setFocus(c.k)}
                  >
                    {c.d}
                    {marks.has(c.k) && <i className="jr-dp-dot" aria-hidden />}
                  </button>
                ))}
              </div>
            </>
          )}

          {view === "months" && (
            <div className="jr-dp-pick">
              {Array.from({ length: 12 }, (_, m) => (
                <button
                  key={m}
                  type="button"
                  className={`jr-dp-cell${m === fm ? " jr-dp-sel" : ""}`}
                  onClick={() => {
                    setFocus(key(fy, m, Math.min(fd, daysIn(fy, m))));
                    setView("days");
                  }}
                >
                  {monthShort(m)}
                </button>
              ))}
            </div>
          )}

          {view === "years" && (
            <div className="jr-dp-pick">
              {Array.from({ length: 12 }, (_, i) => decadeStart + i).map((y) => (
                <button
                  key={y}
                  type="button"
                  className={`jr-dp-cell${y === fy ? " jr-dp-sel" : ""}`}
                  onClick={() => {
                    setFocus(key(y, fm, Math.min(fd, daysIn(y, fm))));
                    setView("months");
                  }}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          <div className="jr-dp-foot">
            <input
              type="text"
              inputMode="numeric"
              placeholder={labels.typeHint}
              aria-label={labels.typeHint}
              aria-invalid={err || undefined}
              className="jr-dp-type"
              onChange={() => setErr(false)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const k = typed(e.currentTarget.value);
                if (!k || blocked(k)) setErr(true);
                else pick(k);
              }}
            />
            {allowClear && (
              <button
                type="button"
                className="jr-dp-link"
                onClick={() => {
                  onChange("");
                  close();
                }}
              >
                {labels.clear}
              </button>
            )}
            <button type="button" className="jr-dp-link" onClick={() => (blocked(t) ? setFocus(t) : pick(t))}>
              {labels.today}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
