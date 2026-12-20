import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { Lang, Localized } from "../src/lib/i18n.ts";
import type { Article, ArticleBlock, Hobby, HobbyEntry, HobbySection, JournalEntry } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";
import { journalImageName, mergeBlocks, parseMarkdown, plainOf, type ParsedBlock } from "./journal-blocks.ts";
import { getJournal, readJournalImage, setJournalPublished } from "./private-data.ts";
import { deleteTimelineEntryById, excerpt, getTimelineEntryById, slugify, upsertTimelineEntryById } from "./public-content.ts";
import { cleanKind, levelOf } from "../src/lib/timeline-levels.ts";

// Publish entri jurnal PRIBADI → halaman publik Journaling (/hobbies/journal): satu SERI = satu bagian (section) di
// content/hobbies.json; tiap entri terbit = artikel `kind:"own"` di content/articles.json + satu baris di seri itu.
// Hanya judul, isi, tanggal tulisan, dan gambar yang terpakai yang keluar. Mood, tag, dan tanggal dibuat TIDAK pernah ikut.
// Berkas konten ditulis langsung; baru online setelah tombol Publish di masthead (git commit + push).

const CONTENT_DIR = path.join(process.cwd(), "content");
const IMG_DIR = path.join(process.cwd(), "public", "img", "journal");
const HOBBIES = () => path.join(CONTENT_DIR, "hobbies.json");
const ARTICLES = () => path.join(CONTENT_DIR, "articles.json");
const JOURNAL_SLUG = "journal";

/** Teks per bahasa yang dipublish: Indonesia (sumber), Inggris, Jepang. */
export type Loc3 = { id?: string; en?: string; ja?: string };
const PUBLISH_LANGS = ["id", "en", "ja"] as const satisfies readonly Lang[];

export type PublishInput = {
  id: string; // id entri jurnal privat
  series?: string; // heading EN seri yang sudah ada
  newSeries?: { en: string; id?: string; ja?: string; summary?: Loc3 };
  title: Loc3;
  text: Loc3; // Markdown; `id` boleh kosong → dipakai isi tersimpan di server
  home: boolean; // tampil juga di "Publikasi Terbaru" halaman depan
  /** Catat juga di Timeline (canon | volitional | achievement + level menurut jenisnya); null/tanpa = tidak. */
  timeline?: { kind: string; level?: string } | null;
  /** "private" = hanya untuk pemilik: disimpan di private/ (tidak ikut commit/Publish), tampil di mode dev saja. Bawaan: publik. */
  visibility?: "public" | "private";
};

// ---- Tulisan PRIVAT (visibility "private"): artikel + baris seri disimpan di private/published-private.json ----
export type PrivateRecord = { slug: string; series: string; heading: Localized; article: Article; row: HobbyEntry };
const PRIV_FILE = () => path.join(process.cwd(), "private", "published-private.json");
function readPriv(): PrivateRecord[] {
  try {
    return JSON.parse(readFileSync(PRIV_FILE(), "utf-8")) as PrivateRecord[];
  } catch {
    return [];
  }
}
function writePriv(recs: PrivateRecord[]) {
  mkdirSync(path.dirname(PRIV_FILE()), { recursive: true });
  const tmp = PRIV_FILE() + ".tmp";
  writeFileSync(tmp, JSON.stringify(recs, null, 2) + "\n");
  renameSync(tmp, PRIV_FILE());
}
const dropPriv = (slug: string) => writePriv(readPriv().filter((r) => r.slug !== slug));

/** Tulisan privat untuk klien dev (src/lib/private-content.ts). */
export function listPrivatePublished(): PrivateRecord[] {
  assertAdmin();
  return readPriv();
}

