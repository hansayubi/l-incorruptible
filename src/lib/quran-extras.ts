import { useEffect } from "react";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { getSurahs } from "@/lib/content";
import { prefStore } from "@/lib/pref-store";

// Tambahan halaman Al-Qur'an per pengunjung (localStorage "quran-extras"): posisi terakhir, bookmark, catatan per ayat, preferensi baca.
// Cadangan ke private/quran-extras.json hanya di mode admin (pola sama dengan quran-progress.ts; updatedAt terbaru menang).

// m = ayat ini dicentang (penanda 'bacaan terakhir' yang sah); data lama berbasis posisi gulir tak punya m → diabaikan.
export type Pos = { n: number; a: number; at: number; m?: true };
// favorites = ayat berbintang (★); marks = bookmark bebas banyak ber-label (🔖). Data lama `bookmarks` (dulu ★) dimigrasi ke favorites.
export type Mark = Pos & { label: string };
export type Note = { t: string; at: number };
export type TafsirKey = "ibnkathir" | "muyassar";
export type QuranPrefs = { size: 0 | 1 | 2; nums: boolean; autoMark: boolean; tafsir: TafsirKey };
export type QuranExtras = { last: Pos | null; favorites: Pos[]; marks: Mark[]; notes: Record<string, Note>; prefs: QuranPrefs; updatedAt: number };

export const NOTE_MAX = 1000;
export const MARK_LABEL_MAX = 40;
const defaults: QuranExtras = { last: null, favorites: [], marks: [], notes: {}, prefs: { size: 1, nums: true, autoMark: false, tafsir: "ibnkathir" }, updatedAt: 0 };

const maxAyah = () => new Map(getSurahs().map((s) => [s.n, s.ayahs]));

function pos(v: unknown, max: Map<number, number>): Pos | null {
  const p = v as Partial<Pos> | null;
  if (!p || !Number.isInteger(p.n) || !Number.isInteger(p.a)) return null;
  const m = max.get(p.n as number);
  if (!m || (p.a as number) < 1 || (p.a as number) > m) return null;
  return { n: p.n as number, a: p.a as number, at: typeof p.at === "number" ? p.at : 0 };
}

function sanitize(raw: Partial<QuranExtras>): QuranExtras {
  const max = maxAyah();
  const dedupe = <T extends Pos>(list: unknown, make: (p: Pos, v: unknown) => T): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const v of Array.isArray(list) ? list : []) {
      const p = pos(v, max);
      if (p && !seen.has(`${p.n}:${p.a}`)) {
        seen.add(`${p.n}:${p.a}`);
        out.push(make(p, v));
      }
    }
    return out;
  };
  const legacy = raw as { bookmarks?: unknown };
  const favorites = dedupe(raw.favorites ?? legacy.bookmarks, (p) => p);
  const marks = dedupe(raw.marks, (p, v) => ({ ...p, label: typeof (v as Mark).label === "string" ? (v as Mark).label.slice(0, MARK_LABEL_MAX) : "" }));
  const notes: Record<string, Note> = {};
  if (raw.notes && typeof raw.notes === "object") {
    for (const [k, v] of Object.entries(raw.notes)) {
      const [n, a] = k.split(":").map(Number);
      const t = typeof v?.t === "string" ? v.t.slice(0, NOTE_MAX) : "";
      if (t.trim() && pos({ n, a }, max)) notes[k] = { t, at: typeof v.at === "number" ? v.at : 0 };
    }
  }
  const pr = (raw.prefs ?? {}) as Partial<QuranPrefs>;
  return {
    last: ((l) => (l && (raw.last as Pos).m === true ? { ...l, m: true as const } : null))(pos(raw.last, max)),
    favorites,
    marks,
    notes,
    prefs: { size: pr.size === 0 || pr.size === 2 ? pr.size : 1, nums: pr.nums !== false, autoMark: pr.autoMark === true, tafsir: pr.tafsir === "muyassar" ? "muyassar" : "ibnkathir" },
    updatedAt: typeof raw.updatedAt === "number" && raw.updatedAt > 0 ? raw.updatedAt : 0,
  };
}

const store = prefStore<QuranExtras>("quran-extras", defaults, sanitize);

const hasData = (e: QuranExtras) => !!e.last || e.favorites.length > 0 || e.marks.length > 0 || Object.keys(e.notes).length > 0;

let pushTimer: ReturnType<typeof setTimeout> | undefined;
function pushSoon() {
  if (!isAdmin) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void adminApi.saveQuranExtras(store.get()).catch(() => {}), 600);
}

function commit(patch: Partial<QuranExtras>) {
  store.set({ ...patch, updatedAt: Date.now() });
  pushSoon();
}

let synced = false;
async function syncWithDisk() {
  if (!isAdmin || synced) return;
  synced = true;
  try {
    const disk = sanitize(await adminApi.getQuranExtras());
    const local = store.get();
    if (disk.updatedAt > local.updatedAt) store.set(disk);
    else if (local.updatedAt > disk.updatedAt || (hasData(local) && !hasData(disk))) {
      if (local.updatedAt === 0) commit({});
      else pushSoon();
    }
  } catch {
    synced = false;
  }
}

export function useQuranExtras(): QuranExtras {
  useEffect(() => {
    void syncWithDisk();
  }, []);
  return store.use();
}

export const key = (n: number, a: number) => `${n}:${a}`;
export const isFavorite = (e: QuranExtras, n: number, a: number) => e.favorites.some((b) => b.n === n && b.a === a);
export const getMark = (e: QuranExtras, n: number, a: number) => e.marks.find((b) => b.n === n && b.a === a);

export function setLast(n: number, a: number) {
  const l = store.get().last;
  if (l && l.n === n && l.a === a && l.m) return;
  commit({ last: { n, a, at: Date.now(), m: true } });
}

export function toggleFavorite(n: number, a: number) {
  const e = store.get();
  commit({ favorites: isFavorite(e, n, a) ? e.favorites.filter((b) => !(b.n === n && b.a === a)) : [{ n, a, at: Date.now() }, ...e.favorites] });
}

/** Pasang bookmark (atau ubah labelnya bila sudah ada). */
export function setMark(n: number, a: number, label: string) {
  const rest = store.get().marks.filter((b) => !(b.n === n && b.a === a));
  commit({ marks: [{ n, a, at: Date.now(), label: label.trim().slice(0, MARK_LABEL_MAX) }, ...rest] });
}

export function removeMark(n: number, a: number) {
  commit({ marks: store.get().marks.filter((b) => !(b.n === n && b.a === a)) });
}

export function saveNote(n: number, a: number, text: string) {
  const notes = { ...store.get().notes };
  if (text.trim()) notes[key(n, a)] = { t: text.slice(0, NOTE_MAX), at: Date.now() };
  else delete notes[key(n, a)];
  commit({ notes });
}

export function setPrefs(patch: Partial<QuranPrefs>) {
  commit({ prefs: { ...store.get().prefs, ...patch } });
}
