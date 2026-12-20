import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { STAGES, stageIndex, type Stage } from "@/lib/incubator";

/** Lima segmen tahap; yang sudah dicapai terisi hijau. `labels` = tampilkan nama tahap di bawahnya. */
export default function StageBar({ stage, labels }: { stage: Stage | undefined; labels?: boolean }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const idx = stageIndex(stage);
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={idx < 0 ? t["inc.s.none"] : t[STAGES[idx].k]}>
        {STAGES.map((s, i) => (
          <span key={s.id} className={`h-1.5 flex-1 ${i <= idx ? "bg-moss" : "bg-fog"}`} />
        ))}
      </div>
      {labels && (
        <div className="mt-1 flex gap-1 text-[0.6rem] uppercase tracking-wide text-umber">
          {STAGES.map((s, i) => (
            <span key={s.id} className={`flex-1 ${i === idx ? "font-bold text-ink" : ""}`}>{t[s.k]}</span>
          ))}
        </div>
      )}
    </div>
  );
}
