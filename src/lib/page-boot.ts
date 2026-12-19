export const BOOT_KEY = "pl-boot";

/** Navigasi KERAS (muat ulang penuh) yang tetap diberi layar loading di halaman tujuan (lihat PageLoader). Hanya dipakai mode dev. */
export function hardNavigate(url: string) {
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    /* penyimpanan dinonaktifkan: tetap pindah, tanpa loader */
  }
  window.location.assign(url);
}
