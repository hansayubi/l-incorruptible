import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { matchPath, Route, Routes, UNSAFE_RouteContext, useNavigate } from "react-router";
import ArticlePage from "@/pages/ArticlePage";
import BookPage from "@/pages/BookPage";
import CalendarPage from "@/pages/CalendarPage";
import ContactPage from "@/pages/ContactPage";
import CreditsPage from "@/pages/CreditsPage";
import ChangelogPage from "@/pages/ChangelogPage";
import QuranPage from "@/pages/QuranPage";
import TimelinePage from "@/pages/TimelinePage";
import HobbyPage, { CertificatesPage, FamilyPage, HallOfFamePage, LearningPage, PortfolioPage } from "@/pages/HobbyPage";
import AyubiGroupPage from "@/pages/AyubiGroupPage";
import { useLang } from "@/components/i18n/lang-context";
import { useMusic } from "@/components/music/music-context";
import type { HotspotId, StudyScene } from "@/components/study/study-scene";
import { pick, type Localized } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { serverNowMs, wibParts } from "@/lib/server-time";

// /study — The Editor's Study (PRIVAT, dev saja; route dijaga import.meta.env.DEV di App.tsx, tautan di bawah judul masthead).
// LAYAR PENUH: panggung `fixed inset-0` di atas seluruh situs (tanpa judul halaman); masuk lewat tautan masthead yang sekaligus
// meminta fullscreen peramban (butuh klik pengguna). Keluar = ✕ (kembali) / Esc saat tidak fullscreen; fullscreen dilepas saat halaman ditutup.
// Ruang kerja 3D bergaya ±1900–1910-an, tampilan HOLOGRAM kuning-tembaga (contoh user), = pusat navigasi: benda di ruangan diklik → halaman/fitur. Kamera tetap (hanya
// bergeser sedikit mengikuti kursor; mati dengan "kurangi gerak"). Adegan three.js di src/components/study/study-scene.ts.

type Spot = { obj: Localized; dest: Localized; to?: string };
const SPOTS: Record<HotspotId, Spot> = {
  writing: {
    obj: { en: "The Writing Desk", id: "Meja Tulis", fr: "Le bureau d’écriture", ja: "書き物机", shk: "The Writing Desk" },
    dest: { en: "Writing", id: "Tulisan", fr: "Écrits", ja: "執筆", shk: "Writings" },
    to: "/hobbies/writing",
  },
  front: {
    obj: { en: "The Wall Collage", id: "Kolase Dinding", fr: "Le collage mural", ja: "壁のコラージュ", shk: "The Collage upon the Wall" },
    dest: { en: "The Front Page", id: "Halaman Utama", fr: "La une", ja: "第一面", shk: "The Front Page" },
    to: "/",
  },
  hof: {
    obj: { en: "The Honours Frame", id: "Bingkai Kehormatan", fr: "Le cadre d’honneur", ja: "栄誉の額", shk: "The Frame of Honours" },
    dest: { en: "Hall of Fame", id: "Hall of Fame", fr: "Panthéon", ja: "栄誉の殿堂", shk: "Hall of Fame" },
    to: "/hall-of-fame",
  },
  certificates: {
    obj: { en: "The Certificate Frame", id: "Bingkai Sertifikat", fr: "Le cadre des diplômes", ja: "証書の額", shk: "The Frame of Warrants" },
    dest: { en: "Certificates", id: "Sertifikat", fr: "Certificats", ja: "修了証", shk: "Certificates" },
    to: "/certificates",
  },
  portfolio: {
    obj: { en: "The Plans Frame", id: "Bingkai Rancangan", fr: "Le cadre des plans", ja: "設計図の額", shk: "The Frame of Plans" },
    dest: { en: "Portfolio", id: "Portofolio", fr: "Portfolio", ja: "ポートフォリオ", shk: "Portfolio" },
    to: "/portfolio",
  },
  reading: {
    obj: { en: "The Bookcase", id: "Rak Buku", fr: "La bibliothèque", ja: "書棚", shk: "The Bookcase" },
    dest: { en: "Reading", id: "Bacaan", fr: "Lectures", ja: "読書", shk: "Readings" },
    to: "/hobbies/reading",
  },
  calendar: {
    obj: { en: "The Window", id: "Jendela", fr: "La fenêtre", ja: "窓", shk: "The Window" },
    dest: { en: "The Almanac", id: "Kalender", fr: "L’almanach", ja: "暦", shk: "The Almanac" },
    to: "/calendar",
  },
  timeline: {
    obj: { en: "The Wall Clock", id: "Jam Dinding", fr: "L’horloge murale", ja: "掛け時計", shk: "The Wall Clock" },
    dest: { en: "Timeline", id: "Lini Masa", fr: "Chronologie", ja: "年表", shk: "Timeline" },
    to: "/timeline",
  },
  music: {
    obj: { en: "The Gramophone", id: "Gramofon", fr: "Le gramophone", ja: "蓄音機", shk: "The Gramophone" },
    dest: { en: "Play / pause music", id: "Putar / jeda musik", fr: "Lecture / pause", ja: "音楽の再生／一時停止", shk: "Play or stay the music" },
  },
};

