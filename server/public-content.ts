import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { LANGS, type Lang, type Localized } from "../src/lib/i18n.ts";
import type { Article, Hobby, TimelineYear } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Konten publik: ikut di-commit ke git dan tampil di website online.
// Dibaca oleh website lewat `import` JSON (src/lib/content.ts); di sini hanya ditulis.
const CONTENT_DIR = path.join(process.cwd(), "content");

export function writeTimeline(data: TimelineYear[]) {
  assertAdmin();
  writeFileSync(path.join(CONTENT_DIR, "timeline.json"), JSON.stringify(data, null, 2) + "\n");
}

// ---- Pencapaian timeline per entri (tombol di /timeline, mode admin) ----
type Entry = TimelineYear["entries"][number];
const TIMELINE_FILE = () => path.join(CONTENT_DIR, "timeline.json");

function readTimelineFile(): TimelineYear[] {
  try {
    return JSON.parse(readFileSync(TIMELINE_FILE(), "utf-8")) as TimelineYear[];
  } catch {
    return [];
  }
}

/** Entri bertanggal diurutkan menurut tanggal; yang tanpa tanggal di belakang (urutan aslinya dipertahankan). Tahun kosong dibuang. */
function writeTimelineFile(data: TimelineYear[]) {
  for (const y of data) {
    y.entries = y.entries
      .map((e, i) => ({ e, i }))
      .sort((p, q) => (p.e.date && q.e.date ? p.e.date.localeCompare(q.e.date) : p.e.date ? -1 : q.e.date ? 1 : 0) || p.i - q.i)
      .map((x) => x.e);
  }
  const out = data.filter((y) => y.entries.length > 0).sort((p, q) => p.year - q.year);
  // atomik (tmp → rename): autosimpan editor /timeline/write tidak boleh meninggalkan berkas setengah tertulis
  const tmp = TIMELINE_FILE() + ".tmp";
  writeFileSync(tmp, JSON.stringify(out, null, 2) + "\n");
  renameSync(tmp, TIMELINE_FILE());
}

function insert(data: TimelineYear[], year: number, entry: Entry) {
  const y = data.find((d) => d.year === year);
  if (y) y.entries.push(entry);
  else data.push({ year, entries: [entry] });
}

/** Tambah satu pencapaian ke tahun tertentu (tahun dibuat bila belum ada). */
export function addTimelineEntry(year: number, entry: Entry) {
  assertAdmin();
  const data = readTimelineFile();
  insert(data, year, entry);
  writeTimelineFile(data);
}

/** Impor massal (CSV): semua entri ditulis sekaligus. Entri yang sama persis (tahun + tanggal + judul) dengan yang sudah ada
 *  — atau dengan baris sebelumnya di impor yang sama — dilewati. Mengembalikan jumlah yang ditambahkan & dilewati. */
export function addTimelineEntries(items: { year: number; entry: Entry }[]) {
  assertAdmin();
  const data = readTimelineFile();
  const key = (year: number, e: Entry) => `${year}|${e.date ?? ""}|${JSON.stringify(e.title)}`;
  const seen = new Set(data.flatMap((y) => y.entries.map((e) => key(y.year, e))));
  let added = 0;
  for (const { year, entry } of items) {
    const k = key(year, entry);
    if (seen.has(k)) continue;
    seen.add(k);
    insert(data, year, entry);
    added++;
  }
  if (added) writeTimelineFile(data);
  return { added, skipped: items.length - added };
}

/** Ganti pencapaian ke-`index` di tahun `year`. Bila tanggal baru jatuh di tahun lain → entri PINDAH ke tahun itu. */
export function updateTimelineEntry(year: number, index: number, entry: Entry, newYear: number) {
  assertAdmin();
  const data = readTimelineFile();
  const y = data.find((d) => d.year === year);
  if (!y || !y.entries[index]) throw new Error("Pencapaian tidak ditemukan (mungkin sudah berubah). Muat ulang halaman.");
  const old = y.entries[index];
  y.entries.splice(index, 1);
  // id stabil & tautan jurnal ikut terbawa (mis. dari "Tandai terlaksana")
  insert(data, newYear, { ...entry, ...(old.id && !entry.id ? { id: old.id } : {}), ...(old.link && !entry.link ? { link: old.link } : {}) });
  writeTimelineFile(data);
}

export function deleteTimelineEntry(year: number, index: number) {
  assertAdmin();
  const data = readTimelineFile();
  const y = data.find((d) => d.year === year);
  if (!y || !y.entries[index]) throw new Error("Pencapaian tidak ditemukan (mungkin sudah berubah). Muat ulang halaman.");
  y.entries.splice(index, 1);
  writeTimelineFile(data);
}

