import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { ensureIndex, highlight, indexReady, parseRef, search } from "@/lib/quran-search";

// Kolom cari di /quran: rujukan "2:255" → tautan langsung; selain itu cari kata di Arab/EN/ID (indeks dibangun saat kotak difokuskan).
export default function SearchBox({ onQuery }: { onQuery?: (q: string) => void }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [q, setQ] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [ready, setReady] = useState(indexReady);
  const [failed, setFailed] = useState(false);
  const [dq, setDq] = useState("");

  useEffect(() => {
    const id = setTimeout(() => setDq(q), 200);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => {
    onQuery?.(q.trim());
  }, [q, onQuery]);

  const start = () => {
    if (ready || pct !== null) return;
    setPct(0);
    ensureIndex((d, tot) => setPct(Math.round((d / tot) * 100)))
      .then(() => setReady(true))
      .catch(() => {
        setFailed(true);
        setPct(null);
      });
  };

  const ref = parseRef(dq);
  const textQuery = !ref && dq.trim().length >= 2;
  const result = useMemo(() => (ready && textQuery ? search(dq) : null), [ready, textQuery, dq]);
  const refSurah = ref ? getSurah(ref.n) : undefined;

  return (
    <div className="mb-8">
      <input
        type="search"
        value={q}
        onFocus={start}
        onChange={(e) => {
          setQ(e.target.value);
          start(); // ketik tanpa fokus (mis. autofill) tetap memulai indeks
        }}
        placeholder={t["quran.search"]}
        aria-label={t["quran.search"]}
        className="block w-full max-w-md mx-auto border border-ink bg-transparent px-3 py-2 text-center font-body placeholder:italic placeholder:text-umber/70 focus:outline-none focus:bg-brass/10"
      />
      {ref && refSurah && (
        <p className="mt-3 text-center">
          <Link to={`/quran/${ref.n}#v${ref.a}`} className="font-display font-bold">
            {refSurah.name} {ref.n}:{ref.a} →
          </Link>
        </p>
      )}
      {textQuery && !ready && !failed && pct !== null && (
        <p className="mt-3 text-center text-sm italic text-umber">{t["quran.indexing"].replace("{n}", String(pct))}</p>
      )}
      {failed && <p className="mt-3 text-center text-sm italic text-umber">{t["quran.error"]}</p>}
      {result && (
        <div className="mt-4 max-w-3xl mx-auto">
          {result.hits.length === 0 ? (
            <p className="text-center italic text-umber">{t["quran.noHits"]}</p>
          ) : (
            <>
              <p className="mb-2 text-center text-[0.7rem] uppercase tracking-[0.12em] text-umber">
                {t["quran.hits"].replace("{n}", String(result.total))}
                {result.total > result.hits.length && ` · ${t["quran.hitsMore"].replace("{n}", String(result.hits.length))}`}
              </p>
              <ul>
                {result.hits.map((h) => {
                  const s = getSurah(h.n);
                  const body = lang === "id" && h.field !== "ar" ? h.id : h.field === "ar" ? h.ar : h.field === "id" ? h.id : h.en;
                  return (
                    <li key={`${h.n}:${h.a}`} className="border-b border-fog py-2">
                      <Link to={`/quran/${h.n}#v${h.a}`} className="no-underline text-ink hover:bg-brass/10 block px-1">
                        <span className="font-display text-xs font-bold text-brass">
                          {s?.name} {h.n}:{h.a}
                        </span>
                        <span lang={h.field === "ar" ? "ar" : h.field} dir={h.field === "ar" ? "rtl" : "ltr"} className={`block leading-relaxed ${h.field === "ar" ? "font-arabic text-2xl leading-[2]" : ""}`}>
                          {highlight(body, dq, h.field).map((part, i) => (
                            <Fragment key={i}>{part.hit ? <mark className="bg-brass/30 text-ink">{part.t}</mark> : part.t}</Fragment>
                          ))}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
