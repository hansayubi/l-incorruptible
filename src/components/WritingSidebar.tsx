import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/components/SiteLink";
import { MarginPaper } from "@/components/MarginPaper";
import { useCardsHidden } from "@/lib/display-settings";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import type { Hobby } from "@/lib/types";

// Panel samping halaman Writing (gaya menu samping blog): Ikhtisar · tiap bagian halaman · tautan ke halaman senggang lain.
// Tombol bagian = gulir mulus ke `#sec-<n>` (id dipasang TopicPage); yang aktif ditandai garis di kiri (scroll-spy).

const ico = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className: "h-5 w-5 shrink-0",
  "aria-hidden": true,
} as const;

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" {...ico}><path d="M4 11.5 12 4l8 7.5V20h-5.5v-5.5h-5V20H4z" /></svg>
);
const DeskIcon = () => (
  <svg viewBox="0 0 24 24" {...ico}><path d="M7 3.5h7.5L18 7v13.5H7z" /><path d="M14 3.5V7.5h4M9.5 12h6M9.5 15h6M9.5 18h4" /></svg>
);
const InquiryIcon = () => (
  <svg viewBox="0 0 24 24" {...ico}><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
);
const PeopleIcon = () => (
  <svg viewBox="0 0 24 24" {...ico}><circle cx="12" cy="9" r="3.5" /><path d="M5 20c.6-3.6 3.3-5.5 7-5.5s6.4 1.9 7 5.5" /></svg>
);
const SECTION_ICONS = [DeskIcon, InquiryIcon];

function Panel({ hobby, others, base }: { hobby: Hobby; others: Hobby[]; base: string }) {
  const { lang } = useLang();
  const [active, setActive] = useState(-1); // -1 = ikhtisar (puncak halaman)

  // Scroll-spy: bagian terakhir yang judulnya sudah melewati garis di bawah navbar.
  useEffect(() => {
    const update = () => {
      let cur = -1;
      hobby.sections.forEach((_, i) => {
        const el = document.getElementById(`sec-${i}`);
        if (el && el.getBoundingClientRect().top <= 140) cur = i;
      });
      setActive(cur);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [hobby.sections]);

  const goTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const goTo = (i: number) =>
    document.getElementById(`sec-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const item = (on: boolean, icon: ReactNode, label: ReactNode, onClick: () => void, key: string) => (
    <li key={key}>
      <button
        type="button"
        onClick={onClick}
        aria-current={on ? "true" : undefined}
        className={`relative flex w-full items-center gap-4 px-4 py-2.5 text-left transition-colors ${
          on ? "text-paper" : "text-paper/60 hover:text-paper"
        }`}
      >
        {on && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-gold" aria-hidden />}
        {icon}
        <span className="leading-snug">{label}</span>
      </button>
    </li>
  );

  return (
    <aside
      aria-label={DICT[lang]["wsb.label"]}
      className="max-h-[calc(100vh-6.5rem)] overflow-y-auto no-scrollbar bg-olive-deep text-paper border border-ink text-[0.95rem] py-4 print:hidden"
    >
      <ul>
        {item(active === -1, <HomeIcon />, <T k="wsb.overview" />, goTop, "top")}
        {hobby.sections.map((s, i) => {
          const Icon = SECTION_ICONS[i] ?? DeskIcon;
          return item(active === i, <Icon />, <L v={s.heading} />, () => goTo(i), `s${i}`);
        })}
      </ul>

      <div className="mx-4 my-4 h-px bg-paper/20" />

      <div className="px-4">
        <p className="flex items-center gap-4 text-paper/60">
          <PeopleIcon />
          <T k="wsb.elsewhere" />
        </p>
        <ul className="mt-2 ml-9 space-y-1.5 text-sm">
          {others.map((h) => (
            <li key={h.slug}>
              <Link to={`${base}/${h.slug}`} className="text-paper/70 no-underline hover:text-paper hover:underline underline-offset-4">
                <L v={h.title} />
              </Link>
            </li>
          ))}
          <li>
            <Link to="/timeline" className="text-paper/70 no-underline hover:text-paper hover:underline underline-offset-4">
              <T k="timeline.title" />
            </Link>
          </li>
        </ul>
        {hobby.slug !== "reading" && (
          <>
            <p className="mt-4 ml-9 text-sm text-paper/80 leading-snug">
              <T k="wsb.find" />
            </p>
            <p className="mt-2 ml-9 text-sm">
              <Link to={`${base}/reading`} className="text-paper underline underline-offset-4 hover:text-gold">
                <T k="wsb.suggest" />
              </Link>
            </p>
          </>
        )}
      </div>
    </aside>
  );
}

// Md+ = panel melayang di margin KIRI (tab di layar sedang); < md atau "Hide papers" = di dalam kolom, di atas isi.
export default function WritingSidebar(props: { hobby: Hobby; others: Hobby[]; base: string }) {
  const cardsHidden = useCardsHidden();
  return (
    <>
      {!cardsHidden && (
        <MarginPaper side="left" bare tab={<T k="wsb.tab" />} kicker={null} title={null}>
          <Panel {...props} />
        </MarginPaper>
      )}
      <div className={`mb-8 ${cardsHidden ? "" : "md:hidden"}`}>
        <Panel {...props} />
      </div>
    </>
  );
}
