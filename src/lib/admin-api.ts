import type { Localized } from "./i18n";
import type { ActionResult, CalendarFeed, CalendarStatus, JournalEntry, TimelineEntry, TimelineYear } from "./types";

// Pemanggil API admin di dev server (server/admin-api.ts).
// Hanya dipakai saat isAdmin; di website online endpoint ini tidak ada.
const BASE = "/api/admin";

/** Isi dialog "Publikasikan" jurnal (server/journal-publish.ts). */
export type PublishPayload = {
  id: string;
  series?: string;
  newSeries?: { en: string; id?: string; ja?: string; summary?: { id?: string; en?: string; ja?: string } };
  title: { id?: string; en?: string; ja?: string };
  text: { id?: string; en?: string; ja?: string };
  home: boolean;
  /** "private" = hanya pemilik (tersimpan di private/, tampil di dev saja); bawaan publik. */
  visibility?: "public" | "private";
  /** Catat juga di Timeline (jenis + level); null/tanpa = tidak (atau cabut catatan yang sudah ada). */
  timeline?: { kind: string; level: string } | null;
};

/** Kolom Life Plan opsional pada catatan timeline. */
export type TimelineListItem = { id?: string; year: number; index: number; date?: string; kind?: string; title: Localized; story: boolean };
export type TimelineSaveInput = { id: string; year: number; title: Localized; description: Localized; date?: string; level?: string; kind?: string } & TimelineExtra;
type TimelineExtra = { area?: string; phase?: number; status?: string; reason?: string };

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API admin gagal (${res.status}).`);
  return (await res.json()) as T;
}

// Ubah error jaringan jadi ActionResult supaya UI cukup menampilkan pesannya.
async function action<T extends ActionResult>(path: string, method: string, body?: unknown): Promise<T> {
  try {
    return await call<T>(path, method, body ?? {});
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) } as T;
  }
}

export const adminApi = {
  getJournal: () => call<JournalEntry[]>("/journal"),
  saveTimeline: (data: TimelineYear[]) => action<ActionResult>("/timeline", "PUT", data),
  saveJournalEntry: (input: Partial<JournalEntry> & Pick<JournalEntry, "body">) =>
    action<ActionResult & { id?: string; updatedAt?: string }>("/journal", "POST", input),
  /** Hapus lunak (bisa dipulihkan lewat restoreJournalEntry). */
  deleteJournalEntry: (id: string) => action<ActionResult>(`/journal/${encodeURIComponent(id)}`, "DELETE"),
  restoreJournalEntry: (id: string) => action<ActionResult>(`/journal/${encodeURIComponent(id)}/restore`, "POST"),
  importJournal: (entries: unknown[]) =>
    action<ActionResult & { added?: number; skipped?: number }>("/journal/import", "POST", { entries }),
  uploadJournalImage: (mime: string, data: string) =>
    action<ActionResult & { name?: string }>("/journal/image", "POST", { mime, data }),
  privatePublished: () => call<import("./content").PrivateRecord[]>("/journal/private-published"),
  journalSeries: () => call<{ heading: string; label: string }[]>("/journal/series"),
  publishJournal: (input: PublishPayload) => action<ActionResult & { slug?: string; series?: string }>("/journal/publish", "POST", input),
  updateJournalPublication: (input: PublishPayload) => action<ActionResult & { slug?: string; series?: string }>("/journal/publish/update", "POST", input),
  unpublishJournal: (id: string) => action<ActionResult>("/journal/unpublish", "POST", { id }),
  journalImageUrl: (name: string) => `${BASE}/journal/image/${encodeURIComponent(name)}`,
  saveReading: (slug: string, data: { read: number[]; notes: Record<string, string> }) =>
    action<ActionResult>(`/reading/${encodeURIComponent(slug)}`, "PUT", data),
  addEntry: (input: { hobby: string; section: string; title: string; author: string; year?: number; source?: string; sourceLang: string; text: Record<string, string> }) =>
    action<ActionResult & { slug?: string }>("/entry", "POST", input),
  getGamma: () => call<import("./gamma").GammaData>("/gamma"),
  getMindPalace: () => call<import("./mind-palace").MindPalaceData>("/mind-palace"),
  saveMindNote: (input: { previousId?: string; title: string; folder?: string; body: string }) => action<ActionResult & { id?: string }>("/mind-palace/save", "POST", input),
  createMindFolder: (path: string) => action<ActionResult>("/mind-palace/folder", "POST", { path }),
  deleteMindFolder: (path: string) => action<ActionResult>("/mind-palace/folder/delete", "POST", { path }),
  deleteMindNote: (id: string) => action<ActionResult>("/mind-palace/delete", "POST", { id }),
  /** Buka aplikasi desktop lewat shortcut yang terdaftar di server/launch.ts (mis. "monetea"). */
  launchApp: (app: string) => action<ActionResult>("/launch", "POST", { app }),
  // Dasbor Inkubasi AYUBI Group (server/incubator.ts)
  getIncubator: () =>
    call<{ work: import("./incubator-work").IncubatorWork; pub: Record<string, import("./incubator-work").VenturePublic>; tl: Record<string, import("./incubator-work").TlInfo> }>("/incubator"),
  syncGoalTimeline: (input: { id?: string; remove?: boolean; titleId?: string; titleEn?: string; note?: string; date?: string; kind?: string; level?: string }) =>
    action<ActionResult & { id?: string; kind?: string; level?: string }>("/incubator/timeline", "POST", input),
  saveIncubatorWork: (work: import("./incubator-work").IncubatorWork) => action<ActionResult>("/incubator/private", "PUT", work),
  saveVenturePublic: (input: { key: string; stage?: string | null; milestones?: import("./incubator-work").PublicMilestone[] }) =>
    action<ActionResult & { pub?: import("./incubator-work").VenturePublic }>("/incubator/venture", "POST", input),
  getHabits: () => call<{ prayer?: unknown; restraint?: unknown }>("/habits"),
  saveHabits: (data: unknown) => action<ActionResult>("/habits", "PUT", data),
  getQuranProgress: () => call<{ read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> }>("/quran-progress"),
  getQuranExtras: () => call<Record<string, unknown>>("/quran-extras"),
  saveQuranExtras: (data: unknown) => action<ActionResult>("/quran-extras", "PUT", data),
  getActivity: () => call<{ ts: string; kind: "reading" | "learning" | "writing"; text: string }[]>("/activity"),
  saveQuranProgress: (data: { read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> }) =>
    action<ActionResult>("/quran-progress", "PUT", data),
  addTimelineEntry: (input: { year: number; title: Record<string, string>; description: Record<string, string>; date?: string; level?: string; kind?: string } & TimelineExtra) =>
    action<ActionResult>("/timeline/entry", "POST", input),
  updateTimelineEntry: (input: { year: number; index: number; title: Localized; description: Localized; date?: string; level?: string; kind?: string } & TimelineExtra) =>
    action<ActionResult>("/timeline/entry/update", "POST", input),
  importTimelineEntries: (entries: ({ year: number; title: Record<string, string>; description: Record<string, string>; date?: string; level?: string; kind?: string } & TimelineExtra)[]) =>
    action<ActionResult & { added?: number; skipped?: number }>("/timeline/entry/import", "POST", { entries }),
  deleteTimelineEntry: (input: { year: number; index: number }) => action<ActionResult>("/timeline/entry/delete", "POST", input),
  // Editor halaman penuh /timeline/write (menurut id stabil)
  timelineList: () => call<TimelineListItem[]>("/timeline/entries"),
  openTimelineEntry: (ref: { id: string } | { year: number; index: number }) =>
    action<ActionResult & { year?: number; entry?: TimelineEntry }>("/timeline/entry/open", "POST", ref),
  saveTimelineById: (input: TimelineSaveInput) => action<ActionResult & { year?: number }>("/timeline/entry/save", "POST", input),
  removeTimelineById: (id: string) => action<ActionResult>("/timeline/entry/remove", "POST", { id }),
  uploadTimelineImage: (mime: string, data: string) => action<ActionResult & { src?: string }>("/timeline/image", "POST", { mime, data }),
  publish: () => action<ActionResult>("/publish", "POST"),
  // Google Calendar & Tasks (server/google-calendar.ts)
  calendarStatus: () => call<CalendarStatus>("/calendar/status"),
  calendarFeed: (from: string, to: string) =>
    call<CalendarFeed & { ok?: boolean; message?: string }>(
      `/calendar/feed?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
  /** Halaman login Google Tasks (navigasi biasa, bukan fetch). */
  googleAuthHref: BASE + "/google/auth",
};