// ---- Editor halaman penuh /timeline/write: entri dirujuk lewat ID stabil (indeks bergeser tiap penulisan karena diurutkan ulang) ----
const IMG_TL_DIR = () => path.join(process.cwd(), "public", "img", "timeline");
const TL_IMG_RE = /\/img\/timeline\/([\w-]+\.(?:png|jpg|webp|gif))/g;
const TL_IMG_NAME = /^[\w-]{1,60}\.(png|jpg|webp|gif)$/;
const TL_MIME: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

function imagesOf(e: Entry | undefined): Set<string> {
  const out = new Set<string>();
  if (!e) return out;
  const texts = typeof e.description === "string" ? [e.description] : Object.values(e.description ?? {});
  for (const t of texts) for (const m of String(t).matchAll(TL_IMG_RE)) out.add(m[1]);
  return out;
}

/** Hapus berkas gambar timeline yang tadinya dirujuk `before` tetapi tak lagi dirujuk entri mana pun. */
function pruneTimelineImages(data: TimelineYear[], before: Set<string>) {
  if (!before.size) return;
  const live = new Set<string>();
  for (const y of data) for (const e of y.entries) for (const n of imagesOf(e)) live.add(n);
  for (const n of before) {
    if (live.has(n) || !TL_IMG_NAME.test(n)) continue;
    const f = path.join(IMG_TL_DIR(), n);
    if (existsSync(f)) unlinkSync(f);
  }
}

function locate(data: TimelineYear[], id: string): { y: TimelineYear; i: number } | null {
  for (const y of data) {
    const i = y.entries.findIndex((e) => e.id === id);
    if (i >= 0) return { y, i };
  }
  return null;
}

/** Buka entri lama di editor: beri id bila belum ada (diff kecil — hanya entri yang dibuka). */
export function openTimelineEntry(year: number, index: number): { year: number; entry: Entry } {
  assertAdmin();
  const data = readTimelineFile();
  const y = data.find((d) => d.year === year);
  const e = y?.entries[index];
  if (!y || !e) throw new Error("Pencapaian tidak ditemukan (mungkin sudah berubah). Muat ulang halaman.");
  if (!e.id) {
    e.id = randomUUID();
    writeTimelineFile(data);
  }
  return { year, entry: e };
}

export function getTimelineEntryById(id: string): { year: number; entry: Entry } | null {
  assertAdmin();
  const hit = locate(readTimelineFile(), id);
  return hit ? { year: hit.y.year, entry: hit.y.entries[hit.i] } : null;
}

/** Simpan (upsert) entri berdasarkan id; tanggal di tahun lain → pindah tahun. `fallbackYear` dipakai bila tanpa tanggal. */
export function upsertTimelineEntryById(id: string, entry: Entry, fallbackYear: number) {
  assertAdmin();
  const data = readTimelineFile();
  const hit = locate(data, id);
  const before = imagesOf(hit?.y.entries[hit.i]);
  const year = entry.date ? Number(entry.date.slice(0, 4)) : (hit?.y.year ?? fallbackYear);
  const next = { ...entry, id };
  if (hit && hit.y.year === year) {
    hit.y.entries[hit.i] = next; // posisi lama dipertahankan sampai diurutkan ulang
  } else {
    if (hit) hit.y.entries.splice(hit.i, 1);
    insert(data, year, next);
  }
  writeTimelineFile(data);
  pruneTimelineImages(data, before);
  return year;
}

export function deleteTimelineEntryById(id: string) {
  assertAdmin();
  const data = readTimelineFile();
  const hit = locate(data, id);
  if (!hit) throw new Error("Pencapaian tidak ditemukan (mungkin sudah dihapus).");
  const before = imagesOf(hit.y.entries[hit.i]);
  hit.y.entries.splice(hit.i, 1);
  writeTimelineFile(data);
  pruneTimelineImages(data, before);
}

export type TimelineListItem = { id?: string; year: number; index: number; date?: string; kind?: string; title: Localized; story: boolean };

/** Daftar ringkas semua entri untuk laci daftar editor (entri lama tanpa id dibuka lewat openTimelineEntry). */
export function listTimelineEntries(): TimelineListItem[] {
  assertAdmin();
  return readTimelineFile().flatMap((y) =>
    y.entries.map((e, index) => ({
      id: e.id,
      year: y.year,
      index,
      date: e.date,
      kind: e.kind,
      title: e.title,
      story: Object.values(typeof e.description === "string" ? { en: e.description } : (e.description ?? {})).some((t) => String(t).trim()),
    })),
  );
}

