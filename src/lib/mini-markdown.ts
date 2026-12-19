// Parser Markdown MINI (murni, tanpa DOM/React) untuk "cerita di balik catatan" Timeline (EntryScroll → RichText).
// Hanya yang dihasilkan editor TipTap di /timeline/write: paragraf, judul kecil (##/###), kutipan, daftar, pemisah, gambar;
// inline: **tebal**, *miring*, [tautan](url). Teks polos lama (paragraf dipisah baris kosong) menghasilkan paragraf yang sama seperti sebelumnya.
// Aman: tidak ada HTML mentah; tautan hanya http(s)/mailto; gambar hanya alamat situs sendiri (/img/…).

export type Inline =
  | { t: "text"; v: string }
  | { t: "b"; c: Inline[] }
  | { t: "i"; c: Inline[] }
  | { t: "a"; href: string; c: Inline[] };

export type MdBlock =
  | { t: "p"; c: Inline[] }
  | { t: "h"; level: 2 | 3; c: Inline[] }
  | { t: "quote"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "hr" }
  | { t: "image"; src: string; alt: string };

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;
const SAFE_IMG = /^\/img\/[\w./-]+$/;

const ESC = /\\([\\`*_{}[\]()#+\-.!>~|])/g;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ t: "text", v: buf.replace(ESC, "$1") });
    buf = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < src.length) {
      buf += src.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === "[") {
      const m = /^\[((?:\\.|[^\]\\])+)\]\(([^)\s]+)\)/.exec(src.slice(i));
      if (m) {
        flush();
        const href = m[2];
        const c = parseInline(m[1]);
        if (SAFE_HREF.test(href)) out.push({ t: "a", href, c });
        else out.push(...c); // tautan tak aman → teksnya saja
        i += m[0].length;
        continue;
      }
    }
    if (ch === "*" || ch === "_") {
      const dbl = src[i + 1] === ch;
      const mark = dbl ? ch + ch : ch;
      const rest = src.slice(i + mark.length);
      // pembuka harus diikuti bukan-spasi; penutup didahului bukan-spasi
      const end = findClose(rest, mark);
      if (end > 0 && !/^\s/.test(rest)) {
        flush();
        out.push({ t: dbl ? "b" : "i", c: parseInline(rest.slice(0, end)) });
        i += mark.length + end + mark.length;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

function findClose(rest: string, mark: string): number {
  let from = 0;
  for (;;) {
    const k = rest.indexOf(mark, from);
    if (k <= 0) return -1;
    if (rest[k - 1] !== "\\" && !/\s/.test(rest[k - 1]) && (mark.length === 2 || rest[k + 1] !== mark)) return k;
    from = k + 1;
  }
}

export function parseMarkdown(md: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  const blank = (l: string) => !l.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ t: "hr" });
      i++;
      continue;
    }
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      blocks.push({ t: "h", level: h[1].length <= 2 ? 2 : 3, c: parseInline(h[2]) });
      i++;
      continue;
    }
    const img = /^\s*!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/.exec(line);
    if (img) {
      if (SAFE_IMG.test(img[2])) blocks.push({ t: "image", src: img[2], alt: img[1] });
      i++;
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) buf.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      blocks.push({ t: "quote", c: parseInline(buf.join(" ").trim()) });
      continue;
    }
    const li = /^\s{0,3}([-*+]|\d+[.)])\s+/;
    if (li.test(line)) {
      const ordered = /^\s{0,3}\d/.test(line);
      const items: Inline[][] = [];
      while (i < lines.length && li.test(lines[i]) && /^\s{0,3}\d/.test(lines[i]) === ordered) {
        const parts = [lines[i++].replace(li, "")];
        while (i < lines.length && !blank(lines[i]) && !li.test(lines[i]) && /^\s{2,}\S/.test(lines[i])) parts.push(lines[i++].trim());
        items.push(parseInline(parts.join(" ")));
      }
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    const buf: string[] = [];
    while (
      i < lines.length &&
      !blank(lines[i]) &&
      !/^\s{0,3}(#{1,6}\s|>|([-*_])(\s*\2){2,}\s*$)/.test(lines[i]) &&
      !li.test(lines[i]) &&
      !/^\s*!\[[^\]]*\]\([^)]*\)\s*$/.test(lines[i])
    ) {
      buf.push(lines[i++].trim());
    }
    if (!buf.length) {
      i++;
      continue;
    }
    blocks.push({ t: "p", c: parseInline(buf.join(" ")) });
  }
  return blocks;
}
