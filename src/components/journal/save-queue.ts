// Antrean simpan otomatis jurnal. Murni TypeScript (tanpa React/DOM) supaya mudah diuji.
// Aturan keselamatan data:
//  - Tiap entri punya draf TERBARU sendiri (kunci = id). Pindah entri tidak pernah menimpa draf entri lain.
//  - Satu penyimpanan berjalan pada satu waktu (berurutan) → tidak ada balapan antar permintaan.
//  - Draf baru dihapus dari antrean HANYA setelah server menjawab ok DAN drafnya tidak berubah selama menyimpan.
//  - Gagal → draf tetap di antrean, status "error", dicoba lagi otomatis berkala atau lewat retry().

export type Draft = { date: string; title: string; body: string; mood?: string; tags?: string[] };
export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";
export type SaveFn = (id: string, draft: Draft) => Promise<boolean>;

export class SaveQueue {
  private drafts = new Map<string, Draft>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  status: SaveStatus = "idle";

  private save: SaveFn;
  private onStatus: (s: SaveStatus) => void;
  private delay: number;
  private retryDelay: number;

  constructor(save: SaveFn, onStatus: (s: SaveStatus) => void, delay = 1000, retryDelay = 8000) {
    this.save = save;
    this.onStatus = onStatus;
    this.delay = delay;
    this.retryDelay = retryDelay;
  }

  private setStatus(s: SaveStatus) {
    if (this.status === s) return;
    this.status = s;
    this.onStatus(s);
  }

  /** Ada perubahan yang belum tersimpan di server? */
  get dirty(): boolean {
    return this.drafts.size > 0;
  }

  /** Draf terbaru yang belum tersimpan untuk satu entri (untuk dimuat ulang saat pindah balik). */
  draftOf(id: string): Draft | undefined {
    return this.drafts.get(id);
  }

  /** Catat draf terbaru; kirim ke server ±1 detik setelah perubahan terakhir. */
  set(id: string, draft: Draft) {
    this.drafts.set(id, draft);
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
    this.setStatus("pending");
    this.timer = setTimeout(() => void this.flush(), this.delay);
  }

  /** Kirim SEMUA draf tertunda sekarang (dipakai saat pindah entri / tutup halaman). */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
    if (!this.running) this.running = this.run().finally(() => (this.running = null));
    return this.running;
  }

  retry(): Promise<void> {
    return this.flush();
  }

  private async run() {
    while (this.drafts.size) {
      const [id, draft] = this.drafts.entries().next().value as [string, Draft];
      this.setStatus("saving");
      let ok = false;
      try {
        ok = await this.save(id, draft);
      } catch {
        ok = false;
      }
      if (!ok) {
        this.setStatus("error");
        this.retryTimer = setTimeout(() => void this.flush(), this.retryDelay);
        return;
      }
      // Hanya buang bila tidak ada draf lebih baru yang masuk selama permintaan berjalan.
      if (this.drafts.get(id) === draft) this.drafts.delete(id);
    }
    this.setStatus("saved");
  }

  dispose() {
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
  }
}
