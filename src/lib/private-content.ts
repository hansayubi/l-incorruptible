import { adminApi } from "./admin-api";
import { setPrivateContent } from "./content";

// Tulisan jurnal PRIVAT (hanya mode dev): dibaca dari API dev (private/published-private.json) lalu digabung ke konten oleh content.ts.
// Dipanggil saat boot (src/state-sync-boot.ts) dan setelah publish/tarik. Gagal (server belum di-restart dsb.) = diabaikan.
export async function refreshPrivateContent(): Promise<void> {
  try {
    setPrivateContent(await adminApi.privatePublished());
  } catch {
    /* tanpa data privat */
  }
}
