import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { adminApi } from "@/lib/admin-api";
import { usePageTitle } from "@/lib/meta";
import type { JournalEntry } from "@/lib/types";
import { SaveQueue, type Draft, type SaveStatus } from "@/components/journal/save-queue";
import JournalList from "@/components/journal/JournalList";
import JournalNav from "@/components/journal/JournalNav";
import { useJournalFilter } from "@/components/journal/journal-filter";
import { Link } from "@/components/SiteLink";
import { useNavigate } from "react-router";
import Screen from "@/components/journal/Screen";
import DatePicker from "@/components/journal/DatePicker";
import { hardReload } from "@/lib/page-boot";
import TranslationPanel from "@/components/journal/TranslationPanel";
import { langText, type TrLang } from "@/components/journal/tr-langs";
import { useDarkTheme } from "@/components/journal/screen-theme";
import PublishDialog from "@/components/journal/PublishDialog";
import { exportJson, exportMarkdown, isBlank, longDate, todayKey, wordCount } from "@/components/journal/journal-utils";

// /journal — jurnal pribadi (PRIVAT, dev saja; data di private/journal.json). Dokumentasi: CLAUDE.md → "Jurnal pribadi".
const JournalEditor = lazy(() => import("@/components/journal/JournalEditor"));

const TOAST_KEY = "jr-toast";
// Pesan yang dibawa muat ulang setelah publish yang mengubah Timeline. Dibaca TANPA menghapus: modul ini bisa dievaluasi ulang HMR
// (artikel/seri ikut berubah) dan komponen bisa dipasang dua kali; kuncinya baru dibersihkan setelah toast sempat tampil.
const CARRIED_TOAST = typeof window === "undefined" ? null : sessionStorage.getItem(TOAST_KEY);
const MOODS = ["Tenang", "Senang", "Biasa saja", "Capek", "Cemas", "Sedih", "Kesal"];

// Antrean simpan hidup di level modul → tetap berjalan (dan mengulang bila gagal) meski halaman ditinggalkan.
let statusListener: (s: SaveStatus) => void = () => {};
const queue = new SaveQueue(
  async (id, d: Draft) => {
    const r = await adminApi.saveJournalEntry({ id, ...d });
    return r.ok;
  },
  (s) => statusListener(s),
);

const STATUS_TEXT: Record<SaveStatus, string> = { idle: "", pending: "Menyimpan...", saving: "Menyimpan...", saved: "Tersimpan", error: "Gagal menyimpan" };
const blankEntry = (): JournalEntry => ({ id: crypto.randomUUID(), date: todayKey(), title: "", body: "" });

