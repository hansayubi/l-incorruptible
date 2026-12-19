import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { HourglassGlyph } from "@/components/HourglassGlyph";
import { BOOT_KEY, SHOW_LOADER_EVENT } from "@/lib/page-boot";
import { readDark } from "@/components/journal/screen-theme";

// Layar loading PENUH saat pindah halaman (permintaan user 19 Des 2026): begitu path berganti, kertas penuh menutup layar seketika
// (dihitung dari path vs `ready` di render yang sama → halaman baru tidak sempat terlihat setengah jadi), lalu memudar setelah
//  (1) potongan kode halaman (lazy) termuat — tak ada [data-route-fallback], (2) font siap, (3) gambar di layar pertama selesai dimuat,
// minimal MIN_MS supaya tidak berkedip, paling lama MAX_MS supaya tak pernah macet. Hanya perubahan PATH yang dihitung (query/hash tidak).
// Render pertama (prerender & hidrasi) tidak ditutup. Dilapis di bawah transisi Hourglass (z-200).
const MIN_MS = 350;
const MAX_MS = 3000;
const POLL_MS = 70;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Gambar di dekat layar pertama: total & yang belum selesai dimuat (gagal dimuat = dianggap selesai). */
function imageState(): { total: number; pending: number } {
  let total = 0;
  let pending = 0;
  for (const img of document.querySelectorAll<HTMLImageElement>("main img, .page-sheet img")) {
    if (!img.currentSrc && !img.src) continue;
    const r = img.getBoundingClientRect();
    if (r.bottom < -100 || r.top > window.innerHeight * 1.5) continue;
    total++;
    if (!img.complete) pending++;
  }
  return { total, pending };
}

/** Kemajuan 0–99 dari pemeriksaan yang sama dengan `settled`: font, potongan kode halaman, gambar, + waktu minimum. */
function progress(t: number): { pct: number; done: boolean } {
  const fonts = document.fonts.status !== "loading";
  const route = !document.querySelector("[data-route-fallback]");
  const im = imageState();
  const imgs = im.total ? (im.total - im.pending) / im.total : 1;
  const pct = Math.round(8 + (fonts ? 26 : 0) + (route ? 26 : 0) + 30 * imgs + 10 * Math.min(1, t / MIN_MS));
  return { pct: Math.min(99, pct), done: fonts && route && im.pending === 0 };
}

const settled = () => progress(MIN_MS).done;

export function PageLoader() {
  const { pathname } = useLocation();
  const [ready, setReady] = useState(pathname);
  const [fading, setFading] = useState(false);
  // Muat ulang penuh dari hardNavigate: tertutup sejak render pertama (dev dirender dari nol, bukan hidrasi → aman).
  const [boot, setBoot] = useState(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return false;
    if (pathname === "/timeline") return true; // muat pertama /timeline juga berloader (permintaan user 19 Des 2026)
    try {
      return sessionStorage.getItem(BOOT_KEY) === "1";
    } catch {
      return false;
    }
  });
  // Ditahan (event dari hardReload): menutup halaman seketika sampai halaman dimuat ulang → tak ada kedip.
  const [hold, setHold] = useState(false);
  const [pct, setPct] = useState(0);
  const covered = pathname !== ready || boot || hold;

  useEffect(() => {
    const on = () => setHold(true);
    window.addEventListener(SHOW_LOADER_EVENT, on);
    return () => window.removeEventListener(SHOW_LOADER_EVENT, on);
  }, []);

  // mode ditahan: kemajuan naik pelan menuju ±90% (muat ulang sedang disiapkan)
  useEffect(() => {
    if (!hold) return;
    const t0 = performance.now();
    const id = setInterval(() => setPct(Math.round(90 * (1 - Math.exp(-(performance.now() - t0) / 500)))), 60);
    return () => clearInterval(id);
  }, [hold]);

  useEffect(() => {
    if (pathname === ready && !boot) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mulai hitungan dari 0 tiap penutupan baru
    setPct(0);
    void (async () => {
      const start = performance.now();
      let stable = 0;
      for (;;) {
        const t = performance.now() - start;
        if (t >= MAX_MS) break;
        const pr = progress(t);
        setPct((v) => Math.max(v, pr.pct));
        if (t >= MIN_MS && settled()) {
          if (++stable >= 2) break; // dua pemeriksaan berturut-turut: gambar yang baru dipasang halaman ikut terhitung
        } else stable = 0;
        await sleep(POLL_MS);
        if (cancelled) return;
      }
      if (cancelled) return;
      setPct(100);
      setReady(pathname);
      if (boot) {
        try {
          sessionStorage.removeItem(BOOT_KEY);
        } catch {
          /* abaikan */
        }
        setBoot(false);
      }
      setFading(true);
      setTimeout(() => setFading(false), 320);
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname, ready, boot]);

  if (!covered && !fading) return null;
  const dark = (pathname === "/journal" || pathname === "/timeline/write") && readDark(); // halaman tulis bertema gelap → loader ikut gelap
  const shown = covered ? pct : 100;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`page-loader fixed inset-0 z-[190] flex flex-col items-center justify-center gap-5 bg-parchment ${dark ? "page-loader-dark" : ""} ${covered ? "" : "page-loader-out"}`}
    >
      <div aria-hidden className="page-loader-mark">
        <HourglassGlyph fraction={0.55} label="" className="w-20" />
      </div>
      <p aria-hidden className="font-masthead text-3xl leading-none text-ink">L’Incorruptible</p>
      <div aria-hidden className="page-loader-pct">
        <span className="page-loader-num">{shown}%</span>
        <span className="page-loader-bar"><i style={{ width: `${shown}%` }} /></span>
      </div>
      <span className="sr-only"><T k="load.text" /> {shown}%</span>
    </div>
  );
}
