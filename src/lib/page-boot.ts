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

/** Layar loading menutup halaman SEKARANG dan bertahan sampai halaman dimuat ulang (lihat PageLoader). */
export const SHOW_LOADER_EVENT = "pl-show";

/** Muat ulang penuh dengan layar loading (tanpa kedip halaman); `after` ms agar layar sempat menutup. Hanya dipakai mode dev. */
export function hardReload(after = 600) {
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    /* abaikan */
  }
  window.dispatchEvent(new Event(SHOW_LOADER_EVENT));
  setTimeout(() => window.location.reload(), after);
}
