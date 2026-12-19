// Markdown jurnal → blok artikel (content/articles.json). Fungsi murni, tanpa akses berkas — diuji lewat skrip Node.
// Yang dikenali (hasil TipTap): paragraf, `##`/`###` (subjudul), `>` (kutipan), daftar `-` / `1.`, `---` (pemisah), gambar `![alt](src)`.
// Format inline (tebal, miring, tautan, kode) DIBUANG jadi teks polos — blok artikel memang hanya memuat teks polos.
import type { ArticleBlock } from "../src/lib/types.ts";
import type { Lang, Localized } from "../src/lib/i18n.ts";

export type ParsedBlock =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "quote"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "hr" }
  | { t: "image"; src: string; alt: string };

/** Buang penanda inline Markdown; hasilnya teks polos satu baris. */
export function stripInline(s: string): string {
  // karakter yang di-escape (\*, \_ …) disimpan dulu sebagai karakter privat, dipulihkan setelah penanda dibuang
  const PRIV = 0xe000;
  return s
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, (_m, c: string) => String.fromCharCode(PRIV + c.charCodeAt(0)))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(\*{1,3}|~~|`)/g, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[\ue000-\ue0ff]/g, (c) => String.fromCharCode(c.charCodeAt(0) - PRIV))
    .trim();
}

const IMG = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

export function parseMarkdown(md: string): ParsedBlock[] {
  const out: ParsedBlock[] = [];
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  const flushPara = (buf: string[]) => {
    if (!buf.length) return;
    const text = (s: string) => {
      const t = stripInline(s);
      if (t) out.push({ t: "p", text: t });
    };
    // PEMECAH BARIS KERAS (dua spasi / "\" di akhir baris = Shift+Enter di editor) → tiap bagian jadi paragraf sendiri,
    // seperti saat terjemahan ditulis sebagai paragraf terpisah (supaya blok sejajar menurut indeks).
    for (const raw of buf.join("\n").split(/(?: {2,}|\\)\n/)) {
      // gambar di dalam paragraf → blok gambar sendiri; sisa teks tetap paragraf
      let last = 0;
      for (const m of raw.matchAll(IMG)) {
        text(raw.slice(last, m.index));
        out.push({ t: "image", src: m[2], alt: stripInline(m[1]) });
        last = (m.index ?? 0) + m[0].length;
      }
      text(raw.slice(last));
    }
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line) && !/^\s{0,3}[-*]\s+\S/.test(line)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
    if (h) {
      const t = stripInline(h[2]);
      if (t) out.push({ t: "h", text: t });
      i++;
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) buf.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      // isi kutipan bisa memuat judul/paragraf: ambil teksnya saja, dipisah baris kosong → satu kutipan per paragraf
      for (const part of buf.join("\n").split(/\n\s*\n/)) {
        const t = stripInline(part.replace(/^#{1,6}\s+/gm, ""));
        if (t) out.push({ t: "quote", text: t });
      }
      continue;
    }
    const li = line.match(/^\s{0,3}([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      const ordered = /\d/.test(li[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s{0,3}([-*+]|\d+[.)])\s+(.*)$/);
        if (m && /\d/.test(m[1]) === ordered) {
          items.push(m[2]);
          i++;
        } else if (/^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1] += " " + lines[i++].trim(); // lanjutan baris butir
        } else break;
      }
      const clean = items.map(stripInline).filter(Boolean);
      if (clean.length) out.push({ t: ordered ? "ol" : "ul", items: clean });
      continue;
    }
    const buf: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s{0,3}(#{1,6}\s|>)/.test(lines[i]) &&
      !/^\s{0,3}([-*+]|\d+[.)])\s+/.test(lines[i]) &&
      !(/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(lines[i]))
    )
      buf.push(lines[i++]);
    if (!buf.length) i++; // jaga-jaga: tidak pernah macet
    flushPara(buf);
  }
  return out;
}

const hasText = (v: string | undefined): v is string => !!v && !!v.trim();

/**
 * Gabungkan blok per bahasa menjadi `ArticleBlock[]`. Struktur & jenis blok mengikuti bahasa sumber (`id`);
 * bahasa lain disejajarkan menurut indeks (jenis harus sama — paragraf/subjudul/kutipan dianggap sejenis — kalau tidak dipakai teks sumber saja).
 * `mapImage` mengubah src privat → src publik (atau null = gambar dibuang).
 */
export function mergeBlocks(
  byLang: Partial<Record<Lang, ParsedBlock[]>>,
  source: Lang,
  mapImage: (src: string) => string | null,
): { blocks: ArticleBlock[]; counts: Partial<Record<Lang, number>> } {
  const base = byLang[source] ?? [];
  const counts: Partial<Record<Lang, number>> = {};
  for (const l of Object.keys(byLang) as Lang[]) counts[l] = byLang[l]?.length ?? 0;
  const langs = (Object.keys(byLang) as Lang[]).filter((l) => (byLang[l]?.length ?? 0) > 0);

  let cursorIndex = 0;
  const loc = (pick: (b: ParsedBlock | undefined) => string | undefined): Localized => {
    const o: Partial<Record<Lang, string>> = {};
    for (const l of langs) {
      // jenis blok harus sama dengan sumber supaya teksnya cocok
      const v = pick(byLang[l]![cursorIndex]);
      if (hasText(v)) o[l] = v;
    }
    return o;
  };
  const blocks: ArticleBlock[] = [];
  base.forEach((b, idx) => {
    cursorIndex = idx;
    // paragraf, subjudul & kutipan saling menerima teksnya (terjemahan sering tak menandai subjudul/kutipan yang sama); daftar & gambar harus sejenis
    const TEXTY = new Set(["p", "h", "quote"]);
    const sameKind = (x: ParsedBlock | undefined) => (x && (x.t === b.t || (TEXTY.has(x.t) && TEXTY.has(b.t))) ? x : undefined);
    if (b.t === "p") blocks.push({ p: loc((x) => (sameKind(x) as { text?: string } | undefined)?.text) });
    else if (b.t === "h") blocks.push({ h: loc((x) => (sameKind(x) as { text?: string } | undefined)?.text) });
    else if (b.t === "quote") blocks.push({ quote: loc((x) => (sameKind(x) as { text?: string } | undefined)?.text) });
    else if (b.t === "hr") blocks.push({ hr: true });
    else if (b.t === "image") {
      const src = mapImage(b.src);
      if (src) blocks.push({ image: { src, ...(b.alt ? { alt: loc((x) => (sameKind(x) as { alt?: string } | undefined)?.alt) } : {}) } });
    } else {
      const items = b.items.map((_, n) =>
        loc((x) => (sameKind(x) as { items?: string[] } | undefined)?.items?.[n]),
      );
      blocks.push({ list: items, ...(b.t === "ol" ? { ordered: true } : {}) });
    }
  });
  return { blocks, counts };
}

/** Teks polos (untuk ringkasan) dari blok hasil parse. */
export function plainOf(blocks: ParsedBlock[]): string {
  return blocks
    .map((b) => (b.t === "p" || b.t === "h" || b.t === "quote" ? b.text : b.t === "ul" || b.t === "ol" ? b.items.join(" ") : ""))
    .filter(Boolean)
    .join(" ");
}

/** Nama berkas gambar jurnal dari src markdown (`/api/admin/journal/image/<nama>`), atau null bila bukan gambar jurnal. */
export function journalImageName(src: string): string | null {
  const m = src.match(/\/api\/admin\/journal\/image\/([\w-]{1,64}\.(?:png|jpg|webp|gif))$/);
  return m ? m[1] : null;
}
