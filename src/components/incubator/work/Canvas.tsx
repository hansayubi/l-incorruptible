import { useLang } from "@/components/i18n/lang-context";
import { pick } from "@/lib/i18n";
import { STAGES, stageIndex, type Venture } from "@/lib/incubator";
import { CANVAS_KEYS, exportVentureMarkdown } from "@/lib/incubator-work";
import { DICT } from "@/lib/i18n";
import { download, updateWork, useIncubator, workOf } from "./store";
import { btn, card, label } from "./ui-classes";

/** Business Model Canvas: 9 kotak teks bebas (privat). */
export default function Canvas({ v }: { v: Venture }) {
  const { lang } = useLang();
  const s = useIncubator();
  const w = workOf(s, v.key);
  const filled = CANVAS_KEYS.filter((c) => w.canvas[c.k]?.trim()).length;
  // Susunan Business Model Canvas klasik pada grid 10 kolom (md+); di layar kecil menumpuk.
  const area: Record<string, string> = {
    partners: "md:col-start-1 md:col-span-2 md:row-start-1 md:row-span-2",
    activities: "md:col-start-3 md:col-span-2 md:row-start-1",
    resources: "md:col-start-3 md:col-span-2 md:row-start-2",
    value: "md:col-start-5 md:col-span-2 md:row-start-1 md:row-span-2",
    relationships: "md:col-start-7 md:col-span-2 md:row-start-1",
    channels: "md:col-start-7 md:col-span-2 md:row-start-2",
    segments: "md:col-start-9 md:col-span-2 md:row-start-1 md:row-span-2",
    costs: "md:col-start-1 md:col-span-5 md:row-start-3",
    revenue: "md:col-start-6 md:col-span-5 md:row-start-3",
  };
  const stage = stageIndex(s.pub[v.key]?.stage ?? v.stage);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-umber">{filled}/9 kotak terisi · privat</p>
        <button
          type="button"
          className={btn}
          onClick={() =>
            download(
              `${v.key}.md`,
              exportVentureMarkdown(pick(v.title, lang), stage < 0 ? "—" : DICT[lang][STAGES[stage].k], s.pub[v.key] ?? { milestones: [] }, w),
            )
          }
        >
          Ekspor Markdown
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-10">
        {CANVAS_KEYS.map((c) => (
          <label key={c.k} className={`${card} block ${area[c.k]}`}>
            <span className={label}>{c.label}</span>
            <textarea
              className="mt-1 min-h-[7rem] w-full resize-y border border-fog bg-paper p-2 text-sm focus:border-moss focus:outline-none"
              placeholder={c.hint}
              maxLength={4000}
              value={w.canvas[c.k] ?? ""}
              onChange={(e) => updateWork(v.key, (x) => ({ ...x, canvas: { ...x.canvas, [c.k]: e.target.value } }))}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
