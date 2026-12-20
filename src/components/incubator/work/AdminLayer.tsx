import { useEffect } from "react";
import { Link } from "@/components/SiteLink";
import { L } from "@/components/i18n/LangProvider";
import { adminApi } from "@/lib/admin-api";
import type { Venture } from "@/lib/incubator";
import { addDays, goalDue, goalProgress, isOverdue, kpiProgress, periodOf, riskScore } from "@/lib/incubator-work";
import type { CalMark } from "../MilestoneCalendar";
import Dashboard from "../Dashboard";
import { VentureDetail } from "../Panels";
import Canvas from "./Canvas";
import Kpis from "./Kpis";
import Planning from "./Planning";
import { Docs, Notes, Risks } from "./Log";
import StageMilestones from "./StageMilestones";
import { goalCtx, loadIncubator, useIncubator, useToday, workOf } from "./store";
import Tasks from "./Tasks";
import { card, h2 } from "./ui-classes";

// LAPISAN ADMIN dasbor Inkubasi (hanya dev: dimuat lazy lewat import.meta.env.DEV di AyubiGroupPage → terbuang dari build online).

const TABS = [
  { id: "", label: "Ringkasan" },
  { id: "plan", label: "Planning" },
  { id: "tasks", label: "Tugas" },
  { id: "canvas", label: "Kanvas" },
  { id: "kpi", label: "KPI" },
  { id: "notes", label: "Catatan" },
  { id: "risks", label: "Risiko" },
  { id: "docs", label: "Dokumen" },
] as const;

/** Memuat data kerja sekali, menampilkan status simpan. */
function AdminGate({ children }: { children: React.ReactNode }) {
  const s = useIncubator();
  useEffect(loadIncubator, []);
  if (s.status === "loading") return <p className="text-sm italic text-umber">Memuat alat kerja…</p>;
  if (s.status === "error") return <p className=" border border-red-800/40 p-3 text-sm text-red-900">Alat kerja gagal dimuat: {s.msg}</p>;
  return (
    <>
      {children}
      <p className="fixed bottom-4 left-4 z-30 bg-paper/90 px-3 py-1 text-xs text-umber shadow lg:left-[15rem]" role="status" aria-live="polite">
        {s.save === "saving" ? "Menyimpan…" : s.save === "saved" ? "Tersimpan" : s.save === "error" ? `Gagal menyimpan: ${s.msg ?? ""}` : ""}
      </p>
    </>
  );
}

