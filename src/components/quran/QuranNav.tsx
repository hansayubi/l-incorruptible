import { useLocation } from "react-router";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";

// Sidebar kiri: navigasi antar panel di /quran (alamat #hash agar bisa ditautkan).
const ITEMS = [
  { hash: "", k: "quran.navHome" },
  { hash: "#cari", k: "quran.navSearch" },
  { hash: "#juz", k: "quran.navJuz" },
  { hash: "#library", k: "quran.navLibrary" },
  { hash: "#statistik", k: "quran.navStats" },
] as const;

export default function QuranNav() {
  const { lang } = useLang();
  const t = DICT[lang];
  const { pathname, hash } = useLocation();
  const onIndex = /\/quran\/?$/.test(pathname);
  return (
    <nav>
      <p className="kicker !mb-2">{t["quran.nav"]}</p>
      <ul>
        {ITEMS.map((it) => {
          const current = onIndex && hash === it.hash;
          return (
            <li key={it.k}>
              <Link
                to={`/quran${it.hash}`}
                aria-current={current ? "page" : undefined}
                className={`block border-b border-fog px-2 py-2 text-sm no-underline text-ink hover:bg-brass/10 ${current ? "bg-brass/20 font-display font-bold" : ""}`}
              >
                {t[it.k]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
