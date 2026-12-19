import type { JournalEntry } from "@/lib/types";
import { TR_LANGS, blockCount, langText, type TrLang } from "@/components/journal/tr-langs";

// NAVIGATOR bahasa tulisan (tombol di bilah atas editor jurnal, menu turun). Memilih bahasa = editor utama di tengah ikut berganti ke versi bahasa itu
// (kosong bila belum ada). Isi versi EN/JP tersimpan otomatis bersama entri (`JournalEntry.drafts`, privat) dan menjadi isian awal
// dialog "Publikasikan". Teks Indonesia = sumber; blok versi lain dicocokkan menurut URUTAN dengan teks Indonesia.

const blocks = blockCount;

export default function TranslationPanel({
  entry,
  lang,
  onLang,
  open,
  onToggle,
}: {
  entry: JournalEntry;
  lang: TrLang;
  onLang: (l: TrLang) => void;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const src = blocks(entry.body);
  const state = (l: TrLang) => {
    const { title, text } = langText(entry, l);
    return { filled: !!(title.trim() || text.trim()), n: blocks(text) };
  };
  const curShort = TR_LANGS.find((l) => l.id === lang)!.short;

  return (
    <div className="relative">
      <button
        type="button"
        className="jr-lang-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Pindah bahasa tulisan"
        onClick={() => onToggle(!open)}
      >
        <span aria-hidden className="jr-lang-ic">文</span>
        <span>{curShort}</span>
        <span aria-hidden className="jr-lang-dots">
          {TR_LANGS.filter((l) => l.id !== "id").map((l) => (
            <i key={l.id} className={state(l.id).filled ? "jr-lang-on" : ""} title={`${l.short}${state(l.id).filled ? " ✓" : ""}`} />
          ))}
        </span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => onToggle(false)} aria-hidden />
          <div className="jr-menu jr-lang-menu" role="menu" aria-label="Bahasa tulisan">
            <p className="jr-menu-note jr-lang-note">Pilih bahasa: tulisan di tengah ikut berganti. Yang belum ditulis tampil kosong.</p>
            <ul className="jr-tr-list" role="list">
              {TR_LANGS.map((l) => {
                const s = state(l.id);
                const mismatch = l.id !== "id" && s.n > 0 && s.n !== src;
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={lang === l.id}
                      className="jr-tr-item"
                      aria-current={lang === l.id ? "true" : undefined}
                      onClick={() => {
                        onLang(l.id);
                        onToggle(false);
                      }}
                    >
                      <span className="jr-tr-code">{l.short}</span>
                      <span className="jr-tr-meta">
                        <b>{l.name}</b>
                        <small className={mismatch ? "jr-tr-warn" : ""}>
                          {l.id === "id" ? `Sumber · ${s.n} blok` : s.filled ? `${s.n} blok${mismatch ? ` (Indonesia ${src}: beda jumlah)` : ""}` : "Kosong"}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
