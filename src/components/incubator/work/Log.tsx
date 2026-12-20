import { useState } from "react";
import type { Venture } from "@/lib/incubator";
import { NOTE_LABEL, riskScore, type NoteKind, type Risk } from "@/lib/incubator-work";
import { newId, updateWork, useIncubator, useToday, workOf } from "./store";
import { btnPrimary, card, input, label, mini } from "./ui-classes";

/** Catatan keputusan / rapat / ide (privat), terbaru di atas. */
export function Notes({ v }: { v: Venture }) {
  const s = useIncubator();
  const today = useToday();
  const notes = [...workOf(s, v.key).notes].sort((a, b) => b.date.localeCompare(a.date));
  const [kind, setKind] = useState<NoteKind>("decision");
  const [text, setText] = useState("");
  return (
    <div className="space-y-4">
      <form
        className={`${card} space-y-2`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || !today) return;
          updateWork(v.key, (w) => ({ ...w, notes: [...w.notes, { id: newId(), date: today, kind, text: text.trim() }] }));
          setText("");
        }}
      >
        <div className="flex flex-wrap gap-2">
          {(Object.keys(NOTE_LABEL) as NoteKind[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={` border px-3 py-1 text-sm ${kind === k ? "border-moss bg-moss text-paper" : "border-fog text-umber"}`}>{NOTE_LABEL[k]}</button>
          ))}
        </div>
        <textarea className={`${input} min-h-[5rem]`} value={text} maxLength={10000} onChange={(e) => setText(e.target.value)} placeholder="Tulis keputusan, hasil rapat, atau ide…" />
        <button type="submit" className={btnPrimary} disabled={!text.trim() || !today}>+ Catatan</button>
      </form>
      {!notes.length && <p className="text-sm italic text-umber">Belum ada catatan.</p>}
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className={card}>
            <p className={label}>{n.date} · {NOTE_LABEL[n.kind]}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{n.text}</p>
            <button type="button" className={`${mini} mt-1`} onClick={() => updateWork(v.key, (w) => ({ ...w, notes: w.notes.filter((x) => x.id !== n.id) }))}>Hapus</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LV = [1, 2, 3] as const;
const LVL = { 1: "Rendah", 2: "Sedang", 3: "Tinggi" } as const;
const tone = (s: number) => (s >= 6 ? "bg-red-800 text-paper" : s >= 3 ? "bg-brass text-paper" : "bg-fog text-ink");

