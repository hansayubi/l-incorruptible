import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ActionResult, TimelineYear } from "../src/lib/types.ts";
import {
  CANVAS_KEYS,
  DATE_RE,
  HORIZONS,
  STAGE_IDS,
  isPeriodFor,
  slugKey,
  type Canvas,
  type Goal,
  type Horizon,
  type IncubatorWork,
  type TlInfo,
  type VenturePublic,
  type VentureWork,
} from "../src/lib/incubator-work.ts";
import { cleanKind, levelOf } from "../src/lib/timeline-levels.ts";
import { assertAdmin } from "./guard.ts";
import { getIncubatorWork, writeIncubatorWork } from "./private-data.ts";
import { deleteTimelineEntryById, getTimelineEntryById, upsertTimelineEntryById } from "./public-content.ts";

// Dasbor Inkubasi AYUBI Group (/ayubi-group, mode admin).
// PUBLIK: tahap & tonggak tiap usaha → content/profile.json (ikut Publish). PRIVAT: tugas, kanvas, KPI, catatan, risiko, dokumen → private/incubator.json.
const PROFILE = () => path.join(process.cwd(), "content", "profile.json");
const ORG = "AYUBI Group";

type Loc = string | Record<string, string>;
type Item = { title: Loc; stage?: string; milestones?: unknown; [k: string]: unknown };
type ProfileFile = { projects: { sections: { org?: Loc; groups: { items: Item[] }[] }[] } };

const en = (v: Loc | undefined) => (typeof v === "string" ? v : (v?.en ?? ""));

function readProfile(): { data: ProfileFile; crlf: boolean } {
  const raw = readFileSync(PROFILE(), "utf-8");
  return { data: JSON.parse(raw) as ProfileFile, crlf: raw.includes("\r\n") };
}

