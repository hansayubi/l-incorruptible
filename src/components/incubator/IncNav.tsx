import { useLocation } from "react-router";
import { Link } from "@/components/SiteLink";
import { L } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { isAdmin } from "@/lib/admin";
import { DICT } from "@/lib/i18n";
import type { Venture } from "@/lib/incubator";

// Kiri: emblem + navigasi panel (hash). Kanan: tab bernomor 01–0N = tiap usaha.
const PANELS = [
  { hash: "", k: "inc.nav.dash", icon: "◈" },
  { hash: "#ventures", k: "inc.nav.ventures", icon: "▣" },
  { hash: "#stages", k: "inc.nav.stages", icon: "≣" },
  { hash: "#milestones", k: "inc.nav.milestones", icon: "◇" },
  { hash: "#about", k: "inc.nav.about", icon: "❦" },
] as const;

const BASE = "/ayubi-group";

export function IncNav() {
  const { lang } = useLang();
  const t = DICT[lang];
  const { hash } = useLocation();
  const panel = hash.startsWith("#v") ? "#ventures" : hash;
  return (
    <nav>
      <div className="mb-4 flex items-center gap-3 bg-moss px-3 py-3 text-paper">
        <span className="font-display text-2xl font-black leading-none">AG</span>
        <span className="text-[0.65rem] uppercase tracking-[0.2em]">{t["inc.nav"]}</span>
      </div>
      <ul className="space-y-1">
        {PANELS.map((p) => {
          const current = panel === p.hash;
          return (
            <li key={p.k}>
              <Link
                to={`${BASE}${p.hash}`}
                aria-current={current ? "page" : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm no-underline transition-colors ${current ? "bg-fog/60 font-display font-bold text-ink" : "text-umber hover:bg-fog/40"}`}
              >
                <span aria-hidden className="w-5 text-center text-base">{p.icon}</span>
                {t[p.k]}
              </Link>
            </li>
          );
        })}
      </ul>
      {isAdmin && (
        <Link
          to={`${BASE}#plan`}
          aria-current={hash === "#plan" ? "page" : undefined}
          className={`mt-1 flex items-center gap-3 px-3 py-2.5 text-sm no-underline transition-colors ${hash === "#plan" ? "bg-fog/60 font-display font-bold text-ink" : "text-umber hover:bg-fog/40"}`}
        >
          <span aria-hidden className="w-5 text-center text-base">◎</span>
          Planning
        </Link>
      )}
      {isAdmin && (
        <Link
          to={`${BASE}#tasks`}
          aria-current={hash === "#tasks" ? "page" : undefined}
          className={`mt-1 flex items-center gap-3 px-3 py-2.5 text-sm no-underline transition-colors ${hash === "#tasks" ? "bg-fog/60 font-display font-bold text-ink" : "text-umber hover:bg-fog/40"}`}
        >
          <span aria-hidden className="w-5 text-center text-base">✓</span>
          Tugas
        </Link>
      )}
      <Link to="/ayubinata" className="mt-4 flex items-center gap-3 border border-fog px-3 py-2.5 text-sm no-underline text-umber hover:bg-fog/40">
        <span aria-hidden className="w-5 text-center text-base">✦</span>
        {t["inc.act.family"]}
      </Link>
    </nav>
  );
}

export function IncTabs({ ventures }: { ventures: Venture[] }) {
  const { hash } = useLocation();
  return (
    <ol className="space-y-2" aria-label="Ventures">
      {ventures.map((v) => {
        const current = hash === `#v${v.n}` || hash.startsWith(`#v${v.n}-`);
        return (
          <li key={v.n}>
            <Link
              to={`${BASE}#v${v.n}`}
              aria-current={current ? "page" : undefined}
              className={`block border px-3 py-3 text-center no-underline transition-colors ${current ? "border-moss bg-moss text-paper" : "border-fog text-umber hover:bg-fog/40"}`}
            >
              <span className="block font-display text-xl leading-none">{String(v.n).padStart(2, "0")}</span>
              <span className="mt-1 block break-words text-[0.6rem] uppercase tracking-[0.12em]">
                <L v={v.title} />
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
