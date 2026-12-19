import { asset } from "@/lib/asset";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Link } from "@/components/SiteLink";
import { getDesktop, type DesktopBridge } from "@/lib/desktop";

// Bilah judul jendela aplikasi desktop (ala Photoshop/Adobe). Tombol minimize/maximize/close DIGAMBAR di sini bergaya VS Code
// (ikon garis tipis 46×36 px, merah saat hover di tombol close, ikon "restore" saat jendela maximize) dan mengendalikan jendela
// lewat IPC (`desktop.windowControl`). Warna ikut tema bilah (currentColor), jadi tak perlu sinkron warna lagi. Bilah ini hanya ada di
// aplikasi Electron: di browser/website online `window.desktop` tidak ada → tidak dirender (hidrasi aman, state diisi setelah mount).
// Layar penuh (F11) menyembunyikan bilah (--tb: 0). Halaman Mind Palace = palet gelap (.mind-dark).

export function DesktopTitleBar() {
  const [desktop, setDesktop] = useState<DesktopBridge | undefined>();
  const [title, setTitle] = useState("");
  const [maxed, setMaxed] = useState(false);
  const { pathname } = useLocation();
  const dark = pathname === "/gamma/mind-palace";

  useEffect(() => {
    const d = getDesktop();
    if (!d) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deteksi lingkungan sekali setelah mount (hidrasi aman)
    setDesktop(d);
    const root = document.documentElement;
    root.setAttribute("data-desktop", "");
    const off = d.onFullscreen((on) => root.toggleAttribute("data-desktop-fs", on));
    return () => {
      off();
      root.removeAttribute("data-desktop");
      root.removeAttribute("data-desktop-fs");
    };
  }, []);

  // judul halaman aktif (ikut <title>)
  useEffect(() => {
    if (!desktop) return;
    const el = document.querySelector("title");
    const read = () => setTitle(document.title);
    read();
    if (!el) return;
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    return () => mo.disconnect();
  }, [desktop]);

  // status maximize (ikon maximize ⇄ restore)
  useEffect(() => {
    if (!desktop) return;
    let alive = true;
    void desktop.isMaximized().then((m) => alive && setMaxed(m), () => {});
    const off = desktop.onMaximized(setMaxed);
    return () => {
      alive = false;
      off();
    };
  }, [desktop]);

  if (!desktop) return null;
  return (
    <div
      data-snapshot-skip
      className={`desktop-titlebar print:hidden ${dark ? "mind-dark" : ""}`}
    >
      <Link to="/" className="desktop-tb-brand" title="Beranda">
        <img src={asset("/favicon.ico")} alt="" width={16} height={16} />
        <span className="font-masthead">L’Incorruptible</span>
      </Link>
      <span className="desktop-tb-title">{title}</span>
      <button type="button" className="desktop-tb-btn" title="Muat ulang (Ctrl+R)" aria-label="Muat ulang" onClick={() => window.location.reload()}>
        ↻
      </button>
      <div className="desktop-wc">
        <button type="button" className="desktop-wc-btn" aria-label="Minimize" title="Minimize" onClick={() => desktop.windowControl("minimize")}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0 5.5h10" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
        </button>
        <button
          type="button"
          className="desktop-wc-btn"
          aria-label={maxed ? "Restore" : "Maximize"}
          title={maxed ? "Restore" : "Maximize"}
          onClick={() => desktop.windowControl("toggle-maximize")}
        >
          {maxed ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z" stroke="currentColor" strokeWidth="1" fill="none" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
          )}
        </button>
        <button type="button" className="desktop-wc-btn desktop-wc-close" aria-label="Close" title="Close" onClick={() => desktop.windowControl("close")}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
        </button>
      </div>
    </div>
  );
}
