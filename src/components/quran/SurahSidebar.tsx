import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { getSurahs } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { ayahsRead, useQuranProgress } from "@/lib/quran-progress";

// Sidebar kanan: 114 surat dengan filter, penanda surat aktif & progres baca.
export default function SurahSidebar({ active }: { active?: number }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const progress = useQuranProgress();
  const [q, setQ] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const all = getSurahs();
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return all;
    return all.filter((x) => String(x.n) === s || x.name.toLowerCase().includes(s) || x.meaning.toLowerCase().includes(s) || x.ar.includes(s));
  }, [q, all]);

  // gulir daftar (bukan halaman) agar surat aktif terlihat di tengah
  useEffect(() => {
    const ol = list.current;
    const el = active ? ol?.querySelector<HTMLElement>(`[data-n="${active}"]`) : null;
    if (ol && el) ol.scrollTop = el.offsetTop - ol.clientHeight / 2 + el.clientHeight / 2;
  }, [active]);

  return (
    <>
      <p className="kicker !mb-2">{t["quran.surahList"]}</p>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t["quran.filter"]}
        aria-label={t["quran.filter"]}
        className="mb-2 block w-full border border-ink bg-transparent px-2 py-1.5 text-sm placeholder:italic placeholder:text-umber/70 focus:outline-none focus:bg-brass/10"
      />
      <ol ref={list} className="relative min-h-0 flex-1 overflow-y-auto">
        {shown.map((s) => {
          const r = ayahsRead(progress, s.n);
          return (
            <li key={s.n} data-n={s.n}>
              <Link
                to={`/quran/${s.n}`}
                aria-current={active === s.n ? "page" : undefined}
                className={`flex items-center gap-2 border-b border-fog px-1 py-1.5 no-underline text-ink hover:bg-brass/10 ${active === s.n ? "bg-brass/20" : ""}`}
              >
                <span className="w-7 shrink-0 text-right font-display text-sm font-bold text-brass tabular-nums">{s.n}</span>
                <span className="min-w-0 flex-1 truncate text-sm leading-tight">{s.name}</span>
                {r === s.ayahs ? (
                  <span aria-hidden className="grid size-4 place-items-center bg-brass text-[0.6rem] text-paper">✓</span>
                ) : r > 0 ? (
                  <span className="text-[0.6rem] tabular-nums text-brass">{r}/{s.ayahs}</span>
                ) : null}
                <span lang="ar" dir="rtl" className="font-arabic text-base">
                  {s.ar}
                </span>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && <li className="py-3 text-center text-sm italic text-umber">{t["quran.none"]}</li>}
      </ol>
    </>
  );
}
