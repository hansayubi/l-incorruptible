import { useState } from "react";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { removeMark, saveNote, toggleFavorite, useQuranExtras } from "@/lib/quran-extras";
import { latestRead, useQuranProgress } from "@/lib/quran-progress";

// Di /quran: kartu "Lanjutkan membaca", daftar bookmark, dan catatan pribadi.
export default function MyLibrary() {
  const { lang } = useLang();
  const t = DICT[lang];
  const e = useQuranExtras();
  const [copied, setCopied] = useState(false);
  const notes = Object.entries(e.notes)
    .map(([k, v]) => ({ k, n: +k.split(":")[0], a: +k.split(":")[1], ...v }))
    .sort((x, y) => x.n - y.n || x.a - y.a);
  const label = (n: number, a: number) => `${getSurah(n)?.name ?? n} ${n}:${a}`;
  const progress = useQuranProgress();
  const last = e.last ?? latestRead(progress);

  const copyNotes = () => {
    const text = notes.map((x) => `${label(x.n, x.a)}\n${x.t}`).join("\n\n");
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  if (!last && e.favorites.length === 0 && e.marks.length === 0 && notes.length === 0) return null;
  return (
    <section className="max-w-xl mx-auto mb-8 space-y-4">
      {last && (
        <Link to={`/quran/${last.n}#v${last.a}`} className="block border border-ink bg-paper p-3 text-center no-underline text-ink shadow-[3px_3px_0_var(--color-fog)] hover:bg-brass/10">
          <span className="kicker !mb-0 block">{t["quran.continue"]}</span>
          <span className="font-display text-lg font-bold">
            {t["quran.resumeAt"].replace("{s}", getSurah(last.n)?.name ?? String(last.n)).replace("{n}", String(last.a))} →
          </span>
        </Link>
      )}
      {e.favorites.length > 0 && (
        <div>
          <p className="kicker text-center">{t["quran.favorites"]}</p>
          <ul className="flex flex-wrap justify-center gap-2">
            {e.favorites.map((b) => (
              <li key={`${b.n}:${b.a}`} className="inline-flex items-center border border-ink/60">
                <Link to={`/quran/${b.n}#v${b.a}`} className="px-2 py-0.5 text-sm no-underline text-ink hover:bg-brass/10">
                  ★ {label(b.n, b.a)}
                </Link>
                <button type="button" aria-label={`${t["quran.favorite"]}: ${label(b.n, b.a)}`} onClick={() => toggleFavorite(b.n, b.a)} className="border-l border-ink/40 px-1.5 text-umber hover:text-ink">
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.marks.length > 0 && (
        <div>
          <p className="kicker text-center">{t["quran.bookmarks"]}</p>
          <ul className="border-t border-fog">
            {e.marks.map((b) => (
              <li key={`${b.n}:${b.a}`} className="flex items-center gap-2 border-b border-fog py-1.5">
                <Link to={`/quran/${b.n}#v${b.a}`} className="min-w-0 flex-1 px-1 no-underline text-ink hover:bg-brass/10">
                  <span className="font-display text-xs font-bold text-brass">🔖 {label(b.n, b.a)}</span>
                  {b.label && <span className="ml-2 text-sm italic text-olive">{b.label}</span>}
                </Link>
                <button type="button" aria-label={`${t["quran.markRemove"]}: ${label(b.n, b.a)}`} onClick={() => removeMark(b.n, b.a)} className="px-1.5 text-umber hover:text-ink">
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {notes.length > 0 && (
        <div>
          <p className="kicker text-center">{t["quran.notes"]}</p>
          <ul className="border-t border-fog">
            {notes.map((x) => (
              <li key={x.k} className="flex items-start gap-2 border-b border-fog py-2">
                <Link to={`/quran/${x.n}#v${x.a}`} className="min-w-0 flex-1 no-underline text-ink hover:bg-brass/10 px-1">
                  <span className="block font-display text-xs font-bold text-brass">{label(x.n, x.a)}</span>
                  <span className="block whitespace-pre-wrap text-sm leading-relaxed">{x.t}</span>
                </Link>
                <button type="button" aria-label={`${t["quran.note"]} ×`} onClick={() => saveNote(x.n, x.a, "")} className="px-1.5 text-umber hover:text-ink">
                  ×
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-center">
            <button type="button" onClick={copyNotes} className="text-btn">
              {copied ? t["quran.copied"] : t["quran.copyNotes"]}
            </button>
          </p>
        </div>
      )}
    </section>
  );
}
