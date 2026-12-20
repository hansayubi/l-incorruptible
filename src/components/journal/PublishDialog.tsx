import { useEffect, useRef, useState } from "react";
import { blockCount } from "@/components/journal/tr-langs";
import { adminApi } from "@/lib/admin-api";
import { refreshPrivateContent } from "@/lib/private-content";
import { pick } from "@/lib/i18n";
import { KINDS, defaultLevelFor, levelsFor } from "@/lib/timeline-levels";
import type { JournalEntry } from "@/lib/types";
import { entryName } from "./journal-utils";

// Dialog "Publikasikan" jurnal → seri di halaman Journaling (/hobbies/journal). Server: server/journal-publish.ts.
// Isi Indonesia = isi tersimpan entri (hanya dibaca); Inggris & Jepang diketik/ditempel sendiri (Markdown, struktur blok sama dengan
// versi Indonesia). Mood, tag, dan tanggal dibuat tidak pernah ikut. Baru online setelah tombol Publish di masthead.

type Tab = "id" | "en" | "ja";
const TABS: { id: Tab; label: string }[] = [
  { id: "id", label: "Indonesia" },
  { id: "en", label: "English" },
  { id: "ja", label: "日本語" },
];
const NEW = "__new__";
// Jenis yang masuk akal untuk tulisan yang sudah terjadi (Planning = rencana, tidak ditawarkan).
const TL_KINDS = KINDS.filter((k) => k.id !== "planning");
// Perkiraan jumlah blok (dipisah baris kosong; daftar & kutipan beruntun = satu blok) — hanya untuk peringatan, server yang menghitung pasti.
const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";

