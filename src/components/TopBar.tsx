import { Locked, NavLink } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";
import { LangSwitcher } from "@/components/i18n/LangSwitcher";
import { MusicButton } from "@/components/music/MusicButton";
import { MusicPanel } from "@/components/music/MusicPanel";
import { NavIcons } from "@/components/NavIcons";
import { NAV_LINKS } from "@/lib/nav-links";

// Bilah navigasi di PUNCAK lembar koran (menggantikan navbar hijau yang menempel): baris pertama di dalam .page-sheet,
// ikut tergulir pergi (tidak fixed). Saat halaman digulir, fungsi yang sama tersedia di dock melayang (FloatDock.tsx).
// Kiri: musik · tengah: Home/Portfolio/Certificates/Contact · kanan: bahasa & roda gigi. Mobile: menu pindah ke baris kedua.
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block py-2 underline-offset-[6px] decoration-ink ${isActive ? "underline decoration-2" : "hover:underline hover:decoration-1"}`;

function NavLinks({ className }: { className: string }) {
  return (
    <ul className={className}>
      {NAV_LINKS.map((l) => (
        <li key={l.to}>
          <NavLink to={l.to} end={l.end} className={linkClass}>
            <T k={l.label} />
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function TopBar({ masthead }: { masthead: string }) {
  return (
    // z-index inline: aturan `.page-sheet > *` memberi z-index 1 pada semua anak; popover musik/bahasa harus tampil di atas konten di bawahnya.
    <header data-navbar data-snapshot-skip style={{ zIndex: 20 }} className="relative print:hidden border-b-[3px] border-double border-ink/70 px-4 sm:px-6 text-ink">
      <div className="flex h-14 items-center justify-between gap-3">
        <div className="flex w-24 items-center justify-start">
          <Locked><MusicButton /></Locked>
        </div>
        <NavLinks className="hidden sm:flex items-center gap-6 text-xs uppercase tracking-[0.2em]" />
        <div className="flex w-24 items-center justify-end gap-2 sm:gap-3">
          <Locked><LangSwitcher /></Locked>
          <Locked><NavIcons /></Locked>
        </div>
      </div>
      {/* Baris menu mobile: semua 4 menu langsung terlihat (tanpa hamburger) */}
      <NavLinks className="sm:hidden flex items-center justify-center gap-4 border-t border-ink/20 px-2 py-1 text-[0.62rem] uppercase tracking-[0.14em]" />
      <MusicPanel masthead={masthead} />
    </header>
  );
}
