import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { JournalEntry, TimelineYear } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Data privat: folder `private/` ada di .gitignore,
// jadi tidak pernah ikut ke GitHub maupun ke website online.
// Hanya dibaca lewat API dev server — tidak pernah di-import oleh kode di src/.
const PRIVATE_DIR = path.join(process.cwd(), "private");

function readPrivate<T>(file: string, fallback: T): T {
  assertAdmin();
  const full = path.join(PRIVATE_DIR, file);
  if (!existsSync(full)) return fallback;
  return JSON.parse(readFileSync(full, "utf-8")) as T;
}

function writePrivate(file: string, data: unknown) {
  assertAdmin();
  mkdirSync(PRIVATE_DIR, { recursive: true });
  writeFileSync(path.join(PRIVATE_DIR, file), JSON.stringify(data, null, 2) + "\n");
}

export function getPlans(): TimelineYear[] {
  return [...readPrivate<TimelineYear[]>("plans.json", [])].sort((a, b) => a.year - b.year);
}

export function writePlans(data: TimelineYear[]) {
  writePrivate("plans.json", data);
}

// ---- Jurnal pribadi (/journal, mode admin) ----
// private/journal.json = JournalEntry[]; gambar di private/journal-files/. Tidak pernah ke git/online/log.
// Penulisan ATOMIK (berkas sementara → rename) supaya jurnal tidak rusak bila proses mati di tengah tulis.
const JOURNAL_FILE = "journal.json";
const JOURNAL_FILES_DIR = path.join(PRIVATE_DIR, "journal-files");
const JOURNAL_BODY_MAX = 500_000;
const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const IMAGE_MAX = 8_000_000;

function writeJournalFile(entries: JournalEntry[]) {
  assertAdmin();
  mkdirSync(PRIVATE_DIR, { recursive: true });
  const full = path.join(PRIVATE_DIR, JOURNAL_FILE);
  const tmp = full + ".tmp";
  writeFileSync(tmp, JSON.stringify(entries, null, 2) + "\n");
  renameSync(tmp, full);
}

/** Semua entri (termasuk yang dihapus lunak), terbaru dulu. */
export function getJournal(): JournalEntry[] {
  return [...readPrivate<JournalEntry[]>(JOURNAL_FILE, [])].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : (b.createdAt ?? "") < (a.createdAt ?? "") ? -1 : 1,
  );
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

