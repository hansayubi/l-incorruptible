import { LANGS, type Lang, type Localized } from "@/lib/i18n";
import { AREAS, KINDS, PHASES, STATUSES, defaultLevelFor, defaultStatusFor, levelsFor } from "@/lib/timeline-levels";

// Impor CSV untuk catatan timeline (tombol "Import CSV" di /timeline, MODE ADMIN saja — di-lazy-load lewat AddAchievementButton).
// Satu baris = satu catatan. Kolom (urutan bebas, huruf besar/kecil & spasi diabaikan; alias Indonesia diterima):
//   date/tanggal (YYYY-MM-DD atau DD/MM/YYYY) · year/tahun (dipakai bila tanpa tanggal) · kind/jenis · level ·
//   title_en … title_shk · description_en … description_shk ("title"/"description" tanpa akhiran = EN, tetapi "judul"/"deskripsi"
//   tanpa akhiran = ID; "jp" = ja) · area|bidang · phase|fase ("1 · Fondasi" → 1) · status (Rencana/Berjalan/Selesai/Batal / berubah).
//   Kolom lain (mis. "Usia") diabaikan. Baris judul/keterangan DI ATAS header (seperti lembar Life Plan) dilewati: header = baris
//   pertama yang memuat kolom judul.
// Pemisah , ; atau Tab dideteksi otomatis (Excel berbahasa Indonesia menyimpan dengan ;).

export type CsvError = "date" | "year" | "kind" | "level" | "title" | "area" | "phase" | "status";
export type CsvRow = {
  line: number; // nomor baris di berkas (header = 1)
  year: number;
  date?: string;
  kind: string;
  level: string;
  title: Partial<Record<Lang, string>>;
  description: Partial<Record<Lang, string>>;
  area?: string;
  phase?: number;
  status: string;
  errors: { code: CsvError; value?: string }[];
};

/** Byte → teks: UTF-8 dulu; bila bukan UTF-8 sah (CSV lama dari Excel), pakai Windows-1252. BOM dibuang. */
export function decodeCsv(buf: ArrayBuffer): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    text = new TextDecoder("windows-1252").decode(buf);
  }
  return text.replace(/^\uFEFF/, "");
}

/** Pemisah = karakter yang paling sering muncul di baris header (di luar tanda kutip). */
function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) break;
    else if (!quoted && ch in counts) counts[ch]++;
  }
  const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? best : ",";
}

/** Parser CSV (RFC 4180): kutip ganda, "" di dalam kutip, baris baru di dalam sel, CRLF. Mengembalikan baris + nomor baris awalnya. */
function parseCells(text: string, sep: string): { cells: string[]; line: number }[] {
  const rows: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === "\n") line++;
        cell += ch;
      }
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      cells.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cells.push(cell);
      rows.push({ cells, line: start });
      cells = [];
      cell = "";
      line++;
      start = line;
    } else cell += ch;
  }
  if (cell || cells.length) {
    cells.push(cell);
    rows.push({ cells, line: start });
  }
  return rows.filter((r) => r.cells.some((c) => c.trim()));
}

const FIELD_ALIASES: Record<string, string> = {
  date: "date", tanggal: "date", tgl: "date",
  year: "year", tahun: "year",
  kind: "kind", type: "kind", jenis: "kind",
  level: "level", tingkat: "level",
  title: "title", name: "title", nama: "title", judul: "title",
  description: "description", desc: "description", deskripsi: "description", story: "description", cerita: "description",
  area: "area", bidang: "area",
  phase: "phase", fase: "phase",
  status: "status",
};
/** Kolom judul/deskripsi tanpa akhiran bahasa: nama Indonesia → teks ID, selain itu → EN. */
const ID_HEADERS = new Set(["nama", "judul", "deskripsi", "cerita"]);
const LANG_ALIASES: Record<string, Lang> = { en: "en", id: "id", fr: "fr", ja: "ja", jp: "ja", shk: "shk" };

/** "Title (EN)", "title_id", "Deskripsi-JP" → { field, lang }. Kolom tak dikenal → null (diabaikan). */
function headerKey(raw: string): { field: string; lang?: Lang } | null {
  const h = raw.trim().toLowerCase().replace(/[()[\]]/g, " ").trim().replace(/[\s.-]+/g, "_");
  const m = /^(.+?)_(en|id|fr|ja|jp|shk)$/.exec(h);
  const field = FIELD_ALIASES[m ? m[1] : h];
  if (!field) return null;
  if (field === "title" || field === "description") return { field, lang: m ? LANG_ALIASES[m[2]] : ID_HEADERS.has(h) ? "id" : "en" };
  return m ? null : { field };
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, " ");
const names = (v: Localized) => (typeof v === "string" ? [v] : Object.values(v)).map(norm);