const TRANSLATED_NOTE: Localized = {
  id: "Ditulis penulis dalam bahasa Indonesia; versi bahasa lain adalah terjemahan penulis sendiri. Bila ada perbedaan, teks bahasa Indonesia yang berlaku.",
  en: "Written by the author in Indonesian; other versions are the author’s own translations. Where they differ, the Indonesian text prevails.",
  fr: "Écrit par l’auteur en indonésien ; les autres versions sont des traductions de l’auteur. En cas de divergence, le texte indonésien fait foi.",
  ja: "著者がインドネシア語で書いた。ほかの言語版は著者自身による翻訳であり、相違がある場合はインドネシア語版を正とする。",
  shk: "Writ by the author in Indonesian; the other renderings are the author’s own. Where they differ, the Indonesian text shall prevail.",
};
const BACK_LABEL: Localized = {
  id: "Kembali ke Journaling",
  en: "Back to Journaling",
  fr: "Retour au journal",
  ja: "日記に戻る",
  shk: "Back unto the journal",
};

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf-8")) as T;
const writeJson = (file: string, data: unknown) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const headingEn = (h: Localized) => (typeof h === "string" ? h : (h.en ?? ""));
const headingLabel = (h: Localized) => (typeof h === "string" ? h : (h.id ?? h.en ?? ""));
const loc = (o: Loc3): Localized => {
  const out: Partial<Record<Lang, string>> = {};
  for (const l of PUBLISH_LANGS) if (o[l]?.trim()) out[l] = o[l]!.trim();
  return out;
};

function journalHobby(hobbies: Hobby[]): Hobby {
  const h = hobbies.find((x) => x.slug === JOURNAL_SLUG);
  if (!h) throw new Error("Halaman Journaling tidak ditemukan di hobbies.json.");
  return h;
}

/** Seri yang tersedia (bagian halaman Journaling) untuk dropdown di dialog publish. */
export function listJournalSeries(): { heading: string; label: string }[] {
  assertAdmin();
  return journalHobby(readJson<Hobby[]>(HOBBIES())).sections.map((s) => ({ heading: headingEn(s.heading), label: headingLabel(s.heading) }));
}

const dateLoc = (date: string): Record<"id" | "en" | "ja", string> => {
  const d = new Date(`${date}T12:00:00`);
  const fmt = (tag: string) => d.toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric" });
  return { id: fmt("id-ID"), en: fmt("en-GB"), ja: fmt("ja-JP") };
};

/** Hapus berkas gambar publik milik `slug` kecuali yang ada di `keep`. */
function pruneImages(slug: string, keep: Set<string>) {
  if (!existsSync(IMG_DIR)) return;
  const re = new RegExp(`^${slug.replace(/[^a-z0-9-]/g, "")}-\\d+\\.(png|jpg|webp|gif)$`);
  for (const f of readdirSync(IMG_DIR)) if (re.test(f) && !keep.has(f)) unlinkSync(path.join(IMG_DIR, f));
}

/** Cabut artikel + baris seri milik `slug` dari struktur di memori (gambar dihapus terpisah). */
function detach(articles: Article[], hobbies: Hobby[], slug: string): Article[] {
  const to = `/articles/${slug}`;
  for (const s of journalHobby(hobbies).sections) s.entries = s.entries.filter((e) => e.to !== to);
  return articles.filter((a) => a.slug !== slug);
}

function uniqueSlug(base: string, articles: Article[]): string {
  const taken = (x: string) => articles.some((a) => a.slug === x) || readPriv().some((r) => r.slug === x);
  let slug = base || "jurnal";
  for (let n = 2; taken(slug); n++) slug = `${base || "jurnal"}-${n}`;
  return slug;
}

function profileName(): string {
  try {
    return readJson<{ name?: string }>(path.join(CONTENT_DIR, "profile.json")).name ?? "";
  } catch {
    return "";
  }
}

type Built = { article: Article; section: HobbySection; row: HobbySection["entries"][number]; images: Set<string>; counts: Partial<Record<Lang, number>> };

