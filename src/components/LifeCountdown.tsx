import { T } from "@/components/i18n/LangProvider";
import { remainingUntilEnd, type Remaining } from "@/lib/countdown";
import type { DictKey } from "@/lib/i18n";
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

/** Isi kertas melayang (MarginPaper, margin kiri /timeline): angka besar dalam kisi 2 kolom; kepala kertas diisi pemakai. */
export function LifeCountdownCard() {
  const now = useServerNow();
  const r = now != null ? remainingUntilEnd(now) : null;
  return (
    <div role="timer" aria-label="Countdown" className="flex h-full flex-col">
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-center">
        {CELLS.map((c, i) => (
          <div key={c.key} className={`border-b border-fog pb-2 ${i === CELLS.length - 1 ? "col-span-2" : ""}`}>
            <p className="font-display text-[clamp(1.5rem,2.2vw,2.25rem)] font-black leading-none tabular-nums">
              {r ? String(r[c.key]).padStart(2, "0") : "––"}
            </p>
            <p className="mt-1 text-[0.55rem] uppercase tracking-[0.2em] text-umber"><T k={c.label} /></p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-[0.7rem] italic leading-snug text-umber"><T k="cd.note" /></p>
    </div>
  );
}
