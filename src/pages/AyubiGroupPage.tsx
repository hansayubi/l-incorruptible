import { lazy, Suspense } from "react";
import { useLocation } from "react-router";
import { useLang } from "@/components/i18n/lang-context";
import { getGroupPage, getIncubatorVentures } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import Dashboard from "@/components/incubator/Dashboard";
import { IncNav, IncTabs } from "@/components/incubator/IncNav";
import IncubatorShell from "@/components/incubator/IncubatorShell";
import { AboutPanel, MilestonesPanel, StagesPanel, VentureDetail, VenturesPanel } from "@/components/incubator/Panels";

// Alat kerja (tugas, kanvas, KPI, …) = MODE ADMIN: dimuat lazy & terbuang dari build online.
const AdminSwitch = import.meta.env.DEV ? lazy(() => import("@/components/incubator/work/AdminLayer")) : null;
/** Hash yang diambil alih lapisan admin: Dashboard (""), #tasks, #plan, #v<n>[-tab]. */
const ADMIN_HASH = /^(#tasks|#plan|#v\d+(-\w+)?)?$/;

/** /ayubi-group — dasbor Inkubasi Perusahaan (layar penuh 3 kolom; panel dipilih lewat #hash). Rincian: docs/notes/ayubi-group.md */
export default function AyubiGroupPage() {
  usePageTitle();
  const { lang } = useLang();
  const { hash } = useLocation();
  const ventures = getIncubatorVentures();
  const detail = /^#v(\d+)(?:-\w+)?$/.exec(hash);
  const v = detail ? ventures.find((x) => x.n === +detail[1]) : undefined;

  let body;
  if (AdminSwitch && ADMIN_HASH.test(hash)) body = <Suspense fallback={null}><AdminSwitch ventures={ventures} hash={hash} /></Suspense>;
  else if (v) body = <VentureDetail v={v} />;
  else if (hash === "#ventures") body = <VenturesPanel ventures={ventures} />;
  else if (hash === "#stages") body = <StagesPanel ventures={ventures} />;
  else if (hash === "#milestones") body = <MilestonesPanel ventures={ventures} />;
  else if (hash === "#about") body = <AboutPanel page={getGroupPage()} />;
  else body = <Dashboard ventures={ventures} />;

  return (
    <IncubatorShell nav={<IncNav />} tabs={<IncTabs ventures={ventures} />}>
      <span className="sr-only">{DICT[lang]["inc.title"]}</span>
      {body}
    </IncubatorShell>
  );
}