/** Simpan gambar unggahan editor ke public/img/timeline/ (publik; dipangkas saat tak dirujuk lagi). Mengembalikan alamat /img/timeline/<nama>. */
export function saveTimelineImage(mime: string, base64: string): string {
  assertAdmin();
  const ext = TL_MIME[mime];
  if (!ext) throw new Error("Hanya gambar PNG, JPEG, WebP, atau GIF.");
  const buf = Buffer.from(base64, "base64");
  if (!buf.length || buf.length > 8 * 1024 * 1024) throw new Error("Ukuran gambar harus di bawah 8 MB.");
  mkdirSync(IMG_TL_DIR(), { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  writeFileSync(path.join(IMG_TL_DIR(), name), buf);
  return `/img/timeline/${name}`;
}

export type ReadingNotesFile = Record<string, { read: number[]; notes: Record<string, string> }>;

export function readReadingNotes(): ReadingNotesFile {
  try {
    return JSON.parse(readFileSync(path.join(CONTENT_DIR, "reading-notes.json"), "utf-8")) as ReadingNotesFile;
  } catch {
    return {};
  }
}

export function writeReadingNotes(data: ReadingNotesFile) {
  assertAdmin();
  writeFileSync(path.join(CONTENT_DIR, "reading-notes.json"), JSON.stringify(data, null, 2) + "\n");
}

// ---------- Tambah entri dari frontend (tombol "+" di halaman Reading & Writing, mode admin) ----------

export type NewEntryInput = {
  hobby: string; // slug hobi: "reading" | "writing"
  section: string; // judul bagian (en), mis. "The Socionics Reader"
  title: string;
  author: string;
  year?: number;
  source?: string; // URL sumber (wajib untuk tulisan orang lain)
  sourceLang: Lang;
  text: Partial<Record<Lang, string>>;
};

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");

export const excerpt = (s: string) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > 280 ? flat.slice(0, 277).replace(/\s+\S*$/, "") + "…" : flat;
};

const BACK_LABEL = { en: "Back", id: "Kembali", fr: "Retour", ja: "戻る", shk: "Back" } satisfies Record<Lang, string>;

/** Buat artikel di content/articles.json + baris di bagian (layout list) hobbies.json. Mengembalikan slug artikel. */
export function addEntry(input: NewEntryInput): string {
  assertAdmin();
  const hobbiesFile = path.join(CONTENT_DIR, "hobbies.json");
  const articlesFile = path.join(CONTENT_DIR, "articles.json");
  const hobbies = JSON.parse(readFileSync(hobbiesFile, "utf-8")) as Hobby[];
  const articles = JSON.parse(readFileSync(articlesFile, "utf-8")) as Article[];

  const hobby = hobbies.find((h) => h.slug === input.hobby);
  if (!hobby || !["reading", "writing"].includes(hobby.slug)) throw new Error("Halaman tidak dikenal.");
  const heading = (h: Localized) => (typeof h === "string" ? h : h.en ?? "");
  const section = hobby.sections.find((s) => heading(s.heading) === input.section);
  if (!section || section.layout !== "list") throw new Error("Bagian tidak ditemukan (harus bertipe daftar).");

  const own = hobby.slug === "writing";
  if (!own && !/^https?:\/\//i.test(input.source ?? "")) throw new Error("Tulisan orang lain wajib punya URL sumber (http/https).");

  // paragraf per bahasa (dipisah baris kosong)
  const paras: Partial<Record<Lang, string[]>> = {};
  for (const l of LANGS) {
    const t = input.text[l]?.trim();
    if (t) paras[l] = t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  }
  const have = LANGS.filter((l) => paras[l]);
  if (have.length === 0) throw new Error("Isi teks minimal satu bahasa.");
  const sourceLang = paras[input.sourceLang] ? input.sourceLang : have[0];
  const count = Math.max(...have.map((l) => paras[l]!.length));
  const blocks = Array.from({ length: count }, (_, i) => {
    const p: Partial<Record<Lang, string>> = {};
    for (const l of have) if (paras[l]![i]) p[l] = paras[l]![i];
    return { p };
  });

  let slug = slugify(input.title) || "entri";
  const base = slug;
  for (let n = 2; articles.some((a) => a.slug === slug); n++) slug = `${base}-${n}`;

  const article: Article = {
    slug,
    kind: own ? "own" : "reprint",
    sourceLang,
    kicker: section.heading,
    back: { to: `/hobbies/${hobby.slug}`, label: BACK_LABEL },
    title: input.title,
    author: input.author,
    ...(input.year ? { year: input.year } : {}),
    ...(!own && input.source ? { source: { name: new URL(input.source).hostname.replace(/^www\./, ""), href: input.source } } : {}),
    sections: [{ blocks }],
  };
  articles.push(article);

  const body: Partial<Record<Lang, string>> = {};
  for (const l of have) body[l] = excerpt(paras[l]!.join(" "));
  section.entries.push({
    title: input.title,
    note: [input.author, input.year].filter(Boolean).join(" · "),
    to: `/articles/${slug}`,
    read: `/articles/${slug}`,
    ...(!own && input.source
      ? { credit: { author: input.author, source: article.source!.name, href: input.source, summary: true } }
      : {}),
    body,
  });

  writeFileSync(articlesFile, JSON.stringify(articles, null, 2) + "\n");
  writeFileSync(hobbiesFile, JSON.stringify(hobbies, null, 2) + "\n");
  return slug;
}
