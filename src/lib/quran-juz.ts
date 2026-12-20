import juzJson from "../../content/quran-juz.json";

// Batas 30 juz (surat:ayat awal) — dibuat scripts/fetch-quran-juz.mjs dari api.alquran.cloud.
export type JuzStart = { j: number; s: number; a: number };
export const JUZ = juzJson as JuzStart[];

/** Juz yang DIMULAI tepat di ayat ini (untuk penanda di dalam surat), bila ada. */
export const juzStartingAt = (s: number, a: number) => JUZ.find((x) => x.s === s && x.a === a)?.j;
/** Juz tempat sebuah ayat berada. */
export function juzOf(s: number, a: number): number {
  let r = 1;
  for (const x of JUZ) if (x.s < s || (x.s === s && x.a <= a)) r = x.j;
  return r;
}
