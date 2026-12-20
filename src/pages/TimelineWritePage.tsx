import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router";
import { adminApi, type TimelineListItem, type TimelineSaveInput } from "@/lib/admin-api";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANGS, LANG_HTML, LANG_NAMES, LANG_SHORT, pick, type Lang, type Localized } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { AREAS, KINDS, PHASES, STATUSES, defaultLevelFor, defaultStatusFor, kindOf, levelOf, levelsFor } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";
import { SaveQueue, type SaveStatus } from "@/components/journal/save-queue";
import { todayKey, wordCount } from "@/components/journal/journal-utils";
import Screen from "@/components/journal/Screen";
import DatePicker from "@/components/journal/DatePicker";
import { hardNavigate } from "@/lib/page-boot";
import { useDarkTheme } from "@/components/journal/screen-theme";
import ImportCsvScroll from "@/components/admin/ImportCsvScroll";

// /timeline/write — editor entri Timeline halaman penuh, ala Jurnal (DEV saja; data publik content/timeline.json).
// Memakai ulang JournalEditor (TipTap), SaveQueue (autosimpan jujur), dan gaya `.jr-*`. Dokumentasi: CLAUDE.md → "Jurnal pribadi" / Timeline.
const JournalEditor = lazy(() => import("@/components/journal/JournalEditor"));

type Texts = Record<Lang, string>;
type Doc = {
  id: string;
  year: number; // tahun tampilan bila tanpa tanggal
  date: string; // "" = belum pasti
  kind: string;
  level: string;
  area: string;
  phase: string; // "" = menurut tahun
  status: string;
  reason: string; // alasan tidak terpenuhi (status Batal / berubah)
  title: Texts;
  desc: Texts;
};

const empty = (): Texts => ({ en: "", id: "", fr: "", ja: "", shk: "" });
const toTexts = (v: Localized | undefined): Texts =>
  v == null ? empty() : typeof v === "string" ? { ...empty(), en: v } : { ...empty(), ...(v as Partial<Texts>) };
const hasTitle = (d: Doc) => LANGS.some((l) => d.title[l].trim());
const yearOf = (d: Doc) => (d.date ? Number(d.date.slice(0, 4)) : d.year);

function toPayload(d: Doc): TimelineSaveInput {
  return {
    id: d.id,
    year: yearOf(d),
    title: d.title,
    description: d.desc,
    date: d.date || undefined,
    kind: d.kind,
    level: d.level,
    area: d.area || undefined,
    phase: d.phase === "" ? undefined : Number(d.phase),
    status: d.status,
    reason: d.status === "cancelled" ? d.reason.trim() || undefined : undefined,
  };
}
function fromPayload(p: TimelineSaveInput): Doc {
  return {
    id: p.id,
    year: p.year,
    date: p.date ?? "",
    kind: p.kind ?? "achievement",
    level: p.level ?? defaultLevelFor(p.kind),
    area: p.area ?? "",
    phase: p.phase != null ? String(p.phase) : "",
    status: p.status ?? defaultStatusFor(p.kind),
    reason: p.reason ?? "",
    title: toTexts(p.title),
    desc: toTexts(p.description),
  };
}
function fromEntry(year: number, e: TimelineEntry): Doc {
  const kind = kindOf(e.kind).id;
  return {
    id: e.id ?? crypto.randomUUID(),
    year,
    date: e.date ?? "",
    kind,
    level: levelOf(e.level, e.kind).id,
    area: e.area ?? "",
    phase: e.phase != null ? String(e.phase) : "",
    status: e.status ?? defaultStatusFor(kind),
    reason: e.reason ?? "",
    title: toTexts(e.title),
    desc: toTexts(e.description),
  };
}
function blankDoc(year: number): Doc {
  const thisYear = new Date().getFullYear();
  return {
    id: crypto.randomUUID(),
    year,
    date: year === thisYear ? todayKey() : "",
    kind: "achievement",
    level: defaultLevelFor("achievement"),
    area: "",
    phase: "",
    status: defaultStatusFor("achievement"),
    reason: "",
    title: empty(),
    desc: empty(),
  };
}

// Antrean simpan hidup di level modul (tetap berjalan dan mengulang bila gagal meski halaman ditinggalkan).
let statusListener: (s: SaveStatus) => void = () => {};
const queue = new SaveQueue<TimelineSaveInput>(
  async (_id, d) => {
    const r = await adminApi.saveTimelineById(d);
    return r.ok;
  },
  (s) => statusListener(s),
);

