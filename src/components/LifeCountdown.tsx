import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { HourglassGlyph } from "@/components/HourglassGlyph";
import { getProfile } from "@/lib/content";
import { remainingUntilEnd, sandFraction, type Remaining } from "@/lib/countdown";
import { DICT, type DictKey } from "@/lib/i18n";
import { useServerNow } from "@/lib/server-time";

// Hitung mundur sisa waktu hingga 4 November 2067 di atas garis tahun /timeline. Satu baris datar: Tahun · Bulan · Minggu · Hari · Jam · Menit · Detik.
// Varian "card" (LifeCountdownCard) = isi kertas melayang di margin KIRI /timeline (MarginPaper): kisi 2 kolom, Detik melebar penuh.
// Waktu dari useServerNow() (berdetak tiap detik; null saat prerender → angka "––", hidrasi aman).

const CELLS: { key: keyof Remaining; label: DictKey }[] = [
  { key: "years", label: "cd.years" },
  { key: "months", label: "cd.months" },
  { key: "weeks", label: "cd.weeks" },
  { key: "days", label: "cd.days" },
  { key: "hours", label: "cd.hours" },
  { key: "minutes", label: "cd.minutes" },
  { key: "seconds", label: "cd.seconds" },
];

const SMALL = CELLS.filter((c) => c.key !== "years" && c.key !== "months");

export function LifeCountdown() {
  const now = useServerNow();
  const r = now != null ? remainingUntilEnd(now) : null;
  return (
    <section aria-label="Countdown" className="mb-10 border-y border-ink/30 py-5 text-center">
      <p className="kicker tracking-[0.4em]"><T k="cd.title" /></p>
      <div role="timer" className="mt-3 flex items-start justify-center gap-0.5 sm:gap-3">
        {CELLS.map((c, i) => (
          <div key={c.key} className="flex items-start gap-0.5 sm:gap-3">
            <div className="min-w-0 text-center">
              <p className="font-display font-black leading-none tabular-nums text-[clamp(1.25rem,5.5vw,2.5rem)]">
                {r ? String(r[c.key]).padStart(2, "0") : "––"}
              </p>
              <p className="mt-1.5 text-[0.5rem] uppercase tracking-[0.08em] text-umber sm:text-[0.65rem] sm:tracking-[0.2em]"><T k={c.label} /></p>
            </div>
            {i < CELLS.length - 1 && (
              <span aria-hidden className="font-display text-[clamp(1.25rem,5.5vw,2.5rem)] leading-none text-brass/60">·</span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs italic text-umber"><T k="cd.note" /></p>
    </section>
  );
}

/** Isi kertas melayang (MarginPaper, margin kiri /timeline): jam pasir (sisa pasir = sisa rentang hidup), Tahun · Bulan besar, sisanya satu baris kecil. */
export function LifeCountdownCard() {
  const now = useServerNow();
  const { lang } = useLang();
  const r = now != null ? remainingUntilEnd(now) : null;
  const frac = now != null ? sandFraction(now, getProfile().timeline.birthDate) : null;
  const pct = frac != null ? Math.round(frac * 100) : null;
  const t = DICT[lang];
  const two = (n: number | undefined) => (r && n != null ? String(n).padStart(2, "0") : "––");
  return (
    <div role="timer" aria-label="Countdown" className="@container flex min-h-full flex-col items-center justify-evenly gap-1 text-center">
      <HourglassGlyph fraction={frac} label={pct != null ? t["cd.sand"].replace("{n}", String(pct)) : t["cd.title"]} />

      <div className="mt-3 grid w-full grid-cols-2 gap-x-2">
        {(["years", "months"] as const).map((k) => (
          <div key={k}>
            <p className="font-display text-[clamp(2.4rem,3.4vw,3.2rem)] font-black leading-none tabular-nums">{two(r?.[k])}</p>
            <p className="mt-1.5 text-[0.6rem] uppercase tracking-[0.24em] text-umber"><T k={k === "years" ? "cd.years" : "cd.months"} /></p>
          </div>
        ))}
      </div>

      <p aria-hidden className="my-3 text-brass/70">❦</p>

      <div className="grid w-full grid-cols-3 gap-x-1 gap-y-3 @[15rem]:grid-cols-5">
        {SMALL.map((c) => (
          <div key={c.key}>
            <p className={`font-display text-[1.35rem] font-bold leading-none tabular-nums ${c.key === "seconds" ? "text-brass" : "text-ink"}`}>{two(r?.[c.key])}</p>
            <p className="mt-1.5 text-[0.5rem] uppercase tracking-[0.1em] text-umber"><T k={c.label} /></p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-[0.8rem] font-display italic text-olive">{pct != null ? t["cd.sand"].replace("{n}", String(pct)) : "\u00a0"}</p>
      <p className="mt-1 text-[0.7rem] italic leading-snug text-umber"><T k="cd.note" /></p>
    </div>
  );
}
