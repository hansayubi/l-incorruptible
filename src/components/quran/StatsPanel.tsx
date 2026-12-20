import { useLang } from "@/components/i18n/lang-context";
import { DAILY_AYAH_GOAL, TOTAL_AYAHS, lastDays, streaks, totalAyahsRead, useQuranProgress, wibKey } from "@/lib/quran-progress";
import { DICT, LANG_HTML } from "@/lib/i18n";
import { useServerNow } from "@/lib/server-time";

// Statistik membaca di /quran: streak target harian, grafik 30 hari, rata-rata 14 hari, perkiraan tanggal khatam.
export default function StatsPanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const p = useQuranProgress();
  const nowMs = useServerNow(); // null saat prerender → hidrasi aman
  if (nowMs === null) return null;
  const today = wibKey(nowMs);

  const days = lastDays(p, today, 30);
  const max = Math.max(DAILY_AYAH_GOAL, ...days.map((d) => d.n));
  const { current, best } = streaks(p, today);
  const avg = days.slice(-14).reduce((s, d) => s + d.n, 0) / 14;
  const remaining = TOTAL_AYAHS - totalAyahsRead(p);
  let eta: string | null = null;
  if (avg > 0 && remaining > 0) {
    const ms = Date.parse(`${today}T00:00:00Z`) + Math.ceil(remaining / avg) * 86_400_000;
    eta = new Intl.DateTimeFormat(LANG_HTML[lang], { dateStyle: "long", timeZone: "UTC" }).format(ms);
  }

  return (
    <section aria-label={t["quran.stats"]} className="max-w-xl mx-auto mb-8 border border-ink p-3 bg-paper shadow-[3px_3px_0_var(--color-fog)]">
      <p className="kicker !mb-2 text-center">{t["quran.stats"]}</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="font-display text-2xl font-black text-brass tabular-nums">{current}</p>
          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-umber">
            {t["quran.streak"]} · {t["quran.days"]}
          </p>
        </div>
        <div>
          <p className="font-display text-2xl font-black tabular-nums">{best}</p>
          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-umber">
            {t["quran.best"]} · {t["quran.days"]}
          </p>
        </div>
        <div>
          <p className="font-display text-2xl font-black tabular-nums">{avg.toFixed(1)}</p>
          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-umber">{t["quran.perDay"]} · 14 {t["quran.days"]}</p>
        </div>
      </div>

      <div className="mt-3">
        <div className="relative flex h-16 items-end gap-[2px] border-b border-ink/40" role="img" aria-label={t["quran.last30"]}>
          <span
            aria-hidden
            className="absolute inset-x-0 border-t border-dashed border-brass/70"
            style={{ bottom: `${(DAILY_AYAH_GOAL / max) * 100}%` }}
          />
          {days.map((d) => (
            <span
              key={d.key}
              title={`${d.key}: ${d.n}`}
              className={`flex-1 ${d.n >= DAILY_AYAH_GOAL ? "bg-brass" : "bg-ink/35"}`}
              style={{ height: d.n ? `${Math.max(4, (d.n / max) * 100)}%` : 0 }}
            />
          ))}
        </div>
        <p className="mt-1 flex justify-between text-[0.65rem] uppercase tracking-[0.12em] text-umber">
          <span>{t["quran.last30"]}</span>
          <span>{t["quran.goal"].replace("{n}", String(DAILY_AYAH_GOAL))}</span>
        </p>
      </div>

      <p className="mt-2 text-center text-xs italic text-umber">
        {eta ? (
          <>
            {t["quran.eta"]}: <span className="not-italic font-display font-bold text-ink">{eta}</span>
          </>
        ) : (
          t["quran.etaNone"]
        )}
      </p>
    </section>
  );
}
