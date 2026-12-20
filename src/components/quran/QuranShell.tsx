import { useEffect, useState, type ReactNode } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import FloatingNav from "./FloatingNav";

// Kerangka /quran layar penuh: kiri = navigasi, tengah = bacaan, kanan = daftar surat.
// ≥ lg: sidebar menempel (sticky di dekat puncak layar) dan menggulir sendiri; < lg: keduanya jadi laci (tombol di bilah atas).
export default function QuranShell({ nav, surahs, children }: { nav: ReactNode; surahs: ReactNode; children: ReactNode }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [open, setOpen] = useState<"nav" | "surahs" | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const side = "fixed inset-y-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-paper p-4 shadow-xl transition-transform duration-200 " +
    "lg:sticky lg:top-[calc(var(--tb,0px)+1rem)] lg:z-auto lg:h-[calc(100vh-var(--tb,0px)-2rem)] lg:w-auto lg:max-w-none lg:translate-x-0 lg:self-start lg:shadow-none";
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(null);
  };

  return (
    <div className="quran-shell lg:grid lg:grid-cols-[16rem_minmax(0,1fr)_17rem] xl:grid-cols-[18rem_minmax(0,1fr)_19rem]">
      <div className="flex items-center justify-between gap-2 border-b border-ink/30 px-4 py-2 lg:hidden">
        <button type="button" className="text-btn" onClick={() => setOpen("nav")} aria-expanded={open === "nav"}>
          {t["quran.menuNav"]}
        </button>
        <button type="button" className="text-btn" onClick={() => setOpen("surahs")} aria-expanded={open === "surahs"}>
          {t["quran.menuSurahs"]}
        </button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(null)} aria-hidden />}

      <aside aria-label={t["quran.nav"]} onClick={closeOnLink} className={`${side} left-0 border-ink/30 lg:border-r ${open === "nav" ? "translate-x-0" : "-translate-x-full"}`}>
        <button type="button" className="text-btn mb-3 lg:hidden" onClick={() => setOpen(null)}>
          × {t["quran.close"]}
        </button>
        {nav}
      </aside>

      <div className="min-w-0 px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-4xl">{children}</div>
      </div>

      <aside aria-label={t["quran.surahList"]} onClick={closeOnLink} className={`${side} right-0 border-ink/30 !p-0 lg:border-l ${open === "surahs" ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex h-full min-h-0 flex-col p-4">
          <button type="button" className="text-btn mb-3 self-start lg:hidden" onClick={() => setOpen(null)}>
            × {t["quran.close"]}
          </button>
          {surahs}
        </div>
      </aside>
      <FloatingNav />
    </div>
  );
}
