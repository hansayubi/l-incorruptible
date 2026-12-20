import type { DictKey } from "@/lib/i18n";

// Menu utama situs: dipakai bilah atas (TopBar) dan dock melayang (FloatDock).
export const NAV_LINKS: { to: string; label: DictKey; end?: boolean }[] = [
  { to: "/", label: "nav.home", end: true },
  { to: "/portfolio", label: "nav.portfolio" },
  { to: "/certificates", label: "nav.certificates" },
  { to: "/contact", label: "nav.contact" },
];
