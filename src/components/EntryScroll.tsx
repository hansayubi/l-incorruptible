import { useEffect, useRef } from "react";
import { L, T } from "@/components/i18n/LangProvider";
import { RichText } from "@/components/RichText";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANG_HTML, pick } from "@/lib/i18n";
import { getProfile } from "@/lib/content";
import { ageOn, areaOf, kindOf, levelOf, phaseFor, statusOf } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Pop-up LIHAT (untuk SEMUA pengunjung) di atas kartu timeline: gulungan kertas jadul (.scroll-dialog / .scroll-sheet) berisi cerita
// atau deskripsi di balik catatan — Canon Event, Volitional Event, Achievement, maupun Planning. Hanya baca; edit lewat ikon pena di kartu (admin).
export default function EntryScroll({ entry, onClose }: { entry: TimelineEntry; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const { lang } = useLang();
  const t = DICT[lang];
  const kind = kindOf(entry.kind);
  const level = levelOf(entry.level, entry.kind);
  const story = pick(entry.description, lang).trim();
  const age = ageOn(entry.date, getProfile().timeline.birthDate);
  const area = areaOf(entry.area);
  const phase = phaseFor(entry, Number(entry.date?.slice(0, 4)));
  const status = statusOf(entry.status, entry.kind);

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  // Tanggal UTC (aman lintas zona), nama bulan sesuai bahasa.
  const date = entry.date
    ? new Intl.DateTimeFormat(LANG_HTML[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${entry.date}T00:00:00Z`))
    : null;

  return (
    <dialog
      ref={dlg}
      className="scroll-dialog"
      aria-label={pick(entry.title, lang)}
      onClose={onClose}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
    >
      <div className="scroll-sheet">
        <div className="scroll-body space-y-4">
          <div className="text-center">
            <p className="kicker"><T k="tl.story" /></p>
            <h3 className="type-dialog font-display mt-1 break-words"><L v={entry.title} /></h3>
            {date && (
              <p className="mt-1 text-sm italic text-umber">
                {date}
                {age != null && <> · {t["tl.age"].replace("{n}", String(age))}</>}
              </p>
            )}
            <div className="rule-double mt-3 mx-auto max-w-[12rem]" />
          </div>

          {/* tag jenis + level, sama seperti di kartu */}
          <p className="flex flex-wrap items-center justify-center gap-2 text-[0.6rem] uppercase tracking-[0.14em] leading-none">
            <span className={`kind-tag ${kind.tag}`}>
              <L v={kind.name} />
            </span>
            <span className="kind-tag border-umber/50 text-umber"><L v={level.name} /></span>
          </p>
          <p className="text-center text-xs italic leading-snug text-umber/80"><L v={level.description} /></p>

          {/* kolom Life Plan: bidang · fase · status */}
          <dl className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs text-olive">
            {area && (
              <div className="flex gap-1.5">
                <dt className="uppercase tracking-[0.14em] text-umber">{t["tl.area"]}</dt>
                <dd><L v={area.name} /></dd>
              </div>
            )}
            {phase && (
              <div className="flex gap-1.5">
                <dt className="uppercase tracking-[0.14em] text-umber">{t["tl.phase.label"]}</dt>
                <dd>{phase.n} · <L v={phase.name} /></dd>
              </div>
            )}
            <div className="flex gap-1.5">
              <dt className="uppercase tracking-[0.14em] text-umber">{t["tl.status"]}</dt>
              <dd><L v={status.name} /></dd>
            </div>
          </dl>

          {entry.reason && (
            <p className="text-center text-sm text-olive">
              <span className="uppercase tracking-[0.14em] text-xs text-umber">{t["tl.reason"]}:</span> {entry.reason}
            </p>
          )}

          <div className="rule-thin" />
          {story ? (
            <RichText text={story} className="leading-relaxed text-olive" />
          ) : (
            <p className="text-center italic text-umber">{t["tl.noStory"]}</p>
          )}

          {entry.link && (
            <p className="text-center">
              <Link to={entry.link} className="text-btn">
                {t["tl.readJournal"]}
              </Link>
            </p>
          )}

          <div className="flex justify-center border-t border-umber/40 pt-3">
            <button type="button" className="text-btn" onClick={() => dlg.current?.close()}>
              {t["tl.close"]}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
