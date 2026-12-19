import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { readDark } from "./screen-theme";

/** Halaman tulis = LAYAR PENUH: lembar kertas menutup seluruh jendela (navbar, rongga atas, latar situs). Di-portal ke body
 *  (pembungkus `.page-fade` membentuk stacking context) dan gulir html dikunci selama terbuka — pola yang sama dengan /study.
 *  Laci/menu halaman harus dirender DI DALAM lembar ini (bukan portal ke body) supaya tidak tertutup & ikut tema gelap. */
export default function Screen({ children, dark = readDark() }: { children: ReactNode; dark?: boolean }) {
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);
  // gaya penentu dipasang inline (bukan hanya di CSS) supaya lembar tak pernah jatuh ke alur halaman bila CSS belum termuat ulang (HMR)
  return createPortal(
    <div
      className={`jr-screen ${dark ? "jr-dark" : ""}`}
      style={{ position: "fixed", inset: 0, zIndex: 100, overflowY: "auto", overscrollBehavior: "contain", background: "var(--color-paper)" }}
    >
      {children}
    </div>,
    document.body,
  );
}
