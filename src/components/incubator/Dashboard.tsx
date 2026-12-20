import { Link } from "@/components/SiteLink";
import { L } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import type { ReactNode } from "react";
import { DICT, pick } from "@/lib/i18n";
import { milestonesOf, programSummary, STAGES, stageIndex, type Venture } from "@/lib/incubator";
import { useServerNow } from "@/lib/server-time";
import MilestoneCalendar, { type CalMark } from "./MilestoneCalendar";
import StageBar from "./StageBar";

const DASH = "—";
const card = " border border-fog bg-paper/70 p-4";

function Stat({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className={`${card} flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="text-[0.65rem] uppercase tracking-[0.15em] text-umber">{label}</p>
        <p className="mt-1 break-words font-display text-2xl font-bold leading-tight">{value}</p>
      </div>
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center bg-fog/70 text-lg text-moss">{icon}</span>
    </div>
  );
}

/** `extra` = kartu tambahan (mode admin) di bawah statistik; `marks` = tanda kalender tambahan (tenggat tugas); `actions` = tombol Quick Actions tambahan. */
export default function Dashboard({ ventures, extra, marks = [], actions }: { ventures: Venture[]; extra?: ReactNode; marks?: CalMark[]; actions?: ReactNode }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const now = useServerNow();
  const sum = programSummary(ventures);
  // Tonggak berikutnya = tanggal terdekat yang belum lewat (WIB); baru dihitung setelah mount (null saat prerender).
  const today = now == null ? null : new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  const all = milestonesOf(ventures);
  const next = today ? all.find((x) => !x.m.done && x.m.date >= today) : undefined;
  const calMarks: CalMark[] = [
    ...all.map((x) => ({ date: x.m.date, label: `${pick(x.v.title, lang)} — ${pick(x.m.label, lang)}`, kind: "milestone" as const, done: x.m.done })),
    ...marks,
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="kicker !mb-1">AYUBI Group ✦</p>
        <h1 className="type-page-title">{t["inc.title"]}</h1>
        <p className="mt-1 text-xs uppercase tracking-[0.35em] text-brass">{t["inc.tag"]}</p>
        <p className="mt-3 max-w-xl text-sm italic text-umber">{t["inc.intro"]}</p>
      </header>

      <section className=" bg-moss p-6 text-paper" aria-label={t["inc.hero.kicker"]}>
        <p className="text-xs uppercase tracking-[0.25em] text-paper/80">{t["inc.hero.kicker"]} ✦</p>
        <p className="mt-2 font-display text-4xl font-bold">{t["inc.hero.count"].replace("{n}", String(sum.total))}</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden bg-paper/25">
            <div className="h-full bg-paper" style={{ width: `${sum.pct ?? 0}%` }} />
          </div>
          <span className="w-12 text-right text-sm tabular-nums">{sum.pct == null ? DASH : `${sum.pct}%`}</span>
        </div>
        <p className="mt-2 text-sm text-paper/85">
          {sum.staged
            ? t["inc.hero.line"].replace("{done}", String(sum.launched)).replace("{total}", String(sum.total))
            : t["inc.hero.none"]}
        </p>
        <p className="mt-1 text-xs text-paper/60">{t["inc.hero.pct"]}</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Stats">
        <Stat icon="▣" label={t["inc.stat.total"]} value={String(sum.total)} />
        <Stat icon="✦" label={t["inc.stat.launched"]} value={sum.staged ? String(sum.launched) : DASH} />
        <Stat icon="≣" label={t["inc.stat.progress"]} value={sum.staged ? String(sum.inProgress) : DASH} />
        <Stat icon="◈" label={t["inc.stat.next"]} value={next ? next.m.date : DASH} />
      </section>

      {extra}

      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em]">{t["inc.progress"]}</h2>
          <ol className="space-y-4">
            {ventures.map((v) => {
              const idx = stageIndex(v.stage);
              return (
                <li key={v.n} className="flex gap-3">
                  <span className="w-8 shrink-0 font-display text-2xl leading-none text-brass/80">{String(v.n).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <Link to={`/ayubi-group#v${v.n}`} className="truncate font-bold no-underline text-ink hover:underline"><L v={v.title} /></Link>
                      <span className="shrink-0 text-xs text-umber">{idx < 0 ? DASH : t[STAGES[idx].k]}</span>
                    </div>
                    <div className="mt-1.5"><StageBar stage={v.stage} /></div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <section className={card}>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em]">{t["inc.calendar"]}</h2>
          <MilestoneCalendar marks={calMarks} start={today?.slice(0, 7)} key={today ? "now" : "pre"} />
        </section>
      </div>

      <section aria-label={t["inc.actions"]} className="flex flex-wrap items-center gap-3 border-t border-fog pt-4">
        <span className="text-xs font-bold uppercase tracking-[0.2em]">{t["inc.actions"]}</span>
        {actions}
        {[
          { to: "/ayubi-group#ventures", k: "inc.act.ventures" },
          { to: "/ayubi-group#stages", k: "inc.act.stages" },
          { to: "/ayubinata", k: "inc.act.family" },
          { to: "/", k: "inc.act.home" },
        ].map((a) => (
          <Link key={a.k} to={a.to} className=" border border-fog px-4 py-2 text-sm no-underline text-ink hover:bg-fog/40">
            {t[a.k as "inc.act.ventures"]} <span aria-hidden>›</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