const KIND_ALIASES: Record<string, string> = { plan: "planning", rencana: "planning", niscaya: "canon", pilihan: "volitional", choice: "volitional" };
/** Jenis: id ("canon") atau nama dalam bahasa apa pun ("Canon Event", "Peristiwa Niscaya"). Kosong = achievement. */
function matchKind(v: string): string | null {
  if (!v.trim()) return "achievement";
  const n = KIND_ALIASES[norm(v)] ?? norm(v);
  return KINDS.find((k) => k.id === n || names(k.name).includes(n))?.id ?? null;
}
function matchLevel(v: string, kind: string): string | null {
  if (!v.trim()) return defaultLevelFor(kind);
  const n = norm(v);
  return levelsFor(kind).find((l) => l.id === n || names(l.name).includes(n))?.id ?? null;
}

const matchArea = (v: string) => {
  const n = norm(v);
  return AREAS.find((a) => a.id === n || names(a.name).includes(n))?.id ?? null;
};
const matchStatus = (v: string) => {
  const n = norm(v).replace(/\s*\/\s*/g, " / ");
  return STATUSES.find((st) => st.id === n || names(st.name).map((x) => x.replace(/\s*\/\s*/g, " / ")).includes(n))?.id ?? null;
};
/** "1", "1 · Fondasi (24–26)", "Fondasi" → 1. */
const matchPhase = (v: string) => {
  const m = /^\s*(\d+)/.exec(v);
  const n = norm(v);
  return (m ? PHASES.find((p) => p.n === Number(m[1])) : PHASES.find((p) => names(p.name).includes(n)))?.n ?? null;
};

/** YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY → YYYY-MM-DD; tanggal mustahil (31/02) → null. */
function parseDate(v: string): string | null {
  const s = v.trim();
  let y: number, mo: number, d: number;
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Berkas → baris siap impor (dengan daftar galat per baris). Baris tanpa tanggal & tahun → `fallbackYear` (tahun terpilih). */
export function parseTimelineCsv(text: string, fallbackYear: number): CsvRow[] {
  const all = parseCells(text, detectDelimiter(text));
  const h = all.findIndex((r) => r.cells.some((c) => headerKey(c)?.field === "title"));
  if (h < 0) return [];
  const cols = all[h].cells.map(headerKey);
  return all.slice(h + 1).map(({ cells, line }) => {
    const row: CsvRow = { line, year: fallbackYear, kind: "achievement", level: "", title: {}, description: {}, status: "", errors: [] };
    const raw: Record<string, string> = {};
    cols.forEach((c, i) => {
      const v = (cells[i] ?? "").trim();
      if (!c || !v) return;
      if (c.lang) row[c.field as "title" | "description"][c.lang] = v;
      else raw[c.field] = v;
    });
    if (raw.date) {
      const d = parseDate(raw.date);
      if (d) {
        row.date = d;
        row.year = Number(d.slice(0, 4));
      } else row.errors.push({ code: "date", value: raw.date });
    } else if (raw.year) {
      const y = Number(raw.year);
      if (Number.isInteger(y) && y >= 1900 && y <= 2200) row.year = y;
      else row.errors.push({ code: "year", value: raw.year });
    }
    const kind = matchKind(raw.kind ?? "");
    if (kind) row.kind = kind;
    else row.errors.push({ code: "kind", value: raw.kind });
    const level = matchLevel(raw.level ?? "", row.kind);
    if (level) row.level = level;
    else row.errors.push({ code: "level", value: raw.level });
    if (raw.area) {
      const a = matchArea(raw.area);
      if (a) row.area = a;
      else row.errors.push({ code: "area", value: raw.area });
    }
    if (raw.phase) {
      const p = matchPhase(raw.phase);
      if (p != null) row.phase = p;
      else row.errors.push({ code: "phase", value: raw.phase });
    }
    const st = raw.status ? matchStatus(raw.status) : defaultStatusFor(row.kind);
    if (st) row.status = st;
    else row.errors.push({ code: "status", value: raw.status });
    if (!LANGS.some((l) => row.title[l])) row.errors.push({ code: "title" });
    return row;
  });
}

/** Templat kosong + satu contoh, dengan BOM supaya Excel membaca UTF-8. */
export function csvTemplate(): string {
  const header = ["date", "year", "kind", "level", "area", "phase", "status", ...LANGS.map((l) => `title_${l}`), ...LANGS.map((l) => `description_${l}`)];
  const example = ["2026-12-10", "", "achievement", "minor", "works", "1", "done", "Example title", "Contoh judul", "", "", "", "Optional story", "Cerita opsional", "", "", ""];
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return "\uFEFF" + [header, example].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
}
