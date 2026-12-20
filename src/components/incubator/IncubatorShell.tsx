import { useEffect, useState, type ReactNode } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";

// Kerangka /ayubi-group layar penuh (pola QuranShell): kiri = navigasi panel, tengah = isi, kanan = tab usaha bernomor.
// ≥ lg: sidebar menempel; < lg: keduanya jadi laci (tombol di bilah atas).
export default function IncubatorShell({ nav, tabs, children }: { nav: ReactNode; tabs: ReactNode; children: ReactNode }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [open, setOpen] = useState<"nav" | "tabs" | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const side =
    "fixed inset-y-0 z-50 w-64 max-w-[85vw] overflow-y-auto bg-paper p-4 shadow-xl transition-transform duration-200 " +
    "lg:sticky lg:top-[calc(var(--tb,0px)+1rem)] lg:z-auto lg:h-[calc(100vh-var(--tb,0px)-2rem)] lg:w-auto lg:max-w-none lg:translate-x-0 lg:self-start lg:shadow-none";
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(null);
  };

  return (
    <div className="inc-shell lg:grid lg:grid-cols-[16.8rem_minmax(0,1fr)_16.8rem] xl:grid-cols-[19.2rem_minmax(0,1fr)_19.2rem]">
      <div className="flex items-center justify-between gap-2 border-b border-ink/30 px-4 py-2 lg:hidden">
        <button type="button" className="text-btn" onClick={() => setOpen("nav")} aria-expanded={open === "nav"}>
          {t["inc.menu"]}
        </button>
        <button type="button" className="text-btn" onClick={() => setOpen("tabs")} aria-expanded={open === "tabs"}>
          {t["inc.tabs"]}
        </button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(null)} aria-hidden />}

      <aside aria-label={t["inc.nav"]} onClick={closeOnLink} className={`${side} left-0 border-ink/30 lg:border-r ${open === "nav" ? "translate-x-0" : "-translate-x-full"}`}>
        <button type="button" className="text-btn mb-3 lg:hidden" onClick={() => setOpen(null)}>
          × {t["inc.close"]}
        </button>
        {nav}
      </aside>

      <div className="min-w-0 px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </div>

      <aside aria-label={t["inc.tabs"]} onClick={closeOnLink} className={`${side} right-0 border-ink/30 lg:border-l ${open === "tabs" ? "translate-x-0" : "translate-x-full"}`}>
        <button type="button" className="text-btn mb-3 self-start lg:hidden" onClick={() => setOpen(null)}>
          × {t["inc.close"]}
        </button>
        {tabs}
      </aside>
    </div>
  );
}
