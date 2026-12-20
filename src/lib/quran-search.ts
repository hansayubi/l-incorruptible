import { asset } from "@/lib/asset";
import { getSurahs } from "@/lib/content";

// Pencarian ayat: indeks dibangun malas (fetch 114 berkas public/quran/<n>.json) hanya saat dibutuhkan, lalu disimpan di modul.

type Doc = { a: string[]; en: string[]; id: string[] };
export type Hit = { n: number; a: number; ar: string; en: string; id: string; field: "ar" | "en" | "id" };

const docs = new Map<number, Doc>();
const norm = new Map<number, { ar: string[]; en: string[]; id: string[] }>();
let loading: Promise<void> | null = null;

/** Buang harakat, tanda baca Arab & penyeragaman huruf supaya pencarian Arab longgar. */
export const normAr = (s: string) =>
  s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
export const normLatin = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function ensureIndex(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (loading) return loading;
  const total = getSurahs().length;
  let done = 0;
  const queue = getSurahs().map((s) => s.n);
  const worker = async () => {
    for (let n = queue.shift(); n !== undefined; n = queue.shift()) {
      const r = await fetch(asset(`/quran/${n}.json`));
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as Doc;
      docs.set(n, d);
      norm.set(n, { ar: d.a.map(normAr), en: d.en.map(normLatin), id: d.id.map(normLatin) });
      onProgress?.(++done, total);
    }
  };
  loading = Promise.all(Array.from({ length: 6 }, worker)).then(() => undefined);
  loading.catch(() => (loading = null)); // gagal → boleh coba lagi
  return loading;
}

export const indexReady = () => docs.size === getSurahs().length;

/** "2:255", "2 255", "2.255" → [surat, ayat] (divalidasi terhadap jumlah ayat). */
export function parseRef(q: string): { n: number; a: number } | null {
  const m = q.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (!m) return null;
  const s = getSurahs().find((x) => x.n === +m[1]);
  return s && +m[2] >= 1 && +m[2] <= s.ayahs ? { n: s.n, a: +m[2] } : null;
}

export function search(q: string, limit = 50): { hits: Hit[]; total: number } {
  const text = q.trim();
  if (text.length < 2 || !indexReady()) return { hits: [], total: 0 };
  const arabic = /[\u0600-\u06FF]/.test(text);
  const terms = (arabic ? normAr(text) : normLatin(text)).split(/\s+/).filter(Boolean);
  const hits: Hit[] = [];
  let total = 0;
  for (const s of getSurahs()) {
    const d = docs.get(s.n)!;
    const nm = norm.get(s.n)!;
    const fields: ("ar" | "en" | "id")[] = arabic ? ["ar"] : ["en", "id"];
    for (let i = 0; i < d.a.length; i++) {
      const f = fields.find((k) => terms.every((t) => nm[k][i].includes(t)));
      if (!f) continue;
      total++;
      if (hits.length < limit) hits.push({ n: s.n, a: i + 1, ar: d.a[i], en: d.en[i], id: d.id[i], field: f });
    }
  }
  return { hits, total };
}

/** Pecah teks jadi bagian polos / cocok untuk disorot (pencocokan tanpa aksen/huruf besar). */
export function highlight(text: string, q: string, field: "ar" | "en" | "id"): { t: string; hit: boolean }[] {
  if (field === "ar") return [{ t: text, hit: false }];
  const terms = normLatin(q.trim()).split(/\s+/).filter(Boolean);
  const low = normLatin(text);
  if (low.length !== text.length) return [{ t: text, hit: false }]; // panjang berubah → jangan menebak posisi
  const mark = new Array(text.length).fill(false);
  for (const t of terms) for (let i = low.indexOf(t); i >= 0; i = low.indexOf(t, i + 1)) for (let j = i; j < i + t.length; j++) mark[j] = true;
  const out: { t: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === mark[i]) last.t += text[i];
    else out.push({ t: text[i], hit: mark[i] });
  }
  return out;
}
