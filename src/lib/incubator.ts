import type { Localized } from "@/lib/i18n";
import type { Project } from "@/lib/types";

// Dasbor Inkubasi Perusahaan (/ayubi-group). Murni: tanpa Date.now / window (aman untuk prerender).
export type Stage = NonNullable<Project["stage"]>;
export type Milestone = NonNullable<Project["milestones"]>[number];

export const STAGES = [
  { id: "idea", k: "inc.s.idea" },
  { id: "validate", k: "inc.s.validate" },
  { id: "prototype", k: "inc.s.prototype" },
  { id: "launch", k: "inc.s.launch" },
  { id: "grow", k: "inc.s.grow" },
] as const satisfies readonly { id: Stage; k: string }[];

export type Venture = {
  n: number; // 1..N (urutan di Commercial Projects)
  key: string; // judul EN di-slug (kunci data admin)
  title: Localized;
  tagline?: Localized;
  body?: Localized;
  points?: Project["points"];
  to?: string;
  group?: Localized;
  stage?: Stage;
  milestones?: Milestone[];
};

/** Indeks tahap 0..4, atau -1 bila belum ditetapkan. */
export const stageIndex = (s: Stage | undefined) => (s ? STAGES.findIndex((x) => x.id === s) : -1);

/** Kemajuan satu usaha 0..100 (tahap 1 dari 5 = 20%); null bila belum bertahap. */
export function stagePct(s: Stage | undefined): number | null {
  const i = stageIndex(s);
  return i < 0 ? null : ((i + 1) / STAGES.length) * 100;
}

export const isLaunched = (v: Venture) => stageIndex(v.stage) >= stageIndex("launch");

export function programSummary(ventures: Venture[]) {
  const staged = ventures.filter((v) => v.stage);
  const launched = staged.filter(isLaunched).length;
  const pct = staged.length ? Math.round(staged.reduce((a, v) => a + (stagePct(v.stage) ?? 0), 0) / staged.length) : null;
  return { total: ventures.length, staged: staged.length, launched, inProgress: staged.length - launched, pct };
}

export type DatedMilestone = { v: Venture; m: Milestone };

/** Semua tonggak bertanggal dari semua usaha, terurut naik. */
export function milestonesOf(ventures: Venture[]): DatedMilestone[] {
  return ventures
    .flatMap((v) => (v.milestones ?? []).filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date)).map((m) => ({ v, m })))
    .sort((a, b) => a.m.date.localeCompare(b.m.date));
}
