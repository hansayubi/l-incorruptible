import { useEffect, useMemo, useState } from "react";
import { Link } from "@/components/SiteLink";
import { adminApi } from "@/lib/admin-api";
import { pick } from "@/lib/i18n";
import type { Venture } from "@/lib/incubator";
import {
  GOAL_STATUS_LABEL,
  HORIZONS,
  exportPlanMarkdown,
  goalDue,
  goalProgress,
  horizonRank,
  periodLabel,
  periodOf,
  periodRange,
  periodsWithin,
  stepPeriod,
  type Goal,
  type GoalStatus,
  type Horizon,
} from "@/lib/incubator-work";
import { KINDS, defaultLevelFor, levelOf, levelsFor } from "@/lib/timeline-levels";
import { download, goalCtx, groupGoals, newId, savePublic, setTl, updateGroupGoals, updateWork, useIncubator, useToday, workOf } from "./store";
import { btn, btnPrimary, card, input, label, mini } from "./ui-classes";

// PLANNING berjenjang (10 thn · 5 thn · 1 thn · 6 bln · 3 bln), periode kalender. MODE ADMIN. Dipakai di dua lingkup:
// grup (#plan) dan per usaha (#v<n>-plan). Terhubung ke: sasaran turunan (pohon), Tugas, KPI, tonggak publik, dan Timeline (/timeline).
const sel = "border border-fog bg-paper px-1.5 py-0.5 text-xs text-ink focus:border-moss focus:outline-none";
const STATUSES = Object.keys(GOAL_STATUS_LABEL) as GoalStatus[];
const shiftYears = (p: string, d: number) => p.replace(/\d{4}/g, (y) => String(+y + d));

type S = ReturnType<typeof useIncubator>;
type Env = {
  /** kunci usaha; null = lingkup grup */
  key: string | null;
  ventures: Venture[];
  s: S;
  today: string | null;
  all: Goal[];
  ctx: ReturnType<typeof goalCtx>;
  patch: (id: string, p: Partial<Goal>) => void;
  add: (g: Goal) => void;
  remove: (g: Goal) => void;
};

/** Sasaran induk yang mungkin: horizon lebih panjang yang periodenya memuat periode ini (grup + lingkup ini). */
function parentOptions(env: Env, horizon: Horizon, period: string) {
  const r = periodRange(period);
  const pool = env.key ? [...groupGoals(env.s), ...workOf(env.s, env.key).goals] : groupGoals(env.s);
  return pool.filter((g) => horizonRank(g.horizon) < horizonRank(horizon) && periodRange(g.period).from <= r.from && periodRange(g.period).to >= r.to);
}

function Bar({ p }: { p: number }) {
  return (
    <div className="h-1.5 bg-fog" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full bg-moss" style={{ width: `${p}%` }} />
    </div>
  );
}

