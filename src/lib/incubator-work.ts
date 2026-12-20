// Alat kerja dasbor Inkubasi AYUBI Group (MODE ADMIN). Data privat → private/incubator.json lewat API dev.
// Berkas ini MURNI (tanpa import runtime) karena juga dipakai server/incubator.ts untuk validasi.

export type TaskStatus = "todo" | "doing" | "done";
export type Task = { id: string; title: string; status: TaskStatus; due?: string; priority: 1 | 2 | 3; note?: string; /** id sasaran Planning yang diturunkan jadi tugas ini */ goal?: string };
export type Kpi = { id: string; name: string; unit: string; target: number; direction: "up" | "down"; readings: { date: string; value: number }[] };
export type NoteKind = "decision" | "meeting" | "idea";
export type Note = { id: string; date: string; kind: NoteKind; text: string };
export type Risk = { id: string; text: string; impact: 1 | 2 | 3; likelihood: 1 | 2 | 3; mitigation: string; closed?: boolean };
export type Doc = { id: string; label: string; url: string };

export const CANVAS_KEYS = [
  { k: "partners", label: "Mitra kunci", hint: "Siapa pemasok/mitra yang dibutuhkan?" },
  { k: "activities", label: "Aktivitas kunci", hint: "Pekerjaan inti yang harus berjalan." },
  { k: "resources", label: "Sumber daya kunci", hint: "Orang, alat, modal, keahlian." },
  { k: "value", label: "Proposisi nilai", hint: "Masalah apa yang diselesaikan & kenapa memilih kita?" },
  { k: "relationships", label: "Hubungan pelanggan", hint: "Cara merawat pelanggan." },
  { k: "channels", label: "Saluran", hint: "Cara pelanggan menemukan & membeli." },
  { k: "segments", label: "Segmen pelanggan", hint: "Untuk siapa usaha ini?" },
  { k: "costs", label: "Struktur biaya", hint: "Biaya terbesar." },
  { k: "revenue", label: "Arus pendapatan", hint: "Dari mana uang masuk?" },
] as const;
export type CanvasKey = (typeof CANVAS_KEYS)[number]["k"];
export type Canvas = Partial<Record<CanvasKey, string>>;

// ---- PLANNING berjenjang: 10 thn · 5 thn · 1 thn · 6 bln · 3 bln (periode KALENDER) ----
export const HORIZONS = [
  { id: "10y", label: "10 Tahun" },
  { id: "5y", label: "5 Tahun" },
  { id: "1y", label: "1 Tahun" },
  { id: "6m", label: "6 Bulan" },
  { id: "3m", label: "3 Bulan" },
] as const;
export type Horizon = (typeof HORIZONS)[number]["id"];
export const horizonRank = (h: Horizon) => HORIZONS.findIndex((x) => x.id === h); // 0 = terpanjang
export type GoalStatus = "planned" | "ongoing" | "done" | "cancelled";
export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = { planned: "Rencana", ongoing: "Berjalan", done: "Selesai", cancelled: "Batal" };
export type Goal = {
  id: string;
  horizon: Horizon;
  /** "2027-Q1" | "2027-H1" | "2027" | "2027-2031" | "2027-2036" */
  period: string;
  title: string;
  note?: string;
  status: GoalStatus;
  due?: string;
  /** id sasaran induk (horizon lebih panjang; sasaran usaha boleh menunjuk sasaran grup) */
  parent?: string;
  /** id KPI usaha yang menentukan kemajuan */
  kpi?: string;
  /** catatan Timeline hasil "Tambahkan ke Timeline" */
  timeline?: { id: string; kind: string; level: string };
  /** sudah dijadikan tonggak publik */
  milestone?: boolean;
};

export type VentureWork = { tasks: Task[]; canvas: Canvas; kpis: Kpi[]; notes: Note[]; risks: Risk[]; docs: Doc[]; goals: Goal[] };
export type IncubatorWork = { ventures: Record<string, VentureWork>; group?: { goals: Goal[] }; updatedAt: number };
/** Info catatan Timeline yang dirujuk sasaran (dibaca server dari content/timeline.json). */
export type TlInfo = { kind?: string; level?: string; status?: string; date?: string; year: number };

export const STAGE_IDS = ["idea", "validate", "prototype", "launch", "grow"] as const;
export type PublicMilestone = { date: string; label: string; done?: boolean };
export type VenturePublic = { stage?: (typeof STAGE_IDS)[number]; milestones?: PublicMilestone[] };

export const emptyWork = (): VentureWork => ({ tasks: [], canvas: {}, kpis: [], notes: [], risks: [], docs: [], goals: [] });

/** Kunci stabil usaha = judul EN diubah jadi slug ("Art Flows ON" → "art-flows-on"). */
export const slugKey = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .slice(0, 60) || "venture";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal hari ini menurut WIB dari epoch ms. */
export const wibDate = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

