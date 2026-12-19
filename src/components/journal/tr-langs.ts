import type { JournalEntry } from "@/lib/types";

export type TrLang = "id" | "en" | "ja";
export const TR_LANGS: { id: TrLang; short: string; name: string }[] = [
  { id: "id", short: "ID", name: "Indonesia" },
  { id: "en", short: "EN", name: "English" },
  { id: "ja", short: "JP", name: "日本語" },
];

/** Teks entri pada bahasa tertentu (judul + isi Markdown). */
export const langText = (e: JournalEntry, l: TrLang): { title: string; text: string } =>
  l === "id" ? { title: e.title, text: e.body } : { title: e.drafts?.[l]?.title ?? "", text: e.drafts?.[l]?.text ?? "" };


/** Perkiraan jumlah blok artikel dari Markdown (sama dengan aturan server/journal-blocks.ts: baris keras "  ⏎" memecah paragraf). */
export const blockCount = (md: string): number =>
  md
    .split(/\n\s*\n/)
    .filter((c) => c.trim())
    .reduce((n, c) => (/^\s{0,3}([-*+]|\d+[.)]|>|#{1,6}\s)/.test(c) ? n + 1 : n + 1 + (c.match(/(?: {2,}|\\)\n/g)?.length ?? 0)), 0);
