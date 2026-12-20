import { useState } from "react";
import { Link } from "@/components/SiteLink";
import { L } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { asset, ROUTER_BASE } from "@/lib/asset";
import { getArticle } from "@/lib/content";
import { toRoman } from "@/lib/format";
import { DICT, LANG_HTML, LANG_SHORT, pick, type Lang, type Localized } from "@/lib/i18n";
import type { Article, ArticleBlock, HobbyEntry, HobbySection } from "@/lib/types";

// Kartu umpan (feed) ala Medium untuk halaman Writing & Journaling (permintaan user 19 Des 2026): baris meta (nomor · seri · tanggal ·
// waktu baca), judul besar + cuplikan, gambar/cap tanggal di kanan, label (jenis, bahasa yang tersedia), aksi kecil (salin tautan, baca).
// Gaya tetap koran: kertas/tinta/kuningan, Playfair, garis tipis. Hanya data publik (artikel terbit + entri hobi). Dipakai bila `section.feed`.

const SHOWN: Lang[] = ["en", "id", "ja"];

/** Teks blok yang tampil (paragraf, subjudul, kutipan, butir daftar) sebagai Localized. */
function textsOf(b: ArticleBlock): Localized[] {
  if ("p" in b) return [b.p];
  if ("h" in b) return [b.h];
  if ("quote" in b) return [b.quote];
  if ("list" in b) return b.list;
  return [];
}

function articleTexts(a: Article): Localized[] {
  const out: Localized[] = [];
  for (const s of a.sections) {
    for (const p of s.paragraphs ?? []) out.push(p);
    for (const b of s.blocks ?? []) out.push(...textsOf(b));
  }
  return out;
}

const has = (v: Localized | undefined, l: Lang, source: Lang) => (typeof v === "string" ? !!v.trim() && l === source : !!v?.[l]?.trim());

/** Bahasa yang tersedia: judul ada dan ≥ separuh blok teks terisi. */
function langsOf(a: Article): Lang[] {
  const source = a.sourceLang ?? "en";
  const texts = articleTexts(a);
  return SHOWN.filter((l) => has(a.title, l, source) && (texts.length === 0 || texts.filter((t) => has(t, l, source)).length * 2 >= texts.length));
}

function minutesOf(a: Article, lang: Lang): number {
  const text = articleTexts(a).map((t) => pick(t, lang)).join(" ");
  const cjk = (text.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length;
  const words = text.replace(/[\u3040-\u30ff\u3400-\u9fff]/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200 + cjk / 500));
}

function firstImage(a: Article): string | null {
  for (const s of a.sections) for (const b of s.blocks ?? []) if ("image" in b) return b.image.src;
  return null;
}

