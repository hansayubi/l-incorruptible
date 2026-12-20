import { useEffect, useRef, useState } from "react";
import { L } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { DICT, pick } from "@/lib/i18n";
import { KINDS, PLAN_TO_WILL, defaultLevelFor, kindOf, levelOf, levelsFor } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Pop-up gulungan "Tandai terlaksana" (HANYA mode admin, di-lazy-load dari TimelinePage): Planning yang berhasil dilaksanakan
// → catatan yang telah dijalani, status Selesai. Judul, cerita, bidang & fase tetap. Yang DIPILIH (permintaan user 10 Des 2026):
// TANGGAL terlaksana (default hari ini), JENIS hasil (Canon / Volitional / Achievement; default Volitional) dan LEVEL pada skala
// jenis itu (saran awal = `suggestLevel`: volitional → PLAN_TO_WILL, achievement → level yang sama, canon → level bawaan).
// Tanggal di tahun lain → catatan pindah tahun (server: POST /timeline/entry/update, sama seperti edit biasa).

const field = "w-full border border-umber/60 bg-paper/70 px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";

/** Hari ini menurut jam laptop, YYYY-MM-DD. Aman: dialog ini hanya dibuka lewat klik (tidak pernah di-prerender). */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Jenis hasil yang boleh dipilih: semua jenis "yang telah dijalani" (Planning sendiri tidak). */
const LIVED_KINDS = KINDS.filter((k) => k.id !== "planning");

/** Saran level awal untuk rencana berlevel `plan` yang menjadi jenis `kind`. */
function suggestLevel(kind: string, plan: string | undefined): string {
  const p = plan ?? "lesser";
  if (kind === "volitional") return PLAN_TO_WILL[p] ?? defaultLevelFor(kind);
  if (kind === "achievement") return p === "crossroads" ? "greater" : levelOf(p, "achievement").id; // Crossroads tak ada di skala Achievement
  return defaultLevelFor(kind);
}

type Props = { year: number; index: number; entry: TimelineEntry; onClose: () => void };

export default function FulfillScroll({ year, index, entry, onClose }: Props) {
  const { lang } = useLang();
  const t = DICT[lang];
  const dlg = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(today);
  const [done, setDone] = useState(true); // terpenuhi? Tidak → tetap pindah ke "yang telah dijalani" (jenis & level pilihan = alasannya), status Batal / berubah
  const [kind, setKind] = useState("volitional");
  const [level, setLevel] = useState(() => suggestLevel("volitional", entry.level));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  async function fulfill() {
    if (!date) return setError(t["tl.fulfill.date"]);
    setBusy(true);
    setError("");
    const res = await adminApi
      .updateTimelineEntry({
        year,
        index,
        title: entry.title,
        description: entry.description,
        level,
        kind,
        date,
        area: entry.area,
        phase: entry.phase,
        status: done ? "done" : "cancelled",
        reason: done ? undefined : reason.trim() || undefined,
      })
      .catch((e: Error) => ({ ok: false, message: e.message }));
    setBusy(false);
    if (!res.ok) return setError(res.message);
    dlg.current?.close();
  }

  return (
    <dialog
      ref={dlg}
      className="scroll-dialog"
      onClose={onClose}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
    >
      <div className="scroll-sheet">
        <form
          className="scroll-body space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void fulfill();
          }}
        >
          <div className="text-center">
            <p className="kicker">{t["tl.fulfill.title"]}</p>
            <h3 className="type-dialog font-display mt-1 break-words"><L v={entry.title} /></h3>
            <div className="rule-double mt-2 mx-auto max-w-[12rem]" />
          </div>

          <p className="text-sm italic text-olive">
            {t["tl.fulfill.note"]}{" "}
            <span className="not-italic">
              (<L v={kindOf("planning").name} /> → <L v={kindOf(kind).name} />)
            </span>
          </p>

          <div>
            <label className={label} htmlFor="ff-date">{t["tl.fulfill.date"]}</label>
            <input
              id="ff-date"
              type="date"
              required
              className={field + " max-w-[12rem]"}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <p className="mt-1 text-xs italic text-umber">{t["tl.date.hint"]}</p>
          </div>

          <fieldset>
            <legend className={label}>{t["tl.fulfill.ask"]}</legend>
            <div className="flex gap-6 text-base">
              {([true, false] as const).map((v) => (
                <label key={String(v)} className="flex items-center gap-2">
                  <input type="radio" name="ff-done" checked={done === v} onChange={() => setDone(v)} />
                  {v ? t["tl.fulfill.yes"] : t["tl.fulfill.no"]}
                </label>
              ))}
            </div>
            {!done && <p className="mt-1 text-xs italic text-umber">{t["tl.fulfill.noHint"]}</p>}
          </fieldset>

          {!done && (
            <div>
              <label className={label} htmlFor="ff-reason">{t["tl.reason"]}</label>
              <textarea id="ff-reason" className={field + " min-h-[4.5rem]"} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="……" />
            </div>
          )}

          <div className="flex flex-wrap gap-4">
            <div className="min-w-[10rem] flex-1">
              <label className={label} htmlFor="ff-kind">{t["tl.kind"]}</label>
              <select
                id="ff-kind"
                className={field}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setLevel(suggestLevel(e.target.value, entry.level)); // skala level beda per jenis
                }}
              >
                {LIVED_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>{pick(k.name, lang)}</option>
                ))}
              </select>
              <p className="mt-1 text-xs italic text-umber">{pick(kindOf(kind).definition, lang)}</p>
            </div>
            <div className="min-w-[10rem] flex-1">
              <label className={label} htmlFor="ff-level">{t["tl.level"]}</label>
              <select id="ff-level" className={field} value={level} onChange={(e) => setLevel(e.target.value)}>
                {levelsFor(kind).map((l) => (
                  <option key={l.id} value={l.id}>{pick(l.name, lang)}</option>
                ))}
              </select>
              <p className="mt-1 text-xs italic text-umber">{pick(levelOf(level, kind).description, lang)}</p>
            </div>
          </div>

          {error && <p className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3 border-t border-umber/40 pt-3">
            <span className="flex-1" />
            <button type="button" className="text-btn text-btn-muted" onClick={() => dlg.current?.close()}>{t["tl.cancel"]}</button>
            <button type="submit" className="text-btn" disabled={busy}>{busy ? t["tl.saving"] : t["tl.save"]}</button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
