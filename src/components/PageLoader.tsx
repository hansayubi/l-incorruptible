import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { HourglassGlyph } from "@/components/HourglassGlyph";
import { BOOT_KEY } from "@/lib/page-boot";

// Layar loading PENUH saat pindah halaman (permintaan user 19 Des 2026): begitu path berganti, kertas penuh menutup layar seketika
// (dihitung dari path vs `ready` di render yang sama → halaman baru tidak sempat terlihat setengah jadi), lalu memudar setelah
//  (1) potongan kode halaman (lazy) termuat — tak ada [data-route-fallback], (2) font siap, (3) gambar di layar pertama selesai dimuat,
// minimal MIN_MS supaya tidak berkedip, paling lama MAX_MS supaya tak pernah macet. Hanya perubahan PATH yang dihitung (query/hash tidak).
// Render pertama (prerender & hidrasi) tidak ditutup. Dilapis di bawah transisi Hourglass (z-200).
const MIN_MS = 350;
const MAX_MS = 3000;
const POLL_MS = 70;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Gambar di dekat layar pertama yang belum selesai dimuat (gagal dimuat = dianggap selesai). */
function pendingImages(): number {
  let n = 0;
  for (const img of document.querySelectorAll<HTMLImageElement>("main img, .page-sheet img")) {
    if (!img.currentSrc && !img.src) continue;
    const r = img.getBoundingClientRect();
    if (r.bottom < -100 || r.top > window.innerHeight * 1.5) continue;
    if (!img.complete) n++;
  }
  return n;
}

const settled = () => !document.querySelector("[data-route-fallback]") && document.fonts.status !== "loading" && pendingImages() === 0;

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
  const covered = pathname !== ready || boot;

  useEffect(() => {
    if (pathname === ready && !boot) return;
    let cancelled = false;
    void (async () => {
      const start = performance.now();
      let stable = 0;
      for (;;) {
        const t = performance.now() - start;
        if (t >= MAX_MS) break;
        if (t >= MIN_MS && settled()) {
          if (++stable >= 2) break; // dua pemeriksaan berturut-turut: gambar yang baru dipasang halaman ikut terhitung
        } else stable = 0;
        await sleep(POLL_MS);
        if (cancelled) return;
      }
      if (cancelled) return;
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
  return (
    <div
      role="status"
      aria-live="polite"
      className={`page-loader fixed inset-0 z-[190] flex flex-col items-center justify-center gap-5 bg-parchment ${covered ? "" : "page-loader-out"}`}
    >
      <div aria-hidden className="page-loader-mark">
        <HourglassGlyph fraction={0.55} label="" className="w-20" />
      </div>
      <p aria-hidden className="font-masthead text-3xl leading-none text-ink">L’Incorruptible</p>
      <span className="sr-only"><T k="load.text" /></span>
    </div>
  );
}
