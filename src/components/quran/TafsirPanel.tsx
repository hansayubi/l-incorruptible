import { useEffect, useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { setPrefs, useQuranExtras } from "@/lib/quran-extras";
import { fetchTafsir, TAFSIRS, type TafsirText } from "@/lib/quran-tafsir";

// Tafsir satu ayat (di bawah ayat). Pilihan tafsir tersimpan di prefs.
export default function TafsirPanel({ n, a }: { n: number; a: number }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const pick = useQuranExtras().prefs.tafsir;
  const src = TAFSIRS.find((x) => x.key === pick) ?? TAFSIRS[0];
  const [res, setRes] = useState<{ id: string; data?: TafsirText; err?: true } | null>(null);
  const id = `${src.id}:${n}:${a}`;

  useEffect(() => {
    let live = true;
    fetchTafsir(src, n, a)
      .then((data) => live && setRes({ id, data }))
      .catch(() => live && setRes({ id, err: true }));
    return () => {
      live = false;
    };
  }, [src, n, a, id]);

  const cur = res?.id === id ? res : null;
  const first = cur?.data?.covers[0]?.split(":")[1];
  return (
    <div className="mt-3 border border-ink/40 bg-paper/60 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="kicker !mb-0">{t["quran.tafsir"]}</span>
        {TAFSIRS.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={src.key === x.key}
            onClick={() => setPrefs({ tafsir: x.key })}
            className={`border border-ink/60 px-2 py-0.5 text-xs transition-colors ${src.key === x.key ? "bg-ink text-paper" : "hover:bg-brass/10"}`}
          >
            {x.name}
          </button>
        ))}
      </div>
      {!cur ? (
        <p className="text-sm italic text-umber">{t["quran.loading"]}</p>
      ) : cur.err || !cur.data || cur.data.paras.length === 0 ? (
        <p className="text-sm italic text-umber">{t["quran.tafsirError"]}</p>
      ) : (
        <div lang={src.lang} dir={src.lang === "ar" ? "rtl" : "ltr"} className={`max-h-96 overflow-y-auto pr-1 ${src.lang === "ar" ? "font-arabic text-xl leading-[2]" : "text-sm leading-relaxed"}`}>
          {cur.data.covers.length > 1 && (
            <p className="mb-2 text-xs italic text-umber" dir="ltr" lang={lang}>
              {t["quran.tafsirCovers"].replace("{a}", first ?? "").replace("{b}", cur.data.covers[cur.data.covers.length - 1].split(":")[1])}
            </p>
          )}
          {cur.data.paras.map((p, i) => (p.h ? <h4 key={i} className="mt-2 font-display font-bold">{p.t}</h4> : <p key={i} className="mt-1.5">{p.t}</p>))}
        </div>
      )}
      <p className="mt-2 text-[0.65rem] italic text-umber" dir="ltr" lang={lang}>
        {src.name} — {src.author}. {t["quran.tafsirSource"]}
      </p>
    </div>
  );
}