// POP-UP: halaman tujuan benda (selain papan kolase & gramofon) dibuka di jendela kertas di atas ruangan, TANPA meninggalkan /study
// (`<Routes location>` → komponen halaman asli, konteks bahasa & musik sama). Tautan di dalam pop-up ke halaman yang ada di daftar ini
// tetap di dalam pop-up (riwayat sendiri, tombol ←); tautan lain → pindah halaman sungguhan.
const POPUP_ROUTES: [string, React.ReactNode][] = [
  ["/hobbies/:slug", <HobbyPage />],
  ["/learning/:slug", <LearningPage />],
  ["/books/:slug", <BookPage />],
  ["/articles/:slug", <ArticlePage />],
  ["/hall-of-fame", <HallOfFamePage />],
  ["/certificates", <CertificatesPage />],
  ["/portfolio", <PortfolioPage />],
  ["/portfolio/:slug", <PortfolioPage />],
  ["/calendar", <CalendarPage />],
  ["/timeline", <TimelinePage />],
  ["/ayubinata", <FamilyPage />],
  ["/ayubi-group", <AyubiGroupPage />],
  ["/contact", <ContactPage />],
  ["/credits", <CreditsPage />],
  ["/changelog", <ChangelogPage />],
  ["/quran", <QuranPage />],
  ["/quran/:n", <QuranPage />],
];
const ROOT_ROUTE_CTX = { outlet: null, matches: [], isDataRoute: false };
const inPopup = (path: string) => POPUP_ROUTES.some(([pattern]) => matchPath(pattern, path));

