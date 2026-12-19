import type { JournalEntry } from "@/lib/types";

/** Tanggal hari ini (YYYY-MM-DD) menurut zona waktu perangkat. */
export const todayKey = () => new Date().toLocaleDateString("sv-SE");

/** Markdown → teks polos (untuk cuplikan, pencarian, hitung kata). */
export function plainText(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^(\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+))+/gm, "")
    .replace(/(\*\*|__|\*|_|`|~~)/g, "")
    .replace(/^\s*([-*_]\s*){3,}$/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const wordCount = (md: string): number => {
  const t = plainText(md);
  return t ? t.split(" ").length : 0;
};

/** Cuplikan satu baris. */
export const snippet = (md: string, max = 90): string => {
  const t = plainText(md);
  return t.length > max ? t.slice(0, max).trimEnd() + "…" : t;
};

const at = (date: string) => new Date(`${date}T12:00:00`); // tengah hari: aman dari pergeseran zona waktu
export const longDate = (date: string) =>
  at(date).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const shortDate = (date: string) => at(date).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
export const monthLabel = (date: string) => at(date).toLocaleDateString("id-ID", { month: "long", year: "numeric" });

/** Nama entri di daftar: judul, atau tanggal bila judul kosong. */
export const entryName = (e: Pick<JournalEntry, "title" | "date">) => e.title.trim() || longDate(e.date);

/** Kelompokkan entri (sudah terurut terbaru dulu) per bulan. */
export function groupByMonth(entries: JournalEntry[]): { label: string; items: JournalEntry[] }[] {
  const out: { label: string; items: JournalEntry[] }[] = [];
  for (const e of entries) {
    const label = monthLabel(e.date);
    const last = out[out.length - 1];
    if (last && last.label === label) last.items.push(e);
    else out.push({ label, items: [e] });
  }
  return out;
}

export type JournalStatus = "draft" | "done" | "published";
/** Status tampil sebuah tulisan: terbit > selesai > draf. */
export const statusOf = (e: Pick<JournalEntry, "published" | "done">): JournalStatus => (e.published ? "published" : e.done ? "done" : "draft");

/** Entri kosong (tanpa judul & isi) tidak disimpan. */
export const isBlank = (e: Pick<JournalEntry, "title" | "body">) => !e.title.trim() && !e.body.trim();

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ekspor semua entri (tanpa yang dihapus) sebagai SATU berkas Markdown, urut lama → baru. */
export function exportMarkdown(entries: JournalEntry[]) {
  const live = entries.filter((e) => !e.deletedAt).sort((a, b) => (a.date === b.date ? (a.createdAt ?? "").localeCompare(b.createdAt ?? "") : a.date.localeCompare(b.date)));
  const text = live
    .map((e) => {
      const meta = [e.date, e.mood, ...(e.tags ?? []).map((t) => `#${t.replace(/\s+/g, "-")}`)].filter(Boolean).join(" · ");
      return `# ${e.title.trim() || longDate(e.date)}\n\n*${meta}*\n\n${e.body.trim()}\n`;
    })
    .join("\n---\n\n");
  download(`jurnal-${todayKey()}.md`, text, "text/markdown;charset=utf-8");
}

/** Ekspor semua entri (termasuk yang dihapus lunak) sebagai JSON — format yang bisa diimpor kembali. */
export function exportJson(entries: JournalEntry[]) {
  download(`jurnal-${todayKey()}.json`, JSON.stringify(entries, null, 2) + "\n", "application/json;charset=utf-8");
}