function readPref(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export default function JournalPage() {
  usePageTitle("Jurnal");
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [cur, setCur] = useState<JournalEntry>(blankEntry);
  const [status, setStatus] = useState<SaveStatus>(queue.status);
  const [listOpen, setListOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(() => readPref("jr-focus"));
  const [dark, toggleDark] = useDarkTheme();
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(CARRIED_TOAST ? { text: CARRIED_TOAST } : null);
  const [metaOpen, setMetaOpen] = useState(false);
  const [trOpen, setTrOpen] = useState(false);
  const [filter, patchFilter, clearFilter] = useJournalFilter();
  const navigate = useNavigate();
  const [lang, setLang] = useState<TrLang>("id"); // bahasa yang sedang ditulis di editor utama
  const langRef = useRef<TrLang>("id");
  const [publishFor, setPublishFor] = useState<JournalEntry | null>(null);
  const [tagInput, setTagInput] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const curRef = useRef(cur);

  useEffect(() => {
    curRef.current = cur;
  }, [cur]);

  const notify = useCallback((text: string, undo?: () => void) => {
    setToast({ text, undo });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 9000 : 5000);
  }, []);

  useEffect(() => {
    if (!CARRIED_TOAST) return;
    toastTimer.current = setTimeout(() => {
      sessionStorage.removeItem(TOAST_KEY);
      setToast(null);
    }, 5000); // pesan sudah tampil (state awal) → jadwalkan hilangnya + bersihkan kunci
  }, []);

  useEffect(() => {
    statusListener = setStatus;
    return () => {
      statusListener = () => {};
    };
  }, []);

  // ---- muat jurnal; draf yang belum tersimpan (antrean modul) menang atas data server ----
  const load = useCallback(async (openToday: boolean) => {
    setLoadError(false);
    try {
      const raw = await adminApi.getJournal();
      const list = raw.map((e) => {
        const d = queue.draftOf(e.id);
        return d ? { ...e, ...d } : e;
      });
      setEntries(list);
      if (openToday) {
        // "Tulis Jurnal" selalu membuka halaman KOSONG; hanya muat ulang (alamat memuat ?id=) yang kembali ke tulisan yang sedang dibuka.
        const wanted = new URLSearchParams(window.location.search).get("id");
        const hit = wanted ? list.find((e) => e.id === wanted && !e.deletedAt) : undefined;
        setCur(hit ?? blankEntry());
      }
    } catch {
      setLoadError(true);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data awal sekali saat halaman dibuka
    void load(true);
  }, [load]);

  // alamat memuat ?id=<tulisan> selama tulisan itu sudah tersimpan → muat ulang (mis. setelah publish) kembali ke tulisan yang sama
  useEffect(() => {
    if (!entries) return;
    const saved = entries.some((e) => e.id === cur.id && !e.deletedAt && !isBlank(e));
    const url = saved ? `${window.location.pathname}?id=${encodeURIComponent(cur.id)}` : window.location.pathname;
    if (window.location.pathname + window.location.search !== url) window.history.replaceState(window.history.state, "", url);
  }, [entries, cur.id]);

  // ---- navigasi meredup saat mengetik, muncul lagi saat mouse bergerak / layar disentuh ----
  useEffect(() => {
    const root = document.documentElement;
    let lastX = -1;
    let lastY = -1;
    const type = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
      root.dataset.typing = "1";
    };
    const show = () => delete root.dataset.typing;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 6) return;
      lastX = e.clientX;
      lastY = e.clientY;
      show();
    };
    window.addEventListener("keydown", type);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", show);
    window.addEventListener("touchstart", show, { passive: true });
    return () => {
      window.removeEventListener("keydown", type);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", show);
      window.removeEventListener("touchstart", show);
      show();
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

  // ---- ubah entri aktif: perbarui layar, daftar lokal, dan antrean simpan ----
  const change = useCallback((patch: Partial<JournalEntry>) => {
    const next = { ...curRef.current, ...patch };
    curRef.current = next;
    setCur(next);
    if (!isBlank(next) || queue.draftOf(next.id)) {
      setEntries((list) => {
        const l = list ?? [];
        return l.some((e) => e.id === next.id) ? l.map((e) => (e.id === next.id ? { ...e, ...next } : e)) : [next, ...l];
      });
      queue.set(next.id, { date: next.date, title: next.title, body: next.body, mood: next.mood, tags: next.tags, done: next.done === true, drafts: next.drafts ?? {} });
    }
  }, []);

  /** Ubah judul/isi pada bahasa yang aktif: Indonesia = kolom entri, bahasa lain = `drafts`. */
  const writeLang = useCallback(
    (patch: { title?: string; text?: string }) => {
      const l = langRef.current;
      if (l === "id") {
        change({ ...(patch.title !== undefined ? { title: patch.title } : {}), ...(patch.text !== undefined ? { body: patch.text } : {}) });
        return;
      }
      const d = curRef.current.drafts ?? {};
      change({ drafts: { ...d, [l]: { title: d[l]?.title ?? "", text: d[l]?.text ?? "", ...patch } } });
    },
    [change],
  );
  const onBody = useCallback((text: string) => writeLang({ text }), [writeLang]);
  const switchLang = (l: TrLang) => {
    langRef.current = l;
    setLang(l);
  };
  const shown = langText(cur, lang);

  const openEntry = useCallback(
    (id: string) => {
      const hit = entries?.find((e) => e.id === id);
      if (!hit) return;
      void queue.flush(); // simpan dulu entri lama; drafnya tetap aman di antrean per id
      setCur(hit);
      setListOpen(false);
      setMenuOpen(false);
      setMetaOpen(false);
      window.scrollTo({ top: 0 });
    },
    [entries],
  );

  const newEntry = () => {
    void queue.flush();
    setCur(blankEntry());
    setListOpen(false);
    setMenuOpen(false);
    setMetaOpen(false);
  };

  const removeCurrent = async () => {
    setMenuOpen(false);
    const e = curRef.current;
    const known = entries?.some((x) => x.id === e.id);
    if (!known) {
      setCur(blankEntry());
      return;
    }
    await queue.flush();
    if (queue.status === "error") {
      notify("Belum bisa menghapus: tulisan ini belum tersimpan. Coba lagi sebentar.");
      return;
    }
    const r = await adminApi.deleteJournalEntry(e.id);
    if (!r.ok) {
      notify("Gagal menghapus. Entri masih aman.");
      return;
    }
    setEntries((l) => (l ?? []).map((x) => (x.id === e.id ? { ...x, deletedAt: new Date().toISOString() } : x)));
    setCur(blankEntry());
    notify("Entri dihapus.", () => void restore(e.id, true));
  };

  const restore = async (id: string, open: boolean) => {
    const r = await adminApi.restoreJournalEntry(id);
    if (!r.ok) {
      notify("Gagal memulihkan entri.");
      return;
    }
    setToast(null);
    await load(false);
    if (open) {
      const fresh = await adminApi.getJournal();
      const hit = fresh.find((x) => x.id === id);
      if (hit) setCur(hit);
    }
    notify("Entri dipulihkan.");
  };

  // ---- publish ke seri di halaman Journaling (publik) ----
  const openPublish = async () => {
    setMenuOpen(false);
    const e = curRef.current;
    if (isBlank(e)) {
      notify("Tulisan masih kosong.");
      return;
    }
    await queue.flush(); // server memakai isi tersimpan → pastikan yang terbaru sudah masuk
    if (queue.status === "error") {
      notify("Belum bisa publish: tulisan ini belum tersimpan. Coba lagi sebentar.");
      return;
    }
    const fresh = (await adminApi.getJournal()).find((x) => x.id === e.id);
    if (!fresh) {
      notify("Tulisan belum tersimpan di server.");
      return;
    }
    setPublishFor(fresh);
  };
  // Catatan Timeline ikut ditulis/dicabut → data Timeline di bundel sudah lama; server menahan HMR-nya (supaya toast ini tidak hilang),
  // jadi halaman dimuat ulang sendiri sesaat kemudian (pesannya dibawa lewat sessionStorage).
  const reloadSoon = async (message: string) => {
    await queue.flush();
    sessionStorage.setItem(TOAST_KEY, message);
    hardReload(700); // layar loading menutup dulu, lalu muat ulang (tanpa kedip)
  };
  const afterPublish = async (message: string, reload: boolean) => {
    setPublishFor(null);
    const fresh = await adminApi.getJournal();
    setEntries(fresh);
    const hit = fresh.find((x) => x.id === curRef.current.id);
    if (hit) setCur((c) => ({ ...c, published: hit.published }));
    notify(message);
    if (reload) await reloadSoon(message);
  };
  const unpublish = async () => {
    setMenuOpen(false);
    const hadTimeline = !!curRef.current.published?.timeline;
    const r = await adminApi.unpublishJournal(curRef.current.id);
    notify(r.message);
    if (r.ok) setCur((c) => ({ ...c, published: undefined }));
    if (r.ok && hadTimeline) await reloadSoon(r.message);
  };

  // ---- ekspor / impor ----
  const doExport = async (kind: "md" | "json") => {
    setMenuOpen(false);
    await queue.flush();
    try {
      const fresh = await adminApi.getJournal();
      if (kind === "md") exportMarkdown(fresh);
      else exportJson(fresh);
      notify(kind === "md" ? "Markdown diunduh. Gambar ada di private/journal-files/." : "JSON diunduh. Gambar ada di private/journal-files/.");
    } catch {
      notify("Gagal mengekspor. Dev server nyala?");
    }
  };
  const doImport = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : (parsed as { entries?: unknown })?.entries;
      if (!Array.isArray(list)) throw new Error("bentuk");
      const r = await adminApi.importJournal(list);
      if (!r.ok) throw new Error(r.message);
      await load(false);
      notify(`${r.added ?? 0} entri masuk, ${r.skipped ?? 0} dilewati (sudah ada).`);
    } catch {
      notify("Berkas JSON nggak bisa dibaca. Pakai hasil ekspor dari halaman ini.");
    }
  };

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, "");
    setTagInput("");
    if (!t) return;
    const tags = [...new Set([...(cur.tags ?? []), t])];
    change({ tags });
  };

  const words = useMemo(() => wordCount(cur.body), [cur.body]);
  const hasMeta = !!cur.mood || !!cur.tags?.length;

  if (loadError) {
    return (
      <Screen>
        <div className="jr-page">
          <p className="jr-muted">Jurnal belum bisa dimuat. Pastikan dev server nyala.</p>
          <button type="button" className="jr-ghost" onClick={() => void load(true)}>
            Coba lagi
          </button>
        </div>
      </Screen>
    );
  }
  if (!entries) return <Screen><div className="jr-page"><p className="jr-muted">Membuka jurnal…</p></div></Screen>;

  return (
    <Screen dark={dark}>
      <header className="jr-bar">
        <div className="jr-bar-in">
          <div className="jr-bar-left">
            <Link to="/hobbies/journal" className="jr-ghost" onClick={() => void queue.flush()}>
              <span aria-hidden>←</span>
              <span>Kembali</span>
            </Link>
            <span className="jr-brand font-masthead" aria-hidden>L’Incorruptible</span>
            <span className="jr-status" role="status" aria-live="polite" data-state={status}>
              {STATUS_TEXT[status]}
            </span>
            {status === "error" && (
              <button type="button" className="jr-ghost" onClick={() => void queue.retry()}>
                Coba lagi
              </button>
            )}
          </div>
          <div className="jr-bar-right">
            <TranslationPanel entry={cur} lang={lang} onLang={switchLang} open={trOpen} onToggle={setTrOpen} />
            <button type="button" className="jr-publish" onClick={() => void openPublish()}>
              {cur.published ? "Perbarui" : "Publikasikan"}
            </button>
            <div className="relative">
              <button type="button" className="jr-ghost jr-dots" aria-label="Menu" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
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
                  <button role="menuitem" type="button" onClick={newEntry}>Tulisan baru</button>
                  <button role="menuitem" type="button" className="jr-narrow-only" onClick={() => { setMenuOpen(false); setListOpen(true); }}>Daftar tulisan</button>
                  <button role="menuitemcheckbox" aria-checked={focusMode} type="button" onClick={() => { setFocusMode((v) => !v); setMenuOpen(false); }}>
                    Mode fokus {focusMode ? "· nyala" : ""}
                  </button>
                  <button role="menuitemcheckbox" aria-checked={dark} type="button" onClick={() => { toggleDark(); setMenuOpen(false); }}>
                    Tema gelap {dark ? "· nyala" : ""}
                  </button>
                  <button role="menuitem" type="button" onClick={() => void openPublish()}>
                    {cur.published ? "Perbarui versi publik…" : "Publikasikan…"}
                  </button>
                  {cur.published && (
                    <button role="menuitem" type="button" onClick={() => void unpublish()}>Tarik dari publik</button>
                  )}
                  {!cur.published && (
                    <button role="menuitem" type="button" onClick={() => { change({ done: !cur.done }); setMenuOpen(false); notify(cur.done ? "Dikembalikan ke draf." : "Ditandai selesai."); }}>
                      {cur.done ? "Kembalikan ke draf" : "Tandai selesai"}
                    </button>
                  )}
                  <button role="menuitem" type="button" onClick={() => void doExport("md")}>Ekspor Markdown</button>
                  <button role="menuitem" type="button" onClick={() => void doExport("json")}>Ekspor JSON</button>
                  <button role="menuitem" type="button" onClick={() => importRef.current?.click()}>Impor JSON</button>
                  <button role="menuitem" type="button" onClick={() => void removeCurrent()}>Hapus tulisan ini</button>
                  {cur.published && <p className="jr-menu-note">{cur.published.private ? "Privat (dev saja) di" : "Dipublish di"} {cur.published.series}</p>}
                  <p className="jr-menu-note">{words} kata</p>
                </div>
              </>
            )}
            </div>
          </div>
        </div>
      </header>
      <div className={`jr-page ${focusMode ? "jr-focus" : ""}`}>
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          setMenuOpen(false);
          if (f) void doImport(f);
        }}
      />

      {/* Daftar = sidebar permanen (layar lebar) / laci (layar sempit); di DALAM lembar layar penuh, bukan portal ke body */}
      {listOpen && <div className="jr-backdrop" onClick={() => setListOpen(false)} aria-hidden />}
      <JournalList
        entries={entries}
        currentId={cur.id}
        onOpen={openEntry}
        onRestore={(id) => void restore(id, false)}
        onClose={() => setListOpen(false)}
        open={listOpen}
        filter={filter}
        onFilter={patchFilter}
        onClear={clearFilter}
      />
      <JournalNav
        entries={entries}
        filter={filter}
        onFilter={patchFilter}
        onClear={clearFilter}
        onGo={(path) => void queue.flush().then(() => navigate(path))}
      />

      <article className="jr-col">
        <div className="jr-date">
          <DatePicker
            value={cur.date}
            onChange={(v) => v && change({ date: v })}
            max={todayKey()}
            locale="id-ID"
            labels={{ today: "Hari ini", typeHint: "Ketik tanggal, mis. 14/09/2026", prev: "Sebelumnya", next: "Berikutnya" }}
            loadMarks={() => adminApi.getJournal().then((l) => l.filter((e) => !e.deletedAt).map((e) => e.date))}
            triggerLabel="Tanggal tulisan"
            triggerTitle="Ganti tanggal"
          >
            {longDate(cur.date)}
          </DatePicker>
        </div>
        <input
          type="text"
          value={shown.title}
          lang={lang === "id" ? undefined : lang}
          onChange={(e) => writeLang({ title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.querySelector<HTMLElement>(".jr-prose")?.focus();
            }
          }}
          placeholder={lang === "id" ? "Judul (boleh dikosongin)" : lang === "en" ? "Title (English)" : "タイトル（日本語）"}
          aria-label="Judul"
          className="jr-title"
          maxLength={200}
        />
        <Suspense fallback={<p className="jr-muted">Menyiapkan halaman tulis…</p>}>
          <JournalEditor key={`${cur.id}-${lang}`} initialBody={shown.text} onBody={onBody} onNotice={notify} />
        </Suspense>

        <div className="jr-meta">
          {!metaOpen && !hasMeta ? (
            <button type="button" className="jr-ghost" onClick={() => setMetaOpen(true)}>
              Tambah suasana hati atau tag
            </button>
          ) : (
            <>
              <div className="jr-moods" role="group" aria-label="Suasana hati">
                {MOODS.map((m) => (
                  <button key={m} type="button" className="jr-chip" aria-pressed={cur.mood === m} onClick={() => change({ mood: cur.mood === m ? "" : m })}>
                    {m}
                  </button>
                ))}
              </div>
              <div className="jr-tags">
                {(cur.tags ?? []).map((t) => (
                  <button key={t} type="button" className="jr-chip" onClick={() => change({ tags: (cur.tags ?? []).filter((x) => x !== t) })} aria-label={`Hapus tag ${t}`} title="Klik untuk hapus">
                    #{t} ×
                  </button>
                ))}
                <input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  onBlur={addTag}
                  placeholder="tag baru, lalu Enter"
                  aria-label="Tag baru"
                  className="jr-taginput"
                />
              </div>
            </>
          )}
        </div>
      </article>

      {publishFor && <PublishDialog entry={publishFor} onClose={() => setPublishFor(null)} onDone={(m, reload) => void afterPublish(m, reload)} />}

      {toast &&
        createPortal(
        <div className="jr-toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button type="button" onClick={toast.undo}>
              Urungkan
            </button>
          )}
        </div>,
        document.body,
        )}
    </div>
    </Screen>
  );
}
