import type { ReactNode } from "react";
import { asset } from "@/lib/asset";
import { parseMarkdown, type Inline, type MdBlock } from "@/lib/mini-markdown";

// Merender Markdown mini (src/lib/mini-markdown.ts) menjadi elemen React — tanpa HTML mentah.
// Dipakai EntryScroll (cerita di balik catatan Timeline).

function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    if (n.t === "text") return n.v;
    if (n.t === "b") return <strong key={i}>{inline(n.c)}</strong>;
    if (n.t === "i") return <em key={i}>{inline(n.c)}</em>;
    return (
      <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-brass underline-offset-2 hover:text-brass">
        {inline(n.c)}
      </a>
    );
  });
}

function block(b: MdBlock, i: number, className: string): ReactNode {
  switch (b.t) {
    case "p":
      return <p key={i} className={className}>{inline(b.c)}</p>;
    case "h":
      return <h4 key={i} className="font-display font-bold text-ink mt-2">{inline(b.c)}</h4>;
    case "quote":
      return <blockquote key={i} className={`${className} border-l-2 border-brass pl-4 italic`}>{inline(b.c)}</blockquote>;
    case "ul":
      return <ul key={i} className={`${className} list-disc pl-6 marker:text-brass space-y-1`}>{b.items.map((it, k) => <li key={k}>{inline(it)}</li>)}</ul>;
    case "ol":
      return <ol key={i} className={`${className} list-decimal pl-6 marker:text-brass space-y-1`}>{b.items.map((it, k) => <li key={k}>{inline(it)}</li>)}</ol>;
    case "hr":
      return <p key={i} role="separator" aria-hidden className="text-center text-brass tracking-[0.6em]">❦</p>;
    case "image":
      return (
        <figure key={i}>
          <img src={asset(b.src)} alt={b.alt} loading="lazy" className="mx-auto block max-h-[22rem] w-auto max-w-full border border-ink p-1 bg-paper" />
        </figure>
      );
  }
}

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return <>{parseMarkdown(text).map((b, i) => block(b, i, className))}</>;
}