function AdminVenture({ v, tab }: { v: Venture; tab: string }) {
  const body =
    tab === "plan" ? <Planning scope={v} ventures={[v]} />
    : tab === "tasks" ? <Tasks ventures={[v]} only={v} />
    : tab === "canvas" ? <Canvas v={v} />
    : tab === "kpi" ? <Kpis v={v} />
    : tab === "notes" ? <Notes v={v} />
    : tab === "risks" ? <Risks v={v} />
    : tab === "docs" ? <Docs v={v} />
    : null;
  return (
    <AdminGate>
      <nav className="mb-4 flex flex-wrap gap-1 border-b border-fog pb-2" aria-label="Alat kerja">
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={`/ayubi-group#v${v.n}${t.id ? `-${t.id}` : ""}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={` px-3 py-1.5 text-sm no-underline ${tab === t.id ? "bg-moss text-paper" : "text-umber hover:bg-fog/50"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {body ?? (
        <VentureDetail v={v}>
          <StageMilestones v={v} />
        </VentureDetail>
      )}
    </AdminGate>
  );
}

function AdminPlanPage({ ventures }: { ventures: Venture[] }) {
  return (
    <AdminGate>
      <Planning scope="group" ventures={ventures} />
    </AdminGate>
  );
}

function AdminTasksPage({ ventures }: { ventures: Venture[] }) {
  return (
    <AdminGate>
      <header className="mb-5">
        <p className="kicker !mb-1">AYUBI Group ✦</p>
        <h1 className="type-page-title">Tugas</h1>
      </header>
      <Tasks ventures={ventures} />
    </AdminGate>
  );
}

/** Kartu tambahan di Dashboard: tugas terlambat/pekan ini, KPI, risiko tertinggi. */
function AdminDashboardExtras({ ventures }: { ventures: Venture[] }) {
  const s = useIncubator();
  const today = useToday();
  useEffect(loadIncubator, []);
  if (s.status !== "ready") return null;
  const rows = ventures.map((v) => ({ v, w: workOf(s, v.key) }));
  const open = rows.flatMap(({ v, w }) => w.tasks.filter((t) => t.status !== "done").map((t) => ({ v, t })));
  const late = today ? open.filter((x) => isOverdue(x.t, today)) : [];
  const week = today ? open.filter((x) => x.t.due && x.t.due >= today && x.t.due <= addDays(today, 7)) : [];
  const gctx = goalCtx(s);
  const q = today ? periodOf("3m", today) : "";
  const quarter = gctx.goals.filter((g) => g.horizon === "3m" && g.period === q && g.status !== "cancelled" && g.status !== "done");
  const kpis = rows.flatMap(({ v, w }) => w.kpis.map((k) => ({ v, k, p: kpiProgress(k) })));
  const risks = rows.flatMap(({ v, w }) => w.risks.filter((r) => !r.closed).map((r) => ({ v, r }))).sort((a, b) => riskScore(b.r) - riskScore(a.r)).slice(0, 3);
  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-label="Alat kerja">
      <div className={card}>
        <h2 className={h2}>Sasaran kuartal ini</h2>
        {quarter.length ? (
          <ul className="space-y-1.5 text-xs">
            {quarter.slice(0, 5).map((g) => (
              <li key={g.id}>
                <div className="flex justify-between gap-2"><span className="truncate">{g.title}</span><span className="tabular-nums">{goalProgress(g, gctx)}%</span></div>
                <div className="h-1 bg-fog"><div className="h-full bg-moss" style={{ width: `${goalProgress(g, gctx)}%` }} /></div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-umber">Belum ada sasaran kuartal ini.</p>
        )}
        <Link to="/ayubi-group#plan" className="mt-2 inline-block text-xs">Buka Planning ›</Link>
      </div>
      <div className={card}>
        <h2 className={h2}>Tugas</h2>
        <p className="font-display text-2xl font-bold">{late.length} <span className="text-sm font-normal text-red-800">terlambat</span></p>
        <p className="text-sm text-umber">{week.length} jatuh tempo 7 hari ke depan · {open.length} terbuka</p>
        <ul className="mt-2 space-y-1 text-xs">
          {late.slice(0, 3).map(({ v, t }) => (
            <li key={t.id}><span className="text-red-800">{t.due}</span> · <L v={v.title} /> — {t.title}</li>
          ))}
        </ul>
        <Link to="/ayubi-group#tasks" className="mt-2 inline-block text-xs">Buka papan tugas ›</Link>
      </div>
      <div className={card}>
        <h2 className={h2}>KPI</h2>
        {kpis.length ? (
          <ul className="space-y-1.5 text-xs">
            {kpis.slice(0, 5).map(({ v, k, p }) => (
              <li key={k.id}>
                <div className="flex justify-between gap-2"><span className="truncate"><L v={v.title} /> · {k.name}</span><span className="tabular-nums">{p == null ? "—" : `${p}%`}</span></div>
                <div className="h-1 bg-fog"><div className="h-full bg-moss" style={{ width: `${p ?? 0}%` }} /></div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-umber">Belum ada KPI — tambahkan di tab KPI tiap usaha.</p>
        )}
      </div>
      <div className={card}>
        <h2 className={h2}>Risiko teratas</h2>
        {risks.length ? (
          <ul className="space-y-1.5 text-xs">
            {risks.map(({ v, r }) => (
              <li key={r.id}><b className="tabular-nums">{riskScore(r)}</b> · <L v={v.title} /> — {r.text}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-umber">Tidak ada risiko terbuka.</p>
        )}
      </div>
    </section>
  );
}

/** Tenggat tugas terbuka sebagai tanda kalender (kuningan). */
function useTaskMarks(ventures: Venture[]): CalMark[] {
  const s = useIncubator();
  useEffect(loadIncubator, []);
  const tasks = ventures.flatMap((v) =>
    workOf(s, v.key).tasks.filter((t) => t.due && t.status !== "done").map((t) => ({ date: t.due!, label: `${t.title}`, kind: "task" as const })),
  );
  const goals = goalCtx(s).goals
    .filter((g) => (g.horizon === "3m" || g.horizon === "6m") && g.status !== "done" && g.status !== "cancelled")
    .map((g) => ({ date: goalDue(g), label: `Sasaran: ${g.title}`, kind: "goal" as const }));
  return [...tasks, ...goals];
}

/** Tombol Quick Actions tambahan: ke papan tugas, Monetea (keuangan). */
function AdminActions() {
  return (
    <>
      <Link to="/ayubi-group#tasks" className=" border border-fog px-4 py-2 text-sm no-underline text-ink hover:bg-fog/40">+ Tugas ›</Link>
      <button type="button" className=" border border-moss px-4 py-2 text-sm text-moss hover:bg-moss/10" onClick={() => void adminApi.launchApp("monetea")} title="Keuangan usaha dicatat di Monetea">
        Buka Monetea (keuangan) ›
      </button>
    </>
  );
}

function AdminDashboardPage({ ventures }: { ventures: Venture[] }) {
  const marks = useTaskMarks(ventures);
  return <Dashboard ventures={ventures} extra={<AdminDashboardExtras ventures={ventures} />} marks={marks} actions={<AdminActions />} />;
}

/** Titik masuk lapisan admin: halaman mana yang diambil alih alat kerja (lihat `ADMIN_HASH` di AyubiGroupPage). */
export default function AdminSwitch({ ventures, hash }: { ventures: Venture[]; hash: string }) {
  const m = /^#v(\d+)(?:-(\w+))?$/.exec(hash);
  const v = m ? ventures.find((x) => x.n === +m[1]) : undefined;
  if (v) return <AdminVenture v={v} tab={m?.[2] ?? ""} />;
  if (hash === "#plan") return <AdminPlanPage ventures={ventures} />;
  if (hash === "#tasks") return <AdminTasksPage ventures={ventures} />;
  return <AdminDashboardPage ventures={ventures} />;
}
