import { useEffect, useState, type ReactNode } from "react";
import { Link, Locked, NavLink } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { useMusic } from "@/components/music/music-context";
import { DICT, LANG_SHORT, nextLang } from "@/lib/i18n";
import { NAV_LINKS } from "@/lib/nav-links";

// Dock navigasi melayang (kapsul ala Instagram) — muncul saat halaman digulir; memuat ringkas fungsi bilah atas.
const SIZE = "grid size-9 shrink-0 place-items-center transition-colors";
const idle = "text-ink/75 hover:bg-ink/10 hover:text-ink";
const active = "bg-ink text-paper";

const svg = (children: ReactNode) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const ICONS: Record<string, ReactNode> = {
  "/": svg(<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />),
  "/portfolio": svg(<><rect x="3" y="7" width="18" height="13" rx="1.5" /><path d="M9 7V5h6v2M3 13h18" /></>),
  "/certificates": svg(<><circle cx="12" cy="9" r="5.5" /><path d="M8.5 14L7 21l5-2.5 5 2.5-1.5-7" /></>),
  "/contact": svg(<><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="M3 7l9 6 9-6" /></>),
};

export function FloatDock() {
  const { lang, setLang } = useLang();
  const t = DICT[lang];
  const music = useMusic();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const musicLabel = music.playing ? t["music.pause"] : t["music.play"];

  return (
    <nav
      data-snapshot-skip
      aria-label={t["nav.home"]}
      aria-hidden={!shown}
      inert={!shown}
      className={`float-dock print:hidden fixed bottom-4 left-1/2 z-30 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-0.5 border border-ink/70 bg-paper/95 p-1.5 shadow-[0_6px_22px_rgb(31_30_24_/_0.28)] backdrop-blur transition-all duration-300 ${
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      {NAV_LINKS.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end} aria-label={t[l.label]} title={t[l.label]} className={({ isActive }) => `${SIZE} ${isActive ? active : idle}`}>
          {ICONS[l.to]}
        </NavLink>
      ))}
      <span aria-hidden className="mx-1 h-5 w-px bg-ink/25" />
      <Locked>
        <button type="button" onClick={music.toggle} aria-pressed={music.playing} aria-label={musicLabel} title={musicLabel} className={`${SIZE} ${music.playing ? active : idle}`}>
          {svg(music.playing ? <path d="M8 5v14M16 5v14" /> : <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>)}
        </button>
      </Locked>
      <Locked>
        <button type="button" onClick={() => setLang(nextLang(lang))} aria-label={t["lang.hint"]} title={t["lang.hint"]} className={`${SIZE} ${idle} text-[0.62rem] font-bold tracking-wider`}>
          {LANG_SHORT[lang]}
        </button>
      </Locked>
      <Link to="/settings" aria-label={t["qs.more"]} title={t["qs.more"]} className={`${SIZE} ${idle}`}>
        {svg(<><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></>)}
      </Link>
      <span aria-hidden className="mx-1 h-5 w-px bg-ink/25" />
      <button type="button" onClick={toTop} aria-label={t["quran.toTop"]} title={t["quran.toTop"]} className={`${SIZE} ${idle}`}>
        {svg(<path d="M12 19V5M6 11l6-6 6 6" />)}
      </button>
    </nav>
  );
}