export default function PublishDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: JournalEntry;
  onClose: () => void;
  /** `reload` = Timeline ikut berubah → halaman perlu dimuat ulang agar data Timeline di bundel segar. */
  onDone: (message: string, reload: boolean) => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const pub = entry.published;
  const [series, setSeries] = useState<{ heading: string; label: string }[] | null>(null);
  const [choice, setChoice] = useState(pub?.series ?? "");
  const [nEn, setNEn] = useState("");
  const [nId, setNId] = useState("");
  const [nJa, setNJa] = useState("");
  const [tab, setTab] = useState<Tab>("id");
  const [title, setTitle] = useState<Record<Tab, string>>({ id: entry.title, en: entry.drafts?.en?.title ?? pub?.tr?.en?.title ?? "", ja: entry.drafts?.ja?.title ?? pub?.tr?.ja?.title ?? "" });
  const [text, setText] = useState<Record<Tab, string>>({ id: entry.body, en: entry.drafts?.en?.text ?? pub?.tr?.en?.text ?? "", ja: entry.drafts?.ja?.text ?? pub?.tr?.ja?.text ?? "" });
  const [vis, setVis] = useState<"public" | "private">(pub?.private ? "private" : "public");
  const isPriv = vis === "private";
  const [home, setHome] = useState(pub?.home ?? false);
  const [tlOn, setTlOn] = useState(!!pub?.timeline);
  const [tlKind, setTlKind] = useState<string>(pub?.timeline?.kind ?? "volitional");
  const [tlLevel, setTlLevel] = useState<string>(pub?.timeline?.level ?? defaultLevelFor("volitional"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dlg.current?.showModal();
    let alive = true;
    adminApi
      .journalSeries()
      .then((s) => {
        if (!alive) return;
        setSeries(s);
        setChoice((c) => c || s[0]?.heading || NEW);
      })
      .catch(() => alive && setError("Daftar seri nggak bisa dimuat. Dev server nyala?"));
    return () => {
      alive = false;
    };
  }, []);

  async function submit() {
    setError("");
    if (choice === NEW && !nEn.trim()) {
      setError("Nama seri baru (English) wajib diisi.");
      return;
    }
    if (!choice) {
      setError("Pilih seri dulu.");
      return;
    }
    setBusy(true);
    const payload = {
      id: entry.id,
      ...(choice === NEW ? { newSeries: { en: nEn, id: nId || undefined, ja: nJa || undefined } } : { series: choice }),
      title: { id: title.id, en: title.en, ja: title.ja },
      text: { en: text.en, ja: text.ja },
      home: home && !isPriv,
      visibility: vis,
      timeline: tlOn && !isPriv ? { kind: tlKind, level: tlLevel } : null,
    };
    const res = pub ? await adminApi.updateJournalPublication(payload) : await adminApi.publishJournal(payload);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    await refreshPrivateContent(); // tulisan privat dibaca klien dev dari API
    dlg.current?.close();
    onDone(res.message, (tlOn && !isPriv) || !!pub?.timeline);
  }

  return (
    <dialog
      ref={dlg}
      onClose={onClose}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
      className="m-auto w-[min(44rem,94vw)] max-h-[92vh] overflow-y-auto border-2 border-ink bg-paper text-ink p-5 backdrop:bg-black/50"
      aria-labelledby="pub-title"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-4"
      >
        <header>
          <h2 id="pub-title" className="type-section font-display">
            {pub ? (isPriv ? "Perbarui tulisan privat" : "Perbarui versi publik") : isPriv ? "Simpan sebagai tulisan privat" : "Publikasikan tulisan ini"}
          </h2>
          <p className="text-sm italic text-umber mt-1">{entryName(entry)}</p>
        </header>

        <fieldset className="border border-fog p-3 space-y-2">
          <legend className="px-1 text-xs uppercase tracking-[0.14em] text-umber">Siapa yang bisa membaca</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="pub-vis" checked={!isPriv} onChange={() => setVis("public")} className="mt-1" />
            <span><b>Publik</b>: tampil di website setelah tombol Publish di masthead ditekan.</span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="pub-vis" checked={isPriv} onChange={() => setVis("private")} className="mt-1" />
            <span><b>Hanya saya</b>: tersimpan di laptop (folder private/), tampil sebagai kartu bertanda “Privat” di mode dev, tidak pernah ikut Publish atau online.</span>
          </label>
        </fieldset>

        <p className="border-l-2 border-brass bg-fog/25 px-3 py-2 text-sm text-olive">
          {isPriv ? "Yang ikut: judul, isi, gambar yang dipakai, dan tanggal tulisan. " : "Yang ikut ke publik: judul, isi, gambar yang dipakai, dan tanggal tulisan. "}
          Suasana hati dan tag tidak ikut. Format tebal, miring, dan tautan jadi teks biasa.
        </p>

        <div>
          <label className={label} htmlFor="pub-series">Seri jurnal</label>
          <select id="pub-series" className={field} value={choice} onChange={(e) => setChoice(e.target.value)} disabled={!series}>
            {(series ?? []).map((s) => (
              <option key={s.heading} value={s.heading}>
                {s.label}
              </option>
            ))}
            <option value={NEW}>+ Seri baru…</option>
          </select>
        </div>

        {choice === NEW && (
          <fieldset className="grid gap-3 sm:grid-cols-3 border border-fog p-3">
            <legend className="px-1 text-xs uppercase tracking-[0.14em] text-umber">Seri baru</legend>
            <div>
              <label className={label} htmlFor="ns-en">Nama (English) *</label>
              <input id="ns-en" className={field} value={nEn} onChange={(e) => setNEn(e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="ns-id">Nama (Indonesia)</label>
              <input id="ns-id" className={field} value={nId} onChange={(e) => setNId(e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="ns-ja">Nama (日本語)</label>
              <input id="ns-ja" className={field} value={nJa} onChange={(e) => setNJa(e.target.value)} />
            </div>
          </fieldset>
        )}

        <div>
          <div role="tablist" aria-label="Bahasa" className="flex gap-1 border-b border-ink">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={"px-3 py-1.5 text-sm border border-b-0 " + (tab === t.id ? "bg-ink text-paper border-ink" : "border-fog hover:border-ink")}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="pt-3 space-y-3" role="tabpanel">
            <div>
              <label className={label} htmlFor="pub-t">Judul {tab !== "id" && "(boleh kosong → pakai judul Indonesia)"}</label>
              <input
                id="pub-t"
                className={field}
                value={title[tab]}
                readOnly={tab === "id"}
                onChange={(e) => setTitle((v) => ({ ...v, [tab]: e.target.value }))}
                placeholder={tab === "id" ? "Tanpa judul → tanggal dipakai sebagai judul" : ""}
              />
            </div>
            <div>
              <label className={label} htmlFor="pub-x">
                {tab === "id" ? "Isi (dari tulisan ini, tidak bisa diubah di sini)" : "Isi terjemahan (Markdown; jumlah paragraf/blok sama dengan versi Indonesia)"}
              </label>
              <textarea
                id="pub-x"
                className={field + " min-h-[14rem] font-mono text-sm leading-relaxed"}
                value={text[tab]}
                readOnly={tab === "id"}
                onChange={(e) => setText((v) => ({ ...v, [tab]: e.target.value }))}
                lang={tab}
              />
            </div>
          </div>
        </div>

        {(["en", "ja"] as const).map((l) => {
          const n = blockCount(text[l]);
          const base = blockCount(text.id);
          return n && n !== base ? (
            <p key={l} className="text-sm text-[#8a4b12]">
              Versi {l === "en" ? "English" : "日本語"} berisi {n} blok, versi Indonesia {base}. Blok dicocokkan menurut urutan, jadi yang tak cocok akan memakai teks Indonesia.
            </p>
          ) : null;
        })}

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={home && !isPriv} disabled={isPriv} onChange={(e) => setHome(e.target.checked)} className="mt-1" />
          <span className={isPriv ? "opacity-50" : ""}>Tampilkan juga di “Latest Publications” (halaman depan, kategori Journal)</span>
        </label>

        <div className="space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={tlOn && !isPriv} disabled={isPriv} onChange={(e) => setTlOn(e.target.checked)} className="mt-1" />
            <span className={isPriv ? "opacity-50" : ""}>Catat juga di Timeline (tanggal tulisan ini; kartunya menaut ke tulisan yang dipublish)</span>
          </label>
          {tlOn && !isPriv && (
            <fieldset className="grid gap-3 sm:grid-cols-2 border border-fog p-3">
              <legend className="px-1 text-xs uppercase tracking-[0.14em] text-umber">Catatan Timeline</legend>
              <div>
                <label className={label} htmlFor="tl-kind">Sebagai</label>
                <select
                  id="tl-kind"
                  className={field}
                  value={tlKind}
                  onChange={(e) => {
                    setTlKind(e.target.value);
                    setTlLevel(defaultLevelFor(e.target.value)); // skala level beda per jenis
                  }}
                >
                  {TL_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {pick(k.name, "id")}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs italic text-umber">{pick(TL_KINDS.find((k) => k.id === tlKind)?.tagline, "id")}</p>
              </div>
              <div>
                <label className={label} htmlFor="tl-level">Level</label>
                <select id="tl-level" className={field} value={tlLevel} onChange={(e) => setTlLevel(e.target.value)}>
                  {levelsFor(tlKind).map((l) => (
                    <option key={l.id} value={l.id}>
                      {pick(l.name, "id")}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs italic text-umber">{pick(levelsFor(tlKind).find((l) => l.id === tlLevel)?.description, "id")}</p>
              </div>
            </fieldset>
          )}
          {(!tlOn || isPriv) && pub?.timeline && <p className="text-sm text-[#8a4b12]">Catatan di Timeline yang dibuat dari tulisan ini akan dihapus.</p>}
        </div>

        {error && <p role="alert" className="text-sm font-bold text-[#9b2c1f]">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button type="button" className="text-btn text-btn-muted" onClick={() => dlg.current?.close()}>
            Batal
          </button>
          <button type="submit" className="text-btn" disabled={busy || !series}>
            {busy ? "Memproses…" : pub ? "Perbarui" : isPriv ? "Simpan privat" : "Publikasikan"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