export function addDays(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const isOverdue = (t: Task, today: string) => t.status !== "done" && !!t.due && t.due < today;
export const riskScore = (r: Risk) => r.impact * r.likelihood;

export const kpiLatest = (k: Kpi) => [...k.readings].sort((a, b) => a.date.localeCompare(b.date)).at(-1);

/** Capaian KPI 0..100 (null bila belum ada nilai/target). Arah "down" = makin kecil makin baik. */
export function kpiProgress(k: Kpi): number | null {
  const last = kpiLatest(k);
  if (!last || !k.target) return null;
  const p = k.direction === "up" ? last.value / k.target : last.value <= k.target ? 1 : k.target / last.value;
  return Math.max(0, Math.min(100, Math.round(p * 100)));
}

const pad = (n: number) => String(n).padStart(2, "0");
const PERIOD_RE = { q: /^(\d{4})-Q([1-4])$/, h: /^(\d{4})-H([12])$/, y: /^(\d{4})$/, r: /^(\d{4})-(\d{4})$/ };

/** Periode kalender yang memuat `date` (YYYY-MM-DD). 5/10 tahun: mulai di `startYear` (bawaan tahun `date`). */
export function periodOf(h: Horizon, date: string, startYear?: number): string {
  const y = +date.slice(0, 4);
  const m = +date.slice(5, 7);
  if (h === "3m") return `${y}-Q${Math.ceil(m / 3)}`;
  if (h === "6m") return `${y}-H${m <= 6 ? 1 : 2}`;
  if (h === "1y") return `${y}`;
  const s = startYear ?? y;
  return `${s}-${s + (h === "5y" ? 4 : 9)}`;
}

/** Periode sah untuk horizon itu? (validasi server) */
export function isPeriodFor(h: Horizon, p: string): boolean {
  if (h === "3m") return PERIOD_RE.q.test(p);
  if (h === "6m") return PERIOD_RE.h.test(p);
  if (h === "1y") return PERIOD_RE.y.test(p);
  const m = PERIOD_RE.r.exec(p);
  return !!m && +m[2] - +m[1] === (h === "5y" ? 4 : 9);
}

/** Awal & akhir periode (YYYY-MM-DD, inklusif). */
export function periodRange(p: string): { from: string; to: string } {
  let m = PERIOD_RE.q.exec(p);
  if (m) {
    const q = +m[2];
    return { from: `${m[1]}-${pad(q * 3 - 2)}-01`, to: `${m[1]}-${pad(q * 3)}-${q === 1 || q === 4 ? "31" : "30"}` };
  }
  m = PERIOD_RE.h.exec(p);
  if (m) return +m[2] === 1 ? { from: `${m[1]}-01-01`, to: `${m[1]}-06-30` } : { from: `${m[1]}-07-01`, to: `${m[1]}-12-31` };
  m = PERIOD_RE.r.exec(p);
  if (m) return { from: `${m[1]}-01-01`, to: `${m[2]}-12-31` };
  return { from: `${p}-01-01`, to: `${p}-12-31` };
}

export function periodLabel(p: string): string {
  let m = PERIOD_RE.q.exec(p);
  if (m) return `Kuartal ${m[2]} ${m[1]}`;
  m = PERIOD_RE.h.exec(p);
  if (m) return `Semester ${m[2]} ${m[1]}`;
  m = PERIOD_RE.r.exec(p);
  return m ? `${m[1]}–${m[2]}` : p;
}

/** Periode sebelum (-1) / sesudah (+1) dengan horizon yang sama. */
export function stepPeriod(p: string, d: -1 | 1): string {
  let m = PERIOD_RE.q.exec(p);
  if (m) {
    const i = +m[1] * 4 + (+m[2] - 1) + d;
    return `${Math.floor(i / 4)}-Q${(i % 4) + 1}`;
  }
  m = PERIOD_RE.h.exec(p);
  if (m) {
    const i = +m[1] * 2 + (+m[2] - 1) + d;
    return `${Math.floor(i / 2)}-H${(i % 2) + 1}`;
  }
  m = PERIOD_RE.r.exec(p);
  if (m) {
    const span = +m[2] - +m[1] + 1;
    return `${+m[1] + d * span}-${+m[2] + d * span}`;
  }
  return String(+p + d);
}

/** Periode-periode `h` yang seluruhnya berada di dalam periode `parent` (untuk sasaran turunan). */
export function periodsWithin(parent: string, h: Horizon): string[] {
  const r = periodRange(parent);
  const y0 = +r.from.slice(0, 4);
  const y1 = +r.to.slice(0, 4);
  const out: string[] = [];
  for (let y = y0; y <= y1; y++) {
    if (h === "1y") out.push(`${y}`);
    else if (h === "6m") out.push(`${y}-H1`, `${y}-H2`);
    else if (h === "3m") out.push(`${y}-Q1`, `${y}-Q2`, `${y}-Q3`, `${y}-Q4`);
    else if (h === "5y" && (y - y0) % 5 === 0 && y + 4 <= y1) out.push(`${y}-${y + 4}`);
  }
  return out.filter((p) => {
    const x = periodRange(p);
    return x.from >= r.from && x.to <= r.to;
  });
}

export type GoalCtx = { goals: Goal[]; tasks: Task[]; kpis: Kpi[] };

/** Kemajuan sasaran 0..100: selesai = 100; KPI tertaut; selain itu rata-rata (sasaran turunan + tugas tertaut); tanpa keduanya 0. */
export function goalProgress(g: Goal, ctx: GoalCtx, depth = 0): number {
  if (g.status === "done") return 100;
  if (g.kpi) {
    const k = ctx.kpis.find((x) => x.id === g.kpi);
    const p = k ? kpiProgress(k) : null;
    if (p != null) return p;
  }
  const parts: number[] = [];
  if (depth < 6) for (const c of ctx.goals) if (c.parent === g.id && c.status !== "cancelled") parts.push(goalProgress(c, ctx, depth + 1));
  const ts = ctx.tasks.filter((t) => t.goal === g.id);
  if (ts.length) parts.push((ts.filter((t) => t.status === "done").length / ts.length) * 100);
  return parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : 0;
}

/** Tenggat sasaran (kolom `due` atau akhir periodenya). */
export const goalDue = (g: Goal) => g.due ?? periodRange(g.period).to;

/** Rencana Markdown: per horizon → periode → sasaran (turunan menjorok). */
export function exportPlanMarkdown(name: string, goals: Goal[], ctx: GoalCtx): string {
  const out: string[] = [`# Planning — ${name}`, ""];
  const line = (g: Goal, ind: number): string[] => [
    `${"  ".repeat(ind)}- [${g.status === "done" ? "x" : " "}] ${g.title} — ${GOAL_STATUS_LABEL[g.status]}, ${goalProgress(g, ctx)}%, tenggat ${goalDue(g)}${g.note ? ` — ${g.note.replace(/\n+/g, " ")}` : ""}`,
    ...goals.filter((c) => c.parent === g.id).flatMap((c) => line(c, ind + 1)),
  ];
  for (const h of HORIZONS) {
    const hs = goals.filter((g) => g.horizon === h.id);
    if (!hs.length) continue;
    out.push(`## ${h.label}`);
    for (const p of [...new Set(hs.map((g) => g.period))].sort()) {
      out.push(`### ${periodLabel(p)}`, ...hs.filter((g) => g.period === p).flatMap((g) => line(g, 0)), "");
    }
  }
  return out.join("\n");
}

export const PRIORITY_LABEL: Record<Task["priority"], string> = { 1: "Tinggi", 2: "Sedang", 3: "Rendah" };
export const STATUS_LABEL: Record<TaskStatus, string> = { todo: "Akan", doing: "Dikerjakan", done: "Selesai" };
export const NOTE_LABEL: Record<NoteKind, string> = { decision: "Keputusan", meeting: "Rapat", idea: "Ide" };

/** Ringkasan Markdown satu usaha (untuk diekspor / dibagikan). */
export function exportVentureMarkdown(name: string, stage: string, pub: VenturePublic, w: VentureWork): string {
  const out: string[] = [`# ${name}`, "", `**Tahap:** ${stage}`, ""];
  if (pub.milestones?.length) {
    out.push("## Tonggak", ...pub.milestones.map((m) => `- [${m.done ? "x" : " "}] ${m.date} — ${m.label}`), "");
  }
  out.push("## Business Model Canvas");
  for (const c of CANVAS_KEYS) out.push(`### ${c.label}`, w.canvas[c.k]?.trim() || "—", "");
  if (w.tasks.length) {
    out.push("## Tugas", ...w.tasks.map((t) => `- [${t.status === "done" ? "x" : " "}] ${t.title}${t.due ? ` (tenggat ${t.due})` : ""} — ${STATUS_LABEL[t.status]}, prioritas ${PRIORITY_LABEL[t.priority]}`), "");
  }
  if (w.kpis.length) {
    out.push("## KPI", ...w.kpis.map((k) => `- ${k.name}: ${kpiLatest(k)?.value ?? "—"} / ${k.target} ${k.unit}`), "");
  }
  if (w.risks.length) {
    out.push("## Risiko", ...w.risks.map((r) => `- ${r.closed ? "~~" : ""}${r.text}${r.closed ? "~~" : ""} (skor ${riskScore(r)}) — mitigasi: ${r.mitigation || "—"}`), "");
  }
  if (w.notes.length) out.push("## Catatan", ...w.notes.map((n) => `- ${n.date} · ${NOTE_LABEL[n.kind]}: ${n.text.replace(/\n+/g, " ")}`), "");
  if (w.docs.length) out.push("## Dokumen", ...w.docs.map((d) => `- [${d.label}](${d.url})`), "");
  return out.join("\n");
}
