import type { TafsirKey } from "@/lib/quran-extras";

// Tafsir per ayat dari Quran.com API (tanpa kunci), diambil di browser saat diminta; teks TIDAK disalin ke repo.
// Tafsir bahasa Indonesia tidak tersedia di sumber ini.

export type TafsirSource = { key: TafsirKey; id: number; name: string; author: string; lang: "en" | "ar" };
export const TAFSIRS: TafsirSource[] = [
  { key: "ibnkathir", id: 169, name: "Ibn Kathir (Abridged)", author: "Hafiz Ibn Kathir", lang: "en" },
  { key: "muyassar", id: 16, name: "Tafsir Muyassar", author: "King Fahad Quran Complex", lang: "ar" },
];

export type TafsirText = { paras: { h: boolean; t: string }[]; covers: string[] };

const cache = new Map<string, Promise<TafsirText>>();

/** HTML dari API → daftar paragraf polos (judul ditandai `h`); tidak ada HTML mentah yang dirender. */
function toParas(html: string): { h: boolean; t: string }[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out: { h: boolean; t: string }[] = [];
  doc.body.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote").forEach((el) => {
    if (el.tagName === "P" && el.closest("li,blockquote")) return;
    if (el.tagName === "BLOCKQUOTE" && el.querySelector("p")) return;
    const t = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (t) out.push({ h: /^H\d$/.test(el.tagName), t });
  });
  if (!out.length) {
    const t = (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
    if (t) out.push({ h: false, t });
  }
  return out;
}

export function fetchTafsir(src: TafsirSource, surah: number, ayah: number): Promise<TafsirText> {
  const k = `${src.id}:${surah}:${ayah}`;
  let p = cache.get(k);
  if (!p) {
    p = fetch(`https://api.quran.com/api/v4/tafsirs/${src.id}/by_ayah/${surah}:${ayah}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { tafsir?: { text?: string; verses?: Record<string, unknown> } }) => ({
        paras: toParas(d.tafsir?.text ?? ""),
        covers: Object.keys(d.tafsir?.verses ?? {}),
      }));
    p.catch(() => cache.delete(k)); // gagal → boleh coba lagi
    cache.set(k, p);
  }
  return p;
}
