import { useState } from "react";
import type { Venture } from "@/lib/incubator";
import { kpiLatest, kpiProgress, type Kpi } from "@/lib/incubator-work";
import { newId, updateWork, useIncubator, useToday, workOf } from "./store";
import { btnPrimary, card, input, label, mini } from "./ui-classes";

function Spark({ k }: { k: Kpi }) {
  const pts = [...k.readings].sort((a, b) => a.date.localeCompare(b.date)).slice(-24);
  if (pts.length < 2) return <span className="text-xs italic text-umber">Butuh ≥ 2 nilai untuk grafik.</span>;
  const vals = pts.map((p) => p.value);
  const lo = Math.min(...vals, k.target);
  const hi = Math.max(...vals, k.target);
  const y = (v: number) => 28 - ((v - lo) / (hi - lo || 1)) * 24;
  const x = (i: number) => (i / (pts.length - 1)) * 160;
  return (
    <svg viewBox="0 0 160 32" className="h-8 w-40" role="img" aria-label={`Grafik ${k.name}`}>
      <line x1="0" x2="160" y1={y(k.target)} y2={y(k.target)} stroke="currentColor" strokeDasharray="3 3" className="text-brass" />
      <polyline fill="none" strokeWidth="2" className="stroke-moss" points={pts.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} />
    </svg>
  );
}

/** Sasaran & KPI per usaha (privat): target, arah, pencatatan nilai berkala. */
export default function Kpis({ v }: { v: Venture }) {
  const s = useIncubator();
  const today = useToday();
  const kpis = workOf(s, v.key).kpis;
  const [f, setF] = useState({ name: "", unit: "", target: "", direction: "up" as Kpi["direction"] });
  const [read, setRead] = useState<Record<string, { date: string; value: string }>>({});

  const patch = (id: string, fn: (k: Kpi) => Kpi) => updateWork(v.key, (w) => ({ ...w, kpis: w.kpis.map((k) => (k.id === id ? fn(k) : k)) }));

  return (
    <div className="space-y-4">
      <form
        className={`${card} flex flex-wrap items-end gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.name.trim()) return;
          updateWork(v.key, (w) => ({ ...w, kpis: [...w.kpis, { id: newId(), name: f.name.trim(), unit: f.unit.trim(), target: Number(f.target) || 0, direction: f.direction, readings: [] }] }));
          setF({ name: "", unit: "", target: "", direction: "up" });
        }}
      >
        <label className="block min-w-[10rem] flex-1"><span className={label}>Nama KPI</span><input className={input} value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Mis. Pelanggan aktif" /></label>
        <label className="block w-24"><span className={label}>Satuan</span><input className={input} value={f.unit} maxLength={30} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="orang" /></label>
        <label className="block w-28"><span className={label}>Target</span><input type="number" className={input} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></label>
        <label className="block"><span className={label}>Arah</span>
          <select className={input} value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value as Kpi["direction"] })}>
            <option value="up">Makin besar makin baik</option>
            <option value="down">Makin kecil makin baik</option>
          </select>
        </label>
        <button type="submit" className={btnPrimary} disabled={!f.name.trim()}>+ KPI</button>
      </form>

      {!kpis.length && <p className="text-sm italic text-umber">Belum ada KPI. Tambahkan sasaran terukur, mis. pelanggan, pesanan, atau margin.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {kpis.map((k) => {
          const last = kpiLatest(k);
          const pct = kpiProgress(k);
          const r = read[k.id] ?? { date: today ?? "", value: "" };
          return (
            <section key={k.id} className={card}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{k.name}</h3>
                  <p className="text-xs text-umber">Target {k.target} {k.unit} · {k.direction === "up" ? "naik" : "turun"}</p>
                </div>
                <button type="button" className={mini} onClick={() => updateWork(v.key, (w) => ({ ...w, kpis: w.kpis.filter((x) => x.id !== k.id) }))}>Hapus</button>
              </div>
              <p className="mt-2 font-display text-2xl font-bold">{last ? last.value : "—"} <span className="text-sm font-normal text-umber">{k.unit}</span></p>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden bg-fog"><div className="h-full bg-moss" style={{ width: `${pct ?? 0}%` }} /></div>
                <span className="w-10 text-right text-xs tabular-nums">{pct == null ? "—" : `${pct}%`}</span>
              </div>
              <div className="mt-2 text-moss"><Spark k={k} /></div>
              <form
                className="mt-3 flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!r.date || r.value === "" || Number.isNaN(Number(r.value))) return;
                  patch(k.id, (x) => ({ ...x, readings: [...x.readings.filter((y) => y.date !== r.date), { date: r.date, value: Number(r.value) }] }));
                  setRead({ ...read, [k.id]: { date: r.date, value: "" } });
                }}
              >
                <label className="block"><span className={label}>Tanggal</span><input type="date" className={input} value={r.date} onChange={(e) => setRead({ ...read, [k.id]: { ...r, date: e.target.value } })} /></label>
                <label className="block w-24"><span className={label}>Nilai</span><input type="number" step="any" className={input} value={r.value} onChange={(e) => setRead({ ...read, [k.id]: { ...r, value: e.target.value } })} /></label>
                <button type="submit" className={btnPrimary}>+ Catat</button>
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}