function ventureItems(data: ProfileFile): Item[] {
  const section = data.projects.sections.find((s) => en(s.org) === ORG);
  return section ? section.groups.flatMap((g) => g.items) : [];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const date = (v: unknown) => (typeof v === "string" && DATE_RE.test(v) ? v : undefined);
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : Math.random().toString(36).slice(2, 12));
const lvl = (v: unknown): 1 | 2 | 3 => (v === 1 || v === 2 || v === 3 ? v : 2);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function cleanMilestones(v: unknown) {
  return list(v, 30)
    .map((m) => {
      const o = (m ?? {}) as Record<string, unknown>;
      const d = date(o.date);
      const label = str(o.label, 120);
      return d && label ? { date: d, label, ...(o.done === true ? { done: true } : {}) } : null;
    })
    .filter((m): m is NonNullable<typeof m> => !!m)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Tahap & tonggak publik semua usaha, dibaca langsung dari disk (bundel dev bisa tertinggal karena HMR ditahan). */
export function getVenturesPublic(): Record<string, VenturePublic> {
  assertAdmin();
  const out: Record<string, VenturePublic> = {};
  for (const it of ventureItems(readProfile().data)) {
    out[slugKey(en(it.title))] = {
      ...(STAGE_IDS.includes(it.stage as never) ? { stage: it.stage as VenturePublic["stage"] } : {}),
      milestones: cleanMilestones(it.milestones),
    };
  }
  return out;
}

export function updateVenturePublic(raw: unknown): ActionResult & { pub?: VenturePublic } {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const key = str(i.key, 60);
  const { data, crlf } = readProfile();
  const item = ventureItems(data).find((it) => slugKey(en(it.title)) === key);
  if (!item) throw new Error("Usaha tidak ditemukan di Commercial Projects.");
  if ("stage" in i) {
    if (STAGE_IDS.includes(i.stage as never)) item.stage = i.stage as string;
    else delete item.stage;
  }
  if ("milestones" in i) {
    const ms = cleanMilestones(i.milestones);
    if (ms.length) item.milestones = ms;
    else delete item.milestones;
  }
  delete item.milestone; // bentuk lama (satu tonggak), tak dipakai lagi
  delete item.checklist;
  const text = JSON.stringify(data, null, 2) + "\n";
  const tmp = PROFILE() + ".tmp";
  writeFileSync(tmp, crlf ? text.replace(/\n/g, "\r\n") : text);
  renameSync(tmp, PROFILE());
  return { ok: true, message: "Tersimpan di profil publik (online setelah Publish).", pub: getVenturesPublic()[key] };
}

const GOAL_STATUS = ["planned", "ongoing", "done", "cancelled"] as const;
const ID_RE = /^[\w-]{1,64}$/;

/** Sasaran Planning (grup atau usaha): horizon & periode harus cocok, selebihnya dibatasi ukurannya. */
function cleanGoals(v: unknown): Goal[] {
  const seen = new Set<string>();
  const out: Goal[] = [];
  for (const raw of list(v, 500)) {
    const g = (raw ?? {}) as Record<string, unknown>;
    const horizon = HORIZONS.find((h) => h.id === g.horizon)?.id as Horizon | undefined;
    const period = str(g.period, 12);
    const title = str(g.title, 200);
    if (!horizon || !title || !isPeriodFor(horizon, period)) continue;
    const gid = id(g.id);
    if (seen.has(gid)) continue;
    seen.add(gid);
    const tl = (g.timeline ?? null) as Record<string, unknown> | null;
    out.push({
      id: gid,
      horizon,
      period,
      title,
      ...(str(g.note, 4000) ? { note: str(g.note, 4000) } : {}),
      status: GOAL_STATUS.find((x) => x === g.status) ?? "planned",
      ...(date(g.due) ? { due: date(g.due) } : {}),
      ...(typeof g.parent === "string" && ID_RE.test(g.parent) && g.parent !== gid ? { parent: g.parent } : {}),
      ...(typeof g.kpi === "string" && ID_RE.test(g.kpi) ? { kpi: g.kpi } : {}),
      ...(tl && typeof tl.id === "string" && ID_RE.test(tl.id) ? { timeline: { id: tl.id, kind: cleanKind(tl.kind), level: levelOf(tl.level, cleanKind(tl.kind)).id } } : {}),
      ...(g.milestone === true ? { milestone: true } : {}),
    });
  }
  return out;
}

function cleanVenture(v: unknown): VentureWork {
  const o = (v ?? {}) as Record<string, unknown>;
  const canvasIn = (o.canvas ?? {}) as Record<string, unknown>;
  const canvas: Canvas = {};
  for (const c of CANVAS_KEYS) {
    const t = str(canvasIn[c.k], 4000);
    if (t) canvas[c.k] = t;
  }
  const rec = (x: unknown) => (x ?? {}) as Record<string, unknown>;
  return {
    tasks: list(o.tasks, 1000)
      .map(rec)
      .filter((t) => str(t.title, 300))
      .map((t) => ({
        id: id(t.id),
        title: str(t.title, 300),
        status: t.status === "doing" || t.status === "done" ? t.status : "todo",
        ...(date(t.due) ? { due: date(t.due) } : {}),
        priority: lvl(t.priority),
        ...(str(t.note, 2000) ? { note: str(t.note, 2000) } : {}),
        ...(typeof t.goal === "string" && ID_RE.test(t.goal) ? { goal: t.goal } : {}),
      })),
    canvas,
    kpis: list(o.kpis, 100)
      .map(rec)
      .filter((k) => str(k.name, 120))
      .map((k) => ({
        id: id(k.id),
        name: str(k.name, 120),
        unit: str(k.unit, 30),
        target: num(k.target),
        direction: k.direction === "down" ? "down" : "up",
        readings: list(k.readings, 2000)
          .map(rec)
          .filter((r) => date(r.date))
          .map((r) => ({ date: date(r.date)!, value: num(r.value) })),
      })),
    notes: list(o.notes, 2000)
      .map(rec)
      .filter((n) => str(n.text, 10000))
      .map((n) => ({
        id: id(n.id),
        date: date(n.date) ?? new Date().toISOString().slice(0, 10),
        kind: n.kind === "decision" || n.kind === "meeting" ? n.kind : "idea",
        text: str(n.text, 10000),
      })),
    risks: list(o.risks, 300)
      .map(rec)
      .filter((r) => str(r.text, 500))
      .map((r) => ({ id: id(r.id), text: str(r.text, 500), impact: lvl(r.impact), likelihood: lvl(r.likelihood), mitigation: str(r.mitigation, 2000), ...(r.closed === true ? { closed: true } : {}) })),
    docs: list(o.docs, 300)
      .map(rec)
      .filter((d) => str(d.label, 200) && str(d.url, 1000))
      .map((d) => ({ id: id(d.id), label: str(d.label, 200), url: str(d.url, 1000) })),
    goals: cleanGoals(o.goals),
  } as VentureWork;
}

/** Catatan Timeline yang dirujuk sasaran (id → jenis, level, status, tanggal) — dibaca dari content/timeline.json. */
function timelineInfo(work: IncubatorWork): Record<string, TlInfo> {
  const wanted = new Set<string>();
  for (const g of work.group?.goals ?? []) if (g.timeline) wanted.add(g.timeline.id);
  for (const w of Object.values(work.ventures ?? {})) for (const g of w.goals ?? []) if (g.timeline) wanted.add(g.timeline.id);
  const out: Record<string, TlInfo> = {};
  if (!wanted.size) return out;
  let data: TimelineYear[] = [];
  try {
    data = JSON.parse(readFileSync(path.join(process.cwd(), "content", "timeline.json"), "utf-8")) as TimelineYear[];
  } catch {
    return out;
  }
  for (const y of data) {
    for (const e of y.entries) {
      if (e.id && wanted.has(e.id)) out[e.id] = { kind: e.kind, level: e.level, status: e.status, date: e.date, year: y.year };
    }
  }
  return out;
}

export function getIncubator(): { work: IncubatorWork; pub: Record<string, VenturePublic>; tl: Record<string, TlInfo> } {
  assertAdmin();
  const work = getIncubatorWork() as IncubatorWork;
  return { work, pub: getVenturesPublic(), tl: timelineInfo(work) };
}

/** Kirim sasaran ke Timeline publik (content/timeline.json): buat/perbarui (`remove` tidak diisi) atau cabut (`remove: true`).
 *  Jenis & level diatur pengguna; bidang = Bisnis. Judul: ID + EN (EN kosong → memakai teks ID; bahasa lain mengikuti cadangan EN). */
export function syncGoalTimeline(raw: unknown): ActionResult & { id?: string; kind?: string; level?: string } {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const oldId = typeof i.id === "string" && ID_RE.test(i.id) ? i.id : undefined;
  if (i.remove === true) {
    if (oldId) {
      try {
        deleteTimelineEntryById(oldId);
      } catch {
        /* sudah dihapus dari Timeline */
      }
    }
    return { ok: true, message: "Dicabut dari Timeline." };
  }
  const titleId = str(i.titleId, 200);
  if (!titleId) throw new Error("Judul (ID) wajib diisi.");
  const d = date(i.date);
  if (!d) throw new Error("Tanggal wajib diisi (YYYY-MM-DD).");
  const kind = cleanKind(i.kind);
  const level = levelOf(i.level, kind).id;
  const note = str(i.note, 4000);
  const entryId = oldId ?? randomUUID();
  const existing = oldId ? getTimelineEntryById(oldId)?.entry : undefined;
  const prevTitle = (existing && typeof existing.title === "object" ? existing.title : {}) as Record<string, string>;
  const titleEn = str(i.titleEn, 200) || prevTitle.en || titleId; // EN kosong: pertahankan EN lama, atau pakai teks ID
  const entry = {
    ...(existing ?? {}),
    id: entryId,
    title: { ...prevTitle, id: titleId, en: titleEn },
    description: existing?.description && Object.keys(existing.description as object).length ? existing.description : note ? { id: note, en: note } : {},
    date: d,
    kind,
    level,
    area: existing?.area ?? "business",
  } as NonNullable<typeof existing>;
  upsertTimelineEntryById(entryId, entry, Number(d.slice(0, 4)));
  return { ok: true, message: oldId ? "Catatan Timeline diperbarui." : "Ditambahkan ke Timeline (online setelah Publish).", id: entryId, kind, level };
}

export function saveIncubatorWork(raw: unknown): ActionResult {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const ventures: Record<string, VentureWork> = {};
  const src = (i.ventures ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(src).slice(0, 100)) {
    if (/^[\w-]{1,60}$/.test(k)) ventures[k] = cleanVenture(v);
  }
  const group = i.group && typeof i.group === "object" ? { goals: cleanGoals((i.group as Record<string, unknown>).goals) } : undefined;
  writeIncubatorWork({ ventures, ...(group ? { group } : {}), updatedAt: Date.now() });
  return { ok: true, message: "Tersimpan." };
}