const slugOf = (to?: string) => to?.match(/^\/articles\/([^/?#]+)/)?.[1];

function Tile({ img, date, initial }: { img: string | null; date?: string; initial: string }) {
  const { lang } = useLang();
  if (img) return <img src={asset(img)} alt="" loading="lazy" className="h-full w-full object-cover border border-ink/70 sepia-[.2]" />;
  const d = date ? new Date(`${date}T00:00:00Z`) : null;
  return (
    <div aria-hidden className="h-full w-full grid place-content-center text-center border-4 border-double border-brass/70 bg-paper/70">
      {d ? (
        <>
          <span className="font-display font-black text-4xl leading-none">{d.getUTCDate()}</span>
          <span className="mt-1 text-[0.6rem] uppercase tracking-[0.2em] text-umber">
            {new Intl.DateTimeFormat(LANG_HTML[lang], { month: "short", year: "numeric", timeZone: "UTC" }).format(d)}
          </span>
        </>
      ) : (
        <span className="font-display font-black text-3xl sm:text-4xl leading-none text-brass">{initial}</span>
      )}
    </div>
  );
}

function Card({ e, i, series }: { e: HobbyEntry; i: number; series: HobbySection["heading"] }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [copied, setCopied] = useState(false);
  const to = e.to ?? e.read;
  const art = getArticle(slugOf(to));
  const href = e.href;
  const dateStr = art?.date
    ? new Intl.DateTimeFormat(LANG_HTML[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${art.date}T00:00:00Z`))
    : "";
  const langs = art ? langsOf(art) : [];
  // catatan yang hanya berisi tanggal (mis. "19 December 2026") sudah tampil di baris meta → jangan diulang sebagai label
  const noteText = e.note ? pick(e.note, lang).trim() : "";
  const noteIsDate = /^\d{1,2}\s+\p{L}+\.?\s+\d{4}$/u.test(noteText) || /^\d{4}年\d{1,2}月\d{1,2}日$/.test(noteText);
  const longNote = noteText.length > 28 && !noteIsDate; // catatan panjang = keterangan, bukan label → tampil sebagai cuplikan
  const snippet = art?.summary ?? e.body ?? (longNote ? e.note : undefined);
  const rich = !!(snippet || art);
  const initial = (pick(e.title, lang).trim()[0] ?? "·").toUpperCase();

  const copy = () => {
    const url = to ? `${window.location.origin}${ROUTER_BASE === "/" ? "" : ROUTER_BASE.replace(/\/$/, "")}${to}` : (href ?? "");
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  const titleCls = "font-display font-bold text-xl sm:text-2xl leading-snug";
  const title = <L v={e.title} />;
  const iconBtn = "relative z-10 grid h-8 w-8 place-items-center rounded-full text-umber transition-colors hover:bg-fog/60 hover:text-ink focus-visible:bg-fog/60 focus-visible:outline-none";

  return (
    <li className="group relative border-b border-fog py-5 px-1 transition-colors hover:bg-fog/20">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.66rem] uppercase tracking-[0.16em] text-umber">
        <span className="text-brass">No. {toRoman(i + 1)}</span>
        <span aria-hidden>·</span>
        <span><L v={series} /></span>
        {dateStr && (
          <>
            <span aria-hidden>·</span>
            <time dateTime={art?.date}>{dateStr}</time>
          </>
        )}
        {e.private && (
          <>
            <span aria-hidden>·</span>
            <span className="border border-umber/50 px-1 text-[0.6rem]">{t["feed.private"]}</span>
          </>
        )}
        {art && (
          <>
            <span aria-hidden>·</span>
            <span>{t["feed.min"].replace("{n}", String(minutesOf(art, lang)))}</span>
          </>
        )}
      </p>

      <div className="mt-2 flex gap-4 sm:gap-6">
        <div className="min-w-0 flex-1">
          <h3 className={titleCls}>
            {to ? (
              <Link to={to} className="decoration-brass/40 decoration-1 underline-offset-4 group-hover:text-brass group-hover:underline after:absolute after:inset-0">
                {title}
              </Link>
            ) : href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="decoration-brass/40 decoration-1 underline-offset-4 group-hover:text-brass group-hover:underline after:absolute after:inset-0">
                {title}
                <span aria-hidden className="ml-1 text-brass">↗</span>
              </a>
            ) : (
              title
            )}
          </h3>
          {snippet && (
            <p className="mt-1.5 text-[0.95rem] leading-relaxed text-olive [text-align-last:start] line-clamp-3">
              <L v={snippet} />
            </p>
          )}
        </div>
        <div className={`shrink-0 ${rich ? "h-20 w-20 sm:h-28 sm:w-28" : "h-14 w-14 sm:h-16 sm:w-16"}`}>
          <Tile img={art ? firstImage(art) : null} date={art?.date} initial={initial} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {e.note && !noteIsDate && !longNote && (
          <span className="kind-tag border border-olive/60 text-olive text-[0.62rem] uppercase tracking-[0.16em] px-2 py-0.5">
            <L v={e.note} />
          </span>
        )}
        {langs.map((l) => (
          <span key={l} className="kind-tag border border-fog text-umber text-[0.62rem] uppercase tracking-[0.16em] px-1.5 py-0.5">
            {LANG_SHORT[l]}
          </span>
        ))}
        <span className="ml-auto flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          {copied && (
            <span role="status" className="mr-1 text-[0.7rem] italic text-brass">
              {t["feed.copied"]}
            </span>
          )}
          {(to || href) && (
            <button type="button" className={iconBtn} onClick={copy} aria-label={t["feed.copy"]} title={t["feed.copy"]}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
                <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
              </svg>
            </button>
          )}
        </span>
      </div>
    </li>
  );
}

export function FeedCards({ section }: { section: HobbySection }) {
  return (
    <ol>
      {section.entries.map((e, i) => (
        <Card key={i} e={e} i={i} series={section.heading} />
      ))}
    </ol>
  );
}