const STATUS_KEY = { idle: null, pending: "tw.saving", saving: "tw.saving", saved: "tw.saved", error: "tw.saveFail" } as const;
const fmt = (lang: Lang, date: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LANG_HTML[lang], { ...opts, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const tpl = (str: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, String(v)), str);
/** Judul yang tumbuh ke bawah (tidak terpotong) — textarea satu baris yang menyesuaikan tinggi isinya. */
function AutoTitle({ value, ...rest }: { value: string } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} {...rest} />;
}
const sel = "border border-fog bg-transparent text-ink px-2 py-1.5 text-sm w-full [&>option]:bg-paper [&>option]:text-ink";
const lbl = "block text-[0.7rem] uppercase tracking-[0.14em] mb-1 jr-muted";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
async function uploadImage(file: File): Promise<string> {
  const res = await adminApi.uploadTimelineImage(file.type, await fileToBase64(file));
  if (!res.ok || !res.src) throw new Error(res.message || "Gambar gagal diunggah.");
  return res.src;
}

const nameOf = (t: Localized): string => {
  const o = toTexts(t);
  return (o.id || o.en || LANGS.map((l) => o[l]).find(Boolean) || "").trim();
};

function readPref(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export default function TimelineWritePage() {
  usePageTitle("Tulis entri Timeline");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { lang } = useLang();
  const t = DICT[lang];
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const editorUi = useMemo(() => {
    const k = (key: string) => t[`ed.${key}` as keyof typeof t];
    return {
      bold: k("bold"), italic: k("italic"), link: k("link"), linkShort: k("linkShort"), h2: k("h2"), h3: k("h3"), quote: k("quote"),
      selectFirst: k("selectFirst"), linkBad: k("linkBad"), linkPh: k("linkPh"), linkAria: k("linkAria"), apply: k("apply"), remove: k("remove"),
      image: k("image"), imageLabel: k("imageLabel"), divider: k("divider"), dividerLabel: k("dividerLabel"), bullets: k("bullets"),
      bulletsLabel: k("bulletsLabel"), numberedLabel: k("numberedLabel"), add: k("add"), insertLabel: k("insertLabel"), insertBtn: k("insertBtn"),
      close: k("close"), fmtBar: k("fmtBar"), fmtInsertBar: k("fmtInsertBar"), uploadFail: k("uploadFail"),
    };
  }, [t]);
  const [cur, setCur] = useState<Doc | null>(null);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState<SaveStatus>(queue.status);
  const [tab, setTab] = useState<Lang>("id");
  const [listOpen, setListOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(() => readPref("jr-focus"));
  const [dark, toggleDark] = useDarkTheme();
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const curRef = useRef<Doc | null>(null);

  useEffect(() => {
    statusListener = setStatus;
    return () => {
      statusListener = () => {};
    };
  }, []);

  const notify = useCallback((text: string, undo?: () => void) => {
    setToast({ text, undo });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 9000 : 5000);
  }, []);

  const show = useCallback((d: Doc) => {
    curRef.current = d;
    setCur(d);
    setMetaOpen(false);
    setListOpen(false);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  // ---- muat entri dari alamat: ?id= | ?year=&index= | ?year= (baru) ----
  const idParam = params.get("id");
  const yearParam = params.get("year");
  const indexParam = params.get("index");
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        if (idParam) {
          const draft = queue.draftOf(idParam);
          if (draft) return alive && show(fromPayload(draft));
          const r = await adminApi.openTimelineEntry({ id: idParam });
          if (!r.ok || !r.entry || r.year == null) throw new Error(r.message || tRef.current["tw.errLoad"]);
          if (alive) show(fromEntry(r.year, r.entry));
        } else if (yearParam && indexParam != null) {
          await queue.flush(); // indeks bergantung pada isi berkas terbaru
          const r = await adminApi.openTimelineEntry({ year: Number(yearParam), index: Number(indexParam) });
          if (!r.ok || !r.entry || r.year == null) throw new Error(r.message || tRef.current["tw.errLoad"]);
          if (alive) {
            show(fromEntry(r.year, r.entry));
            navigate(`/timeline/write?id=${r.entry.id}`, { replace: true });
          }
        } else if (alive) {
          show(blankDoc(Number(yearParam) || new Date().getFullYear()));
        }
      } catch (e) {
        if (alive) setLoadError(e instanceof Error ? e.message : tRef.current["tw.errLoad"]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [idParam, yearParam, indexParam, show, navigate]);

  // ---- navigasi meredup saat mengetik (sama seperti Jurnal) ----
  useEffect(() => {
    const root = document.documentElement;
    let lastX = -1;
    let lastY = -1;
    const type = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
      root.dataset.typing = "1";
    };
    const hide = () => delete root.dataset.typing;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 6) return;
      lastX = e.clientX;
      lastY = e.clientY;
      hide();
    };
    window.addEventListener("keydown", type);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", hide);
    window.addEventListener("touchstart", hide, { passive: true });
    return () => {
      window.removeEventListener("keydown", type);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", hide);
      window.removeEventListener("touchstart", hide);
      hide();
    };
  }, []);

  // ---- jangan sampai ada yang hilang saat tab ditutup / disembunyikan ----
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (queue.dirty) {
        void queue.flush();
        e.preventDefault();
      }
    };
    const hidden = () => {
      if (document.visibilityState === "hidden" && queue.dirty) void queue.flush();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", hidden);
      if (queue.dirty) void queue.flush();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("jr-focus", focusMode ? "1" : "0");
    } catch {
      /* penyimpanan browser tidak tersedia: abaikan */
    }
  }, [focusMode]);

  useEffect(() => {
    if (!listOpen && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      setListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listOpen, menuOpen]);

  // ---- ubah entri aktif → layar + antrean simpan (entri tanpa judul belum disimpan) ----
  const change = useCallback((patch: Partial<Doc>) => {
    const base = curRef.current;
    if (!base) return;
    const next = { ...base, ...patch };
    curRef.current = next;
    setCur(next);
    if (hasTitle(next)) queue.set(next.id, toPayload(next));
  }, []);

  const setTitle = (lang: Lang, v: string) => change({ title: { ...curRef.current!.title, [lang]: v } });
  const onBody = useCallback((lang: Lang, md: string) => change({ desc: { ...curRef.current!.desc, [lang]: md } }), [change]);

  const goTo = (id: string) => {
    void queue.flush();
    navigate(`/timeline/write?id=${id}`);
  };

  const newEntry = () => {
    void queue.flush();
    const year = curRef.current ? yearOf(curRef.current) : new Date().getFullYear();
    navigate(`/timeline/write?year=${year}`);
    show(blankDoc(year));
  };

  /** Kembali ke Timeline lewat navigasi KERAS supaya isi terbaru (content/timeline.json) termuat. */
  const backToTimeline = async () => {
    await queue.flush();
    if (queue.status === "error") {
      notify(t["tw.n.cantExit"]);
      return;
    }
    hardNavigate("/timeline");
  };

  const removeCurrent = async () => {
    setMenuOpen(false);
    const d = curRef.current;
    if (!d) return;
    if (!hasTitle(d)) {
      show(blankDoc(yearOf(d)));
      return;
    }
    await queue.flush();
    if (queue.status === "error") {
      notify(t["tw.n.cantDelete"]);
      return;
    }
    const snapshot = toPayload(d);
    const r = await adminApi.removeTimelineById(d.id);
    if (!r.ok) {
      notify(t["tw.n.delFail"]);
      return;
    }
    navigate(`/timeline/write?year=${snapshot.year}`, { replace: true });
    show(blankDoc(snapshot.year));
    notify(t["tw.n.deleted"], () => void restore(snapshot));
  };

  const restore = async (snapshot: TimelineSaveInput) => {
    const r = await adminApi.saveTimelineById(snapshot);
    if (!r.ok) {
      notify(t["tw.n.restoreFail"]);
      return;
    }
    setToast(null);
    navigate(`/timeline/write?id=${snapshot.id}`, { replace: true });
    notify(t["tw.n.restored"]);
  };

  const exportMd = () => {
    setMenuOpen(false);
    const d = curRef.current;
    if (!d) return;
    const out = LANGS.filter((l) => d.title[l].trim() || d.desc[l].trim())
      .map((l) => `# ${d.title[l].trim() || t["tw.untitled"]} [${LANG_SHORT[l]}]\n\n${d.date ? `*${d.date}*\n\n` : ""}${d.desc[l].trim()}\n`)
      .join("\n---\n\n");
    const url = URL.createObjectURL(new Blob([out], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${d.date || d.year}-${(nameOf(d.title) || "entri").replace(/[^\w-]+/g, "-").slice(0, 40)}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(t["tw.n.md"]);
  };

  const words = useMemo(() => (cur ? wordCount(cur.desc[tab]) : 0), [cur, tab]);

  if (loadError)
    return (
      <Screen>
        <div className="jr-page">
          <p className="jr-muted">{loadError}</p>
          <button type="button" className="jr-ghost" onClick={() => hardNavigate("/timeline")}>
            {t["tw.backBtn"]}
          </button>
        </div>
      </Screen>
    );
  if (!cur) return <Screen><div className="jr-page"><p className="jr-muted">{t["tw.opening"]}</p></div></Screen>;

  const kind = kindOf(cur.kind);
  const level = levelOf(cur.level, cur.kind);

  return (
    <Screen dark={dark}>
      <header className="jr-bar">
        <div className="jr-bar-in">
          <div className="jr-bar-left">
            <button type="button" className="jr-ghost" onClick={() => void backToTimeline()}>
              {t["tw.back"]}
            </button>
            <span className="jr-brand font-masthead" aria-hidden>L’Incorruptible</span>
            <span className="jr-status" role="status" aria-live="polite" data-state={status}>
              {STATUS_KEY[status] ? t[STATUS_KEY[status]] : ""}
            </span>
            {status === "error" && (
              <button type="button" className="jr-ghost" onClick={() => void queue.retry()}>
                {t["tw.retry"]}
              </button>
            )}
          </div>
          <div className="jr-bar-right">
            <div className="relative">
              <button type="button" className="jr-ghost jr-dots" aria-label={t["tw.menu"]} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
                  <circle cx="4.5" cy="10" r="1.5" />
                  <circle cx="10" cy="10" r="1.5" />
                  <circle cx="15.5" cy="10" r="1.5" />
                </svg>
              </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden />
                <div className="jr-menu" role="menu">
                  <button role="menuitem" type="button" onClick={newEntry}>{t["tw.new"]}</button>
                  <button role="menuitem" type="button" className="jr-narrow-only" onClick={() => { setMenuOpen(false); setListOpen(true); }}>{t["tw.entries"]}</button>
                  <button role="menuitemcheckbox" aria-checked={focusMode} type="button" onClick={() => { setFocusMode((v) => !v); setMenuOpen(false); }}>
                    {t["tw.focus"]} {focusMode ? t["tw.focusOn"] : ""}
                  </button>
                  <button role="menuitemcheckbox" aria-checked={dark} type="button" onClick={() => { toggleDark(); setMenuOpen(false); }}>
                    {t["tw.dark"]} {dark ? t["tw.focusOn"] : ""}
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); void queue.flush().then(() => setCsvOpen(true)); }}>{t["tl.import"]}</button>
                  <button role="menuitem" type="button" onClick={exportMd}>{t["tw.exportMd"]}</button>
                  <button role="menuitem" type="button" onClick={() => void removeCurrent()}>{t["tw.delete"]}</button>
                  <p className="jr-menu-note">{tpl(t["tw.words"], { n: words, lang: LANG_SHORT[tab] })}</p>
                </div>
              </>
            )}
            </div>
          </div>
        </div>
      </header>
      <div className={`jr-page ${focusMode ? "jr-focus" : ""}`}>

      {listOpen && <div className="jr-backdrop" onClick={() => setListOpen(false)} aria-hidden />}
      <EntryDrawer open={listOpen} refresh={`${cur.id}:${status === "saved" ? "s" : ""}`} currentId={cur.id} onOpen={goTo} onOpenOld={(y, i) => { setListOpen(false); void queue.flush().then(() => navigate(`/timeline/write?year=${y}&index=${i}`)); }} onClose={() => setListOpen(false)} />

      {csvOpen && (
        <ImportCsvScroll
          year={yearOf(cur)}
          onClose={(msg) => {
            setCsvOpen(false);
            if (msg) notify(msg);
          }}
        />
      )}

      <article className="jr-col">
        <div className="jr-date">
          <DatePicker
            value={cur.date}
            onChange={(v) => change({ date: v })}
            locale={LANG_HTML[lang]}
            allowClear
            labels={{ today: t["tw.dpToday"], clear: t["tw.dpClear"], typeHint: t["tw.dpType"], prev: t["tw.dpPrev"], next: t["tw.dpNext"] }}
            loadMarks={() => adminApi.timelineList().then((l) => l.map((e) => e.date ?? "").filter(Boolean))}
            triggerLabel={t["tw.dateLabel"]}
            triggerTitle={t["tw.dateTitle"]}
          >
            {cur.date ? fmt(lang, cur.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : tpl(t["tw.undated"], { y: cur.year })}
          </DatePicker>
          <span className="jr-muted"> · {pick(kind.name, lang)} · {pick(level.name, lang)}</span>
        </div>

        <div role="tablist" aria-label={LANG_NAMES[lang]} className="flex flex-wrap gap-x-4 gap-y-1 mb-2">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={tab === l}
              title={LANG_NAMES[l]}
              onClick={() => setTab(l)}
              className={`jr-ghost ${tab === l ? "jr-btn-on" : ""}`}
            >
              {LANG_SHORT[l]}
              {(cur.title[l].trim() || cur.desc[l].trim()) && <span aria-hidden className="ml-1">●</span>}
            </button>
          ))}
        </div>

        <AutoTitle
          value={cur.title[tab]}
          onChange={(e) => setTitle(tab, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.querySelector<HTMLElement>(".jr-prose")?.focus();
            }
          }}
          placeholder={tpl(t["tw.titleIn"], { lang: LANG_NAMES[tab] })}
          aria-label={tpl(t["tw.titleIn"], { lang: LANG_NAMES[tab] })}
          className="jr-title"
          maxLength={200}
          lang={tab === "shk" ? "en" : tab}
        />
        {!hasTitle(cur) && <p className="jr-muted text-sm">{t["tw.needTitle"]}</p>}
        <Suspense fallback={<p className="jr-muted">{t["tw.preparing"]}</p>}>
          <JournalEditor
            key={`${cur.id}-${tab}`}
            initialBody={cur.desc[tab]}
            onBody={(md) => onBody(tab, md)}
            onNotice={notify}
            uploadImage={uploadImage}
            prompts={false}
            placeholder={t["tw.storyPh"]}
            label={tpl(t["tw.storyIn"], { lang: LANG_NAMES[tab] })}
            ui={editorUi}
          />
        </Suspense>
        <p className="jr-muted text-xs mt-2">{t["tl.fallbackNote"]}</p>

        <div className="jr-meta">
          {!metaOpen ? (
            <button type="button" className="jr-ghost" onClick={() => setMetaOpen(true)}>
              {t["tw.metaOpen"]}
            </button>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={lbl} htmlFor="tw-kind">{t["tl.kind"]}</label>
                <select
                  id="tw-kind"
                  className={sel}
                  value={cur.kind}
                  onChange={(e) =>
                    change({
                      kind: e.target.value,
                      level: defaultLevelFor(e.target.value), // skala level beda per jenis
                      status: cur.status === defaultStatusFor(cur.kind) ? defaultStatusFor(e.target.value) : cur.status,
                    })
                  }
                >
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>{pick(k.name, lang)}</option>
                  ))}
                </select>
                <p className="jr-muted text-xs italic mt-1">{pick(kind.definition, lang)}</p>
              </div>
              <div>
                <label className={lbl} htmlFor="tw-level">{t["tl.level"]}</label>
                <select id="tw-level" className={sel} value={cur.level} onChange={(e) => change({ level: e.target.value })}>
                  {levelsFor(cur.kind).map((l) => (
                    <option key={l.id} value={l.id}>{pick(l.name, lang)}</option>
                  ))}
                </select>
                <p className="jr-muted text-xs italic mt-1">{pick(level.description, lang)}</p>
              </div>
              <div>
                <label className={lbl} htmlFor="tw-area">{t["tl.area"]}</label>
                <select id="tw-area" className={sel} value={cur.area} onChange={(e) => change({ area: e.target.value })}>
                  <option value="">—</option>
                  {AREAS.map((a) => (
                    <option key={a.id} value={a.id}>{pick(a.name, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={lbl} htmlFor="tw-phase">{t["tl.phase.label"]}</label>
                <select id="tw-phase" className={sel} value={cur.phase} onChange={(e) => change({ phase: e.target.value })}>
                  <option value="">{t["tl.phase.auto"]}</option>
                  {PHASES.map((p) => (
                    <option key={p.n} value={p.n}>{p.n} · {pick(p.name, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={lbl} htmlFor="tw-status">{t["tl.status"]}</label>
                <select id="tw-status" className={sel} value={cur.status} onChange={(e) => change({ status: e.target.value })}>
                  {STATUSES.map((st) => (
                    <option key={st.id} value={st.id}>{pick(st.name, lang)}</option>
                  ))}
                </select>
              </div>
              {cur.status === "cancelled" && (
                <div className="sm:col-span-full">
                  <label className={lbl} htmlFor="tw-reason">{t["tl.reason"]}</label>
                  <textarea id="tw-reason" className={sel + " min-h-[4.5rem]"} maxLength={500} value={cur.reason} onChange={(e) => change({ reason: e.target.value })} placeholder="……" />
                </div>
              )}
            </div>
          )}
        </div>
      </article>

      {toast &&
        createPortal(
          <div className="jr-toast" role="status">
            <span>{toast.text}</span>
            {toast.undo && (
              <button type="button" onClick={toast.undo}>
                {t["tw.n.undo"]}
              </button>
            )}
          </div>,
          document.body,
        )}
      </div>
    </Screen>
  );
}

/** Laci daftar semua entri Timeline: pencarian + kelompok Tahun → entri. Entri lama (tanpa id) diberi id saat dibuka. */
function EntryDrawer({
  open,
  refresh,
  currentId,
  onOpen,
  onOpenOld,
  onClose,
}: {
  open: boolean;
  /** berubah → daftar diambil ulang (mis. setelah entri tersimpan); daftar kini permanen di layar lebar */
  refresh: string;
  currentId: string;
  onOpen: (id: string) => void;
  onOpenOld: (year: number, index: number) => void;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [items, setItems] = useState<TimelineListItem[] | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState(() => sessionStorage.getItem("tw-q") ?? "");
  // "" = semua tahun; disimpan di sessionStorage supaya tetap ada walau halaman termuat ulang
  const [yearSel, setYearSel] = useState(() => sessionStorage.getItem("tw-year") ?? "");
  useEffect(() => {
    let alive = true;
    adminApi.timelineList().then(
      (l) => alive && (setItems(l), setErr(false)),
      () => alive && setErr(true),
    );
    return () => {
      alive = false;
    };
  }, [refresh]);
  const years = useMemo(() => [...new Set((items ?? []).map((e) => e.year))].sort((a, b) => b - a), [items]);
  // tahun terpilih yang tak lagi punya entri (mis. entri dipindah/dihapus) → kembali ke semua tahun
  const effYear = yearSel && years.includes(Number(yearSel)) ? yearSel : "";
  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const shown = (items ?? []).filter((e) => (!effYear || String(e.year) === effYear) && (!n || `${LANGS.map((l) => toTexts(e.title)[l]).join(" ")} ${e.date ?? ""} ${e.year}`.toLowerCase().includes(n)));
    const by = new Map<number, TimelineListItem[]>();
    for (const e of shown) by.set(e.year, [...(by.get(e.year) ?? []), e]);
    return [...by.entries()].sort((a, b) => b[0] - a[0]);
  }, [items, q, effYear]);

  return (
    <aside className={`jr-drawer ${open ? "jr-drawer-open" : ""}`} aria-label={t["tw.listLabel"]}>
      <div className="jr-drawer-head">
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); sessionStorage.setItem("tw-q", e.target.value); }} placeholder={t["tw.search"]} aria-label={t["tw.search"]} className="jr-search" />
        <button type="button" className="jr-ghost" onClick={onClose} aria-label={t["tl.close"]}>
          {t["tl.close"]}
        </button>
      </div>
      <div className="jr-year-filter">
        <select value={effYear} onChange={(e) => { setYearSel(e.target.value); sessionStorage.setItem("tw-year", e.target.value); }} aria-label={t["tw.allYears"]} className="jr-search">
          <option value="">{t["tw.allYears"]}</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div className="jr-drawer-body">
        {err && <p className="jr-muted px-1">{t["tw.listFail"]}</p>}
        {!items && !err && <p className="jr-muted px-1">{t["tw.loading"]}</p>}
        {items && groups.length === 0 && <p className="jr-muted px-1">{q.trim() ? t["tw.noMatch"] : t["tw.emptyList"]}</p>}
        {groups.map(([year, list]) => (
          <section key={year} className="mb-5">
            <h2 className="jr-month">{year}</h2>
            <ul>
              {list.map((e) => (
                <li key={`${e.id ?? "x"}-${e.index}`}>
                  <button
                    type="button"
                    className="jr-item"
                    aria-current={e.id === currentId ? "true" : undefined}
                    onClick={() => (e.id ? onOpen(e.id) : onOpenOld(e.year, e.index))}
                  >
                    <span className="jr-item-date">{e.date ? fmt(lang, e.date, { day: "numeric", month: "short" }) : "—"}</span>
                    <span className="jr-item-title">{pick(e.title, lang).trim() || nameOf(e.title) || t["tw.untitled"]}</span>
                    <span className="jr-item-snip">{pick(kindOf(e.kind).name, lang)}{e.story ? ` · ${t["tw.hasStory"]}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}

