import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { STAGES, stageIndex, type Venture } from "@/lib/incubator";
import type { PublicMilestone } from "@/lib/incubator-work";
import { savePublic, useIncubator } from "./store";
import { btnPrimary, card, h2, input, label, mini } from "./ui-classes";

/** Tahap + tonggak = data PUBLIK (content/profile.json, online setelah Publish). */
export default function StageMilestones({ v }: { v: Venture }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const s = useIncubator();
  const pub = s.pub[v.key];
  const stage = pub?.stage ?? v.stage;
  const ms: PublicMilestone[] = pub?.milestones ?? (v.milestones ?? []).map((m) => ({ date: m.date, label: typeof m.label === "string" ? m.label : (m.label.en ?? ""), done: m.done }));
  const [date, setDate] = useState("");
  const [text, setText] = useState("");

  const setMs = (next: PublicMilestone[]) => savePublic(v.key, { milestones: next });
  const add = () => {
    if (!date || !text.trim()) return;
    void setMs([...ms, { date, label: text.trim() }]);
    setDate("");
    setText("");
  };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h3 className={h2}>Tahap usaha <span className="font-normal normal-case tracking-normal text-umber">· tampil publik</span></h3>
        <div className="flex flex-wrap gap-2">
          {STAGES.map((st, i) => (
            <button
              key={st.id}
              type="button"
              onClick={() => savePublic(v.key, { stage: stageIndex(stage) === i ? null : st.id })}
              aria-pressed={stageIndex(stage) === i}
              className={` border px-3 py-1.5 text-sm ${stageIndex(stage) === i ? "border-moss bg-moss text-paper" : stageIndex(stage) > i ? "border-moss/50 text-moss" : "border-fog text-umber hover:bg-fog/40"}`}
            >
              {i + 1}. {t[st.k]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs italic text-umber">Klik tahap aktif sekali lagi untuk mengosongkan.</p>
      </section>

      <section className={card}>
        <h3 className={h2}>Tonggak <span className="font-normal normal-case tracking-normal text-umber">· tampil publik</span></h3>
        <ul className="space-y-1.5 text-sm">
          {ms.map((m, i) => (
            <li key={`${m.date}-${i}`} className="flex items-center gap-2">
              <input type="checkbox" checked={!!m.done} onChange={() => setMs(ms.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} aria-label="Tercapai" />
              <span className={`flex-1 ${m.done ? "text-umber line-through" : ""}`}><span className="tabular-nums">{m.date}</span> — {m.label}</span>
              <button type="button" className={mini} onClick={() => setMs(ms.filter((_, j) => j !== i))}>Hapus</button>
            </li>
          ))}
          {!ms.length && <li className="text-xs italic text-umber">Belum ada tonggak.</li>}
        </ul>
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label className="block"><span className={label}>Tanggal</span><input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="block min-w-[12rem] flex-1"><span className={label}>Tonggak</span><input className={input} maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder="Mis. Peluncuran produk pertama" /></label>
          <button type="submit" className={btnPrimary} disabled={!date || !text.trim()}>+ Tonggak</button>
        </form>
        <p className="mt-2 text-xs italic text-umber">Teks tonggak ditulis satu bahasa dan dipakai di semua bahasa.</p>
      </section>
    </div>
  );
}
