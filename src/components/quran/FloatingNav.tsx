import { useLocation } from "react-router";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { useQuranExtras } from "@/lib/quran-extras";
import { latestRead, useQuranProgress } from "@/lib/quran-progress";

// Tombol melayang: menuju ayat terakhir yang dicentang (tombol ↑ kini ada di dock FloatDock).
export default function FloatingNav() {
  const { lang } = useLang();
  const t = DICT[lang];
  const progress = useQuranProgress();
  const last = useQuranExtras().last ?? latestRead(progress); // penanda centang terakhir; bila belum ada → turunan dari progres
  const { pathname, hash } = useLocation();

  const btn =
    "grid size-11 place-items-center border border-ink bg-paper text-ink shadow-[3px_3px_0_var(--color-fog)] transition-colors hover:bg-ink hover:text-paper no-underline";
  const name = last ? getSurah(last.n)?.name : undefined;
  const lastLabel = last ? `${t["quran.toLast"]}: ${name ?? last.n} ${last.n}:${last.a}` : "";

  return (
    <div className="fixed bottom-20 right-4 z-30 flex flex-col gap-2 md:bottom-4 lg:right-[calc(17rem+1rem)] xl:right-[calc(19rem+1rem)]">
      {last && (
        <Link
          to={`/quran/${last.n}#v${last.a}`}
          onClick={(e) => {
            // sudah di surat & alamat yang sama → router tak berpindah; gulir & sorot langsung
            if (/\/quran\/\d+\/?$/.test(pathname) && pathname.split("/").filter(Boolean).pop() === String(last.n) && hash === `#v${last.a}`) {
              const el = document.getElementById(`v${last.a}`);
              if (!el) return;
              e.preventDefault();
              el.scrollIntoView({ block: "center", behavior: "smooth" });
              el.classList.remove("tl-flash");
              void el.offsetWidth;
              el.classList.add("tl-flash");
            }
          }}
          className={btn} aria-label={lastLabel} title={lastLabel}>
          <span aria-hidden className="text-lg leading-none">⤓</span>
        </Link>
      )}
    </div>
  );
}
