import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { JUZ } from "@/lib/quran-juz";

// 30 juz; tiap baris menaut ke ayat pertamanya.
export default function JuzList() {
  const { lang } = useLang();
  const t = DICT[lang];
  return (
    <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {JUZ.map((x) => (
        <li key={x.j} className="border-b border-fog">
          <Link to={`/quran/${x.s}#v${x.a}`} className="flex items-center gap-3 py-2.5 no-underline text-ink hover:bg-brass/10 px-1">
            <span className="w-8 shrink-0 text-right font-display font-bold text-brass tabular-nums">{x.j}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display font-bold leading-tight">
                {t["quran.juz"]} {x.j}
              </span>
              <span className="block text-xs italic text-umber">
                {getSurah(x.s)?.name} {x.s}:{x.a}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