/** Susun artikel + baris seri (dan salin gambar yang dipakai ke public/img/journal/). Tidak menulis JSON. */
function build(entry: JournalEntry, input: PublishInput, slug: string, hobbies: Hobby[], priv = false): Built {
  const hobby = journalHobby(hobbies);
  let section: HobbySection | undefined;
  if (input.newSeries) {
    const en = input.newSeries.en?.trim();
    if (!en) throw new Error("Nama seri baru (EN) wajib diisi.");
    if (hobby.sections.some((s) => headingEn(s.heading).toLowerCase() === en.toLowerCase())) throw new Error("Seri dengan nama itu sudah ada.");
    const summary = loc(input.newSeries.summary ?? {});
    section = {
      heading: loc({ en, id: input.newSeries.id, ja: input.newSeries.ja }),
      ...(Object.keys(summary).length ? { summary } : {}),
      layout: "list",
      feed: true,
      expandable: true,
      placeholders: 0,
      entries: [],
    };
    hobby.sections.push(section);
  } else {
    section = hobby.sections.find((s) => headingEn(s.heading) === input.series);
    if (!section || section.layout !== "list") throw new Error("Seri tidak ditemukan.");
    section.expandable = true;
    section.placeholders = 0;
  }

  const body = entry.body;
  if (!body.trim()) throw new Error("Entri masih kosong.");
  const parsed: Partial<Record<Lang, ParsedBlock[]>> = { id: parseMarkdown(body) };
  for (const l of ["en", "ja"] as const) if (input.text[l]?.trim()) parsed[l] = parseMarkdown(input.text[l]!);

  if (!priv) mkdirSync(IMG_DIR, { recursive: true });
  const images = new Set<string>();
  const copied = new Map<string, string>();
  const mapImage = (src: string): string | null => {
    const name = journalImageName(src);
    if (!name) return null; // hanya gambar jurnal sendiri yang ikut terbit
    if (priv) return src; // privat: gambar tetap di private/journal-files, disajikan lewat API dev
    if (copied.has(name)) return copied.get(name)!;
    const img = readJournalImage(name);
    if (!img) return null;
    const file = `${slug}-${copied.size + 1}.${name.split(".").pop()}`;
    writeFileSync(path.join(IMG_DIR, file), img.data);
    images.add(file);
    const pub = `/img/journal/${file}`;
    copied.set(name, pub);
    return pub;
  };
  const { blocks, counts } = mergeBlocks(parsed, "id", mapImage);
  if (!blocks.length) throw new Error("Tidak ada isi yang bisa dipublish.");

  const dateStr = entry.date;
  const title = loc({ ...input.title, id: input.title.id?.trim() || entry.title.trim() || dateLoc(dateStr).id });
  const sum: Partial<Record<Lang, string>> = {};
  for (const l of Object.keys(parsed) as Lang[]) {
    const t = plainOf(parsed[l] ?? []);
    if (t) sum[l] = excerpt(t);
  }
  const article: Article = {
    slug,
    kind: "own",
    sourceLang: "id",
    translatedNote: TRANSLATED_NOTE,
    kicker: section.heading,
    back: { to: "/hobbies/journal", label: BACK_LABEL },
    title,
    author: profileName(),
    date: dateStr,
    summary: sum,
    ...(input.home && !priv ? { category: "journal" as const } : {}),
    sections: [{ blocks: blocks as ArticleBlock[] }],
  };
  const row: HobbyEntry = { title, note: dateLoc(dateStr), to: `/articles/${slug}`, read: `/articles/${slug}`, body: sum, ...(priv ? { private: true } : {}) };
  return { article, section, row, images, counts };
}

function commit(articles: Article[], hobbies: Hobby[]) {
  writeJson(ARTICLES(), articles);
  writeJson(HOBBIES(), hobbies);
}

function getEntry(id: string): JournalEntry {
  const e = getJournal().find((x) => x.id === id);
  if (!e) throw new Error("Entri jurnal tidak ditemukan.");
  if (e.deletedAt) throw new Error("Entri ini sudah dihapus.");
  return e;
}

/** Terjemahan yang diketik di dialog, disimpan di entri privat untuk diisi ulang saat Perbarui. */
function translations(input: PublishInput): NonNullable<JournalEntry["published"]>["tr"] {
  const tr: NonNullable<NonNullable<JournalEntry["published"]>["tr"]> = {};
  for (const l of ["en", "ja"] as const) {
    const title = input.title[l]?.trim() ?? "";
    const text = input.text[l]?.trim() ?? "";
    if (title || text) tr[l] = { title, text };
  }
  return Object.keys(tr).length ? tr : undefined;
}

type PublishResult = { slug: string; series: string; counts: Partial<Record<Lang, number>>; timeline?: boolean; private?: boolean };

/** Samakan catatan Timeline dengan pilihan di dialog. Baru → dibuat (judul + kutipan artikel, tautan ke artikel). Sudah ada → hanya
 *  jenis, level, tanggal, tautan yang disegarkan (judul/cerita yang mungkin sudah disunting di editor Timeline tidak ditimpa).
 *  Tanpa pilihan → catatan lama dicabut. Mengembalikan data yang disimpan di entri jurnal. */
