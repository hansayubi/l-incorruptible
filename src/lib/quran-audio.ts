import { useSyncExternalStore } from "react";
import { isMuteAll, muteAll } from "./mute-store";
import { stopBismillah } from "./bismillah";

// Murottal per ayat — Syekh Mishary Rashid Alafasy, di-stream dari everyayah.com (TIDAK disalin ke repo), sama dengan Basmalah.
// Satu pemutar bersama: putar satu ayat, atau berurutan sampai akhir surat (`continuous`).

const base = "https://everyayah.com/data/Alafasy_128kbps/";
const pad = (n: number) => String(n).padStart(3, "0");
const url = (s: number, a: number) => `${base}${pad(s)}${pad(a)}.mp3`;

export type Now = { surah: number; ayah: number; playing: boolean; continuous: boolean } | null;

let audio: HTMLAudioElement | null = null;
let now: Now = null;
let total = 0; // jumlah ayat surat yang sedang diputar
let onAyahEnd: ((surah: number, ayah: number) => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function el(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.muted = isMuteAll();
    audio.addEventListener("play", () => now && ((now = { ...now, playing: true }), emit()));
    audio.addEventListener("pause", () => now && ((now = { ...now, playing: false }), emit()));
    audio.addEventListener("error", () => stop());
    audio.addEventListener("ended", () => {
      if (!now) return;
      const { surah, ayah, continuous } = now;
      onAyahEnd?.(surah, ayah);
      if (continuous && ayah < total) void load(surah, ayah + 1, true);
      else stop();
    });
    muteAll.subscribe(() => {
      if (audio) audio.muted = isMuteAll();
    });
  }
  return audio;
}

function prefetch(s: number, a: number) {
  if (a <= total) void fetch(url(s, a), { mode: "no-cors" }).catch(() => {});
}

async function load(surah: number, ayah: number, continuous: boolean) {
  const a = el();
  a.src = url(surah, ayah);
  now = { surah, ayah, playing: false, continuous };
  emit();
  try {
    await a.play();
    prefetch(surah, ayah + 1);
  } catch {
    stop();
  }
}

/** Putar satu ayat (atau mulai dari ayat itu sampai akhir surat bila `continuous`). Klik ayat yang sedang berbunyi = jeda/lanjut. */
export function playAyah(surah: number, ayah: number, ayahsInSurah: number, continuous = false) {
  if (typeof window === "undefined") return;
  stopBismillah();
  const a = el();
  if (now && now.surah === surah && now.ayah === ayah && now.continuous === continuous) {
    if (a.paused) void a.play().catch(() => {});
    else a.pause();
    return;
  }
  total = ayahsInSurah;
  void load(surah, ayah, continuous);
}

export function stop() {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  now = null;
  emit();
}

export function togglePause() {
  if (!audio || !now) return;
  if (audio.paused) void audio.play().catch(() => {});
  else audio.pause();
}

/** Dipanggil setelah tiap ayat selesai didengar (untuk "tandai dibaca otomatis"). */
export function setOnAyahEnd(fn: typeof onAyahEnd) {
  onAyahEnd = fn;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useQuranAudio = (): Now =>
  useSyncExternalStore(
    subscribe,
    () => now,
    () => null,
  );