/** Bersihkan satu entri dari masukan tak tepercaya. `base` = entri lama (mempertahankan createdAt). */
function cleanDrafts(raw: unknown): JournalEntry["drafts"] {
  if (!raw || typeof raw !== "object") return undefined;
  const out: NonNullable<JournalEntry["drafts"]> = {};
  for (const l of ["en", "ja"] as const) {
    const d = (raw as Record<string, unknown>)[l] as { title?: unknown; text?: unknown } | undefined;
    const title = String(d?.title ?? "").trim().slice(0, 200);
    const text = String(d?.text ?? "").slice(0, JOURNAL_BODY_MAX);
    if (title || text.trim()) out[l] = { title, text };
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanJournalEntry(raw: unknown, base?: JournalEntry): JournalEntry {
  const i = (raw ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();
  const date = typeof i.date === "string" && DATE_RE.test(i.date.trim()) ? i.date.trim() : (base?.date ?? new Date().toLocaleDateString("sv-SE"));
  const tags = Array.isArray(i.tags)
    ? [...new Set(i.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean))].slice(0, 20)
    : base?.tags;
  const mood = typeof i.mood === "string" ? i.mood.trim().slice(0, 40) : base?.mood;
  const entry: JournalEntry = {
    id: typeof i.id === "string" && /^[\w-]{1,64}$/.test(i.id) ? i.id : (base?.id ?? randomUUID()),
    date,
    title: String(i.title ?? "").trim().slice(0, 200),
    body: String(i.body ?? "").slice(0, JOURNAL_BODY_MAX),
    createdAt: base?.createdAt ?? (typeof i.createdAt === "string" && ISO_RE.test(i.createdAt) ? i.createdAt : now),
    updatedAt: now,
  };
  const done = "done" in i ? i.done === true : base?.done; // tak dikirim → pertahankan
  if (done) entry.done = true;
  if (mood) entry.mood = mood;
  if (tags && tags.length) entry.tags = tags;
  const drafts = "drafts" in i ? cleanDrafts(i.drafts) : base?.drafts; // tak dikirim → pertahankan yang lama
  if (drafts) entry.drafts = drafts;
  if (base?.deletedAt) entry.deletedAt = base.deletedAt;
  if (base?.published) entry.published = base.published; // hanya server yang mengisi (lihat setJournalPublished)
  return entry;
}

/** Simpan (buat atau ubah) SATU entri tanpa menyentuh entri lain. */
export function upsertJournalEntry(raw: unknown): JournalEntry {
  const all = getJournal();
  const id = (raw as { id?: unknown } | null)?.id;
  const base = typeof id === "string" ? all.find((e) => e.id === id) : undefined;
  const entry = cleanJournalEntry(raw, base);
  const next = base ? all.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...all];
  writeJournalFile(next);
  return entry;
}

/** Catat (atau hapus, `null`) status publish sebuah entri tanpa mengubah `updatedAt`. */
export function setJournalPublished(id: string, published: JournalEntry["published"] | null): void {
  const all = getJournal();
  const hit = all.find((e) => e.id === id);
  if (!hit) throw new Error("Entri tidak ditemukan.");
  const entry: JournalEntry = { ...hit };
  if (published) entry.published = published;
  else delete entry.published;
  writeJournalFile(all.map((e) => (e.id === id ? entry : e)));
}

/** Hapus lunak (deleted=true) atau pulihkan (false). */
export function setJournalDeleted(id: string, deleted: boolean): JournalEntry {
  const all = getJournal();
  const hit = all.find((e) => e.id === id);
  if (!hit) throw new Error("Entri tidak ditemukan.");
  const entry: JournalEntry = { ...hit };
  if (deleted) entry.deletedAt = new Date().toISOString();
  else delete entry.deletedAt;
  writeJournalFile(all.map((e) => (e.id === id ? entry : e)));
  return entry;
}

/** Impor dari JSON: id yang sudah ada dilewati (tidak menimpa). Tanggal dibuat/diubah asli dipertahankan. */
export function importJournal(raw: unknown): { added: number; skipped: number } {
  const list = Array.isArray(raw) ? raw : [];
  const all = getJournal();
  const ids = new Set(all.map((e) => e.id));
  const fresh: JournalEntry[] = [];
  let skipped = 0;
  for (const r of list) {
    const rid = (r as { id?: unknown } | null)?.id;
    if (typeof rid !== "string" || ids.has(rid)) {
      skipped++;
      continue;
    }
    const e = cleanJournalEntry(r);
    const src = r as Record<string, unknown>;
    if (typeof src.updatedAt === "string" && ISO_RE.test(src.updatedAt)) e.updatedAt = src.updatedAt;
    if (typeof src.deletedAt === "string" && ISO_RE.test(src.deletedAt)) e.deletedAt = src.deletedAt;
    ids.add(e.id);
    fresh.push(e);
  }
  if (fresh.length) writeJournalFile([...fresh, ...all]);
  return { added: fresh.length, skipped };
}

/** Simpan gambar (base64) ke private/journal-files/; mengembalikan nama berkas acak. */
export function saveJournalImage(mime: string, base64: string): string {
  assertAdmin();
  const ext = IMAGE_TYPES[mime];
  if (!ext) throw new Error("Format gambar tidak didukung (PNG, JPEG, WebP, GIF).");
  const buf = Buffer.from(base64, "base64");
  if (!buf.length || buf.length > IMAGE_MAX) throw new Error("Gambar kosong atau lebih dari 8 MB.");
  mkdirSync(JOURNAL_FILES_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  writeFileSync(path.join(JOURNAL_FILES_DIR, name), buf);
  return name;
}

/** Baca gambar jurnal; null bila nama tidak valid/tidak ada (nama divalidasi ketat: tanpa jalur). */
export function readJournalImage(name: string): { data: Buffer; mime: string } | null {
  assertAdmin();
  const m = name.match(/^[\w-]{1,64}\.(png|jpg|webp|gif)$/);
  if (!m) return null;
  const full = path.join(JOURNAL_FILES_DIR, name);
  if (!existsSync(full)) return null;
  const mime = Object.entries(IMAGE_TYPES).find(([, e]) => e === m[1])![0];
  return { data: readFileSync(full), mime };
}

// Progres baca Al-Qur'an (cadangan dari localStorage browser). updatedAt = penentu mana yang lebih baru saat sinkron.
export type QuranProgressFile = { read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> };

export function getQuranProgress(): QuranProgressFile {
  return readPrivate<QuranProgressFile>("quran-progress.json", { read: {}, khatam: 0, updatedAt: 0, daily: {} });
}

export function writeQuranProgress(data: QuranProgressFile) {
  writePrivate("quran-progress.json", data);
}

// Tambahan Al-Qur'an (posisi terakhir, bookmark, catatan, preferensi) — cadangan localStorage browser.
export function getQuranExtras(): unknown {
  return readPrivate<unknown>("quran-extras.json", { last: null, favorites: [], marks: [], notes: {}, prefs: {}, updatedAt: 0 });
}

export function writeQuranExtras(data: unknown) {
  writePrivate("quran-extras.json", data);
}

// Dasbor Inkubasi AYUBI Group (alat kerja privat: tugas, kanvas, KPI, catatan, risiko, dokumen). Ditulis ATOMIK.
export function getIncubatorWork(): unknown {
  return readPrivate<unknown>("incubator.json", { ventures: {}, updatedAt: 0 });
}

export function writeIncubatorWork(data: unknown) {
  assertAdmin();
  mkdirSync(PRIVATE_DIR, { recursive: true });
  const full = path.join(PRIVATE_DIR, "incubator.json");
  writeFileSync(full + ".tmp", JSON.stringify(data, null, 2) + "\n");
  renameSync(full + ".tmp", full);
}

// Habit Tracker (/habits, mode admin): sumber data utama = private/habit-tracker.json (di laptop, bukan di browser).
// Bila belum ada, dipakai bahan awal private/habit-import.json (riwayat dari Excel).
export function getHabits(): unknown {
  const own = readPrivate<unknown>("habit-tracker.json", null);
  return own ?? readPrivate<unknown>("habit-import.json", { prayer: {}, restraint: {} });
}

export function writeHabits(data: unknown) {
  writePrivate("habit-tracker.json", data);
}

// Halaman Gamma (/gamma, mode admin): private/gamma.json = draf nilai-nilai pemilik. Tidak pernah ke git/online.
export function getGamma(): unknown {
  return readPrivate<unknown>("gamma.json", { heading: { en: "" }, blocks: [] });
}

// Mind Palace (mode admin): catatan manual = private/mind-palace/<folder>/<judul>.md (gaya vault Obsidian; folder ini gitignored).
// Folder boleh bersarang. "Jalur" = jalur relatif tanpa ekstensi, mis. "Ide/Bisnis/Catatan A".
const VAULT_DIR = path.join(PRIVATE_DIR, "mind-palace");

/** Jalur penuh di dalam vault, atau null bila tidak valid (kosong, ".", "..", berkas tersembunyi, keluar dari vault). */
function vaultPath(rel: string, ext = ""): string | null {
  const parts = rel.split("/").filter(Boolean);
  if (!parts.length || parts.some((p) => p.startsWith("."))) return null;
  const full = path.resolve(VAULT_DIR, ...parts) + ext;
  return full.startsWith(VAULT_DIR + path.sep) ? full : null;
}

/** Semua catatan (.md) & semua folder (termasuk yang kosong) di vault. Folder/berkas berawalan titik (.obsidian) dilewati. */
export function listVault(): { notes: { path: string; body: string }[]; folders: string[] } {
  assertAdmin();
  const notes: { path: string; body: string }[] = [];
  const folders: string[] = [];
  const walk = (rel: string) => {
    for (const ent of readdirSync(rel ? path.join(VAULT_DIR, rel) : VAULT_DIR, { withFileTypes: true })) {
      if (ent.name.startsWith(".")) continue;
      const r = rel ? rel + "/" + ent.name : ent.name;
      if (ent.isDirectory()) {
        folders.push(r);
        walk(r);
      } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
        notes.push({ path: r.slice(0, -3), body: readFileSync(path.join(VAULT_DIR, r), "utf-8") });
      }
    }
  };
  if (existsSync(VAULT_DIR)) walk("");
  return { notes, folders };
}

export function writeVaultNote(rel: string, body: string, previousRel?: string) {
  assertAdmin();
  const full = vaultPath(rel, ".md");
  if (!full) throw new Error("Jalur catatan tidak valid.");
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, body);
  if (previousRel && previousRel !== rel) {
    const old = vaultPath(previousRel, ".md");
    if (old && existsSync(old)) unlinkSync(old);
  }
}

export function deleteVaultNote(rel: string) {
  assertAdmin();
  const full = vaultPath(rel, ".md");
  if (full && existsSync(full)) unlinkSync(full);
}

export function createVaultFolder(rel: string) {
  assertAdmin();
  const full = vaultPath(rel);
  if (!full) throw new Error("Jalur folder tidak valid.");
  mkdirSync(full, { recursive: true });
}

/** Hapus folder KOSONG (rmdir menolak bila masih ada isinya). */
export function deleteVaultFolder(rel: string) {
  assertAdmin();
  const full = vaultPath(rel);
  if (!full) throw new Error("Jalur folder tidak valid.");
  rmdirSync(full);
}

// Kabar kemajuan (widget Daily Chores): private/activity.json = { snapshot, events }. Disusun server/activity.ts. Tidak pernah ke git/online.
export type ActivityEvent = { ts: string; kind: "reading" | "learning" | "writing"; text: string };
export type ActivityStore = { snapshot: unknown | null; events: ActivityEvent[] };

export function getActivityStore(): ActivityStore {
  return readPrivate<ActivityStore>("activity.json", { snapshot: null, events: [] });
}

export function writeActivityStore(data: ActivityStore) {
  writePrivate("activity.json", data);
}
