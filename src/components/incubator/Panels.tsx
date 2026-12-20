import type { ReactNode } from "react";
import { Link } from "@/components/SiteLink";
import { L, LParagraphs } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, pick } from "@/lib/i18n";
import { STAGES, stageIndex, type Venture } from "@/lib/incubator";
import type { Hobby } from "@/lib/types";
import StageBar from "./StageBar";

const card = " border border-fog bg-paper/70 p-4";
const DASH = "—";

function Head({ k }: { k: "inc.nav.ventures" | "inc.nav.stages" | "inc.nav.milestones" | "inc.nav.about" }) {
  const { lang } = useLang();
  return (
    <header className="mb-5">
      <p className="kicker !mb-1">AYUBI Group ✦</p>
      <h1 className="type-page-title">{DICT[lang][k]}</h1>
    </header>
  );
}

/** Kartu satu usaha. `full` = rincian (isi, poin, tonggak lengkap); `children` = sisipan mode admin (sub-tab alat kerja). */
export function VentureCard({ v, full, children }: { v: Venture; full?: boolean; children?: ReactNode }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const idx = stageIndex(v.stage);
  const ms = v.milestones ?? [];
  const done = ms.filter((m) => m.done).length;
  return (
    <article id={`v${v.n}`} className={`${card} space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.65rem] uppercase tracking-[0.15em] text-umber">{v.group ? <L v={v.group} /> : null}</p>
          <h2 className="type-section !mt-0">
            {v.to ? <Link to={v.to}><L v={v.title} /></Link> : <L v={v.title} />}
          </h2>
          {v.tagline && <p className="text-sm italic text-umber"><L v={v.tagline} /></p>}
        </div>
        <span className="font-display text-3xl leading-none text-brass/80">{String(v.n).padStart(2, "0")}</span>
      </div>
      <div>
        <p className="mb-1 text-[0.65rem] uppercase tracking-[0.15em] text-umber">
          {t["inc.stage"]}: <b className="text-ink">{idx < 0 ? t["inc.s.none"] : t[STAGES[idx].k]}</b>
        </p>
        <StageBar stage={v.stage} labels />
      </div>
      {!full && ms.length > 0 && (
        <p className="text-xs text-umber">
          ◈ {t["inc.nav.milestones"]}: {done}/{ms.length}
        </p>
      )}
      {full && (
        <>
          {v.body ? <div className="text-sm"><LParagraphs v={v.body} /></div> : <p className="text-sm italic text-umber">{t["inc.soon"]}</p>}
          {v.points?.map((p, i) => (
            <p key={i} className="text-sm"><b><L v={p.title} />.</b> <L v={p.body} /></p>
          ))}
          {children ?? <MilestoneList v={v} />}
        </>
      )}
    </article>
  );
}

function MilestoneList({ v }: { v: Venture }) {
  const { lang } = useLang();
  const ms = v.milestones ?? [];
  if (!ms.length) return <p className="text-xs italic text-umber">{DICT[lang]["inc.noMilestones"]}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {ms.map((m, i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden className="text-moss">{m.done ? "◆" : "◇"}</span>
          <span className={m.done ? "text-umber line-through" : ""}>
            <span className="tabular-nums">{m.date}</span> — <L v={m.label} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function VenturesPanel({ ventures }: { ventures: Venture[] }) {
  return (
    <div>
      <Head k="inc.nav.ventures" />
      <div className="grid gap-4 md:grid-cols-2">
        {ventures.map((v) => <VentureCard key={v.n} v={v} />)}
      </div>
    </div>
  );
}

export function VentureDetail({ v, children }: { v: Venture; children?: ReactNode }) {
  const { lang } = useLang();
  return (
    <div className="space-y-4">
      <Link to="/ayubi-group#ventures" className="text-btn">‹ {DICT[lang]["inc.back"]}</Link>
      <VentureCard v={v} full>{children}</VentureCard>
    </div>
  );
}

export function StagesPanel({ ventures }: { ventures: Venture[] }) {
  const { lang } = useLang();
  const t = DICT[lang];
  return (
    <div>
      <Head k="inc.nav.stages" />
      <p className="mb-4 text-sm italic text-umber">{t["inc.stagesHint"]}</p>
      <div className="overflow-x-auto border border-fog">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-fog text-left text-[0.65rem] uppercase tracking-[0.12em] text-umber">
              <th className="p-3" />
              {STAGES.map((s) => <th key={s.id} className="p-3 text-center">{t[s.k]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ventures.map((v) => {
              const idx = stageIndex(v.stage);
              return (
                <tr key={v.n} className="border-b border-fog/60 last:border-0">
                  <td className="p-3 font-display font-bold"><L v={v.title} /></td>
                  {STAGES.map((s, i) => (
                    <td key={s.id} className="p-3 text-center">
                      <span aria-label={i === idx ? t["inc.stage"] : undefined} className={i === idx ? "inline-block h-3 w-3 bg-moss" : i < idx ? "text-moss" : "text-fog"}>
                        {i === idx ? "" : i < idx ? "✓" : DASH}
                      </span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MilestonesPanel({ ventures }: { ventures: Venture[] }) {
  return (
    <div>
      <Head k="inc.nav.milestones" />
      <div className="grid gap-4 md:grid-cols-2">
        {ventures.map((v) => (
          <section key={v.n} className={card}>
            <h2 className="mb-2 font-display text-lg font-bold"><L v={v.title} /></h2>
            <MilestoneList v={v} />
          </section>
        ))}
      </div>
    </div>
  );
}

export function AboutPanel({ page }: { page: Hobby }) {
  const { lang } = useLang();
  const about = page.sections[0];
  return (
    <div>
      <Head k="inc.nav.about" />
      {about?.summary && <div className={`${card} text-sm`}><LParagraphs v={about.summary} /></div>}
      <ul className="mt-4 space-y-2">
        {about?.entries.map((e, i) => (
          <li key={i}>
            <Link to={e.to ?? "/ayubinata"} className="block border border-fog px-4 py-3 no-underline text-ink hover:bg-fog/40">
              <b className="font-display"><L v={e.title} /></b>
              {e.note && <span className="block text-sm italic text-umber">{pick(e.note, lang)}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