/** Daftar risiko (dampak × peluang, skor 1–9) + mitigasi. */
export function Risks({ v }: { v: Venture }) {
  const s = useIncubator();
  const risks = [...workOf(s, v.key).risks].sort((a, b) => Number(!!a.closed) - Number(!!b.closed) || riskScore(b) - riskScore(a));
  const [f, setF] = useState({ text: "", impact: 2 as Risk["impact"], likelihood: 2 as Risk["likelihood"], mitigation: "" });
  const patch = (id: string, p: Partial<Risk>) => updateWork(v.key, (w) => ({ ...w, risks: w.risks.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  return (
    <div className="space-y-4">
      <form
        className={`${card} grid gap-2 md:grid-cols-[1fr_auto_auto]`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.text.trim()) return;
          updateWork(v.key, (w) => ({ ...w, risks: [...w.risks, { id: newId(), text: f.text.trim(), impact: f.impact, likelihood: f.likelihood, mitigation: f.mitigation.trim() }] }));
          setF({ text: "", impact: 2, likelihood: 2, mitigation: "" });
        }}
      >
        <label className="block"><span className={label}>Risiko</span><input className={input} maxLength={500} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Mis. Pemasok tunggal bahan baku" /></label>
        <label className="block"><span className={label}>Dampak</span><select className={input} value={f.impact} onChange={(e) => setF({ ...f, impact: Number(e.target.value) as Risk["impact"] })}>{LV.map((n) => <option key={n} value={n}>{LVL[n]}</option>)}</select></label>
        <label className="block"><span className={label}>Peluang</span><select className={input} value={f.likelihood} onChange={(e) => setF({ ...f, likelihood: Number(e.target.value) as Risk["likelihood"] })}>{LV.map((n) => <option key={n} value={n}>{LVL[n]}</option>)}</select></label>
        <label className="block md:col-span-2"><span className={label}>Mitigasi</span><input className={input} maxLength={2000} value={f.mitigation} onChange={(e) => setF({ ...f, mitigation: e.target.value })} placeholder="Langkah untuk menekan risiko" /></label>
        <button type="submit" className={`${btnPrimary} self-end`} disabled={!f.text.trim()}>+ Risiko</button>
      </form>
      {!risks.length && <p className="text-sm italic text-umber">Belum ada risiko tercatat.</p>}
      <ul className="space-y-2">
        {risks.map((r) => (
          <li key={r.id} className={`${card} flex gap-3 ${r.closed ? "opacity-60" : ""}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center text-sm font-bold ${tone(riskScore(r))}`} title={`Dampak ${LVL[r.impact]} × Peluang ${LVL[r.likelihood]}`}>{riskScore(r)}</span>
            <div className="min-w-0 flex-1 text-sm">
              <p className={r.closed ? "line-through" : "font-bold"}>{r.text}</p>
              <p className="text-xs text-umber">Dampak {LVL[r.impact]} · Peluang {LVL[r.likelihood]}</p>
              {r.mitigation && <p className="mt-1">Mitigasi: {r.mitigation}</p>}
              <div className="mt-1 flex gap-1">
                <button type="button" className={mini} onClick={() => patch(r.id, { closed: !r.closed })}>{r.closed ? "Buka lagi" : "Tutup"}</button>
                <button type="button" className={mini} onClick={() => updateWork(v.key, (w) => ({ ...w, risks: w.risks.filter((x) => x.id !== r.id) }))}>Hapus</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const isWeb = (u: string) => /^https?:\/\//i.test(u);

/** Tautan dokumen penting (legalitas, kontrak, riset). http(s) dibuka di tab baru; jalur lokal hanya ditampilkan & bisa disalin. */
export function Docs({ v }: { v: Venture }) {
  const s = useIncubator();
  const docs = workOf(s, v.key).docs;
  const [f, setF] = useState({ label: "", url: "" });
  const [copied, setCopied] = useState("");
  return (
    <div className="space-y-4">
      <form
        className={`${card} flex flex-wrap items-end gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.label.trim() || !f.url.trim()) return;
          updateWork(v.key, (w) => ({ ...w, docs: [...w.docs, { id: newId(), label: f.label.trim(), url: f.url.trim() }] }));
          setF({ label: "", url: "" });
        }}
      >
        <label className="block min-w-[10rem] flex-1"><span className={label}>Nama dokumen</span><input className={input} maxLength={200} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="Mis. Akta pendirian" /></label>
        <label className="block min-w-[14rem] flex-[2]"><span className={label}>Tautan / jalur berkas</span><input className={input} maxLength={1000} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://… atau E:\Dokumen\akta.pdf" /></label>
        <button type="submit" className={btnPrimary} disabled={!f.label.trim() || !f.url.trim()}>+ Dokumen</button>
      </form>
      {!docs.length && <p className="text-sm italic text-umber">Belum ada dokumen.</p>}
      <ul className="space-y-2">
        {docs.map((d) => (
          <li key={d.id} className={`${card} flex items-center gap-3 text-sm`}>
            <span aria-hidden>▤</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{d.label}</p>
              {isWeb(d.url) ? (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="break-all text-xs">{d.url}</a>
              ) : (
                <p className="break-all text-xs text-umber">{d.url}</p>
              )}
            </div>
            {!isWeb(d.url) && (
              <button type="button" className={mini} onClick={() => void navigator.clipboard?.writeText(d.url).then(() => setCopied(d.id))}>{copied === d.id ? "Tersalin" : "Salin"}</button>
            )}
            <button type="button" className={mini} onClick={() => updateWork(v.key, (w) => ({ ...w, docs: w.docs.filter((x) => x.id !== d.id) }))}>Hapus</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
