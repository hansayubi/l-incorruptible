import { useState, type ReactNode } from "react";
import { PaperCard } from "@/components/PaperCard";

// KERTAS MELAYANG (widget) di margin kiri/kanan halaman — pola sama dengan kertas halaman depan (LatestPublications.tsx kanan,
// DailyChores.tsx kiri; CSS `.front-margin` di globals.css): ≥ 106rem mengisi margin di luar lembar koran; md–106rem = tab vertikal
// di tepi layar (klik buka/tutup); di bawah md tidak tampil — pemakai menyediakan versi di dalam kolom (juga saat "Hide papers" aktif).
// Bedanya dengan halaman depan: kartu MENEMPEL (sticky) saat halaman digulir. Kolom absolute membentang setinggi lembar koran
// (top-8 … bottom-0) supaya sticky punya ruang gerak. Dipakai di /timeline: Countdown (kiri) & Kalender (kanan).

export function MarginPaper({
  side,
  tab,
  kicker,
  title,
  children,
  bare,
}: {
  side: "left" | "right";
  /** label tab vertikal (layar md–106rem) */
  tab: ReactNode;
  kicker: ReactNode;
  title: ReactNode;
  children: ReactNode;
  /** tanpa PaperCard: `children` dipakai apa adanya (mis. panel samping Writing) */
  bare?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const left = side === "left";
  const card = bare ? (
    children
  ) : (
    <PaperCard kicker={kicker} title={title}>
      {children}
    </PaperCard>
  );
  const tabButton = (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      className={`border border-ink bg-paper px-1.5 py-3 text-[0.62rem] uppercase tracking-[0.2em] text-umber hover:text-ink [writing-mode:vertical-rl] ${
        left ? "border-l-0 shadow-[2px_2px_0_rgb(31_30_24_/_0.12)]" : "border-r-0 rotate-180 shadow-[-2px_2px_0_rgb(31_30_24_/_0.12)]"
      }`}
    >
      {tab}
    </button>
  );
  return (
    <div data-snapshot-skip className="front-margin hidden md:block print:hidden">
      {/* Layar lebar: mengisi margin, menempel saat digulir */}
      <div className={`${left ? "margin-left-wide" : "margin-wide"} absolute top-[calc(2rem-var(--topbar-h))] bottom-0 z-20`}>
        <aside className="sticky top-[calc(var(--tb,0px)+1rem)]">{card}</aside>
      </div>
      {/* Layar lebih sempit: tab di tepi layar, menempel saat digulir */}
      <div className={`${left ? "margin-narrow-left" : "margin-narrow"} absolute top-8 bottom-0 z-30`}>
        <div className="sticky top-[calc(var(--tb,0px)+1rem)] flex items-start">
          {left ? (
            <>
              {tabButton}
              {open && <aside className="ml-1 w-[18rem]">{card}</aside>}
            </>
          ) : (
            <>
              {open && <aside className="mr-1 w-[18rem]">{card}</aside>}
              {tabButton}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
