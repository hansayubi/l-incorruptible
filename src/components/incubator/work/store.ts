import { useSyncExternalStore } from "react";
import { adminApi } from "@/lib/admin-api";
import { emptyWork, wibDate, type Goal, type GoalCtx, type IncubatorWork, type TlInfo, type VenturePublic, type VentureWork } from "@/lib/incubator-work";
import { useServerNow } from "@/lib/server-time";

// State alat kerja Inkubasi (MODE ADMIN). Privat → PUT /incubator/private (debounce 800 ms, coba lagi 8 dtk bila gagal);
// publik (tahap & tonggak) → POST /incubator/venture seketika (profile.json; HMR ditahan server agar halaman tak reload).
type State = {
  status: "loading" | "ready" | "error";
  work: IncubatorWork;
  pub: Record<string, VenturePublic>;
  /** catatan Timeline yang dirujuk sasaran (id → info) */
  tl: Record<string, TlInfo>;
  save: "idle" | "saving" | "saved" | "error";
  msg?: string;
};

let state: State = { status: "loading", work: { ventures: {}, updatedAt: 0 }, pub: {}, tl: {}, save: "idle" };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

let started = false;
export function loadIncubator() {
  if (started) return;
  started = true;
  adminApi
    .getIncubator()
    .then((r) => set({ status: "ready", work: { ventures: r.work?.ventures ?? {}, ...(r.work?.group ? { group: r.work.group } : {}), updatedAt: r.work?.updatedAt ?? 0 }, pub: r.pub ?? {}, tl: r.tl ?? {} }))
    .catch((e: unknown) => {
      started = false;
      set({ status: "error", msg: `${e instanceof Error ? e.message : String(e)} — restart dev server bila API baru belum aktif.` });
    });
}

export const useIncubator = () => useSyncExternalStore(subscribe, () => state, () => state);
export const workOf = (s: State, key: string): VentureWork => ({ ...emptyWork(), ...s.work.ventures[key] });

let timer: ReturnType<typeof setTimeout> | undefined;
let pending = false;

async function flush() {
  timer = undefined;
  const snapshot = state.work;
  const r = await adminApi.saveIncubatorWork(snapshot);
  if (state.work !== snapshot) return; // ada perubahan baru → simpan berikutnya sudah dijadwalkan
  pending = !r.ok;
  set({ save: r.ok ? "saved" : "error", msg: r.ok ? undefined : r.message });
  if (!r.ok) timer = setTimeout(flush, 8000);
}

function schedule(work: IncubatorWork) {
  set({ work, save: "saving" });
  pending = true;
  clearTimeout(timer);
  timer = setTimeout(flush, 800);
}

/** Ubah data privat satu usaha (fungsi murni → state baru) lalu jadwalkan simpan. */
export function updateWork(key: string, fn: (w: VentureWork) => VentureWork) {
  schedule({ ...state.work, ventures: { ...state.work.ventures, [key]: fn(workOf(state, key)) }, updatedAt: Date.now() });
}

export const groupGoals = (s: State): Goal[] => s.work.group?.goals ?? [];

/** Ubah sasaran Planning tingkat grup. */
export function updateGroupGoals(fn: (g: Goal[]) => Goal[]) {
  schedule({ ...state.work, group: { goals: fn(groupGoals(state)) }, updatedAt: Date.now() });
}

/** Semua sasaran, tugas, KPI lintas grup & usaha (konteks penghitung kemajuan). */
export function goalCtx(s: State): GoalCtx {
  const ws = Object.values(s.work.ventures);
  return { goals: [...groupGoals(s), ...ws.flatMap((w) => w.goals ?? [])], tasks: ws.flatMap((w) => w.tasks ?? []), kpis: ws.flatMap((w) => w.kpis ?? []) };
}

/** Simpan info catatan Timeline sebuah sasaran (setelah kirim/cabut). */
export function setTl(id: string, info: TlInfo | null) {
  const tl = { ...state.tl };
  if (info) tl[id] = info;
  else delete tl[id];
  set({ tl });
}

/** Simpan tahap/tonggak publik (optimistis; dikembalikan bila gagal). */
export async function savePublic(key: string, patch: Omit<Partial<VenturePublic>, "stage"> & { stage?: VenturePublic["stage"] | null }) {
  const before = state.pub[key] ?? {};
  const optimistic: VenturePublic = { ...before, ...patch, stage: patch.stage === null ? undefined : (patch.stage ?? before.stage) };
  set({ pub: { ...state.pub, [key]: optimistic }, save: "saving" });
  const r = await adminApi.saveVenturePublic({ key, ...patch });
  if (r.ok && r.pub) set({ pub: { ...state.pub, [key]: r.pub }, save: "saved", msg: undefined });
  else set({ pub: { ...state.pub, [key]: before }, save: "error", msg: r.message });
}

// Menutup tab saat simpan tertunda: kirim sekali lagi (keepalive).
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (!pending) return;
    void fetch("/api/admin/incubator/private", { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(state.work) });
  });
}

/** Tanggal hari ini (WIB); null sebelum jam server siap. */
export function useToday(): string | null {
  const now = useServerNow();
  return now == null ? null : wibDate(now);
}

export const newId = () => crypto.randomUUID();

/** Unduh teks sebagai berkas. */
export function download(name: string, text: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