const reduceMotion = () =>
  document.documentElement.hasAttribute("data-reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function StudyPage() {
  usePageTitle("The Editor's Study");
  const { lang } = useLang();
  const navigate = useNavigate();
  const music = useMusic();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StudyScene | null>(null);
  const hoverRef = useRef<HotspotId | null>(null);
  const [hover, setHover] = useState<HotspotId | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const setHot = (id: HotspotId | null) => {
    if (hoverRef.current === id) return;
    hoverRef.current = id;
    sceneRef.current?.setHover(id);
    setHover(id);
  };
  // pop-up: tumpukan alamat (riwayat di dalam pop-up); kosong = tertutup
  const [popup, setPopup] = useState<string[]>([]);
  const popPath = popup[popup.length - 1];
  const popupRef = useRef(false);
  useEffect(() => {
    popupRef.current = popup.length > 0;
  });
  // papan kolase → halaman utama: layar penuh DIPERTAHANKAN (tidak dilepas saat ruangan ditutup)
  const keepFull = useRef(false);
  const act = (id: HotspotId) => {
    const s = SPOTS[id];
    if (id === "front") {
      keepFull.current = true;
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
      navigate("/");
    } else if (s.to) {
      setHot(null);
      setPopup([s.to]);
    } else music.toggle(); // gramofon = putar/jeda (panel musik di navbar tertutup oleh layar penuh)
  };
  const openFull = (path: string) => navigate(path);
  // klik tautan di dalam pop-up (fase capture, sebelum Link): halaman yang ada di POPUP_ROUTES dibuka di pop-up itu sendiri
  const onPopupClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    e.preventDefault();
    if (inPopup(url.pathname)) {
      setPopup((st) => [...st, url.pathname]);
      e.currentTarget.querySelector("[data-popup-scroll]")?.scrollTo(0, 0);
    } else openFull(url.pathname + url.hash);
  };
  const actRef = useRef(act);
  useEffect(() => {
    actRef.current = act;
  });

  useEffect(() => {
    let disposed = false;
    let scene: StudyScene | null = null;
    let ro: ResizeObserver | null = null;
    // jam WIB, dihitung sekali per detik (Intl cukup mahal untuk tiap frame)
    let sec = -1;
    let parts = { h: 0, m: 0, s: 0 };
    const time = () => {
      const now = serverNowMs();
      const s = Math.floor(now / 1000);
      if (s !== sec) {
        sec = s;
        parts = wibParts(now);
      }
      return parts;
    };
    import("@/components/study/study-scene")
      .then(({ createStudy }) => {
        if (disposed || !canvas.current || !host.current) return;
        try {
          scene = createStudy(canvas.current, {
            reduceMotion: reduceMotion(),
            time,
            onFrame: () => {
              const id = hoverRef.current;
              const el = label.current;
              if (!id || !el || !scene) return;
              const a = scene.anchor(id);
              if (!a) return;
              el.style.left = `${a.x * 100}%`;
              el.style.top = `${a.y * 100}%`;
            },
          });
        } catch {
          setFailed(true);
          return;
        }
        sceneRef.current = scene;
        const fit = () => {
          const r = host.current!.getBoundingClientRect();
          scene!.resize(r.width, r.height);
        };
        fit();
        ro = new ResizeObserver(fit);
        ro.observe(host.current);
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      ro?.disconnect();
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const toNdc = (e: React.PointerEvent) => {
    const r = host.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) };
  };
  const onMove = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s || popupRef.current) return;
    const p = toNdc(e);
    s.setPointer(p.x, p.y);
    if (e.pointerType === "mouse") setHot(s.pick(p.x, p.y));
  };
  const onLeave = () => {
    sceneRef.current?.setPointer(null);
    setHot(null);
  };
  const onClick = (e: React.MouseEvent) => {
    const s = sceneRef.current;
    if (!s || popupRef.current) return;
    const r = host.current!.getBoundingClientRect();
    const id = s.pick(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    if (id) actRef.current(id);
  };

  // kunci gulir halaman di belakang panggung; lepas fullscreen peramban saat keluar
  const [full, setFull] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const sync = () => setFull(!!document.fullscreenElement);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => {
      html.style.overflow = prev;
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement && !keepFull.current) void document.exitFullscreen().catch(() => {});
    };
  }, []);
  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    // Esc di dalam fullscreen ditangani peramban (keluar fullscreen); Esc berikutnya menutup ruangan
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (popupRef.current) {
        e.preventDefault();
        setPopup([]); // Esc menutup pop-up dulu
      } else if (!document.fullscreenElement) closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };

  const chrome = "text-[0.65rem] uppercase tracking-[0.2em] text-[#f0a850]/70 hover:text-[#ffe2a8]";
  // portal ke body: pembungkus .page-fade (animasi opacity) membentuk stacking context sendiri → z-index tidak bisa menutupi navbar/footer
  return createPortal(
    <div
      ref={host}
      className="study-stage fixed inset-0 z-[200] overflow-hidden bg-[#1a0f06] select-none"
      style={{ cursor: hover ? "pointer" : "default" }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onClick}
    >
      <canvas ref={canvas} className="block w-full h-full" aria-label="The Editor's Study" />
      {/* garis scan + vinyet ala proyeksi hologram */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, transparent 55%, rgba(10,5,2,0.55))",
        }}
      />
      {!ready && !failed && (
        <p className="absolute inset-0 grid place-items-center italic text-[#f0a850]/70 text-sm">
          {pick({ en: "Lighting the lamp…", id: "Menyalakan lampu…", fr: "On allume la lampe…", ja: "ランプを灯している…", shk: "The lamp is being lit…" }, lang)}
        </p>
      )}
      {failed && (
        <p className="absolute inset-0 grid place-items-center italic text-[#f0a850]/70 text-sm px-6 text-center">
          {pick({ en: "This browser cannot draw the room (WebGL unavailable).", id: "Peramban ini tidak dapat menampilkan ruangan (WebGL tidak tersedia)." }, lang)}
        </p>
      )}
      {/* label benda yang disorot: kartu kecil bergaya koran, posisinya ditulis tiap frame (onFrame) */}
      <div
        ref={label}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-full pb-2 transition-opacity duration-150"
        style={{ opacity: hover ? 1 : 0 }}
        aria-hidden
      >
        {hover && (
          <div className="bg-paper border border-ink px-3 py-1.5 shadow-[3px_3px_0_rgba(31,30,24,0.55)] text-center whitespace-nowrap">
            <p className="text-[0.62rem] uppercase tracking-[0.2em] text-brass">{pick(SPOTS[hover].obj, lang)}</p>
            <p className="font-display font-bold text-ink leading-tight">→ {pick(SPOTS[hover].dest, lang)}</p>
          </div>
        )}
      </div>
      {/* bilah tipis: nama ruangan · status musik · layar penuh · tutup */}
      <p className="pointer-events-none absolute left-4 top-3 font-display text-sm tracking-[0.25em] uppercase text-[#f0a850]/75">The Editor’s Study</p>
      {music.track && (
        <p className="pointer-events-none absolute left-4 bottom-3 text-[0.65rem] uppercase tracking-[0.2em] text-[#f0a850]/60">
          {music.playing ? "♪ " : "❚❚ "}
          {pick(music.track.title, lang)}
        </p>
      )}
      <div className="absolute right-4 top-3 flex items-center gap-5" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={chrome} onClick={toggleFull}>
          {full
            ? pick({ en: "Exit full screen", id: "Keluar layar penuh", fr: "Quitter le plein écran", ja: "全画面を終了", shk: "Leave full screen" }, lang)
            : pick({ en: "Full screen", id: "Layar penuh", fr: "Plein écran", ja: "全画面", shk: "Full screen" }, lang)}
        </button>
        <button type="button" className={`${chrome} text-base leading-none`} onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      {popPath && (
        <div
          className="page-fade absolute inset-0 z-10 grid place-items-center bg-[#0d0703]/70 p-3 sm:p-8"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setPopup([]);
          }}
          onPointerMove={(e) => e.stopPropagation()}
        >
          {/* BINGKAI: kayu gelap berlis kuningan (sepadan bingkai di dinding ruangan) → garis ganda tinta di tepi kertas; ornamen ❖ di keempat sudut */}
          <div
            className="relative w-full max-w-6xl h-full max-h-[92vh] p-[14px] sm:p-[18px] rounded-[3px] cursor-auto"
            style={{
              background:
                "linear-gradient(135deg, #5a3a1f 0%, #3a2414 22%, #6b4626 48%, #3a2414 74%, #5a3a1f 100%)",
              boxShadow:
                "0 0 0 1px #f0a850aa, 0 0 0 3px #1a0f06, 0 0 0 4px #b8894a, 0 0 46px rgba(240,168,80,0.3), 0 18px 50px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(255,214,150,0.35), inset 0 2px 6px rgba(0,0,0,0.6)",
            }}
          >
            {(["left-[3px] top-[3px]", "right-[3px] top-[3px]", "left-[3px] bottom-[3px]", "right-[3px] bottom-[3px]"] as const).map((pos) => (
              <span key={pos} aria-hidden className={`absolute ${pos} pointer-events-none select-none text-[11px] sm:text-[13px] leading-none text-[#e9c47e] drop-shadow-[0_0_4px_rgba(240,168,80,0.7)]`}>
                ❖
              </span>
            ))}
          <div
            role="dialog"
            aria-modal="true"
            className="relative flex flex-col w-full h-full bg-paper select-text shadow-[0_0_0_2px_#b8894a,0_0_0_3px_#1a0f06,inset_0_0_18px_rgba(60,40,20,0.25)]"
            // serat kertas = sama dengan .page-sheet (kelas itu sendiri tidak dipakai: disembunyikan mode "bare" & bayangannya menimpa bingkai)
            style={{
              backgroundImage: "radial-gradient(rgb(31 30 24 / 0.03) 1px, transparent 1px), radial-gradient(rgb(119 87 53 / 0.03) 1px, transparent 1px)",
              backgroundSize: "3px 3px, 7px 7px",
              backgroundPosition: "0 0, 1px 2px",
            }}
            onClickCapture={onPopupClick}
          >
            {/* garis ganda tinta di dalam tepi kertas */}
            <div aria-hidden className="pointer-events-none absolute inset-[6px] z-10 border-[3px] border-double border-ink/70" />
            <div className="relative z-20 mx-[9px] mt-[9px] flex items-center gap-4 border-b border-ink/40 px-4 py-2 text-[0.65rem] uppercase tracking-[0.2em] text-brass">
              {popup.length > 1 && (
                <button type="button" className="hover:text-ink" onClick={() => setPopup((st) => st.slice(0, -1))}>
                  ← {pick({ en: "Back", id: "Kembali", fr: "Retour", ja: "戻る", shk: "Back" }, lang)}
                </button>
              )}
              <span className="flex-1" />
              <button type="button" className="hover:text-ink" onClick={() => openFull(popPath)}>
                {pick({ en: "Open full page", id: "Buka halaman penuh", fr: "Ouvrir la page", ja: "ページを開く", shk: "Open the full page" }, lang)} ↗
              </button>
              <button type="button" className="text-base leading-none hover:text-ink" onClick={() => setPopup([])} aria-label="Close">
                ✕
              </button>
            </div>
            <div data-popup-scroll className="flex-1 overflow-y-auto mx-[9px] mb-[9px] px-4 sm:px-6 py-6">
              <div key={popPath} className="page-fade">
                <Suspense fallback={<p className="italic text-umber">…</p>}>
                  {/* konteks rute dikosongkan: <Routes> bertingkat di dalam rute /study menolak alamat di luar /study */}
                  <UNSAFE_RouteContext.Provider value={ROOT_ROUTE_CTX}>
                    <Routes location={popPath}>
                      {POPUP_ROUTES.map(([pattern, el]) => (
                        <Route key={pattern} path={pattern} element={el} />
                      ))}
                    </Routes>
                  </UNSAFE_RouteContext.Provider>
                </Suspense>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