function syncTimeline(entry: JournalEntry, input: PublishInput, article: Article): NonNullable<JournalEntry["published"]>["timeline"] {
  const old = entry.published?.timeline;
  if (!input.timeline) {
    if (old) {
      try {
        deleteTimelineEntryById(old.id);
      } catch {
        /* sudah dihapus dari Timeline → tak ada yang dicabut */
      }
    }
    return undefined;
  }
  const kind = input.timeline.kind === "canon" || input.timeline.kind === "achievement" ? input.timeline.kind : "volitional"; // planning tak masuk akal untuk tulisan yang sudah terjadi
  const level = levelOf(input.timeline.level, cleanKind(kind)).id;
  const id = old?.id ?? randomUUID();
  const year = Number(entry.date.slice(0, 4));
  const link = `/articles/${article.slug}`;
  const existing = old ? getTimelineEntryById(id)?.entry : undefined;
  upsertTimelineEntryById(
    id,
    existing
      ? { ...existing, kind, level, date: entry.date, link }
      : { title: article.title, description: article.summary ?? {}, date: entry.date, kind, level, link },
    year,
  );
  return { id, kind, level };
}

export function publishJournalEntry(input: PublishInput): PublishResult {
  assertAdmin();
  const entry = getEntry(input.id);
  if (entry.published) throw new Error("Entri ini sudah dipublish. Pakai Perbarui versi publik.");
  const hobbies = readJson<Hobby[]>(HOBBIES());
  const articles = readJson<Article[]>(ARTICLES());
  const slug = uniqueSlug(slugify(input.title.id || entry.title) || `jurnal-${entry.date}`, articles);
  return store(entry, input, slug, hobbies, articles);
}

/** Tulis hasil build ke tujuan yang dipilih (publik: content/ + Timeline; privat: private/) lalu catat di entri jurnal. */
function store(entry: JournalEntry, input: PublishInput, slug: string, hobbies: Hobby[], articles: Article[]): PublishResult {
  const priv = input.visibility === "private";
  const b = build(entry, input, slug, hobbies, priv);
  const series = headingEn(b.section.heading);
  if (priv) {
    writePriv([...readPriv().filter((r) => r.slug !== slug), { slug, series, heading: b.section.heading, article: b.article, row: b.row }]);
    setJournalPublished(entry.id, { series, slug, at: new Date().toISOString(), home: false, private: true, tr: translations(input) });
    return { slug, series, counts: b.counts, private: true };
  }
  b.section.entries.push(b.row);
  commit([...articles, b.article], hobbies);
  pruneImages(slug, b.images); // pembaruan: gambar lama yang tak lagi dipakai dipangkas
  const timeline = syncTimeline(entry, input, b.article);
  setJournalPublished(entry.id, { series, slug, at: new Date().toISOString(), home: input.home, tr: translations(input), ...(timeline ? { timeline } : {}) });
  return { slug, series, counts: b.counts, timeline: !!timeline };
}

export function updateJournalPublication(input: PublishInput): PublishResult {
  assertAdmin();
  const entry = getEntry(input.id);
  const pub = entry.published;
  if (!pub) throw new Error("Entri ini belum dipublish.");
  const hobbies = readJson<Hobby[]>(HOBBIES());
  let articles = readJson<Article[]>(ARTICLES());
  if (pub.private) {
    dropPriv(pub.slug);
  } else {
    articles = detach(articles, hobbies, pub.slug);
    if (input.visibility === "private") {
      // publik → privat: tarik dari konten publik (artikel, baris seri, gambar, catatan Timeline) lalu simpan di private/
      commit(articles, hobbies);
      pruneImages(pub.slug, new Set());
      syncTimeline(entry, { ...input, timeline: null }, { slug: pub.slug } as Article);
    }
  }
  return store(entry, input, pub.slug, hobbies, articles); // slug sama → tautan lama tetap hidup
}

export function unpublishJournalEntry(id: string): void {
  assertAdmin();
  const entry = getJournal().find((x) => x.id === id);
  if (!entry?.published) throw new Error("Entri ini belum dipublish.");
  if (entry.published.private) {
    dropPriv(entry.published.slug);
    setJournalPublished(id, null);
    return;
  }
  const hobbies = readJson<Hobby[]>(HOBBIES());
  const articles = detach(readJson<Article[]>(ARTICLES()), hobbies, entry.published.slug);
  commit(articles, hobbies);
  pruneImages(entry.published.slug, new Set());
  if (entry.published.timeline) {
    try {
      deleteTimelineEntryById(entry.published.timeline.id); // tautannya ke artikel yang ditarik → ikut dicabut
    } catch {
      /* sudah tak ada */
    }
  }
  setJournalPublished(id, null);
}
