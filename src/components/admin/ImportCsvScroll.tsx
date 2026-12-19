import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { DICT, LANGS, pick } from "@/lib/i18n";
import { kindOf, levelOf } from "@/lib/timeline-levels";
import { csvTemplate, decodeCsv, parseTimelineCsv, type CsvRow } from "./timeline-csv";

// Pop-up GULUNGAN "Import CSV" (/timeline, MODE ADMIN saja; dibuka dari AddAchievementButton). Berkas dibaca & divalidasi di
// browser (timeline-csv.ts) → pratinjau per baris (galat merah) → baris yang sah dikirim sekaligus ke
// POST /api/admin/timeline/entry/import (server memvalidasi ulang dan melewati duplikat) → content/timeline.json.

const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";

export default function ImportCsvScroll({ year, onClose }: { year: number; onClose: (message?: string) => void }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const dlg = useRef<HTMLDialogElement>(null);
  const result = useRef<string | undefined>(undefined);
  const [rows, setRows] = useState<CsvRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  const valid = rows?.filter((r) => r.errors.length === 0) ?? [];
  const invalid = (rows?.length ?? 0) - valid.length;

  async function readFile(file: File | undefined) {
    setError("");
    setRows(null);
    setFileName(file?.name ?? "");
    if (!file) return;
    try {
      setRows(parseTimelineCsv(decodeCsv(await file.arrayBuffer()), year));
    } catch {
      setError(t["tl.import.err.file"]);
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([csvTemplate()], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "timeline-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runImport() {
    if (!valid.length) return;
    setBusy(true);
    setError("");
    const res = await adminApi.importTimelineEntries(
      valid.map((r) => ({ year: r.year, date: r.date, kind: r.kind, level: r.level, title: r.title, description: r.description, area: r.area, phase: r.phase, status: r.status })),
    );
    setBusy(false);
    if (!res.ok) return setError(res.message);
    const added = res.added ?? valid.length;
    const skipped = res.skipped ?? 0;
    result.current = t["tl.import.done"].replace("{n}", String(added)) + (skipped ? " " + t["tl.import.dupes"].replace("{n}", String(skipped)) : "");
    dlg.current?.close();
  }

  const errText = (e: CsvRow["errors"][number]) => t[`tl.import.err.${e.code}`].replace("{v}", e.value ?? "");
  const titleOf = (r: CsvRow) => r.title[lang] || r.title.en || LANGS.map((l) => r.title[l]).find(Boolean) || "—";

  return (
    <dialog ref={dlg} className="scroll-dialog !w-[min(48rem,94vw)]" onClose={() => onClose(result.current)} onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
      <div className="scroll-sheet">
        <div className="scroll-body space-y-4">
          <div className="text-center">
            <p className="kicker">{t["tl.import.kicker"]} · Anno {year}</p>
            <h3 className="type-dialog font-display mt-1">{t["tl.import.title"]}</h3>
            <div className="rule-double mt-2 mx-auto max-w-[12rem]" />
          </div>

          <p className="text-sm italic text-umber">{t["tl.import.hint"].replace("{year}", String(year))}</p>

          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[14rem] flex-1">
              <label className={label} htmlFor="csv-file">{t["tl.import.choose"]}</label>
              <input
                id="csv-file"
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                className="w-full text-sm file:mr-3 file:border file:border-umber/60 file:bg-paper/70 file:px-2 file:py-1 file:font-body"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </div>
            <button type="button" className="text-btn text-btn-muted" onClick={downloadTemplate}>{t["tl.import.template"]}</button>
          </div>

          {rows && (
            <div className="space-y-2">
              {rows.length === 0 ? (
                <p className="text-sm italic text-umber">{t["tl.import.empty"]}</p>
              ) : (
                <>
                  <p className="text-sm">
                    <span className="text-olive">{t["tl.import.ready"].replace("{n}", String(valid.length))}</span>
                    {invalid > 0 && <span className="ml-2 text-red-800">{t["tl.import.invalid"].replace("{n}", String(invalid))}</span>}
                    {fileName && <span className="ml-2 text-xs italic text-umber">({fileName})</span>}
                  </p>
                  <div className="max-h-[45vh] overflow-auto border border-umber/40">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-[#ecdcb4] text-xs uppercase tracking-[0.1em] text-umber">
                        <tr>
                          <th className="px-2 py-1">{t["tl.import.col.row"]}</th>
                          <th className="px-2 py-1">{t["tl.date"]}</th>
                          <th className="px-2 py-1">{t["tl.kind"]}</th>
                          <th className="px-2 py-1">{t["tl.level"]}</th>
                          <th className="px-2 py-1">{t["tl.import.col.title"]}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const bad = r.errors.length > 0;
                          return (
                            <tr key={r.line} className={`border-t border-umber/20 align-top ${bad ? "bg-red-900/5" : ""}`}>
                              <td className="px-2 py-1 tabular-nums text-umber">{r.line}</td>
                              <td className="px-2 py-1 tabular-nums whitespace-nowrap">{r.date ?? r.year}</td>
                              <td className="px-2 py-1 whitespace-nowrap">{pick(kindOf(r.kind).name, lang)}</td>
                              <td className="px-2 py-1 whitespace-nowrap">{r.level ? pick(levelOf(r.level, r.kind).name, lang) : "—"}</td>
                              <td className="px-2 py-1">
                                {titleOf(r)}
                                {bad && <span className="block text-xs text-red-800">{r.errors.map(errText).join(" · ")}</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {error && <p className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3 border-t border-umber/40 pt-3">
            <span className="flex-1" />
            <button type="button" className="text-btn text-btn-muted" onClick={() => dlg.current?.close()}>{t["tl.cancel"]}</button>
            <button type="button" className="text-btn" disabled={busy || valid.length === 0} onClick={() => void runImport()}>
              {busy ? t["tl.import.running"] : t["tl.import.run"].replace("{n}", String(valid.length))}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