function TimelineDialog({ g, env, onClose }: { g: Goal; env: Env; onClose: () => void }) {
  const known = g.timeline ? env.s.tl[g.timeline.id] : undefined;
  const [titleId, setTitleId] = useState(g.title);
  const [titleEn, setTitleEn] = useState("");
  const [date, setDate] = useState(known?.date ?? goalDue(g));
  const [kind, setKind] = useState<string>(g.timeline?.kind ?? "planning");
  const [level, setLevel] = useState<string>(g.timeline?.level ?? defaultLevelFor("planning"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const k = KINDS.find((x) => x.id === kind) ?? KINDS[3];

  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onClose]);

  const run = async (remove: boolean) => {
    setBusy(true);
    setErr("");
    try {
      const r = await adminApi.syncGoalTimeline(
        remove ? { id: g.timeline?.id, remove: true } : { id: g.timeline?.id, titleId, titleEn, note: g.note, date, kind, level },
      );
      if (!r.ok) throw new Error(r.message);
      if (remove) {
        if (g.timeline) setTl(g.timeline.id, null);
        env.patch(g.id, { timeline: undefined });
      } else if (r.id) {
        setTl(r.id, { kind: r.kind, level: r.level, status: known?.status, date, year: +date.slice(0, 4) });
        env.patch(g.id, { timeline: { id: r.id, kind: r.kind ?? kind, level: r.level ?? level } });
      }
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Tambahkan ke Timeline"
        className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto border-2 border-ink bg-paper p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(false);
        }}
      >
        <h2 className="font-display text-xl font-bold">{g.timeline ? "Perbarui di Timeline" : "Tambahkan ke Timeline"}</h2>
        <p className="text-xs text-umber">
          Timeline bersifat PUBLIK (tampil online setelah Publish). Bahasa lain (FR · JP · SHK) memakai teks EN; lengkapi di editor Timeline bila perlu.
        </p>
        <label className="block">
          <span className={label}>Judul (ID)</span>
          <input className={input} value={titleId} maxLength={200} onChange={(e) => setTitleId(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>Judul (EN){g.timeline ? " — kosong = pertahankan yang lama" : " — kosong = memakai teks ID"}</span>
          <input className={input} value={titleEn} maxLength={200} onChange={(e) => setTitleEn(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>Tanggal</span>
          <input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={label}>Jenis</span>
            <select
              className={input}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setLevel(defaultLevelFor(e.target.value));
              }}
            >
              {KINDS.map((x) => (
                <option key={x.id} value={x.id}>{pick(x.name, "id")}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Level</span>
            <select className={input} value={levelOf(level, kind).id} onChange={(e) => setLevel(e.target.value)}>
              {levelsFor(kind).map((l) => (
                <option key={l.id} value={l.id}>{pick(l.name, "id")}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-xs italic text-umber">{pick(k.definition, "id")}</p>
        {err && <p className="border border-red-800/40 p-2 text-xs text-red-900">{err}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btnPrimary} disabled={busy || !titleId.trim() || !date}>{g.timeline ? "Perbarui" : "Tambahkan"}</button>
          <button type="button" className={btn} onClick={onClose}>Batal</button>
          {g.timeline && (
            <button type="button" className={`${mini} ml-auto text-red-800`} disabled={busy} onClick={() => void run(true)}>Cabut dari Timeline</button>
          )}
        </div>
      </form>
    </div>
  );
}

function ChildForm({ g, env, onDone }: { g: Goal; env: Env; onDone: () => void }) {
  const shorter = HORIZONS.filter((h) => horizonRank(h.id) > horizonRank(g.horizon));
  const [h, setH] = useState<Horizon>(shorter[0]?.id ?? "3m");
  const periods = periodsWithin(g.period, h);
  const [period, setPeriod] = useState(periods[0] ?? "");
  const [title, setTitle] = useState("");
  const pick1 = periods.includes(period) ? period : (periods[0] ?? "");
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2 border-t border-fog pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || !pick1) return;
        env.add({ id: newId(), horizon: h, period: pick1, title: title.trim(), status: "planned", parent: g.id });
        onDone();
      }}
    >
      <label className="block">
        <span className={label}>Horizon</span>
        <select className={sel} value={h} onChange={(e) => setH(e.target.value as Horizon)}>
          {shorter.map((x) => (
            <option key={x.id} value={x.id}>{x.label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={label}>Periode</span>
        <select className={sel} value={pick1} onChange={(e) => setPeriod(e.target.value)}>
          {periods.map((p) => (
            <option key={p} value={p}>{periodLabel(p)}</option>
          ))}
        </select>
      </label>
      <label className="block min-w-[10rem] flex-1">
        <span className={label}>Sasaran turunan</span>
        <input className={input} value={title} maxLength={200} autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      <button type="submit" className={btnPrimary} disabled={!title.trim() || !pick1}>Tambah</button>
      <button type="button" className={btn} onClick={onDone}>Tutup</button>
    </form>
  );
}

function TaskForm({ g, env, onDone }: { g: Goal; env: Env; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(goalDue(g));
  const [vk, setVk] = useState(env.key ?? env.ventures[0]?.key ?? "");
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2 border-t border-fog pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || !vk) return;
        updateWork(vk, (w) => ({ ...w, tasks: [...w.tasks, { id: newId(), title: title.trim(), status: "todo", priority: 2, ...(due ? { due } : {}), goal: g.id }] }));
        onDone();
      }}
    >
      {!env.key && (
        <label className="block">
          <span className={label}>Usaha</span>
          <select className={sel} value={vk} onChange={(e) => setVk(e.target.value)}>
            {env.ventures.map((v) => (
              <option key={v.key} value={v.key}>{pick(v.title, "id")}</option>
            ))}
          </select>
        </label>
      )}
      <label className="block min-w-[10rem] flex-1">
        <span className={label}>Tugas untuk sasaran ini</span>
        <input className={input} value={title} maxLength={300} autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="block">
        <span className={label}>Tenggat</span>
        <input type="date" className={sel} value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      <button type="submit" className={btnPrimary} disabled={!title.trim() || !vk}>Tambah</button>
      <button type="button" className={btn} onClick={onDone}>Tutup</button>
    </form>
  );
}

function GoalCard({ g, env }: { g: Goal; env: Env }) {
  const [mode, setMode] = useState<"" | "edit" | "child" | "task">("");
  const [tlOpen, setTlOpen] = useState(false);
  const p = goalProgress(g, env.ctx);
  const parent = env.ctx.goals.find((x) => x.id === g.parent);
  const kids = env.ctx.goals.filter((x) => x.parent === g.id);
  const tasks = env.ctx.tasks.filter((t) => t.goal === g.id);
  const kpis = env.key ? workOf(env.s, env.key).kpis : [];
  const kpi = kpis.find((k) => k.id === g.kpi);
  const due = goalDue(g);
  const late = !!env.today && g.status !== "done" && g.status !== "cancelled" && due < env.today;
  const tl = g.timeline ? env.s.tl[g.timeline.id] : undefined;
  const dead = g.status === "cancelled";
  const parents = parentOptions(env, g.horizon, g.period);

  const addMilestone = () => {
    if (!env.key) return;
    if (!window.confirm(`Jadikan tonggak PUBLIK?\n\n${due} — ${g.title}\n\nTonggak tampil di dasbor AYUBI Group bagi pengunjung (online setelah Publish).`)) return;
    void savePublic(env.key, { milestones: [...(env.s.pub[env.key]?.milestones ?? []), { date: due, label: g.title.slice(0, 120) }] });
    env.patch(g.id, { milestone: true });
  };

  return (
    <li className={`border border-fog bg-paper p-3 text-sm ${dead ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start gap-2">
        <select className={sel} value={g.status} aria-label="Status" onChange={(e) => env.patch(g.id, { status: e.target.value as GoalStatus })}>
          {STATUSES.map((st) => (
            <option key={st} value={st}>{GOAL_STATUS_LABEL[st]}</option>
          ))}
        </select>
        <span className={`min-w-0 flex-1 break-words font-display font-bold ${dead || g.status === "done" ? "text-umber line-through" : ""}`}>{g.title}</span>
        <span className={`text-xs tabular-nums ${late ? "font-bold text-red-800" : "text-umber"}`}>{late ? "Lewat · " : ""}{due}</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex-1"><Bar p={p} /></div>
        <span className="w-9 text-right text-xs tabular-nums">{p}%</span>
      </div>
      <p className="mt-1.5 text-[0.7rem] text-umber">
        {parent && <>Induk: <b>{parent.title}</b> ({periodLabel(parent.period)}) · </>}
        {kids.length > 0 && <>{kids.length} sasaran turunan · </>}
        {tasks.length > 0 && <>Tugas {tasks.filter((t) => t.status === "done").length}/{tasks.length} · </>}
        {kpi && <>KPI: {kpi.name} · </>}
        {g.milestone && <>Tonggak publik ✓</>}
      </p>
      {g.note && <p className="mt-1 whitespace-pre-line text-xs text-ink/80">{g.note}</p>}
      {g.timeline && (
        <p className="mt-1.5 text-[0.7rem]">
          <span className="border border-brass px-1.5 py-0.5 text-brass">
            Timeline · {pick(KINDS.find((x) => x.id === g.timeline!.kind)?.name, "id")} · {pick(levelOf(g.timeline.level, g.timeline.kind).name, "id")}
            {tl?.status ? ` · ${tl.status === "done" ? "terlaksana" : tl.status === "cancelled" ? "batal" : tl.status === "ongoing" ? "berjalan" : "rencana"}` : ""}
          </span>{" "}
          <Link to="/timeline" className="text-umber">Lihat di Timeline ›</Link>
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1">
        <button type="button" className={mini} onClick={() => setMode(mode === "edit" ? "" : "edit")}>Ubah</button>
        {g.horizon !== "3m" && <button type="button" className={mini} onClick={() => setMode(mode === "child" ? "" : "child")}>+ Turunan</button>}
        <button type="button" className={mini} onClick={() => setMode(mode === "task" ? "" : "task")}>+ Tugas</button>
        {env.key && !g.milestone && <button type="button" className={mini} onClick={addMilestone}>Jadikan tonggak</button>}
        <button type="button" className={`${mini} text-brass`} onClick={() => setTlOpen(true)}>{g.timeline ? "Timeline…" : "Tambahkan ke Timeline"}</button>
        <button type="button" className={`${mini} ml-auto`} onClick={() => env.remove(g)}>Hapus</button>
      </div>

      {mode === "edit" && (
        <div className="mt-2 grid gap-2 border-t border-fog pt-2 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={label}>Judul</span>
            <input className={input} value={g.title} maxLength={200} onChange={(e) => env.patch(g.id, { title: e.target.value })} />
          </label>
          <label className="block sm:col-span-2">
            <span className={label}>Catatan</span>
            <textarea className={`${input} min-h-[4rem]`} value={g.note ?? ""} maxLength={4000} onChange={(e) => env.patch(g.id, { note: e.target.value || undefined })} />
          </label>
          <label className="block">
            <span className={label}>Tenggat (kosong = akhir periode)</span>
            <input type="date" className={input} value={g.due ?? ""} onChange={(e) => env.patch(g.id, { due: e.target.value || undefined })} />
          </label>
          <div className="block">
            <span className={label}>Periode</span>
            <div className="flex items-center gap-1">
              <button type="button" className={btn} onClick={() => env.patch(g.id, { period: stepPeriod(g.period, -1) })} aria-label="Periode sebelumnya">‹</button>
              <span className="flex-1 text-center text-sm">{periodLabel(g.period)}</span>
              <button type="button" className={btn} onClick={() => env.patch(g.id, { period: stepPeriod(g.period, 1) })} aria-label="Periode berikutnya">›</button>
            </div>
          </div>
          <label className="block">
            <span className={label}>Induk</span>
            <select className={input} value={g.parent ?? ""} onChange={(e) => env.patch(g.id, { parent: e.target.value || undefined })}>
              <option value="">Tanpa induk</option>
              {parents.map((x) => (
                <option key={x.id} value={x.id}>
                  {HORIZONS.find((h) => h.id === x.horizon)?.label} · {periodLabel(x.period)} · {x.title}
                </option>
              ))}
            </select>
          </label>
          {env.key && (
            <label className="block">
              <span className={label}>KPI penentu kemajuan</span>
              <select className={input} value={g.kpi ?? ""} onChange={(e) => env.patch(g.id, { kpi: e.target.value || undefined })}>
                <option value="">Tanpa KPI</option>
                {kpis.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {mode === "child" && <ChildForm g={g} env={env} onDone={() => setMode("")} />}
      {mode === "task" && <TaskForm g={g} env={env} onDone={() => setMode("")} />}
      {tlOpen && <TimelineDialog g={g} env={env} onClose={() => setTlOpen(false)} />}
    </li>
  );
}

function AddGoal({ h, period, env }: { h: Horizon; period: string; env: Env }) {
  const [title, setTitle] = useState("");
  const [parent, setParent] = useState("");
  const parents = parentOptions(env, h, period);
  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        env.add({ id: newId(), horizon: h, period, title: title.trim(), status: "planned", ...(parent && parents.some((x) => x.id === parent) ? { parent } : {}) });
        setTitle("");
      }}
    >
      <label className="block min-w-[12rem] flex-1">
        <span className={label}>Sasaran baru · {periodLabel(period)}</span>
        <input className={input} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Mis. Peluncuran produk pertama" />
      </label>
      {parents.length > 0 && (
        <label className="block">
          <span className={label}>Induk</span>
          <select className={input} value={parent} onChange={(e) => setParent(e.target.value)}>
            <option value="">Tanpa induk</option>
            {parents.map((x) => (
              <option key={x.id} value={x.id}>{HORIZONS.find((y) => y.id === x.horizon)?.label} · {x.title}</option>
            ))}
          </select>
        </label>
      )}
      <button type="submit" className={btnPrimary} disabled={!title.trim()}>+ Sasaran</button>
    </form>
  );
}

function Section({ h, period, setPeriod, home, env }: { h: Horizon; period: string; setPeriod: (p: string) => void; home: string; env: Env }) {
  const own = env.all.filter((g) => g.horizon === h && g.period === period);
  const wide = h === "5y" || h === "10y";
  const label1 = HORIZONS.find((x) => x.id === h)!.label;
  return (
    <section className={card} aria-label={`Planning ${label1}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-lg font-bold">{label1}</h2>
        <span className="ml-auto flex items-center gap-1">
          {wide && <button type="button" className={mini} onClick={() => setPeriod(shiftYears(period, -1))} aria-label="Geser 1 tahun mundur">−1 th</button>}
          <button type="button" className={btn} onClick={() => setPeriod(stepPeriod(period, -1))} aria-label="Periode sebelumnya">‹</button>
          <span className="min-w-[8rem] text-center text-sm font-bold tabular-nums">{periodLabel(period)}</span>
          <button type="button" className={btn} onClick={() => setPeriod(stepPeriod(period, 1))} aria-label="Periode berikutnya">›</button>
          {wide && <button type="button" className={mini} onClick={() => setPeriod(shiftYears(period, 1))} aria-label="Geser 1 tahun maju">+1 th</button>}
          {period !== home && <button type="button" className={mini} onClick={() => setPeriod(home)}>Sekarang</button>}
        </span>
      </div>
      {own.length ? (
        <ul className="space-y-2">
          {own.map((g) => (
            <GoalCard key={g.id} g={g} env={env} />
          ))}
        </ul>
      ) : (
        <p className="text-sm italic text-umber">Belum ada sasaran untuk periode ini.</p>
      )}
      <AddGoal h={h} period={period} env={env} />
    </section>
  );
}

/** Halaman Planning. `scope` = "group" (seluruh AYUBI Group) atau satu usaha. */
export default function Planning({ scope, ventures }: { scope: "group" | Venture; ventures: Venture[] }) {
  const s = useIncubator();
  const today = useToday();
  const key = scope === "group" ? null : scope.key;
  const [view, setView] = useState<"ladder" | Horizon>("ladder");
  const [per, setPer] = useState<Partial<Record<Horizon, string>>>({});
  const ctx = useMemo(() => goalCtx(s), [s]);
  const all = key ? workOf(s, key).goals : groupGoals(s);

  if (!today) return <p className="text-sm italic text-umber">Memuat…</p>;

  const setGoals = (fn: (g: Goal[]) => Goal[]) => (key ? updateWork(key, (w) => ({ ...w, goals: fn(w.goals) })) : updateGroupGoals(fn));
  const env: Env = {
    key,
    ventures,
    s,
    today,
    all,
    ctx,
    patch: (id, p) => setGoals((gs) => gs.map((g) => (g.id === id ? { ...g, ...p } : g))),
    add: (g) => setGoals((gs) => [...gs, g]),
    remove: (g) => {
      if (!window.confirm(`Hapus sasaran "${g.title}"?${g.timeline ? "\nCatatan di Timeline ikut dicabut." : ""}`)) return;
      if (g.timeline) {
        void adminApi.syncGoalTimeline({ id: g.timeline.id, remove: true });
        setTl(g.timeline.id, null);
      }
      setGoals((gs) => gs.filter((x) => x.id !== g.id));
    },
  };
  const home = (h: Horizon) => periodOf(h, today);
  const hs = view === "ladder" ? HORIZONS.map((h) => h.id) : [view];
  const name = scope === "group" ? "AYUBI Group" : pick(scope.title, "id");

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="kicker !mb-1">{scope === "group" ? "AYUBI Group ✦" : name}</p>
          <h1 className="type-page-title">Planning{scope === "group" ? "" : ` · ${name}`}</h1>
          <p className="mt-1 text-xs text-umber">
            {scope === "group" ? "Rencana seluruh grup. Sasaran usaha dapat menunjuk sasaran grup sebagai induk." : "Rencana usaha ini; dapat menunjuk sasaran grup sebagai induk."} Privat; hanya yang dikirim ke Timeline atau dijadikan tonggak yang menjadi publik.
          </p>
        </div>
        <button type="button" className={btn} onClick={() => download(`planning-${key ?? "group"}.md`, exportPlanMarkdown(name, all, ctx))}>Ekspor Markdown</button>
      </header>

      <nav className="flex flex-wrap gap-1 border-b border-fog pb-2" aria-label="Horizon planning">
        {([{ id: "ladder", label: "Tangga" }, ...HORIZONS] as { id: "ladder" | Horizon; label: string }[]).map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={view === t.id}
            onClick={() => setView(t.id)}
            className={`px-3 py-1.5 text-sm ${view === t.id ? "bg-moss text-paper" : "text-umber hover:bg-fog/50"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {hs.map((h) => (
        <Section key={h} h={h} period={per[h] ?? home(h)} home={home(h)} setPeriod={(p) => setPer((x) => ({ ...x, [h]: p }))} env={env} />
      ))}
    </div>
  );
}
